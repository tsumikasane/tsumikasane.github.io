// 運動's gear, 運動のお知らせ (the user's call, 2026-12-17, 保留中の修正案の118, tools/REMOVED.md): on with no day picked,
// 「曜日を1つ以上選んでください。」 taken out, the words only: the line hidden, no room left under the days. Here on from before
// at 19:00 with no day, this device getting them: nothing said; a day picked and taken off again: still nothing, kept as set;
// after a reload the same. Kept: お知らせ, 時刻 and the 7 days to be pressed. On with the notifications not set up here: with
// no day, nothing; a day picked, what to do said. 393 light and 320 dark: no sideways scroll; no errors; the real notification
// server never asked. (All here made up)
// 2026-12-19 (the user's call, 「116,117をお願い」): what to do when the notifications can't come here taken out too (tools/REMOVED.md):
// the line under it hidden then as well, no words
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17", NOW = new Date(`${DAY}T21:00:00+09:00`);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = /曜日を1つ以上選んでください/;
const WD = ["日", "月", "火", "水", "木", "金", "土"];
const RM = { id: "woRemind", on: true, at: "19:00", days: [], updatedAt: T("2026-12-01", "09:00") };
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
// 運動のお知らせ: its head, the switch, 時刻, 曜日, the line under it, what is shown after its fields, how far the gear goes on
// under them (against its padding), the gear's words, how far the page sticks out
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const r = (e) => e.getBoundingClientRect();
  const v = document.getElementById("woSetGroup"), form = document.getElementById("dt7RemindForm"), f = document.getElementById("dt7RemindFoot"), next = vis(form.nextElementSibling);
  const days = [...document.querySelectorAll("#dt7RemindDays button")];
  return { head: form.previousElementSibling?.textContent.trim(), on: document.getElementById("dt7RemindOn").checked, at: document.getElementById("dt7RemindAt").value,
    off: document.getElementById("dt7RemindAt").disabled, days: days.map((x) => x.textContent), daysOff: days.some((x) => x.disabled), pressed: days.filter((x) => x.getAttribute("aria-pressed") === "true").length,
    foot: { hidden: f.hidden, shown: shown(f), text: f.textContent }, next: next ? `${next.tagName}:${next.textContent.trim()}` : null,
    tail: Math.round((r(v).bottom - r(form).bottom - parseFloat(getComputedStyle(v).paddingBottom)) * 10) / 10,
    text: document.body.innerText, side: document.documentElement.scrollWidth - innerWidth };
});
// nothing under the days: the line hidden, no room left, the words nowhere, no sideways scroll
const bare = (s) => s.foot.hidden && !s.foot.shown && s.foot.text === "" && !GONE.test(s.text) && s.next === null && Math.abs(s.tail) < 0.6 && s.side <= 0;
// kept: 運動のお知らせ on at 19:00, the 7 days to be pressed
const kept = (s, n) => s.head === "運動のお知らせ" && s.on && s.at === "19:00" && !s.off && s.days.length === 7 && WD.every((d) => s.days.includes(d)) && !s.daysOff && s.pressed === n;
const day = async (p, i) => { await p.click(`#dt7RemindDays button[aria-label="${WD[i]}曜"]`); await wait(p, 400); };
const gear = async (p) => { await p.click("#wtSettings"); await wait(p, 900); await p.locator("#dt7RemindForm").scrollIntoViewIfNeeded(); await wait(p, 300); };
const errs = [], real = [];
// here: this device getting them (the permission given, its subscription kept, the test's own server saying so)
async function device(b, here, o = {}) {
  const p = await phone(b, NOW, { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript((here) => { window.__pushServer = "https://push.example.test"; if (here) try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} }, here);
  await p.context().route("https://push.example.test/**", (r) => (here ? r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }) : r.fulfill({ status: 404, contentType: "application/json", body: "{}" })));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [RM] }, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1200);
  if (here) await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://push.example.org/sub/dev1" })), P);
  await gear(p);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };

async function run(b, tag, o) {
  // 1. on from before, no day (this device getting them): nothing said, the line hidden, no room left; kept as it was
  const p = await device(b, true, o);
  let s = await look(p);
  ok(kept(s, 0), `${tag} 1. 運動のお知らせ on, 19:00, the 7 days to be pressed, none pressed`, s);
  ok(bare(s), `${tag} 1. no day: no 「曜日を1つ以上選んでください。」, the line hidden, no room left`, { foot: s.foot, next: s.next, tail: s.tail, side: s.side });
  ok(J(await setting(p, "woRemind")) === J(RM), `${tag} 1. kept as it was`, await setting(p, "woRemind"));

  // 2. Wednesday picked: kept; nothing said. Taken off again: kept (no day); still nothing
  await day(p, 3);
  let set = await setting(p, "woRemind");
  s = await look(p);
  ok(J(set?.days) === "[3]" && set.on && set.at === "19:00" && kept(s, 1) && bare(s), `${tag} 2. Wednesday: kept; nothing said`, { set, foot: s.foot });
  await day(p, 3);
  set = await setting(p, "woRemind");
  s = await look(p);
  ok(J(set?.days) === "[]" && set.on && kept(s, 0) && bare(s), `${tag} 2. taken off again: kept (no day); no 「曜日を1つ以上選んでください。」, the line hidden, no room left`, { set, foot: s.foot, tail: s.tail });

  // 3. after a reload: the same
  await p.reload(); await wait(p, 1200); await gear(p);
  s = await look(p);
  ok(kept(s, 0) && bare(s) && J((await setting(p, "woRemind"))?.days) === "[]", `${tag} 3. after a reload: the same`, { foot: s.foot, tail: s.tail });
  await done(p);

  // 4. on, no day, the notifications not set up here: nothing (no 「曜日を1つ以上選んでください。」); Friday picked: nothing
  // either (what to do taken out, 2026-12-19); taken off again: nothing; kept as set
  const q = await device(b, false, o);
  s = await look(q);
  ok(kept(s, 0) && bare(s), `${tag} 4. not set up here, no day: nothing said, the line hidden`, { foot: s.foot, tail: s.tail });
  await day(q, 5);
  s = await look(q);
  ok(kept(s, 1) && bare(s), `${tag} 4. Friday: nothing said either (what to do taken out, 2026-12-19), the line hidden`, { foot: s.foot, tail: s.tail });
  await day(q, 5);
  s = await look(q);
  ok(kept(s, 0) && bare(s) && J((await setting(q, "woRemind"))?.days) === "[]", `${tag} 4. taken off again: nothing said; kept (no day)`, { foot: s.foot, tail: s.tail });
  await done(q);
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
