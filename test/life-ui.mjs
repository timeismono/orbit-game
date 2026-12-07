import playwright from "file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js";

const { chromium } = playwright;
const base = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const stamp = Date.now().toString(36);
const password = "Orbit-" + stamp + "-Key9";
const draftText = "这句先不寄出" + stamp;
const sentText = "今晚的信只给彼此" + stamp;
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
    return { status: res.status, data, text };
  }
  return { call, jar };
}
async function register(suffix, nick) {
  const person = client();
  const email = "orbit-lifeui-" + stamp + "-" + suffix + "@example.com";
  const res = await person.call("/api/auth/register", { email, password, nickName: nick });
  if (!res.data.ok) throw new Error("register " + suffix + " " + res.status);
  return { person };
}
async function bind(left, right) {
  const invite = await left.person.call("/api/couple/invites", {});
  const code = invite.data && invite.data.invite && invite.data.invite.code;
  const accepted = await right.person.call("/api/couple/accept", { code });
  if (!accepted.data.ok) throw new Error("bind " + accepted.status);
}
async function openWorld(browser, jar) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const token = jar.get("wm_sid");
  if (token) await context.addCookies([{ name: "wm_sid", value: token, url: base, httpOnly: true, sameSite: "Lax" }]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error && error.message || error)));
  await page.goto(base + "/world", { waitUntil: "domcontentloaded" });
  return { context, page, errors };
}
async function until(page, predicate, arg, timeout) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = await page.evaluate(predicate, arg);
    if (value) return value;
    await page.waitForTimeout(200);
  }
  return null;
}
async function coop(page, body) {
  return page.evaluate(async (op) => {
    const current = await fetch("/api/world/coop", { credentials: "same-origin" }).then((res) => res.json());
    const payload = op ? Object.assign({ revision: current.revision }, op) : null;
    const res = await fetch("/api/world/coop", {
      method: payload ? "POST" : "GET",
      credentials: "same-origin",
      headers: payload ? { "content-type": "application/json" } : {},
      body: payload ? JSON.stringify(payload) : undefined
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }, body || null);
}

async function main() {
  const browser = await chromium.launch({ headless: true, channel: "msedge" });
  try {
    const a = await register("a", "甲");
    const b = await register("b", "乙");
    await bind(a, b);
    const left = await openWorld(browser, a.person.jar);
    const right = await openWorld(browser, b.person.jar);
    const readyA = await until(left.page, () => window.__orbitNet && window.__orbitNet.status === "open" && window.__orbitMap && window.__orbitMap.netState().remote && window.__orbitMap.netState().remote.online, null, 15000);
    const readyB = await until(right.page, () => window.__orbitNet && window.__orbitNet.status === "open" && window.__orbitMap && window.__orbitMap.netState().remote && window.__orbitMap.netState().remote.online, null, 15000);
    check("both people are online", !!readyA && !!readyB);

    await left.page.locator("#lifeToggle").click({ force: true });
    await left.page.locator("#lifeBody").waitFor({ timeout: 8000 });
    await left.page.locator("#lifeBody").fill(draftText);
    await left.page.locator("#lifeDraft").click({ force: true });
    const drafted = await until(left.page, (text) => {
      const box = document.getElementById("lifebox");
      return !!(box && box.textContent.includes(text));
    }, draftText, 8000);
    check("author sees the draft", !!drafted);

    await right.page.locator("#lifeToggle").click({ force: true });
    await right.page.locator("#lifebox").waitFor({ timeout: 8000 });
    const partnerDraft = await right.page.locator("#lifebox").textContent();
    check("partner does not see the draft", !String(partnerDraft || "").includes(draftText));

    await left.page.locator("#lifeBody").fill(sentText);
    await left.page.locator("#lifeSend").click({ force: true });
    const arrived = await until(right.page, (text) => {
      const box = document.getElementById("lifebox");
      const note = document.getElementById("inspector");
      return !!((box && box.textContent.includes(text)) || (note && note.textContent.includes("信箱有新的信")));
    }, sentText, 8000);
    const shared = await right.page.evaluate((text) => {
      const life = window.__orbitLife || { bodies: [] };
      return life.bodies.includes(text);
    }, sentText);
    check("mailbox notice or the same letter arrives", !!arrived && shared);

    await left.page.evaluate(() => window.__orbitMap.approach("int-mail"));
    await left.page.locator("#interact button", { hasText: "寄出信件" }).click({ force: true, timeout: 8000 });
    const fromMail = await until(left.page, (text) => {
      const life = window.__orbitLife || {};
      const box = document.getElementById("lifebox");
      return !!(life.place === "letters" && life.open && box && box.textContent.includes(text));
    }, sentText, 8000);
    check("mailbox opens the same letters", !!fromMail);

    const invite = await coop(left.page, { op: "invite", actionId: "tree" });
    const accepted = await coop(right.page, { op: "accept" });
    const ended = await coop(left.page, { op: "end" });
    const memory = await until(left.page, async () => {
      const data = await fetch("/api/world/life", { credentials: "same-origin" }).then((res) => res.json());
      return (data.items || []).some((item) => item.title === "共同种树");
    }, null, 8000);
    check("planting together writes a memory", invite.status === 200 && accepted.status === 200 && ended.status === 200 && !!memory);
    check("pages stay quiet", left.errors.length === 0 && right.errors.length === 0);
  } finally {
    await browser.close();
  }
  if (failed) {
    console.error(failed + " failed");
    process.exit(1);
  }
  console.log("ALL LIFE UI PASSED");
}

main().catch((error) => {
  console.error("FAIL", error && error.message || error);
  process.exit(1);
});
