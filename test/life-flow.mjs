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
function dayKey(now) {
  const shifted = new Date(now + 8 * 3600 * 1000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return y + "-" + m + "-" + d;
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
    const type = res.headers.get("content-type") || "";
    if (type.startsWith("image/")) {
      const bytes = new Uint8Array(await res.arrayBuffer());
      return { status: res.status, data: {}, text: "", bytes };
    }
    const text = await res.text();
    let data = {};
    try { data = text ? JSON.parse(text) : {}; } catch { data = {}; }
    return { status: res.status, data, text, bytes: null };
  }
  return { call };
}
async function register(suffix, nick) {
  const person = client();
  const res = await person.call("/api/auth/register", {
    email: "orbit-life-" + stamp + "-" + suffix + "@example.com",
    password,
    nickName: nick
  });
  if (!res.data.ok) throw new Error("register " + suffix + " " + res.status);
  return { person, id: res.data.user.id };
}
function itemBy(data, text) {
  return (data.items || []).find((item) => item.title === text || item.body === text);
}

async function main() {
  const guest = await fetch(base + "/api/world/life");
  const guestBody = await guest.json();
  check("guest refused", guest.status === 401 && guestBody.code === "AUTH");
  const solo = await register("solo", "独行");
  const soloView = await solo.person.call("/api/world/life");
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

  const first = await a.person.call("/api/world/life");
  const names = new Set((first.data.places || []).map((item) => item.name));
  const kindNames = new Set((first.data.kinds || []).map((item) => item.name));
  check("five places", first.status === 200 && ["回忆小屋", "秘密邮局", "纪念公园", "愿望树", "生活广场"].every((name) => names.has(name)));
  check("open kinds", ["日记", "情书", "每日打卡", "愿望", "约会", "节日活动"].every((name) => kindNames.has(name)));
  check("festival does not restyle the map", ((first.data.kinds || []).find((item) => item.id === "festival") || {}).summary.includes("不会自动改变地图"));
  check("response hides account ids", !first.text.includes(a.id) && !first.text.includes(b.id) && !first.text.includes("@"));

  const [left, right] = await Promise.all([
    a.person.call("/api/world/life", { op: "checkin", revision: first.data.revision }),
    a.person.call("/api/world/life", { op: "checkin", revision: first.data.revision })
  ]);
  const checked = await a.person.call("/api/world/life");
  const checkins = (checked.data.items || []).filter((item) => item.kindId === "checkin");
  check("parallel checkin writes one row", checkins.length === 1 && [left.status, right.status].some((status) => status === 200));
  const again = await a.person.call("/api/world/life", { op: "checkin", revision: checked.data.revision });
  const checkedAgain = await a.person.call("/api/world/life");
  check("second checkin stays the same", again.status === 200 && String(again.data.message || "").includes("已经打过卡") && (checkedAgain.data.items || []).filter((item) => item.kindId === "checkin").length === 1);

  const diary = await a.person.call("/api/world/life", { op: "add", kindId: "diary", title: "今天的院子", body: "同一本日记" + stamp, revision: checkedAgain.data.revision });
  const seen = await b.person.call("/api/world/life");
  const hidden = await c.person.call("/api/world/life");
  check("both people see the diary", diary.status === 200 && seen.text.includes("同一本日记" + stamp));
  check("another couple does not", !hidden.text.includes("同一本日记" + stamp));

  const draftBody = "草稿只留在这边" + stamp;
  const draft = await a.person.call("/api/world/life", { op: "add", kindId: "letter", body: draftBody, publish: false, status: "sent", revision: diary.data.revision });
  const beforeSend = await b.person.call("/api/world/life");
  check("draft is hidden until it is sent", draft.text.includes(draftBody) && !beforeSend.text.includes(draftBody));
  const draftRow = itemBy(draft.data, draftBody);
  const sent = await a.person.call("/api/world/life", { op: "send", id: draftRow && draftRow.id, revision: draft.data.revision });
  const afterSend = await b.person.call("/api/world/life");
  check("sending uses the same letter", sent.status === 200 && afterSend.text.includes(draftBody) && !afterSend.text.includes(a.id) && !afterSend.text.includes("@"));

  const futureBody = "以后才拆" + stamp;
  const future = await a.person.call("/api/world/life", { op: "add", kindId: "letter", body: futureBody, publish: true, deliverAt: Date.now() + 86400000, revision: sent.data.revision });
  const futurePartner = await b.person.call("/api/world/life");
  check("scheduled letter waits", future.text.includes(futureBody) && !futurePartner.text.includes(futureBody) && String(future.data.message || "").includes("没有后台定时投递"));
  const pastBody = "刚刚的信" + stamp;
  const past = await a.person.call("/api/world/life", { op: "add", kindId: "letter", body: pastBody, publish: true, deliverAt: Date.now() - 5000, revision: future.data.revision });
  const pastPartner = await b.person.call("/api/world/life");
  check("a past time is already delivered", pastPartner.text.includes(pastBody));

  const capsuleBody = "胶囊先别打开" + stamp;
  const capsule = await a.person.call("/api/world/life", { op: "add", kindId: "capsule", title: "明年的话", body: capsuleBody, publish: true, deliverAt: Date.now() + 86400000, revision: past.data.revision });
  const capsulePartner = await b.person.call("/api/world/life");
  check("capsule stays with the author", capsule.text.includes(capsuleBody) && !capsulePartner.text.includes(capsuleBody));

  const wish = await a.person.call("/api/world/life", { op: "add", kindId: "wish", title: "想一起旅行", body: "先把愿望记下", revision: capsule.data.revision });
  const wishRow = itemBy(wish.data, "想一起旅行");
  const done = await b.person.call("/api/world/life", { op: "done", id: wishRow && wishRow.id, body: "到了就好", revision: (await b.person.call("/api/world/life")).data.revision });
  const doneRow = itemBy(done.data, "到了就好");
  check("wish keeps the words without a photo", done.status === 200 && String(done.data.message || "").includes("没有附上照片") && doneRow && doneRow.status === "done" && !doneRow.albumId);
  const tiny = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAj/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIQAxAAAAGf/9k=";
  const pictured = await a.person.call("/api/world/life", { op: "add", kindId: "wish", title: "带回一张照片", body: "这次真的有画面", revision: done.data.revision });
  const picturedRow = itemBy(pictured.data, "带回一张照片");
  const saved = await a.person.call("/api/world/life", { op: "done", id: picturedRow && picturedRow.id, body: "照片在相册里", revision: pictured.data.revision, image: tiny });
  const savedRow = (saved.data.items || []).find((item) => item.body === "照片在相册里");
  check("a real picture joins the album", saved.status === 200 && savedRow && savedRow.albumId && !saved.text.includes("/9j/"));
  const photo = await a.person.call("/api/world/coop/photo?id=" + encodeURIComponent(savedRow.albumId));
  const foreign = await c.person.call("/api/world/coop/photo?id=" + encodeURIComponent(savedRow.albumId));
  check("album photo stays in the couple", photo.status === 200 && photo.bytes && photo.bytes[0] === 255 && photo.bytes[1] === 216 && foreign.status === 404);

  const asked = await a.person.call("/api/world/life");
  const answer = await a.person.call("/api/world/life", { op: "answer", promptId: asked.data.todayPrompt.id, body: "想被叫做同路人", revision: asked.data.revision });
  const repeat = await a.person.call("/api/world/life", { op: "answer", promptId: asked.data.todayPrompt.id, body: "再说一次", revision: answer.data.revision });
  const partnerAnswer = await b.person.call("/api/world/life", { op: "answer", promptId: asked.data.todayPrompt.id, body: "我也想这样", revision: (await b.person.call("/api/world/life")).data.revision });
  check("each person answers once", answer.status === 200 && String(repeat.data.message || "").includes("已经答过") && partnerAnswer.status === 200);

  const today = dayKey(Date.now());
  const dated = await a.person.call("/api/world/life", { op: "date", field: "anniversary", value: today, revision: partnerAnswer.data.revision });
  const decorated = await a.person.call("/api/world/life", { op: "decor", on: true, revision: dated.data.revision });
  const world = await a.person.call("/api/world");
  check("anniversary stays on the old space", dated.status === 200 && world.data.home.daysSource === "anniversary" && decorated.data.decor.active === true && decorated.data.decor.armed === true);

  const forged = await a.person.call("/api/world/life", { op: "checkin", revision: decorated.data.revision, coupleId: "other", day: "1999-01-01" });
  check("forged fields refused", forged.status === 400 && forged.data.code === "UNTRUSTED");
  const build = await a.person.call("/api/world/build");
  const expand = await a.person.call("/api/world/build", { op: "expand", revision: build.data.revision });
  const quiet = await a.person.call("/api/world/life");
  check("failed expansion writes no growth", expand.status === 400 && !(quiet.data.items || []).some((item) => item.kindId === "growth"));

  const admin = await a.person.call("/api/orbit-admin/couples");
  const posts = await a.person.call("/api/orbit-admin/posts");
  check("admin cannot read the letter", admin.status === 403 && !admin.text.includes(draftBody) && posts.status === 403 && !posts.text.includes(draftBody) && !posts.text.includes(futureBody));

  if (failed) {
    console.error(failed + " failed");
    process.exit(1);
  }
  console.log("ALL LIFE FLOW PASSED");
}

main().catch((error) => {
  console.error("FAIL", error && error.message || error);
  process.exit(1);
});
