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
  const res = await person.call("/api/auth/register", { email: "orbit-build-" + stamp + "-" + suffix + "@example.com", password, nickName: nick });
  if (!res.data.ok) throw new Error("register " + suffix + " " + res.status);
  return person;
}
function place(revision, itemId, x, y, rot) {
  return { op: "place", revision, itemId, mapId: "yard-1", x, y, rot: rot || 0 };
}

async function main() {
  const guest = await fetch(base + "/api/world/build");
  check("guest refused", guest.status === 401);
  const solo = await register("solo", "独行");
  const soloView = await solo.call("/api/world/build");
  check("unbound refused", soloView.status === 403 && soloView.data.code === "NOT_MEMBER");

  const a = await register("a", "甲");
  const b = await register("b", "乙");
  const invite = await a.call("/api/couple/invites", {});
  const accepted = await b.call("/api/couple/accept", { code: invite.data.invite.code });
  if (!accepted.data.ok) throw new Error("bind");
  const first = await a.call("/api/world/build");
  check("shared catalog", first.status === 200 && first.data.dust === 60 && first.data.catalog.length >= 12 && first.data.stages.length === 4);
  check("starter stage", first.data.stageName === "初始小屋" && first.data.stages.some((item) => item.name === "专属庄园" && item.status === "planned"));

  const blocked = await a.call("/api/world/build", place(first.data.revision, "road-stone", 2, 2, 0));
  check("house blocks placement", blocked.status === 400 && blocked.data.code === "BLOCKED");
  const indoors = await a.call("/api/world/build", Object.assign(place(first.data.revision, "bed-soft", 3, 2, 0), { mapId: "yard-1" }));
  check("bed cannot sit in the yard", indoors.status === 400 && indoors.data.code === "BLOCKED");
  const forged = await a.call("/api/world/build", Object.assign(place(first.data.revision, "road-stone", 4, 8, 0), { cost: 0, coupleId: "other" }));
  check("forged balance refused", forged.status === 400 && forged.data.code === "UNTRUSTED");

  const rev = first.data.revision;
  const [one, two] = await Promise.all([
    a.call("/api/world/build", place(rev, "road-stone", 4, 8, 0)),
    b.call("/api/world/build", place(rev, "fence-wood", 8, 8, 0))
  ]);
  const ok = [one, two].filter((item) => item.status === 200);
  const lost = [one, two].filter((item) => item.status === 409);
  check("one edit wins", ok.length === 1 && lost.length === 1 && lost[0].data.code === "CONFLICT");
  const saved = await b.call("/api/world/build");
  const winnerCost = ok[0].data.placed[0].itemId === "fence-wood" ? 6 : 4;
  check("dust charged once", saved.data.dust === 60 - winnerCost && saved.data.placed.length === 1 && saved.data.revision === 1);
  const other = await register("c", "丙");
  const otherMate = await register("d", "丁");
  const code = (await other.call("/api/couple/invites", {})).data.invite.code;
  if (!(await otherMate.call("/api/couple/accept", { code })).data.ok) throw new Error("bind 2");
  const isolated = await other.call("/api/world/build");
  check("other home is empty", isolated.data.placed.length === 0 && isolated.data.dust === 60 && !JSON.stringify(isolated.data.placed).includes(saved.data.placed[0].id));

  const recycled = await a.call("/api/world/build", { op: "recycle", revision: saved.data.revision, placedId: saved.data.placed[0].id });
  check("recycle keeps dust", recycled.status === 200 && recycled.data.dust === saved.data.dust && recycled.data.placed.length === 0 && recycled.data.stock[saved.data.placed[0].itemId] === 1);
  const again = await a.call("/api/world/build", place(recycled.data.revision, saved.data.placed[0].itemId, 5, 8, 0));
  check("warehouse place is free", again.status === 200 && again.data.dust === recycled.data.dust && again.data.placed.length === 1);
  const missing = await a.call("/api/world/build", { op: "recycle", revision: again.data.revision, placedId: "missing" });
  check("missing item is not refunded", missing.status === 400 && missing.data.code === "MISSING" && again.data.dust === (await a.call("/api/world/build")).data.dust);

  const turned = await a.call("/api/world/build", { op: "move", revision: again.data.revision, placedId: again.data.placed[0].id, mapId: "yard-1", x: 6, y: 8, rot: 90 });
  check("move rotates without a new charge", turned.status === 200 && turned.data.dust === again.data.dust && turned.data.placed[0].rot === 90 && turned.data.placed[0].x === 6);
  const floor = await a.call("/api/world/build", { op: "surface", revision: turned.data.revision, surfaceId: "floor-brick" });
  check("floor persists in the response", floor.status === 200 && floor.data.floorId === "floor-brick" && floor.data.dust === turned.data.dust - 10);
  const reread = await b.call("/api/world/build");
  check("partner reads the same layout", reread.data.revision === floor.data.revision && reread.data.floorId === "floor-brick" && reread.data.placed[0].id === floor.data.placed[0].id);
  const bed = await a.call("/api/world/build", { op: "place", revision: reread.data.revision, itemId: "bed-soft", mapId: "house-1", x: 2, y: 2, rot: 0 });
  check("bed fits indoors", bed.status === 200 && bed.data.placed.some((item) => item.itemId === "bed-soft" && item.mapId === "house-1"));
  const wall = await a.call("/api/world/build", { op: "surface", revision: bed.data.revision, surfaceId: "wall-warm" });
  check("wallpaper is saved", wall.status === 200 && wall.data.wallId === "wall-warm" && wall.data.dust === bed.data.dust - 10);
  const expand = await a.call("/api/world/build", { op: "expand", revision: wall.data.revision });
  check("next estate is not free", expand.status === 400 && expand.data.code === "NEED_DUST" && (await a.call("/api/world/build")).data.stage === 0);

  if (failed) {
    console.error("PROBLEMS", failed);
    process.exitCode = 1;
  } else console.log("ALL BUILD FLOW PASSED");
}
main().catch((error) => {
  console.error("FAIL setup", error && error.message);
  process.exitCode = 1;
});
