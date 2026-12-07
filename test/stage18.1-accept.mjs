// 第 18.1 阶段验收：正式情侣世界重构（yard-2）。
// A 新情侣全流程（API + 浏览器）：绑定即 yard-2、过桥、上台阶、进出住宅、
//   建造、刷新恢复、四种设备尺寸截图与连续操作截图序列。
// B 老情侣升级：yard-1 有内容存档 → 预览核对 → 失败注入（迁移被拒、无
//   半成品）→ 确认升级 → 数据逐项核对 → 回退 → 与升级前一致。
// C 隔离：另一对情侣的家园/升级状态不受影响。
// 需要本地 wrangler dev（127.0.0.1:8787, LOCAL_AUTH）与本地 D1
// （--persist-to /tmp/orbit-state）。截图存 stage18/。
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";

const pwRequire = createRequire("/home/hatch/workspace/tools/pw/package.json");
const { chromium } = pwRequire("playwright-core");
const CHROME = "/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";
const WRANGLER = "/home/hatch/workspace/tools/wrangler4/node_modules/.bin/wrangler";
const base = "http://127.0.0.1:8787";
const stamp = Date.now().toString(36);
const password = "Orbit-" + stamp + "-Key9";
let failed = 0;
function check(name, cond, extra) {
  if (!cond) { failed += 1; console.log("FAIL", name, extra || ""); }
  else console.log("PASS", name, extra || "");
}
function client() {
  const jar = new Map();
  async function call(path, body) {
    const headers = { cookie: [...jar].map(([k, v]) => k + "=" + v).join("; ") };
    if (body) headers["content-type"] = "application/json";
    const res = await fetch(base + path, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined });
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
async function register(tag, nick) {
  const person = client();
  const email = "orbit-181-" + stamp + "-" + tag + "@example.com";
  const res = await person.call("/api/auth/register", { email, password, nickName: nick });
  if (!res.data.ok) throw new Error("register " + tag + " " + res.status + " " + JSON.stringify(res.data));
  person.email = email;
  return person;
}
async function bind(a, b) {
  const invite = await a.call("/api/couple/invites", {});
  const accepted = await b.call("/api/couple/accept", { code: invite.data.invite.code });
  if (!accepted.data.ok) throw new Error("bind failed");
}
function sql(statement) {
  const file = "/tmp/orbit-181-sql.sql";
  writeFileSync(file, statement);
  const out = execFileSync(WRANGLER, ["d1", "execute", "waimai-db", "--local", "--persist-to", "/tmp/orbit-state", "--file", file, "--json"], { cwd: "/home/hatch/workspace/orbit-game", encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const parsed = JSON.parse(out);
  return parsed[0].results;
}
function coupleIdOf(email) {
  const rows = sql("SELECT m.couple_id AS id FROM couple_members m JOIN users u ON u.id = m.user_id WHERE u.email = '" + email + "'");
  return rows[0].id;
}
const sameSet = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());

// ---------- A. 新情侣：绑定即进入 yard-2 ----------
const aA = await register("na", "新甲");
const aB = await register("nb", "新乙");
await bind(aA, aB);
const whoA = await aA.call("/api/world");
check("new couple home is yard-2", whoA.data.home && whoA.data.home.mapId === "yard-2", JSON.stringify(whoA.data.home));
const buildA = await aA.call("/api/world/build");
check("new couple build doc on yard-2 packs", buildA.status === 200 && buildA.data.dust === 60);
const isoA = await register("ia", "隔甲");
const isoB = await register("ib", "隔乙");
await bind(isoA, isoB);

// ---------- B. 老情侣：yard-1 有内容存档 → 升级全周期 ----------
const oA = await register("oa", "老甲");
const oB = await register("ob", "老乙");
await bind(oA, oB);
const oldCouple = coupleIdOf(oA.email);
sql("UPDATE couple_spaces SET home_map = 'yard-1' WHERE id = '" + oldCouple + "'");
const whoOld = await oA.call("/api/world");
check("forced legacy home yard-1", whoOld.data.home && whoOld.data.home.mapId === "yard-1");

let doc = (await oA.call("/api/world/build")).data;
const place1 = await oA.call("/api/world/build", { op: "place", revision: doc.revision, itemId: "chair-wood", mapId: "yard-1", x: 5, y: 5, rot: 0 });
check("legacy place chair on open ground", place1.status === 200, JSON.stringify(place1.data).slice(0, 160));
doc = place1.data;
const place2 = await oA.call("/api/world/build", { op: "place", revision: doc.revision, itemId: "chair-wood", mapId: "yard-1", x: 11, y: 8, rot: 0 });
check("legacy place chair on future-river cell", place2.status === 200, JSON.stringify(place2.data).slice(0, 160));
doc = place2.data;
const terr1 = await oA.call("/api/world/build", { op: "terrain", revision: doc.revision, mapId: "yard-1", x: 6, y: 5, dz: 1 });
check("legacy terrain raise kept-cell", terr1.status === 200, JSON.stringify(terr1.data).slice(0, 160));
if (terr1.status === 200) doc = terr1.data;
const terr2 = await oA.call("/api/world/build", { op: "terrain", revision: doc.revision, mapId: "yard-1", x: 11, y: 4, dz: 1 });
check("legacy terrain raise river-cell", terr2.status === 200, JSON.stringify(terr2.data).slice(0, 160));
if (terr2.status === 200) doc = terr2.data;
doc = (await oA.call("/api/world/build")).data;
const before = {
  revision: doc.revision, dust: doc.dust, stage: doc.stage,
  placed: doc.placed, stock: doc.stock || {}, terrain: doc.terrain || {}
};
check("legacy save has content", before.placed.length === 2 && (before.terrain["yard-1"] || {})["6,5"] !== undefined && (before.terrain["yard-1"] || {})["11,4"] !== undefined, "dust=" + before.dust);

// 预览核对
const preview = await oA.call("/api/world/upgrade");
check("preview available", preview.data.ok && preview.data.available === true && preview.data.home === "yard-1", JSON.stringify(preview.data).slice(0, 200));
const report = preview.data.report || { keepPlaced: [], returnPlaced: [], keepTerrain: 0, dropTerrain: [] };
check("preview keeps open-ground chair", report.keepPlaced.some((entry) => entry.id === before.placed[0].id));
check("preview returns river chair with reason", report.returnPlaced.some((entry) => entry.id === before.placed[1].id && entry.reason));
check("preview terrain verdicts", report.keepTerrain === 1 && sameSet(report.dropTerrain, ["11,4"]), JSON.stringify(report.dropTerrain));
check("preview revision matches doc", preview.data.revision === before.revision && preview.data.dust === before.dust);

// 失败注入：直接改本地库 terrain_json，塞入会困死农田点的地形编辑 → 迁移必须被拒且零写入
const rawRows = sql("SELECT terrain_json FROM couple_builds WHERE couple_id = '" + oldCouple + "'");
const rawTerrain = JSON.parse(rawRows[0].terrain_json || "{}");
const poisoned = JSON.parse(JSON.stringify(rawTerrain));
poisoned["yard-1"] = Object.assign({}, poisoned["yard-1"], {
  "1,11": { z: 2 }, "0,12": { z: 2 }, "2,12": { z: 2 }, "2,13": { z: 2 }, "1,14": { z: 2 }
});
sql("UPDATE couple_builds SET terrain_json = '" + JSON.stringify(poisoned).replace(/'/g, "''") + "' WHERE couple_id = '" + oldCouple + "'");
const blockedApply = await oA.call("/api/world/upgrade", { op: "apply", revision: before.revision });
check("poisoned migration refused", blockedApply.status === 400 && blockedApply.data.code === "MIGRATION_BLOCKED", blockedApply.status + " " + JSON.stringify(blockedApply.data).slice(0, 160));
const afterBlock = await oA.call("/api/world");
check("home unchanged after refused migration", afterBlock.data.home && afterBlock.data.home.mapId === "yard-1");
const archiveCount = sql("SELECT count(*) AS n FROM couple_world_archive WHERE couple_id = '" + oldCouple + "'")[0].n;
check("no archive written on refusal", archiveCount === 0);
sql("UPDATE couple_builds SET terrain_json = '" + JSON.stringify(rawTerrain).replace(/'/g, "''") + "' WHERE couple_id = '" + oldCouple + "'");

// 过期 revision 必须冲突
const stale = await oA.call("/api/world/upgrade", { op: "apply", revision: before.revision + 99 });
check("stale revision conflicts", stale.status === 409 && stale.data.code === "CONFLICT");

// 确认升级
const applied = await oA.call("/api/world/upgrade", { op: "apply", revision: before.revision });
check("apply succeeds", applied.status === 200 && applied.data.ok && applied.data.home === "yard-2", JSON.stringify(applied.data).slice(0, 200));
const whoNew = await oB.call("/api/world");
check("partner sees yard-2 home", whoNew.data.home && whoNew.data.home.mapId === "yard-2");
const migrated = (await oA.call("/api/world/build")).data;
check("dust exact after migration", migrated.dust === before.dust, migrated.dust + " vs " + before.dust);
check("stage kept", migrated.stage === before.stage);
const keptChair = migrated.placed.find((entry) => entry.itemId === "chair-wood" && entry.mapId === "yard-2");
check("kept chair moved to yard-2 same cell", !!keptChair && keptChair.x === 5 && keptChair.y === 5 && keptChair.id === before.placed[0].id);
check("returned chair in stock", (migrated.stock || {})["chair-wood"] === 1 && migrated.placed.length === 1);
check("terrain moved: kept cell only", (migrated.terrain || {})["yard-2"] && migrated.terrain["yard-2"]["6,5"] && migrated.terrain["yard-2"]["6,5"].z === 1 && !migrated.terrain["yard-1"]);

// 回退
const rolled = await oA.call("/api/world/upgrade", { op: "rollback", revision: migrated.revision });
check("rollback succeeds", rolled.status === 200 && rolled.data.ok && rolled.data.home === "yard-1", JSON.stringify(rolled.data).slice(0, 160));
const restored = (await oA.call("/api/world/build")).data;
check("rollback dust identical", restored.dust === before.dust);
check("rollback placed identical", JSON.stringify(restored.placed) === JSON.stringify(before.placed));
check("rollback stock identical", JSON.stringify(restored.stock || {}) === JSON.stringify(before.stock));
check("rollback terrain identical", JSON.stringify(restored.terrain || {}) === JSON.stringify(before.terrain));
const whoBack = await oA.call("/api/world");
check("home back to yard-1", whoBack.data.home && whoBack.data.home.mapId === "yard-1");

// ---------- C. 隔离 ----------
const isoDoc = (await isoA.call("/api/world/build")).data;
check("isolation couple untouched", isoDoc.placed.length === 0 && isoDoc.dust === 60);
const isoUpgrade = await isoA.call("/api/world/upgrade");
check("isolation couple already on yard-2, no foreign report", isoUpgrade.data.ok && isoUpgrade.data.home === "yard-2" && isoUpgrade.data.target === null);
const forgedUpgrade = await isoA.call("/api/world/upgrade", { op: "apply", revision: 0, coupleId: oldCouple });
check("forged coupleId rejected as untrusted/noop", !(forgedUpgrade.data && forgedUpgrade.data.ok && forgedUpgrade.data.home === "yard-2" && forgedUpgrade.status === 200 && JSON.stringify(forgedUpgrade.data).includes(oldCouple)));

// ---------- A2. 浏览器：新情侣在 yard-2 的完整动线 ----------
mkdirSync("/home/hatch/workspace/orbit-game/stage18", { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox"] });
async function until(page, predicate, timeout, arg) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const value = await page.evaluate(predicate, arg);
    if (value) return value;
    await page.waitForTimeout(250);
  }
  return null;
}
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addCookies([{ name: "wm_sid", value: aA.jar.get("wm_sid"), url: base, httpOnly: true, sameSite: "Lax" }]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error && error.message || error)));
  await page.goto(base + "/world", { waitUntil: "domcontentloaded" });
  const ready = await until(page, () => {
    const view = window.__orbitMap;
    return view && view.interactState && view.interactState().mapId === "yard-2" && view.buildState().ready ? true : null;
  }, 15000);
  check("browser enters yard-2 directly", !!ready);
  await page.waitForTimeout(600);
  await page.screenshot({ path: "stage18/01-enter-yard2.png" });
  const cam = await page.evaluate(() => window.__orbitMap.actorState());
  check("camera starts at the couple spawn", !!cam && Math.abs(cam.x - 2) <= 1 && Math.abs(cam.y - 9) <= 1, JSON.stringify(cam));

  // 分段点击行走：镜头聚焦本人时远处目标在屏幕外，必须像真实用户一样
  // 一段段点（目标在屏幕内直接点，否则点向目标方向的中途格）。
  async function walkTo(tx, ty, timeout) {
    const started = Date.now();
    while (Date.now() - started < timeout) {
      const info = await page.evaluate(([gx, gy]) => {
        const view = window.__orbitMap;
        const state = view.actorState();
        const dx = gx - state.x;
        const dy = gy - state.y;
        const dist = Math.hypot(dx, dy) || 1;
        // 安全点击区：避开右侧控制栏与底部面板；步长从 4 格起逐步缩小，
        // 直到落点进入安全区（镜头不一定时刻居中跟随）。
        let click = null;
        for (let step = Math.min(4, dist); step >= 0.6; step *= 0.6) {
          const candidate = view.worldToClient(state.x + 0.5 + (dx / dist) * step, state.y + 0.5 + (dy / dist) * step);
          if (candidate.x >= 16 && candidate.x <= 330 && candidate.y >= 16 && candidate.y <= 700) { click = candidate; break; }
          click = candidate;
        }
        return { x: state.x, y: state.y, click, arrived: dist < 1.3 };
      }, [tx, ty]);
      if (info.arrived) return info;
      await page.mouse.click(info.click.x, info.click.y);
      await page.waitForTimeout(2200);
    }
    return null;
  }
  // 过木桥到东岸
  const east = await walkTo(13, 7, 60000);
  check("walked across the wooden bridge", !!east, east ? east.x + "," + east.y : "timeout");
  await page.screenshot({ path: "stage18/02-across-bridge.png" });

  // 上台阶到高地花园
  const high = await walkTo(2, 2, 60000);
  check("climbed the stairs to the highland garden", !!high, high ? high.x + "," + high.y : "timeout");
  await page.screenshot({ path: "stage18/03-highland.png" });

  // 进出住宅（门回程必须回到 yard-2 住宅门口）
  await page.evaluate(() => window.__orbitMap.approach("y2-int-house"));
  const doorBox = await until(page, () => {
    const box = document.getElementById("interact");
    return box && !box.hidden && box.textContent.includes("进入") ? true : null;
  }, 20000);
  check("reached yard-2 house door", !!doorBox);
  if (doorBox) await page.getByRole("button", { name: "进入", exact: true }).click();
  const inside = await until(page, () => window.__orbitMap.interactState().mapId === "house-1" ? true : null, 10000);
  check("entered the house", !!inside);
  await page.screenshot({ path: "stage18/04-inside-house.png" });
  if (inside) {
    await page.evaluate(() => window.__orbitMap.approach("int-door"));
    const outBox = await until(page, () => {
      const box = document.getElementById("interact");
      return box && !box.hidden && (box.textContent.includes("离开") || box.textContent.includes("回到") || box.textContent.includes("出去")) ? true : null;
    }, 15000);
    check("reached the indoor door", !!outBox);
    if (outBox) {
      const label = await page.evaluate(() => {
        const box = document.getElementById("interact");
        const button = [...box.querySelectorAll("button")].find((item) => item.textContent.includes("离开") || item.textContent.includes("回到") || item.textContent.includes("出去"));
        return button ? button.textContent.trim() : "";
      });
      await page.getByRole("button", { name: label, exact: true }).click();
      const back = await until(page, () => {
        const view = window.__orbitMap;
        if (!view || view.interactState().mapId !== "yard-2") return null;
        const state = view.actorState();
        return state && Math.abs(state.x - 1) <= 1 && Math.abs(state.y - 9) <= 1 ? state : null;
      }, 12000);
      check("exited back to the yard-2 doorstep", !!back, back ? back.x + "," + back.y : "timeout");
    }
  }
  await page.screenshot({ path: "stage18/05-back-outside.png" });

  // 建造：自由建造区放一把木椅，伴侣 API 立即可见（共同家园）
  await page.locator("#buildToggle").click();
  await page.waitForSelector("#buildbar:not([hidden])");
  await page.getByRole("button", { name: "木椅 8" }).click();
  await page.evaluate(() => window.__orbitMap.moveDraft(17, 6));
  await page.getByRole("button", { name: "确认", exact: true }).click();
  const placedUi = await until(page, () => {
    const state = window.__orbitMap.buildState();
    return state.placed.some((item) => item.itemId === "chair-wood" && item.mapId === "yard-2" && item.x === 17 && item.y === 6) ? state : null;
  }, 10000);
  check("built a chair in the free-build zone", !!placedUi);
  await page.screenshot({ path: "stage18/06-build.png" });
  const partnerView = await aB.call("/api/world/build");
  check("partner sees the new chair (shared world)", partnerView.data.placed.some((item) => item.itemId === "chair-wood" && item.mapId === "yard-2"));

  // 刷新恢复
  await page.reload({ waitUntil: "domcontentloaded" });
  const kept = await until(page, () => {
    const view = window.__orbitMap;
    return view && view.buildState().ready && view.interactState().mapId === "yard-2"
      && view.buildState().placed.some((item) => item.itemId === "chair-wood" && item.mapId === "yard-2") ? true : null;
  }, 15000);
  check("refresh restores yard-2 world and builds", !!kept);
  check("no page errors during the tour", errors.length === 0, errors.join(" | ").slice(0, 200));
  await context.close();

  // 其他设备尺寸
  for (const [name, width, height] of [["320x700", 320, 700], ["430x900", 430, 900], ["844x390", 844, 390]]) {
    const ctx2 = await browser.newContext({ viewport: { width, height } });
    await ctx2.addCookies([{ name: "wm_sid", value: aA.jar.get("wm_sid"), url: base, httpOnly: true, sameSite: "Lax" }]);
    const p2 = await ctx2.newPage();
    await p2.goto(base + "/world", { waitUntil: "domcontentloaded" });
    const okSize = await until(p2, () => {
      const view = window.__orbitMap;
      return view && view.interactState && view.interactState().mapId === "yard-2" ? true : null;
    }, 15000);
    check("yard-2 loads at " + name, !!okSize);
    await p2.waitForTimeout(500);
    await p2.screenshot({ path: "stage18/size-" + name + ".png" });
    await ctx2.close();
  }
} finally {
  await browser.close();
}

console.log(failed ? "STAGE18.1 ACCEPT FAILED " + failed : "ALL STAGE18.1 ACCEPT PASSED");
process.exit(failed ? 1 : 0);
