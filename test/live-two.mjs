import playwright from "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js";

const { chromium } = playwright;
const base = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const stamp = Date.now().toString(36);
const password = "Orbit-" + stamp + "-Key9";
let failed = 0;

function check(name, cond) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name);
  } else console.log("PASS", name);
}

function client() {
  const jar = new Map();
  async function call(path, body) {
    const headers = { cookie: [...jar].map(([key, value]) => key + "=" + value).join("; ") };
    if (body) headers["content-type"] = "application/json";
    const res = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const line of list) {
      const pair = line.split(";")[0];
      const cut = pair.indexOf("=");
      if (cut > 0) jar.set(pair.slice(0, cut).trim(), pair.slice(cut + 1).trim());
    }
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = {}; }
    return { status: res.status, data };
  }
  return { call, jar };
}

async function register(suffix, nick) {
  const person = client();
  const email = "orbit-live-" + stamp + "-" + suffix + "@example.com";
  const res = await person.call("/api/auth/register", { email, password, nickName: nick });
  if (!res.data.ok) throw new Error("register " + suffix + " " + res.status);
  return { person, id: res.data.user.id };
}

async function bind(left, right) {
  const invite = await left.person.call("/api/couple/invites", {});
  const code = invite.data && invite.data.invite && invite.data.invite.code;
  const accepted = await right.person.call("/api/couple/accept", { code });
  if (!accepted.data.ok) throw new Error("bind " + accepted.status);
}

async function openWorld(browser, jar) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const token = jar.get("wm_sid");
  if (token) {
    await context.addCookies([{ name: "wm_sid", value: token, url: base, httpOnly: true, sameSite: "Lax" }]);
  }
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error && error.message || error)));
  await page.goto(base + "/world", { waitUntil: "domcontentloaded" });
  return { context, page, errors };
}

async function until(page, predicate, timeout) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = await page.evaluate(predicate);
    if (value) return value;
    await page.waitForTimeout(200);
  }
  return null;
}

async function main() {
  const browser = await chromium.launch({ headless: true, channel: "msedge" });
  try {
    const a = await register("a", "甲");
    const b = await register("b", "乙");
    await bind(a, b);
    const c = await register("c", "丙");
    const d = await register("d", "丁");
    await bind(c, d);
    const stranger = await register("e", "戊");

    const left = await openWorld(browser, a.person.jar);
    const right = await openWorld(browser, b.person.jar);
    const readyA = await until(left.page, () => window.__orbitNet && window.__orbitNet.ready, 12000);
    const readyB = await until(right.page, () => window.__orbitNet && window.__orbitNet.ready, 12000);
    check("both sessions open", !!readyA && !!readyB);
    await left.page.evaluate((id) => (window.__orbitNet.peers || []).includes(id), b.id).then((value) => check("partner listed", value));
    await right.page.evaluate((id) => (window.__orbitNet.peers || []).includes(id), a.id).then((value) => check("partner listed back", value));

    const local = await left.page.evaluate(() => {
      const result = window.__orbitMap.moveTo(10, 8);
      return { ok: !!result.ok, state: window.__orbitMap.actorState() && window.__orbitMap.actorState().pose.state };
    });
    check("local move starts immediately", local.ok && (local.state === "walk" || local.state === "run"));
    const arrived = await until(right.page, () => {
      const remote = window.__orbitMap && window.__orbitMap.netState().remote;
      return remote && remote.online && Math.abs(remote.x - 10) < 1.3 && Math.abs(remote.y - 8) < 1.3;
    }, 10000);
    check("remote sees the walk", !!arrived);

    await Promise.all([
      left.page.evaluate(() => window.__orbitMap.moveTo(2, 8)),
      right.page.evaluate(() => window.__orbitMap.moveTo(14, 8))
    ]);
    const leftSettled = await until(left.page, () => {
      const state = window.__orbitMap.actorState();
      const remote = window.__orbitMap.netState().remote;
      return state && remote && remote.online && Math.abs(state.x - 2) < 0.4 && Math.abs(remote.x - 14) < 1.3;
    }, 12000);
    const rightSettled = await until(right.page, () => {
      const state = window.__orbitMap.actorState();
      const remote = window.__orbitMap.netState().remote;
      return state && remote && remote.online && Math.abs(state.x - 14) < 0.4 && Math.abs(remote.x - 2) < 1.3;
    }, 12000);
    check("concurrent moves stay apart", !!leftSettled && !!rightSettled);

    await left.page.close();
    const offline = await until(right.page, () => {
      const remote = window.__orbitMap.netState().remote;
      return remote && remote.online === false && remote.pose !== "walk" && remote.pose !== "run";
    }, 8000);
    const stillThere = await right.page.evaluate(() => {
      const state = window.__orbitMap.actorState();
      return !!(state && window.__orbitNet);
    });
    check("offline is not shown walking", !!offline && stillThere);

    await right.page.waitForTimeout(600);
    const returned = await left.context.newPage();
    returned.on("pageerror", (error) => left.errors.push(String(error && error.message || error)));
    await returned.goto(base + "/world", { waitUntil: "domcontentloaded" });
    const restored = await until(returned, () => {
      const state = window.__orbitMap && window.__orbitMap.actorState();
      return state && Math.abs(state.x - 2) < 1.3 && Math.abs(state.y - 8) < 1.3;
    }, 12000);
    check("refresh restores position", !!restored);
    const backOnline = await until(right.page, () => {
      const remote = window.__orbitMap.netState().remote;
      return remote && remote.online === true;
    }, 8000);
    check("reconnect restores presence", !!backOnline);

    const other = await openWorld(browser, c.person.jar);
    await until(other.page, () => window.__orbitNet && window.__orbitNet.ready, 12000);
    const leaked = await other.page.evaluate((id) => (window.__orbitNet.peers || []).includes(id), a.id);
    check("other couple cannot see this world", leaked === false);

    const guest = await openWorld(browser, stranger.person.jar);
    const gate = await until(guest.page, () => {
      const text = document.getElementById("presence") && document.getElementById("presence").textContent;
      return text && text.indexOf("对方的在线状态") !== 0 ? text : "";
    }, 8000);
    check("unbound stays out of the socket", typeof gate === "string" && gate.includes("匹配之后"));
    const socket = await guest.page.evaluate(() => new Promise((resolve) => {
      let opened = false;
      const ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/world/live?couple=foreign");
      const timer = setTimeout(() => resolve(opened ? "open" : "closed"), 2500);
      ws.addEventListener("open", () => { opened = true; });
      ws.addEventListener("close", () => { clearTimeout(timer); resolve(opened ? "opened-then-closed" : "closed"); });
    }));
    check("unbound socket refused", socket === "closed" || socket === "opened-then-closed");
    check("pages stay quiet", left.errors.length === 0 && right.errors.length === 0 && other.errors.length === 0 && guest.errors.length === 0);
  } finally {
    await browser.close();
  }
  if (failed) {
    console.error("PROBLEMS", failed);
    process.exitCode = 1;
  } else console.log("ALL LIVE TWO PASSED");
}

main().catch((error) => {
  console.error("FAIL setup", error && error.message);
  process.exitCode = 1;
});
