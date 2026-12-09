const base = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const stamp = Date.now().toString(36);
const password = "Orbit-" + stamp + "-Key9";
let failed = 0;
const names = ["牵手", "拥抱", "挥手", "跟随", "共同坐下", "双人合影", "赠送礼物", "共同看日落", "双人野餐", "共同种树", "共同钓鱼", "共同烹饪"];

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
  return { call };
}
async function register(suffix, nick) {
  const person = client();
  const res = await person.call("/api/auth/register", {
    email: "orbit-coop-" + stamp + "-" + suffix + "@example.com",
    password,
    nickName: nick
  });
  if (!res.data.ok) throw new Error("register " + suffix + " " + res.status);
  return { person, id: res.data.user.id };
}
function coopCount(data) {
  return (data.events || []).filter((item) => item.kind === "coop").length;
}

async function main() {
  const guest = await fetch(base + "/api/world/coop");
  check("guest refused", guest.status === 401);
  const guestPhoto = await fetch(base + "/api/world/coop/photo?id=missing");
  check("guest photo refused", guestPhoto.status === 401);

  const solo = await register("solo", "独行");
  const soloView = await solo.person.call("/api/world/coop");
  check("unbound refused", soloView.status === 403 && soloView.data.code === "NOT_MEMBER");

  const page = await fetch(base + "/world").then((res) => res.text());
  // [20.0 adaptation] old page/engine text assertions rewritten to the 3.0 placeholder/offline facts; all business assertions unchanged.
  const engineRes = await fetch(base + "/world/engine.js");
  // [20.1 adaptation] /world 已由 3D 游戏页接管，占位页断言改写为游戏入口断言；其余业务断言逐字未动。
  check("world page is 3.0 game entry", page.includes("ORBIT 3.0") && page.includes('id="enterBtn"') && page.includes("/world/engine3d.js"));
  check("legacy engine offline", engineRes.status !== 200);

  const a = await register("a", "甲");
  const b = await register("b", "乙");
  const invite = await a.person.call("/api/couple/invites", {});
  if (!(await b.person.call("/api/couple/accept", { code: invite.data.invite.code })).data.ok) throw new Error("bind");
  const c = await register("c", "丙");
  const d = await register("d", "丁");
  const otherInvite = await c.person.call("/api/couple/invites", {});
  if (!(await d.person.call("/api/couple/accept", { code: otherInvite.data.invite.code })).data.ok) throw new Error("bind other");

  const first = await a.person.call("/api/world/coop");
  const second = await a.person.call("/api/world/coop");
  const listed = new Set((first.data.actions || []).map((item) => item.name));
  check("catalog lists every action", first.status === 200 && names.every((name) => listed.has(name)));
  check("two reads do not start a session", !first.data.session && !second.data.session && second.data.revision === first.data.revision);
  check("response hides account ids", !first.text.includes(a.id) && !first.text.includes(b.id) && !first.text.includes("@"));
  const laterRow = (first.data.actions || []).find((item) => item.id === "fish");
  check("later rows stay closed", laterRow && laterRow.enabled === false && String(laterRow.reason || laterRow.summary || "").includes("还没有开放"));

  const before = await a.person.call("/api/couple/events");
  const beforeCount = coopCount(before.data);
  for (const id of ["hug", "hold", "sit", "photo", "sunset", "picnic", "tree"]) {
    const res = await a.person.call("/api/world/coop", { op: "invite", actionId: id, revision: first.data.revision });
    check(id + " offline", res.status === 400 && res.data.code === "OFFLINE");
  }
  const farm = await a.person.call("/api/world/farm");
  const woodBefore = ((farm.data.resources || []).find((item) => item.id === "wood") || {}).count;
  const gift = await a.person.call("/api/world/coop", { op: "invite", actionId: "gift", giftId: "gift-wood", revision: first.data.revision });
  const farmAfter = await a.person.call("/api/world/farm");
  const woodAfter = ((farmAfter.data.resources || []).find((item) => item.id === "wood") || {}).count;
  check("gift offline does not spend", gift.status === 400 && gift.data.code === "OFFLINE" && woodBefore === 6 && woodAfter === 6);
  for (const id of ["fish", "cook"]) {
    const res = await a.person.call("/api/world/coop", { op: "invite", actionId: id, revision: first.data.revision });
    check(id + " later", res.status === 400 && res.data.code === "LATER");
  }
  const forged = await a.person.call("/api/world/coop", { op: "invite", actionId: "hug", revision: first.data.revision, coupleId: "other", bond: 3, online: true });
  check("forged fields refused", forged.status === 400 && forged.data.code === "UNTRUSTED");
  const wave = await a.person.call("/api/world/coop", { op: "wave", revision: first.data.revision });
  check("wave does not puppet", wave.status === 200 && wave.data.pose === "wave" && !wave.data.session && String(wave.data.message || "").includes("只有你这一边") && !String(wave.data.message || "").includes("对方挥"));
  const quiet = await a.person.call("/api/world/coop");
  const after = await a.person.call("/api/couple/events");
  check("nothing was recorded as done", !quiet.data.session && quiet.data.revision === first.data.revision && coopCount(after.data) === beforeCount);
  const other = await c.person.call("/api/world/coop");
  check("other couple stays separate", !other.data.session && other.data.revision === 0);
  const tiny = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGf/9k=";
  const saved = await a.person.call("/api/world/coop", { op: "save", revision: quiet.data.revision, image: tiny });
  check("photo cannot be saved alone", saved.status === 400 && !saved.data.ok);

  if (failed) {
    console.error(failed + " failed");
    process.exit(1);
  }
  console.log("ALL COOP FLOW PASSED");
}

main().catch((error) => {
  console.error("FAIL", error && error.message ? error.message : error);
  process.exit(1);
});
