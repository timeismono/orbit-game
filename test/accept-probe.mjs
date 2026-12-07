const base = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const stamp = Date.now().toString(36);
const password = "Orbit-" + stamp + "-Key9";
let failed = 0;
const report = {};

function check(name, cond, extra) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name, extra || "");
  } else console.log("PASS", name);
}
function client() {
  const jar = new Map();
  async function call(path, body) {
    const headers = { cookie: [...jar].map(([k, v]) => k + "=" + v).join("; ") };
    if (body) headers["content-type"] = "application/json";
    const res = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const line of list) {
      const pair = line.split(";")[0];
      const i = pair.indexOf("=");
      if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text.slice(0, 180) }; }
    return { status: res.status, data, text };
  }
  return { call };
}
async function timed(path) {
  const start = performance.now();
  const res = await fetch(base + path);
  const buf = await res.arrayBuffer();
  return {
    path,
    status: res.status,
    type: res.headers.get("content-type") || "",
    bytes: buf.byteLength,
    ms: Math.round(performance.now() - start)
  };
}
async function register(suffix, nick) {
  const email = "orbit-audit-" + stamp + "-" + suffix + "@example.com";
  const person = client();
  const res = await person.call("/api/auth/register", { email, password, nickName: nick });
  if (res.data.ok !== true) throw new Error("register " + suffix + " " + res.status + " " + (res.data.code || ""));
  person.email = email;
  return person;
}
async function main() {
  const sizes = [];
  for (const path of ["/", "/login", "/register", "/profile", "/admin", "/world", "/world/engine.js", "/world/pet-atlas.png", "/m"]) {
    sizes.push(await timed(path));
  }
  report.sizes = sizes;
  console.log("SIZE", JSON.stringify(sizes));
  const home = sizes.find((item) => item.path === "/");
  const world = sizes.find((item) => item.path === "/world");
  const engine = sizes.find((item) => item.path === "/world/engine.js");
  const atlas = sizes.find((item) => item.path === "/world/pet-atlas.png");
  check("home answers", home.status === 200 && home.bytes > 1000);
  check("world answers", world.status === 200 && world.ms < 3000, JSON.stringify(world));
  check("engine is text", engine.status === 200 && engine.type.includes("javascript") && engine.bytes > 10000 && engine.bytes < 800000);
  check("atlas stays a png", atlas.status === 200 && atlas.type.includes("image/png") && atlas.bytes > 10000);

  const homeText = await (await fetch(base + "/")).text();
  check("home is the orbit page", homeText.includes("星轨") && homeText.includes('id="lifeGate"') && !homeText.includes("外卖"));
  const engineText = await (await fetch(base + "/world/engine.js")).text();
  check("engine has no three runtime", engineText.includes("createMap") && engineText.includes("/world/pet-atlas.png") && !engineText.includes("three") && !engineText.includes("image.src = art.atlas"));

  const gates = await Promise.all([
    fetch(base + "/api/profile"),
    fetch(base + "/api/auth/me"),
    fetch(base + "/api/couple/me"),
    fetch(base + "/api/world/farm"),
    fetch(base + "/api/world/life"),
    fetch(base + "/api/world/build"),
    fetch(base + "/api/world/pet"),
    fetch(base + "/api/orbit-admin/overview"),
    fetch(base + "/api/orbit-admin/users"),
    fetch(base + "/api/orbit-admin/couples"),
    fetch(base + "/api/orbit-admin/me")
  ]);
  const gateBodies = await Promise.all(gates.map((res) => res.json().catch(() => ({}))));
  check("profile update is not a guest read", gates[0].status === 405 && !JSON.stringify(gateBodies[0]).includes("@"));
  check("guest session is empty", gates[1].status === 200 && gateBodies[1].user == null);
  check("private apis reject guests", gates.slice(2, 7).every((res) => res.status === 401), gates.slice(2, 7).map((res) => res.status).join(","));
  check("admin lists reject guests", gates[7].status === 401 && gates[8].status === 401 && gates[9].status === 401);
  check("admin me stays anonymous", gates[10].status === 200 && gateBodies[10].admin === false && gateBodies[10].user == null);

  const a = await register("a", "验收甲");
  const b = await register("b", "验收乙");
  const outsider = await register("c", "验收丙");
  const profile = await a.call("/api/auth/me");
  check("profile after register", profile.status === 200 && profile.data.user && profile.data.user.nickName === "验收甲");
  await a.call("/api/auth/logout", {});
  const signedOut = await a.call("/api/auth/me");
  check("logout clears the session", signedOut.data.user == null);
  const signedIn = await a.call("/api/auth/login", { email: a.email, password });
  const restored = await a.call("/api/auth/me");
  check("login restores the same person", signedIn.data.ok === true && restored.data.user && restored.data.user.nickName === "验收甲");
  const code = (await a.call("/api/couple/invites", {})).data.invite.code;
  const self = await a.call("/api/couple/accept", { code });
  check("cannot accept own invite", self.data.ok !== true);
  const bound = await b.call("/api/couple/accept", { code });
  check("partner binds", bound.data.ok === true && bound.data.space && bound.data.space.id);
  const again = await b.call("/api/couple/me");
  check("refresh keeps the couple", again.data.space && again.data.space.id === bound.data.space.id);

  const life = await a.call("/api/world/life");
  const draftBody = "验收草稿" + stamp;
  const draft = await a.call("/api/world/life", { op: "add", kindId: "letter", body: draftBody, publish: false, status: "sent", revision: life.data.revision });
  const partnerView = await b.call("/api/world/life");
  const outsiderView = await outsider.call("/api/world/life");
  check("draft stays with the author", draft.status === 200 && draft.text.includes(draftBody) && !partnerView.text.includes(draftBody));
  check("outsider has no couple life", outsiderView.status === 403 || outsiderView.data.code === "NOT_MEMBER");
  check("life json hides account ids", !partnerView.text.includes("@") && !partnerView.text.includes("authorId") && !partnerView.text.includes("author_id"));

  const farm = await a.call("/api/world/farm");
  const dust = farm.data.currency ? farm.data.currency.count : farm.data.dust;
  const forged = await a.call("/api/world/farm", { op: "buy", revision: farm.data.revision, resourceId: "seed-tree", coupleId: "other", dust: 99999, qty: 9 });
  const after = await a.call("/api/world/farm");
  const dustAfter = after.data.currency ? after.data.currency.count : after.data.dust;
  check("forged farm fields do not mint dust", forged.status === 400 && forged.data.code === "UNTRUSTED" && dustAfter === dust, JSON.stringify({ dust, dustAfter, code: forged.data.code }));

  const memberAdmin = await a.call("/api/orbit-admin/users");
  check("member cannot list users", memberAdmin.status === 403);

  const playwright = await import("file:///d:/ai/grok/winter-qa/node_modules/playwright/index.js");
  const { chromium } = playwright.default || playwright;
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const seen = [];
    page.on("request", (req) => seen.push(req.url()));
    const navStart = performance.now();
    await page.goto(base + "/world", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__orbitMap && window.__orbitMap.actorState);
    const paintMs = Math.round(performance.now() - navStart);
    const box = await page.evaluate(() => {
      const canvas = document.getElementById("map");
      const rect = canvas.getBoundingClientRect();
      const nav = performance.getEntriesByType("navigation")[0];
      const heap = performance.memory ? performance.memory.usedJSHeapSize : 0;
      return {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        dcl: nav ? Math.round(nav.domContentLoadedEventEnd) : 0,
        heap
      };
    });
    const blocked = await page.evaluate(() => {
      const result = window.__orbitMap.moveTo(2, 2);
      return { ok: !!(result && result.ok), reason: result && result.reason || "" };
    });
    const walked = await page.evaluate(() => {
      const spots = [[8, 5], [4, 8], [12, 8]];
      for (const spot of spots) {
        const result = window.__orbitMap.moveTo(spot[0], spot[1]);
        const now = window.__orbitMap.actorState();
        if (result && result.ok && now && now.pose && now.pose.state !== "idle") return now.pose.state;
      }
      return "";
    });
    await context.setOffline(true);
    const offline = await page.evaluate(async () => {
      try {
        await fetch("/api/world");
        return false;
      } catch {
        return true;
      }
    });
    const still = await page.evaluate(() => !!(window.__orbitMap && document.getElementById("map")));
    await context.setOffline(false);
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__orbitMap && window.__orbitMap.actorState);
    const restored = await page.evaluate(() => {
      const now = window.__orbitMap.actorState();
      return !!(now && now.pose);
    });
    report.paintMs = paintMs;
    report.box = box;
    report.atlasRequested = seen.some((url) => url.includes("pet-atlas.png"));
    console.log("PERF", JSON.stringify({ paintMs, box, atlasRequested: report.atlasRequested, offline, walked, blocked }));
    check("map fills the phone", box.width >= 320 && box.height >= 500, JSON.stringify(box));
    check("click path walks", walked === "walk" || walked === "run", walked);
    check("house tile is not a walk target", blocked.ok === false, JSON.stringify(blocked));
    check("opening the map does not download the atlas", report.atlasRequested === false);
    check("offline keeps the canvas", offline === true && still === true);
    check("reload after offline restores the map", restored === true);
    if (box.heap) check("heap stays under 80mb", box.heap < 80 * 1024 * 1024, String(box.heap));
  } finally {
    await browser.close();
  }

  if (failed) {
    console.error("ACCEPT PROBE FAILED", failed);
    process.exitCode = 1;
  } else console.log("ALL ACCEPT PROBE PASSED");
}
main().catch((error) => {
  console.error("FAIL setup", error && error.message ? error.message : error);
  process.exitCode = 1;
});
