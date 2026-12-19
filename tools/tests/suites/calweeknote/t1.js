// カレンダー (the user's call, 2026-11-30): under 来週の予定のお知らせ in the gear, 「日曜日の20:00に、次の7日間の予定を1つの
// 通知で届けます。予定がない週は届きません。」 taken out. Off and on: not there; the switch, 曜日 and 時刻 kept, and turned
// on it is kept; with the notifications not set up, 「通知を受け取る設定が必要です。」 still said (till 2026-12-19, 「116,117を
// お願い」: now not said, the foot hidden); what was put after its
// foot (カウントダウンのお知らせ) still there; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const GONE = /次の7日間の予定を1つの通知で届けます|予定がない週は届きません/;
const look = (p) => p.evaluate(() => { const f = document.getElementById("cal5WeekFoot"); return { text: document.body.innerText, form: ["cal5WeekOn", "cal5WeekWd", "cal5WeekAt"].filter((id) => document.getElementById(id)).length, foot: f ? { hidden: f.hidden, text: f.textContent } : null,
  count: [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent === "カウントダウンのお知らせ") }; });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T09:00:00+09:00`), { deviceScaleFactor: 1 });
  await seed(p, {}, "calendar"); await p.waitForTimeout(800);
  await p.click("#calSettings"); await p.waitForTimeout(900);
  let g = await look(p);
  ok(!GONE.test(g.text) && g.foot && g.foot.hidden && g.foot.text === "", "1. off: no 「日曜日の20:00に、次の7日間の予定を…届きません。」, its foot hidden", g.foot);
  ok(g.form === 3 && g.count, "2. お知らせ・曜日・時刻 kept, and カウントダウンのお知らせ after it", { form: g.form, count: g.count });
  await p.locator("#cal5WeekForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calweeknote.png" });
  await p.click("#cal5WeekOn"); await p.waitForTimeout(600);
  g = await look(p);
  const w = (await ls(p, "settings")).find((x) => x.id === "calendar")?.week5;
  ok(w?.on === true && !GONE.test(g.text), "3. on: kept on, and still no such words", w);
  ok(g.foot && g.foot.text === "" && g.foot.hidden && !g.text.includes("通知を受け取る設定が必要です。"), "4. no 「通知を受け取る設定が必要です。」 while the notifications are not set up (taken out, 2026-12-19), the foot hidden", g.foot);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
