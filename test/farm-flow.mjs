import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { tmpdir, homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const base = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const root = fileURLToPath(new URL("..", import.meta.url));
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
    // 网络层重试：d1() 这类阻塞式本地 CLI 调用会占住事件循环数秒，
    // 服务端的 keep-alive 连接可能在此期间被回收，下一次 fetch 会拿到
    // ECONNRESET。GET 可安全重试；带 body 的 POST 只在连接根本没建起来
    // （ECONNREFUSED）时重试，避免重复写入。
    for (let attempt = 0; ; attempt += 1) {
      try {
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
      } catch (error) {
        const code = error && error.cause && error.cause.code;
        const safe = body ? code === "ECONNREFUSED" : true;
        if (attempt >= 3 || !safe || !code) throw error;
        await new Promise((resolve) => setTimeout(resolve, 250 * (attempt + 1)));
      }
    }
  }
  return { call };
}
function count(data, id) {
  if (id === "dust") return data.currency ? data.currency.count : data.dust;
  const row = (data.resources || []).find((item) => item.id === id);
  return row ? row.count : 0;
}
async function register(suffix, nick) {
  const person = client();
  const res = await person.call("/api/auth/register", {
    email: "orbit-farm-" + stamp + "-" + suffix + "@example.com",
    password,
    nickName: nick
  });
  if (!res.data.ok) throw new Error("register " + suffix + " " + res.status);
  return person;
}
// 第 18.2.1 阶段：d1() 跨平台化（原写死 Windows 路径 + npx wrangler@4）。
// wrangler 解析顺序：ORBIT_WRANGLER 环境变量 → 工作区工具副本 → PATH 上
// 的 wrangler → npx 兜底；状态目录：ORBIT_STATE_DIR → win32 沿用
// C:\\Temp\\orbit-state，其它平台 /tmp/orbit-state（与本地 dev 服务一致）。
// 注意：ORBIT_STATE_DIR 必须指向「被测服务正在用的那个」状态目录，
// 否则 d1() 改的是另一份库，模拟成熟不会生效。
// 只改测试基建，断言一字未动。
function resolveWrangler() {
  const fromEnv = process.env.ORBIT_WRANGLER;
  if (fromEnv) return { cmd: fromEnv, prefix: [] };
  const local = join(homedir(), "workspace", "tools", "wrangler4", "node_modules", ".bin", "wrangler");
  if (existsSync(local)) return { cmd: local, prefix: [] };
  const probe = spawnSync("wrangler", ["--version"], { encoding: "utf8" });
  if (!probe.error && probe.status === 0) return { cmd: "wrangler", prefix: [] };
  return { cmd: "npx", prefix: ["--yes", "wrangler@4"] };
}
function d1(sql) {
  const file = join(tmpdir(), "orbit-farm-ripe-" + process.pid + ".sql");
  writeFileSync(file, sql, "utf8");
  const stateDir = process.env.ORBIT_STATE_DIR || (process.platform === "win32" ? "C:\\Temp\\orbit-state" : "/tmp/orbit-state");
  const { cmd, prefix } = resolveWrangler();
  const result = spawnSync(
    cmd,
    [...prefix, "d1", "execute", "waimai-db", "--local", "--persist-to", stateDir, "--file", file],
    { cwd: root, encoding: "utf8", shell: process.platform === "win32" }
  );
  if (result.status !== 0) throw new Error((result.stderr || result.stdout || "d1").slice(0, 600));
}

async function main() {
  const guest = await fetch(base + "/api/world/farm");
  check("guest refused", guest.status === 401);
  const solo = await register("solo", "独行");
  const soloView = await solo.call("/api/world/farm");
  check("unbound refused", soloView.status === 403 && soloView.data.code === "NOT_MEMBER");

  const page = await fetch(base + "/world").then((res) => res.text());
  const engine = await fetch(base + "/world/engine.js").then((res) => res.text());
  check("durations stay in config", !page.includes("900000") && !engine.includes("900000") && !engine.includes("seed-lettuce"));

  const a = await register("a", "甲");
  const b = await register("b", "乙");
  const invite = await a.call("/api/couple/invites", {});
  if (!(await b.call("/api/couple/accept", { code: invite.data.invite.code })).data.ok) throw new Error("bind");
  const first = await a.call("/api/world/farm");
  const wood = (first.data.resources || []).find((item) => item.id === "wood");
  const seed = (first.data.resources || []).find((item) => item.id === "seed-lettuce");
  const treeSeed = (first.data.resources || []).find((item) => item.id === "seed-tree");
  check("config names", first.status === 200 && wood && wood.name === "木材" && wood.kind === "wood" && wood.count === 6 && seed && seed.name === "生菜种子" && seed.count === 2);
  check("shared currency", first.data.currency && first.data.currency.name === "星尘" && first.data.currency.count === 60 && treeSeed && treeSeed.price > 0);
  check("plots and recipes come from config", (first.data.plots || []).some((item) => item.name === "第一块菜地" && item.tilled) && (first.data.recipes || []).some((item) => item.name === "木椅" && item.summary.includes("建造材料")) && (first.data.note || "").includes("不会枯萎"));
  const again = await a.call("/api/world/farm");
  check("refresh does not mint resources", again.data.revision === first.data.revision && count(again.data, "wood") === 6 && count(again.data, "seed-lettuce") === 2 && count(again.data, "dust") === 60);

  const planted = await a.call("/api/world/farm", { op: "plant", revision: first.data.revision, plotId: "plot1", cropId: "lettuce" });
  check("plant spends one seed", planted.status === 200 && count(planted.data, "seed-lettuce") === 1 && planted.data.plots.find((item) => item.id === "plot1").cropId === "lettuce");
  const plantedAgain = await b.call("/api/world/farm");
  check("partner sees the same seed count", count(plantedAgain.data, "seed-lettuce") === 1 && plantedAgain.data.revision === planted.data.revision);
  const rev = planted.data.revision;
  const early = await a.call("/api/world/farm", { op: "harvest", revision: rev, plotId: "plot1" });
  check("early harvest refused", early.status === 400 && early.data.code === "EARLY");
  const forged = await a.call("/api/world/farm", { op: "harvest", revision: rev, plotId: "plot1", plantedAt: 1, qty: 9, coupleId: "other" });
  check("forged time refused", forged.status === 400 && forged.data.code === "UNTRUSTED");
  const [left, right] = await Promise.all([
    a.call("/api/world/farm", { op: "harvest", revision: rev, plotId: "plot1" }),
    b.call("/api/world/farm", { op: "harvest", revision: rev, plotId: "plot1" })
  ]);
  check("unripe race grants nothing", left.status === 400 && right.status === 400 && left.data.code === "EARLY" && right.data.code === "EARLY");
  const held = await a.call("/api/world/farm");
  check("counts stay after the refused harvests", held.data.revision === rev && count(held.data, "crop-lettuce") === 0 && count(held.data, "seed-lettuce") === 1);

  d1("UPDATE couple_builds SET farm_json = json_set(farm_json, '$.plots.plot1.plantedAt', 1) WHERE couple_id IN (SELECT m.couple_id FROM couple_members m JOIN users u ON u.id = m.user_id WHERE u.email = 'orbit-farm-" + stamp + "-a@example.com' AND m.status = 'active');");
  const ripe = await a.call("/api/world/farm");
  const plot = (ripe.data.plots || []).find((item) => item.id === "plot1");
  check("server time makes it ready", ripe.status === 200 && plot && plot.ready === true && plot.remainingMs === 0);
  const ripeRev = ripe.data.revision;
  const [one, two] = await Promise.all([
    a.call("/api/world/farm", { op: "harvest", revision: ripeRev, plotId: "plot1" }),
    b.call("/api/world/farm", { op: "harvest", revision: ripeRev, plotId: "plot1" })
  ]);
  const won = [one, two].filter((item) => item.status === 200);
  const lost = [one, two].filter((item) => item.status === 409);
  check("one harvest wins", won.length === 1 && lost.length === 1 && lost[0].data.code === "CONFLICT");
  const yieldCount = count(won[0].data, "crop-lettuce");
  const after = await b.call("/api/world/farm");
  const third = await a.call("/api/world/farm", { op: "harvest", revision: after.data.revision, plotId: "plot1" });
  check("yield is granted once", yieldCount > 0 && count(after.data, "crop-lettuce") === yieldCount && third.status === 400 && (after.data.memories || []).length === 1);
  const logged = (after.data.log || []).some((item) => item.kind === "gain" && item.resourceId === "crop-lettuce" && item.amount === yieldCount);
  check("gain is recorded", logged && (after.data.memories[0].title || "").includes("生菜"));

  const dustBefore = count(after.data, "dust");
  const price = treeSeed.price;
  const buyRev = after.data.revision;
  const [buyA, buyB] = await Promise.all([
    a.call("/api/world/farm", { op: "buy", revision: buyRev, resourceId: "seed-tree" }),
    b.call("/api/world/farm", { op: "buy", revision: buyRev, resourceId: "seed-tree" })
  ]);
  const buyWon = [buyA, buyB].filter((item) => item.status === 200);
  const buyLost = [buyA, buyB].filter((item) => item.status === 409);
  const bought = await a.call("/api/world/farm");
  check("one purchase wins", buyWon.length === 1 && buyLost.length === 1 && count(bought.data, "dust") === dustBefore - price && count(bought.data, "seed-tree") === 1);

  const flower = await a.call("/api/world/farm", { op: "plant", revision: bought.data.revision, plotId: "plot2", cropId: "moonflower" });
  const watered = await a.call("/api/world/farm", { op: "water", revision: flower.data.revision, plotId: "plot2" });
  const wateredAgain = await b.call("/api/world/farm", { op: "water", revision: watered.data.revision, plotId: "plot2" });
  check("water once", flower.status === 200 && watered.status === 200 && watered.data.plots.find((item) => item.id === "plot2").watered === true && wateredAgain.status === 200 && wateredAgain.data.revision === watered.data.revision);

  const woodBefore = count(wateredAgain.data, "wood");
  const opened = await a.call("/api/world/farm", { op: "reclaim", revision: wateredAgain.data.revision, plotId: "plot3" });
  const openedAgain = await a.call("/api/world/farm", { op: "reclaim", revision: opened.data.revision, plotId: "plot3" });
  check("reclaim spends wood once", opened.status === 200 && count(opened.data, "wood") === woodBefore - 1 && openedAgain.status === 200 && openedAgain.data.revision === opened.data.revision && count(openedAgain.data, "wood") === woodBefore - 1);

  const plank = await a.call("/api/world/farm", { op: "craft", revision: opened.data.revision, recipeId: "plank" });
  const plank2 = await a.call("/api/world/farm", { op: "craft", revision: plank.data.revision, recipeId: "plank" });
  const chair = await a.call("/api/world/farm", { op: "craft", revision: plank2.data.revision, recipeId: "craft-chair" });
  check("workbench fills the warehouse", plank.status === 200 && plank2.status === 200 && chair.status === 200 && chair.data.stock["chair-wood"] === 1 && count(chair.data, "material") === 0);
  const dust = count(chair.data, "dust");
  const placed = await a.call("/api/world/build", { op: "place", revision: chair.data.revision, itemId: "chair-wood", mapId: "yard-1", x: 5, y: 8, rot: 0 });
  const settled = await a.call("/api/world/farm");
  check("warehouse chair does not spend dust or crops", placed.status === 200 && placed.data.dust === dust && placed.data.stock["chair-wood"] == null && count(settled.data, "crop-lettuce") === yieldCount && settled.data.revision === placed.data.revision);

  const gatherWood = count(settled.data, "wood");
  const gatherStone = count(settled.data, "stone");
  const gathered = await a.call("/api/world/farm", { op: "gather", revision: settled.data.revision });
  const gatheredAgain = await b.call("/api/world/farm", { op: "gather", revision: gathered.data.revision });
  check("gather does not stack", gathered.status === 200 && count(gathered.data, "wood") === gatherWood + 1 && count(gathered.data, "stone") === gatherStone + 1 && gatheredAgain.status === 200 && gatheredAgain.data.revision === gathered.data.revision && count(gatheredAgain.data, "wood") === gatherWood + 1);
  const refreshed = await a.call("/api/world/farm");
  check("another refresh stays still", refreshed.data.revision === gathered.data.revision && count(refreshed.data, "wood") === gatherWood + 1 && count(refreshed.data, "crop-lettuce") === yieldCount);

  const c = await register("c", "丙");
  const d = await register("d", "丁");
  if (!(await d.call("/api/couple/accept", { code: (await c.call("/api/couple/invites", {})).data.invite.code })).data.ok) throw new Error("bind");
  const other = await c.call("/api/world/farm");
  const otherBuild = await c.call("/api/world/build");
  check("other couple starts clean", count(other.data, "wood") === 6 && count(other.data, "crop-lettuce") === 0 && count(other.data, "dust") === 60 && otherBuild.data.placed.length === 0 && (other.data.memories || []).length === 0);

  if (failed) {
    console.error("PROBLEMS", failed);
    process.exitCode = 1;
  } else console.log("ALL FARM FLOW PASSED");
}
main().catch((error) => {
  console.error("FAIL setup", error && error.message);
  if (process.env.ORBIT_FLOW_DEBUG) { console.error(error && error.stack); console.error("CAUSE", error && error.cause); }
  process.exitCode = 1;
});
