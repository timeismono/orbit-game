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
    return { status: res.status, data, text };
  }
  return { call, jar };
}
async function register(suffix, nick) {
  const person = client();
  const email = "orbit-coopui-" + stamp + "-" + suffix + "@example.com";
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
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const token = jar.get("wm_sid");
  if (token) await context.addCookies([{ name: "wm_sid", value: token, url: base, httpOnly: true, sameSite: "Lax" }]);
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
async function coop(page, body) {
  return page.evaluate(async (op) => {
    const headers = {};
    if (op) headers["content-type"] = "application/json";
    const res = await fetch("/api/world/coop", {
      method: op ? "POST" : "GET",
      credentials: "same-origin",
      headers,
      body: op ? JSON.stringify(op) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok && window.__orbitMap) window.__orbitMap.setCoop(data);
    return { status: res.status, data };
  }, body || null);
}
async function wood(page) {
  return page.evaluate(async () => {
    const res = await fetch("/api/world/farm", { credentials: "same-origin" });
    const data = await res.json();
    const item = (data.resources || []).find((entry) => entry.id === "wood");
    return item ? item.count : -1;
  });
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
    const left = await openWorld(browser, a.person.jar);
    const right = await openWorld(browser, b.person.jar);
    const readyA = await until(left.page, () => window.__orbitNet && window.__orbitNet.status === "open" && window.__orbitMap && window.__orbitMap.netState().remote && window.__orbitMap.netState().remote.online, 15000);
    const readyB = await until(right.page, () => window.__orbitNet && window.__orbitNet.status === "open" && window.__orbitMap && window.__orbitMap.netState().remote && window.__orbitMap.netState().remote.online, 15000);
    check("both people are online", !!readyA && !!readyB);
    await left.page.evaluate(() => window.__orbitMap.moveTo(4, 5));
    await right.page.evaluate(() => window.__orbitMap.moveTo(8, 5));
    const apart = await until(left.page, () => {
      const remote = window.__orbitMap.netState().remote;
      const self = window.__orbitMap.actorState();
      return remote && self && Math.abs(remote.x - 8) < 1.2 && Math.abs(self.x - 4) < 0.6;
    }, 10000);
    check("they stand apart", !!apart);

    // 17.7 acceptance adaptation: in iso view, wait until the partner has settled before
    // computing the tap point, otherwise the tap lands on the ground behind them (walk, not menu).
    await until(left.page, () => {
      const remote = window.__orbitMap.netState().remote;
      return remote && remote.pose === "idle" && Math.abs(remote.x - 8) < 0.35 && Math.abs(remote.y - 5) < 0.35;
    }, 10000);
    const point = await left.page.evaluate(() => {
      const remote = window.__orbitMap.netState().remote;
      const at = window.__orbitMap.worldToClient(remote.x + 0.5, remote.y + 0.5);
      const box = document.getElementById("map").getBoundingClientRect();
      return { x: at.x - box.left, y: at.y - box.top };
    });
    await left.page.locator("#map").click({ position: point, force: true });
    const menu = await until(left.page, () => {
      const box = document.getElementById("coopbox");
      return box && !box.hidden && box.textContent.includes("拥抱");
    }, 8000);
    const filter = await left.page.locator("#coopbox").evaluate((node) => getComputedStyle(node).backdropFilter || getComputedStyle(node).webkitBackdropFilter || "");
    check("glass menu opens on the partner", !!menu && filter.includes("blur"));
    await left.page.locator("#coopbox").getByRole("button", { name: "拥抱", exact: true }).click({ force: true });
    const invited = await until(right.page, () => {
      const state = window.__orbitMap.coopState();
      return state.phase === "invite" && state.role === "to" && state.actionId === "hug";
    }, 8000);
    check("partner receives the hug invite", !!invited);
    const accept = right.page.locator("#coopbox").getByRole("button", { name: "接受", exact: true });
    await until(right.page, () => {
      const box = document.getElementById("coopbox");
      return box && !box.hidden && box.textContent.includes("接受");
    }, 8000);
    await accept.click({ force: true });
    const activeA = await until(left.page, () => {
      const state = window.__orbitMap.coopState();
      return state.phase === "active" && state.you && state.partner && (state.you.x !== state.partner.x || state.you.y !== state.partner.y);
    }, 8000);
    const activeB = await until(right.page, () => window.__orbitMap.coopState().phase === "active", 8000);
    const cells = await left.page.evaluate(() => window.__orbitMap.coopState());
    const cellsB = await right.page.evaluate(() => window.__orbitMap.coopState());
    check("hug uses two different cells", !!activeA && !!activeB && !!cells.you && !!cellsB.you && (cells.you.x !== cellsB.you.x || cells.you.y !== cellsB.you.y));
    const posed = await until(left.page, () => {
      const self = window.__orbitMap.coopState();
      const remote = window.__orbitMap.netState().remote;
      return self.pose === "hug" && remote && remote.online && remote.pose === "hug";
    }, 10000);
    check("both play the hug", !!posed);
    await until(left.page, () => {
      const box = document.getElementById("coopbox");
      return box && !box.hidden && box.textContent.includes("结束");
    }, 8000);
    await left.page.locator("#coopbox").getByRole("button", { name: "结束", exact: true }).click({ force: true });
    const ended = await until(left.page, () => !window.__orbitMap.coopState().phase, 8000);
    check("hug can end", !!ended);

    await left.page.locator("#coopbox").getByRole("button", { name: "挥手", exact: true }).click({ force: true });
    const waved = await until(right.page, () => {
      const remote = window.__orbitMap.netState().remote;
      return remote && remote.online && remote.pose === "wave";
    }, 8000);
    check("wave is only the waver", !!waved);

    const revision = await left.page.evaluate(() => window.__orbitMap.coopState().revision);
    const hold = await coop(left.page, { op: "invite", actionId: "hold", revision });
    const holdRev = hold.data.revision;
    const holdYes = await coop(right.page, { op: "accept", revision: holdRev });
    check("hold starts", holdYes.status === 200 && holdYes.data.session && holdYes.data.session.phase === "active" && holdYes.data.session.actionId === "hold");
    await coop(left.page, { op: "end", revision: holdYes.data.revision });

    const sitRev = (await coop(left.page)).data.revision;
    const sit = await coop(left.page, { op: "invite", actionId: "sit", revision: sitRev });
    const sat = await coop(right.page, { op: "accept", revision: sit.data.revision });
    const seatA = sat.data.session && sat.data.session.role === "to" ? sat.data.session.you : null;
    const fresh = await coop(left.page);
    const seatLeft = fresh.data.session && fresh.data.session.you;
    const seatRight = fresh.data.session && fresh.data.session.partner;
    check("they sit on different bench cells", sit.status === 200 && sat.status === 200 && seatA && seatLeft && seatRight && (seatLeft.x !== seatRight.x || seatLeft.y !== seatRight.y) && [seatLeft.x, seatRight.x].sort().join() === "8,9");
    await coop(right.page, { op: "end", revision: fresh.data.revision });

    const sunsetRev = (await coop(left.page)).data.revision;
    const sunset = await coop(left.page, { op: "invite", actionId: "sunset", revision: sunsetRev });
    const saw = await coop(right.page, { op: "accept", revision: sunset.data.revision });
    check("sunset has a shared spot", saw.status === 200 && saw.data.session && saw.data.session.you && saw.data.session.partner);
    await coop(left.page, { op: "end", revision: saw.data.revision });
    const picnicRev = (await coop(left.page)).data.revision;
    const picnic = await coop(left.page, { op: "invite", actionId: "picnic", revision: picnicRev });
    const ate = await coop(right.page, { op: "accept", revision: picnic.data.revision });
    check("picnic has a shared spot", ate.status === 200 && ate.data.session && ate.data.session.phase === "active");
    await coop(left.page, { op: "end", revision: ate.data.revision });
    const followRev = (await coop(left.page)).data.revision;
    const follow = await coop(left.page, { op: "invite", actionId: "follow", revision: followRev });
    const followed = await coop(right.page, { op: "accept", revision: follow.data.revision });
    await left.page.evaluate(() => window.__orbitMap.cancel());
    await right.page.evaluate(() => window.__orbitMap.cancel());
    const beforeFollow = await right.page.evaluate(() => {
      const state = window.__orbitMap.actorState();
      return state && { x: state.x, y: state.y };
    });
    await right.page.waitForTimeout(900);
    const afterFollow = await right.page.evaluate(() => {
      const state = window.__orbitMap.actorState();
      return state && { x: state.x, y: state.y };
    });
    check("follow does not drag the partner", followed.status === 200 && beforeFollow && afterFollow && Math.abs(beforeFollow.x - afterFollow.x) < 0.25 && Math.abs(beforeFollow.y - afterFollow.y) < 0.25);
    await coop(left.page, { op: "end", revision: followed.data.revision });
    const closed = await coop(left.page, { op: "invite", actionId: "fish", revision: (await coop(left.page)).data.revision });
    check("fishing stays reserved", closed.status === 400 && closed.data.code === "LATER");

    const woodBefore = await wood(left.page);
    const giftRev = (await coop(left.page)).data.revision;
    const gift = await coop(left.page, { op: "invite", actionId: "gift", giftId: "gift-wood", revision: giftRev });
    const cookies = await right.context.cookies();
    const sid = cookies.find((item) => item.name === "wm_sid");
    const once = gift.data.revision;
    const pair = await Promise.all([0, 1].map(() => fetch(base + "/api/world/coop", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: "wm_sid=" + (sid ? sid.value : "") },
      body: JSON.stringify({ op: "accept", revision: once })
    }).then(async (res) => ({ status: res.status, data: await res.json() }))));
    const woodAfter = await wood(left.page);
    check("gift is accepted once", woodBefore === 6 && gift.status === 200 && pair.filter((item) => item.status === 200).length === 1 && pair.filter((item) => item.status === 409).length === 1 && woodAfter === 5);

    const photoRev = (await coop(left.page)).data.revision;
    const photo = await coop(left.page, { op: "invite", actionId: "photo", revision: photoRev });
    const posedPhoto = await coop(right.page, { op: "accept", revision: photo.data.revision });
    check("photo invite accepted", posedPhoto.status === 200 && posedPhoto.data.session && posedPhoto.data.session.kind === "photo");
    const photoPoint = await left.page.evaluate(() => {
      const remote = window.__orbitMap.netState().remote;
      if (!remote) return null;
      const at = window.__orbitMap.worldToClient(remote.x + 0.5, remote.y + 0.5);
      const box = document.getElementById("map").getBoundingClientRect();
      return { x: at.x - box.left, y: at.y - box.top };
    });
    if (photoPoint) await left.page.locator("#map").click({ position: photoPoint, force: true });
    await until(left.page, () => {
      const box = document.getElementById("coopbox");
      return box && !box.hidden && box.textContent.includes("捕获画面");
    }, 8000);
    await left.page.locator("#coopbox").getByRole("button", { name: "捕获画面", exact: true }).click({ force: true });
    await until(left.page, () => document.getElementById("coopbox") && document.getElementById("coopbox").textContent.includes("保存到共享相册"), 8000);
    await left.page.locator("#coopbox").getByRole("button", { name: "保存到共享相册", exact: true }).click({ force: true });
    const album = await until(left.page, () => {
      const data = window.__orbitMap.coopState();
      return data && !data.phase;
    }, 8000);
    const saved = await coop(left.page);
    const shot = saved.data.album && saved.data.album[0];
    const image = shot ? await left.page.evaluate(async (id) => {
      const res = await fetch("/api/world/coop/photo?id=" + encodeURIComponent(id), { credentials: "same-origin" });
      const bytes = new Uint8Array(await res.arrayBuffer());
      return { status: res.status, type: res.headers.get("content-type") || "", first: bytes[0], second: bytes[1] };
    }, shot.id) : null;
    const again = await coop(left.page, { op: "save", revision: saved.data.revision, image: "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGf/9k=" });
    const stranger = await fetch(base + "/api/world/coop/photo?id=" + encodeURIComponent(shot ? shot.id : "none"));
    const outsider = await c.person.call("/api/world/coop/photo?id=" + (shot ? shot.id : "none"));
    const hidden = JSON.stringify(saved.data);
    check("photo is saved after confirm", !!album && !!shot && image && image.status === 200 && image.type.includes("image/jpeg") && image.first === 255 && image.second === 216 && again.status === 400 && stranger.status === 401 && outsider.status === 404 && !hidden.includes(a.id) && !hidden.includes(b.id));

    const hugRev = (await coop(left.page)).data.revision;
    const againHug = await coop(left.page, { op: "invite", actionId: "hug", revision: hugRev });
    await coop(right.page, { op: "accept", revision: againHug.data.revision });
    await right.context.close();
    const stopped = await until(left.page, () => {
      const state = window.__orbitMap.coopState();
      const remote = window.__orbitMap.netState().remote;
      return remote && !remote.online && remote.pose !== "hug" && (!state.phase || state.stale || state.pose !== "hug");
    }, 10000);
    check("offline partner is not acted for", !!stopped);
    check("pages stay quiet", left.errors.length === 0);

    if (failed) {
      console.error(failed + " failed");
      process.exitCode = 1;
    } else console.log("ALL COOP UI PASSED");
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error("FAIL", error && error.message ? error.message : error);
  process.exit(1);
});
