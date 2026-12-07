const base = process.env.ORBIT_BASE || "http://127.0.0.1:8787";
const stamp = Date.now().toString(36);
const password = "Orbit-" + stamp + "-Key9";
let failed = 0;
const emails = [];

function check(name, cond, extra) {
  if (!cond) {
    failed += 1;
    console.error("FAIL", name, extra || "");
  } else {
    console.log("PASS", name);
  }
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
      const i = pair.indexOf("=");
      if (i > 0) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }
  return { call };
}
async function register(suffix, nick) {
  const email = "orbit-couple-" + stamp + "-" + suffix + "@example.com";
  emails.push(email);
  const person = client();
  const res = await person.call("/api/auth/register", { email, password, nickName: nick });
  if (res.data.ok !== true) throw new Error("register " + suffix + " " + res.status + " " + (res.data.code || ""));
  return person;
}
async function main() {
  const anon = await fetch(base + "/api/couple/me");
  check("anon 401", anon.status === 401);
  const a = await register("a", "星一");
  const b = await register("b", "星二");
  const made = await a.call("/api/couple/invites", {});
  check("invite created", made.data.ok === true && /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/.test(made.data.invite.code));
  const code = made.data.invite.code;
  const seen = await b.call("/api/couple/preview", { code });
  check("preview hides mail", seen.data.ok === true && seen.data.partner.nickName === "星一" && !("email" in seen.data.partner) && !JSON.stringify(seen.data).includes("@"));
  const bound = await b.call("/api/couple/accept", { code });
  check("bind", bound.data.ok === true && bound.data.ceremony === true && bound.data.space && bound.data.space.id);
  const coupleId = bound.data.space.id;
  const aMe = await a.call("/api/couple/me");
  const bMe = await b.call("/api/couple/me");
  check("same space", aMe.data.space && bMe.data.space && aMe.data.space.id === coupleId && bMe.data.space.id === coupleId);
  check("refresh keeps relation", (await a.call("/api/couple/me")).data.space.id === coupleId);
  check("no secrets", !JSON.stringify(aMe.data).includes(emails[0]) && !JSON.stringify(aMe.data).includes("password"));
  const named = await a.call("/api/couple/settings", { name: "轨道一", welcome: "月台见", catName: "米粒", theme: "tide", myNick: "一号" });
  check("settings", named.data.ok === true && named.data.space.name === "轨道一" && named.data.space.me.nickName === "一号");
  check("partner reads same", (await b.call("/api/couple/me")).data.space.name === "轨道一" && (await b.call("/api/couple/me")).data.space.catName === "米粒");
  const c = await register("c", "星三");
  const d = await register("d", "星四");
  const code2 = (await c.call("/api/couple/invites", {})).data.invite.code;
  check("second bind", (await d.call("/api/couple/accept", { code: code2 })).data.ok === true);
  await d.call("/api/couple/settings", { name: "轨道二" });
  const aAfter = await a.call("/api/couple/me");
  const dAfter = await d.call("/api/couple/me");
  check("spaces isolated", aAfter.data.space.name === "轨道一" && dAfter.data.space.name === "轨道二" && aAfter.data.space.id !== dAfter.data.space.id);
  await a.call("/api/couple/settings", { name: "轨道一", coupleId: dAfter.data.space.id });
  check("foreign id ignored", (await d.call("/api/couple/me")).data.space.name === "轨道二");
  const e = await register("e", "星五");
  const f = await register("f", "星六");
  const g = await register("g", "星七");
  const raceCode = (await e.call("/api/couple/invites", {})).data.invite.code;
  const raced = await Promise.all([f.call("/api/couple/accept", { code: raceCode }), g.call("/api/couple/accept", { code: raceCode })]);
  const winners = raced.filter((item) => item.data.ok === true);
  check("one concurrent bind", winners.length === 1, raced.map((item) => item.status + ":" + (item.data.code || "ok")).join(" "));
  const loser = raced[0].data.ok ? g : f;
  check("loser not member", (await loser.call("/api/couple/settings", { name: "越权" })).data.code === "NOT_MEMBER");
  check("bound again", (await (raced[0].data.ok ? f : g).call("/api/couple/accept", { code: code2 })).data.code === "ALREADY_BOUND" || (await (raced[0].data.ok ? f : g).call("/api/couple/preview", { code: code2 })).data.code === "INVITE_USED" || (await (raced[0].data.ok ? f : g).call("/api/couple/preview", { code: code2 })).data.code === "ALREADY_BOUND");
  const own = await loser.call("/api/couple/invites", {});
  check("self blocked", (await loser.call("/api/couple/preview", { code: own.data.invite.code })).data.code === "INVITE_SELF");
  check("invalid", (await loser.call("/api/couple/preview", { code: "ZZZZZZ" })).data.code === "INVITE_INVALID");
  await loser.call("/api/couple/invites/revoke", {});
  check("revoked", (await loser.call("/api/couple/preview", { code: own.data.invite.code })).data.code === "INVITE_REVOKED");
  const fresh = await loser.call("/api/couple/invites", { rotate: true });
  check("dev expire", (await loser.call("/api/couple/dev/expire", {})).data.ok === true);
  check("expired", (await loser.call("/api/couple/preview", { code: fresh.data.invite.code })).data.code === "INVITE_EXPIRED");
  check("used", (await loser.call("/api/couple/preview", { code })).data.code === "INVITE_USED");
  check("bad password", (await a.call("/api/couple/dissolve", { password: "not-the-password" })).data.code === "BAD_PASSWORD");
  const gone = await a.call("/api/couple/dissolve", { password });
  check("dissolved", gone.data.ok === true && gone.data.archive && gone.data.archive.name === "轨道一");
  check("access revoked", (await b.call("/api/couple/settings", { name: "还想改" })).data.code === "NOT_MEMBER");
  check("me unbound", (await a.call("/api/couple/me")).data.state === "unbound" && (await a.call("/api/couple/me")).data.space == null);
  const past = await a.call("/api/couple/archive");
  check("history kept", (past.data.past || []).some((item) => item.coupleId === coupleId && item.name === "轨道一"));
  const i = await register("i", "星九");
  const code3 = (await a.call("/api/couple/invites", {})).data.invite.code;
  const rebound = await i.call("/api/couple/accept", { code: code3 });
  check("new relation", rebound.data.ok === true && rebound.data.space.id !== coupleId && rebound.data.space.name === "");
  check("new partner misses old", !(await i.call("/api/couple/archive")).data.past.some((item) => item.coupleId === coupleId));
  const r = await register("r", "限流");
  let last = null;
  for (let n = 0; n < 13; n += 1) last = await r.call("/api/couple/preview", { code: "AAAAAA" });
  check("rate limit", last.data.code === "RATE_LIMIT" && last.status === 429);
  console.log(failed ? "FAILED " + failed : "ALL PASSED");
  if (failed) process.exit(1);
}
main().catch((error) => {
  console.error("ERROR", error.message);
  process.exit(1);
});
