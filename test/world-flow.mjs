const base = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const stamp = Date.now().toString(36);
const password = "Orbit-" + stamp + "-Key9";
let failed = 0;

function check(name, cond, extra) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name, extra || "");
  } else console.log("PASS", name);
}
function client() {
  const jar = new Map();
  async function call(path, body, options) {
    const headers = { cookie: [...jar].map(([k, v]) => k + "=" + v).join("; ") };
    if (body) headers["content-type"] = "application/json";
    const res = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers,
      body: body ? JSON.stringify(body) : undefined,
      redirect: options && options.redirect
    });
    const list = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
    for (const line of list) {
      const pair = line.split(";")[0];
      const i = pair.indexOf("=");
      if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = { raw: text }; }
    return { status: res.status, data, text, location: res.headers.get("location") || "" };
  }
  return { call };
}
async function register(suffix, nick) {
  const email = "orbit-world-" + stamp + "-" + suffix + "@example.com";
  const person = client();
  const res = await person.call("/api/auth/register", { email, password, nickName: nick });
  if (res.data.ok !== true) throw new Error("register " + suffix + " " + res.status);
  return person;
}
async function main() {
  const anon = await fetch(base + "/api/world");
  const anonBody = await anon.json();
  check("guest state", anon.status === 200 && anonBody.state === "guest" && anonBody.home == null);
  check("catalog", anonBody.placesReady === true && anonBody.places.length === 10 && anonBody.places.some((item) => item.name === "共同住宅") && anonBody.places.some((item) => item.name === "猫咪庭院"));
  check("no fake activity", anonBody.activity == null && !JSON.stringify(anonBody).includes("月光旅人"));

  const home = await fetch(base + "/");
  const homeText = await home.text();
  check("desktop entry", home.status === 200 && homeText.includes('id="lifeGate"') && homeText.includes("两个人的小世界"));
  check("desktop cards gone", !homeText.includes("data-world=") && !homeText.includes("探索七个世界") && !homeText.includes("记忆森林"));

  const mobile = await fetch(base + "/m");
  const mobileText = await mobile.text();
  check("mobile entry", mobile.status === 200 && mobileText.includes('id="lifeGate"') && !mobileText.includes("data-world=") && !mobileText.includes("七个，属于我们的世界"));

  const legacy = await fetch(base + "/world/garden", { redirect: "manual" });
  check("legacy redirect", legacy.status === 302 && (legacy.headers.get("location") || "").endsWith("/world"));
  const future = await fetch(base + "/world/future", { redirect: "manual" });
  check("future redirect", future.status === 302);
  const unknown = await fetch(base + "/world/nope", { redirect: "manual" });
  check("unknown stays", unknown.status !== 302);

  const map = await fetch(base + "/api/world/map");
  const mapBody = await map.json();
  const names = new Set((mapBody.objects || []).filter((item) => item.layer === "interaction").map((item) => item.name));
  const layers = new Set((mapBody.objects || []).map((item) => item.layer));
  check("map payload", map.status === 200 && mapBody.map && mapBody.map.cols === 16 && mapBody.objects.length > 100);
  for (const name of ["共同住宅", "庭院农田", "花园", "石板道路", "池塘", "长椅", "邮箱", "纪念树", "建造工坊", "猫咪活动区域"]) {
    check("place " + name, names.has(name));
  }
  for (const layer of ["terrain", "road", "water", "plant", "building", "furniture", "character", "collision", "interaction", "light", "effect"]) {
    check("layer " + layer, layers.has(layer));
  }
  check("replaceable art", (mapBody.objects || []).some((item) => item.art && item.art.source === "placeholder" && item.art.shape === "house"));
  const typed = new Map((mapBody.objects || []).filter((item) => item.interact && item.interact.type).map((item) => [item.interact.type, item.interact.actions || []]));
  for (const type of ["house", "bench", "mailbox", "tree", "farm", "cat", "lamp", "wall", "workshop"]) {
    check("interact " + type, typed.has(type) && typed.get(type).length > 0);
  }
  const indoors = await fetch(base + "/api/world/map?id=house-1");
  const indoorBody = await indoors.json();
  check("indoor map", indoors.status === 200 && indoorBody.map && indoorBody.map.id === "house-1" && indoorBody.map.cols === 8);
  check("indoor exit", (indoorBody.objects || []).some((item) => item.interact && item.interact.actions && item.interact.actions.includes("leave")));
  const missing = await fetch(base + "/api/world/map?id=missing-map");
  check("missing map", missing.status === 404);
  const engine = await fetch(base + "/world/engine.js");
  // [20.0 adaptation] old page/engine text assertions rewritten to the 3.0 placeholder/offline facts; all business assertions unchanged.
  const engineText = await engine.text();
  check("legacy engine offline", engine.status !== 200);

  const page = await fetch(base + "/world?place=memories");
  const pageText = await page.text();
  // [20.1 adaptation] /world 已由 3D 游戏页接管（20.0 占位页断言改写为游戏入口断言）；其余业务断言逐字未动。
  check("world page is 3.0 game entry", page.status === 200 && pageText.includes("ORBIT 3.0") && pageText.includes('id="enterBtn"') && pageText.includes("/world/engine3d.js") && pageText.includes("未开放"));
  const gameBundle = await fetch(base + "/world/engine3d.js");
  check("engine3d bundle served", gameBundle.status === 200 && (await gameBundle.text()).length > 100000);
  const inspectPage = await fetch(base + "/world/inspect");
  check("inspect page served", inspectPage.status === 200 && (await inspectPage.text()).includes("GLB 模型检验工具"));

  const solo = await register("solo", "独行");
  const soloView = await solo.call("/api/world");
  check("solo gate", soloView.data.state === "solo" && soloView.data.home == null);

  const a = await register("a", "星一");
  const b = await register("b", "星二");
  const code = (await a.call("/api/couple/invites", {})).data.invite.code;
  check("bind", (await b.call("/api/couple/accept", { code })).data.ok === true);
  const named = await a.call("/api/couple/settings", { name: "屋前", anniversary: "2020-01-01" });
  check("settings saved", named.data.ok === true);
  const view = await b.call("/api/world");
  check("shared home", view.data.state === "bound" && view.data.home.name === "屋前" && view.data.home.me.nickName === "星二" && view.data.home.partner.nickName === "星一");
  check("real days", view.data.home.days > 2000 && view.data.home.daysLabel === "相爱天数" && view.data.home.daysSource === "anniversary");
  check("real activity", view.data.activity && view.data.activity.text === "更新了空间设置");
  check("no secrets", !JSON.stringify(view.data).includes("@example.com") && !JSON.stringify(view.data).includes(code));

  const c = await register("c", "星三");
  const d = await register("d", "星四");
  const code2 = (await c.call("/api/couple/invites", {})).data.invite.code;
  check("second bind", (await d.call("/api/couple/accept", { code: code2 })).data.ok === true);
  await d.call("/api/couple/settings", { name: "另一间" });
  const isolated = await a.call("/api/world");
  const other = await c.call("/api/world");
  check("isolated", isolated.data.home.name === "屋前" && other.data.home.name === "另一间");

  if (failed) {
    console.error("PROBLEMS", failed);
    process.exitCode = 1;
  } else console.log("ALL WORLD FLOW PASSED");
}
main().catch((error) => {
  console.error("FAIL setup", error && error.message);
  process.exitCode = 1;
});
