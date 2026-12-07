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
  return { call };
}
async function register(suffix, nick) {
  const person = client();
  const res = await person.call("/api/auth/register", {
    email: "orbit-pet-" + stamp + "-" + suffix + "@example.com",
    password,
    nickName: nick
  });
  if (!res.data.ok) throw new Error("register " + suffix + " " + res.status);
  return person;
}
function photos(data) {
  return (data.memories || []).filter((item) => item.kind === "photo").length;
}

async function main() {
  const guest = await fetch(base + "/api/world/pet");
  check("guest refused", guest.status === 401);
  const solo = await register("solo", "独行");
  const soloView = await solo.call("/api/world/pet");
  check("unbound refused", soloView.status === 403 && soloView.data.code === "NOT_MEMBER");

  const page = await fetch(base + "/world").then((res) => res.text());
  // [20.0 adaptation] old page/engine text assertions rewritten to the 3.0 placeholder/offline facts; all business assertions unchanged.
  const engineRes = await fetch(base + "/world/engine.js");
  const atlas = await fetch(base + "/world/pet-atlas.png");
  const bytes = new Uint8Array(await atlas.arrayBuffer());
  // [20.1 adaptation] /world 已由 3D 游戏页接管，占位页断言改写为游戏入口断言；其余业务断言逐字未动。
  check("world page is 3.0 game entry", page.includes("ORBIT 3.0") && page.includes('id="enterBtn"') && page.includes("/world/engine3d.js"));
  check("legacy engine offline", engineRes.status !== 200);
  check("atlas is a picture", atlas.status === 200 && (atlas.headers.get("content-type") || "").includes("image/png") && bytes.length > 10000 && bytes[0] === 137 && bytes[1] === 80);

  const a = await register("a", "甲");
  const b = await register("b", "乙");
  const invite = await a.call("/api/couple/invites", {});
  if (!(await b.call("/api/couple/accept", { code: invite.data.invite.code })).data.ok) throw new Error("bind");

  const first = await a.call("/api/world/pet");
  const second = await a.call("/api/world/pet");
  const raw = JSON.stringify(first.data);
  check("shared cat starts gently", first.status === 200 && first.data.name === "蓝铃" && first.data.bond === 0 && first.data.days === 0 && first.data.stage && (first.data.actions || []).some((item) => item.label === "抚摸") && first.data.note.includes("不需要按时喂") && !raw.includes("followId") && !raw.includes("heldBy") && !raw.includes("dead"));
  check("refresh does not grant", second.data.bond === 0 && second.data.revision === first.data.revision && (second.data.memories || []).length === (first.data.memories || []).length);
  check("frames are addressed", first.data.sprite && first.data.sprite.clips["idle-s"].join() === "0,1,2,3" && first.data.sprite.clips["idle-e"].join() === "4,5,6,7" && Object.values(first.data.sprite.clips).reduce((sum, clip) => sum + clip.length, 0) === 100);

  const forged = await a.call("/api/world/pet", { op: "pet", revision: first.data.revision, bond: 40, coupleId: "other" });
  const afterForged = await a.call("/api/world/pet");
  check("forged bond is refused", forged.status === 400 && forged.data.code === "UNTRUSTED" && afterForged.data.bond === 0);

  const [one, two] = await Promise.all([
    a.call("/api/world/pet", { op: "pet", revision: first.data.revision }),
    b.call("/api/world/pet", { op: "pet", revision: first.data.revision })
  ]);
  const statuses = [one.status, two.status].sort();
  const winner = one.status === 200 ? one : two;
  const settled = await a.call("/api/world/pet");
  check("one stroke is shared", statuses[0] === 200 && statuses[1] === 409 && winner.data.bond === 1 && settled.data.bond === 1);

  const cooled = await a.call("/api/world/pet", { op: "pet", revision: settled.data.revision });
  const cooledView = await b.call("/api/world/pet");
  check("second stroke stays", cooled.status === 200 && cooled.data.unchanged === true && cooled.data.bond === 1 && cooledView.data.bond === 1);

  const named = await a.call("/api/world/pet", { op: "rename", revision: cooled.data.revision, name: "团子" });
  const namedPartner = await b.call("/api/world/pet");
  const space = await b.call("/api/couple/me");
  check("name is shared", named.status === 200 && named.data.name === "团子" && namedPartner.data.name === "团子" && space.data.space.catName === "团子");

  const shot = await a.call("/api/world/pet", { op: "photo", revision: named.data.revision });
  const shotAgain = await b.call("/api/world/pet", { op: "photo", revision: shot.data.revision });
  const events = await a.call("/api/couple/events");
  const petEvents = (events.data.events || []).filter((item) => item.kind === "pet" && String(item.detail || "").includes("合影"));
  check("photo is recorded once", shot.status === 200 && photos(shot.data) === 1 && shot.data.bond === 2 && shotAgain.data.unchanged === true && photos(shotAgain.data) === 1 && petEvents.length === 1);

  const held = await a.call("/api/world/pet", { op: "hold", revision: shotAgain.data.revision });
  const seen = await b.call("/api/world/pet");
  const busy = await b.call("/api/world/pet", { op: "hold", revision: seen.data.revision });
  check("holding is exclusive", held.status === 200 && held.data.holder === "self" && seen.data.holder === "partner" && busy.status === 400 && busy.data.code === "BUSY" && seen.data.bond === 2);

  const dropped = await a.call("/api/world/pet", { op: "drop", revision: held.data.revision });
  const called = await a.call("/api/world/pet", { op: "call", revision: dropped.data.revision });
  const followed = await b.call("/api/world/pet");
  check("calling is shared", called.status === 200 && called.data.follow === "self" && followed.data.follow === "partner" && followed.data.bond === 2);

  const c = await register("c", "丙");
  const d = await register("d", "丁");
  if (!(await d.call("/api/couple/accept", { code: (await c.call("/api/couple/invites", {})).data.invite.code })).data.ok) throw new Error("bind");
  const other = await c.call("/api/world/pet");
  const leaked = (other.data.memories || []).some((item) => String(item.title || "").includes("团子") || String(item.title || "").includes("合影"));
  check("other couple starts clean", other.data.bond === 0 && other.data.name === "蓝铃" && photos(other.data) === 0 && !leaked);

  if (failed) {
    console.error("PROBLEMS", failed);
    process.exitCode = 1;
  } else console.log("ALL PET FLOW PASSED");
}
main().catch((error) => {
  console.error("FAIL setup", error && error.message);
  process.exitCode = 1;
});
