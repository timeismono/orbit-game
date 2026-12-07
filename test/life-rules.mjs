import { adminLifeView, canSee, dayKey, linkExpand, linkTree, linkWish, planLife, todayPrompt } from "../src/life-rules.mjs";

let failed = 0;
function check(name, cond) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name);
  } else console.log("PASS", name);
}
const now = Date.parse("2026-12-07T04:00:00+08:00");
const kinds = [
  { id: "diary", placeId: "memories", scope: "shared", status: "open", needsText: true, needsTitle: true, name: "日记", summary: "" },
  { id: "letter", placeId: "letters", scope: "couple", status: "open", needsText: true, needsTitle: false, name: "情书", summary: "" },
  { id: "wish", placeId: "wish", scope: "shared", status: "open", needsText: true, needsTitle: true, name: "愿望", summary: "" },
  { id: "thing", placeId: "wish", scope: "shared", status: "open", needsText: false, needsTitle: false, name: "小事", summary: "" },
  { id: "capsule", placeId: "wish", scope: "couple", status: "open", needsText: true, needsTitle: true, name: "时间胶囊", summary: "" },
  { id: "moment", placeId: "memories", scope: "shared", status: "system", needsText: false, needsTitle: false, name: "共同瞬间", summary: "还没有开放" },
  { id: "checkin", placeId: "field", scope: "shared", status: "open", needsText: false, needsTitle: false, name: "打卡", summary: "" },
  { id: "answer", placeId: "field", scope: "shared", status: "open", needsText: true, needsTitle: false, name: "问答", summary: "" }
];
const prompts = [
  { id: "thing-1", kindId: "thing", text: "一起看一次日出", sort: 10 },
  { id: "ask-1", kindId: "answer", text: "今天想说什么？", sort: 10 },
  { id: "ask-2", kindId: "answer", text: "下一题", sort: 20 }
];
function ctx(extra) {
  return Object.assign({ actorId: "person-a", revision: 0, kinds, prompts, rows: [], space: { anniversary: "2020-01-01", metOn: "2020-01-02" } }, extra || {});
}

const draft = planLife({ op: "add", kindId: "letter", body: "只有自己看", revision: 0, publish: false, status: "sent" }, ctx(), now);
check("draft stays with the author", draft.ok && draft.insert.status === "draft" && draft.silent === true && draft.notify === false);
check("partner cannot see a draft", canSee(Object.assign({ authorId: "person-a", deliverAt: 0 }, draft.insert), "person-b", now) === false);
check("author can see a draft", canSee(Object.assign({ authorId: "person-a", deliverAt: 0 }, draft.insert), "person-a", now) === true);

const sent = planLife({ op: "add", kindId: "letter", body: "已经寄出的信", revision: 0, publish: true }, ctx(), now);
check("sent letter is visible to both", sent.ok && sent.insert.status === "sent" && sent.notify === true && canSee(Object.assign({ authorId: "person-a", deliverAt: 0 }, sent.insert), "person-b", now) === true);

const later = planLife({ op: "add", kindId: "letter", body: "以后再看", revision: 0, publish: true, deliverAt: now + 86400000 }, ctx(), now);
check("future letter stays hidden", later.ok && later.notify === false && canSee(Object.assign({ authorId: "person-a" }, later.insert), "person-b", now) === false && canSee(Object.assign({ authorId: "person-a" }, later.insert), "person-a", now) === true);
const past = planLife({ op: "add", kindId: "letter", body: "刚刚的信", revision: 0, publish: true, deliverAt: now - 1000 }, ctx(), now);
check("past schedule is already visible", past.ok && past.notify === true && canSee(Object.assign({ authorId: "person-a" }, past.insert), "person-b", now) === true);

const wish = planLife({ op: "add", kindId: "wish", title: "去海边", body: "想一起去", revision: 0 }, ctx(), now);
check("shared wish is visible", wish.ok && wish.insert.scope === "shared" && canSee(Object.assign({ authorId: "person-a", deliverAt: 0 }, wish.insert), "person-b", now) === true);

const forged = planLife({ op: "checkin", revision: 0, coupleId: "other", day: "1999-01-01" }, ctx(), now);
check("forged identity and date are refused", !forged.ok && forged.code === "UNTRUSTED" && !forged.insert);

const first = planLife({ op: "checkin", revision: 3 }, ctx({ revision: 3 }), now);
const second = planLife({ op: "checkin", revision: 4 }, ctx({
  revision: 4,
  rows: [{ id: "row-1", authorId: "person-a", kindId: "checkin", title: dayKey(now), status: "open", scope: "shared", deliverAt: 0 }]
}), now);
check("checkin uses the server day", first.ok && first.insert.title === "2026-12-07" && first.insert.title === dayKey(now));
check("second checkin does not duplicate", second.ok && second.code === "ALREADY" && second.unchanged === true && !second.insert);

const ask = todayPrompt(prompts, now);
const answer = planLife({ op: "answer", promptId: ask.id, body: "想被叫同路人", revision: 0 }, ctx(), now);
const repeat = planLife({ op: "answer", promptId: ask.id, body: "再说一次", revision: 1 }, ctx({
  revision: 1,
  rows: [{ id: "ans-1", authorId: "person-a", kindId: "answer", title: dayKey(now), status: "open", scope: "shared", deliverAt: 0 }]
}), now);
const wrong = planLife({ op: "answer", promptId: "ask-missing", body: "另一题", revision: 0 }, ctx(), now);
const partnerAnswer = planLife({ op: "answer", promptId: ask.id, body: "我也答", revision: 1 }, ctx({
  actorId: "person-b",
  revision: 1,
  rows: [{ id: "ans-1", authorId: "person-a", kindId: "answer", title: dayKey(now), status: "open", scope: "shared", deliverAt: 0 }]
}), now);
check("daily answer follows today's prompt", answer.ok && answer.insert.promptId === ask.id && answer.insert.title === dayKey(now));
check("one answer per person", repeat.code === "ALREADY" && !repeat.insert && partnerAnswer.ok && partnerAnswer.insert);
check("other question is refused", !wrong.ok && wrong.code === "PROMPT");

const secret = "这封信不能进后台";
const admin = adminLifeView([{ body: secret, title: secret }]);
check("admin view has no letter body", admin.items.length === 0 && !JSON.stringify(admin).includes(secret));

const capsule = planLife({ op: "add", kindId: "capsule", title: "明年", body: "先别打开", publish: true, deliverAt: now + 86400000, revision: 0 }, ctx(), now);
check("capsule stays sealed", capsule.ok && capsule.insert.status === "sent" && canSee(Object.assign({ authorId: "person-a" }, capsule.insert), "person-b", now) === false);
const self = canSee({ authorId: "person-a", scope: "self", status: "sent", deliverAt: 0 }, "person-b", now);
check("self scope stays with the author", self === false && canSee({ authorId: "person-a", scope: "self", status: "sent", deliverAt: 0 }, "person-a", now) === true);

const pendingTree = linkTree(false);
const doneTree = linkTree(true);
const emptyWish = linkWish("", true);
const wordsOnly = linkWish("到了", false);
const withPhoto = linkWish("到了", true);
const skipped = linkExpand(false);
const expanded = linkExpand(true);
check("tree and expansion do not invent a photo", pendingTree.wrote === false && pendingTree.photo === false && doneTree.wrote === true && doneTree.photo === false && skipped.wrote === false && expanded.wrote === true && expanded.photo === false);
check("wish photo only exists when one was given", emptyWish.album === false && wordsOnly.album === false && wordsOnly.photo === false && withPhoto.album === true);

const closed = planLife({ op: "add", kindId: "moment", title: "假的", body: "假的", revision: 0 }, ctx(), now);
check("system memory cannot be typed in", !closed.ok && closed.code === "LATER");
const thing = planLife({ op: "add", kindId: "thing", promptId: "thing-1", revision: 0 }, ctx(), now);
check("little thing comes from the list", thing.ok && thing.insert.promptId === "thing-1" && thing.insert.title === "一起看一次日出");

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("ALL LIFE RULES PASSED");
