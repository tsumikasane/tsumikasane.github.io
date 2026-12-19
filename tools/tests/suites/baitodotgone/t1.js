// バイト, taken out at the user's call, 2026-12-19 (「84、85をお願い」):
// 84. the job's settings: no note under 「時間帯の時給アップ（早朝など）」 (「決めた時間帯に働いた分は、1時間あたりこの額を足して
//     数えます。」). The 時給アップ itself is kept: its 始まり・終わり・円, and the pay counted with it (changed and saved too).
// 85. 勤務カレンダー: no small dot in the corner of a day with a shift worked other than planned, and no 「・予定とちがう勤務あり」
//     said. The shift is still counted by the time worked, its plan still saved.
// After a reload too; dark and 320 wide; no errors; the real notification server never asked. (Made-up jobs, times and money)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-19";
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, more = {}) => ({ id, date, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0, ...more });
// カフェ: 1000 円, 06:00〜09:00 is +100 円 an hour
const J1 = { id: "j1", name: "カフェ", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 25, band: { from: "06:00", to: "09:00", plus: 100 } };
const DATA = {
  shifts: [S("a", "2026-12-12", { end: "22:30", plan: { start: "17:00", end: "22:00" } }), // worked 30 分 more than planned
    S("b", "2026-12-05"), // as planned
    S("c", "2026-12-08", { start: "06:00", end: "10:00" })], // 3 hours of it in 06:00〜09:00
  settings: [{ id: "jobs", items: [J1], updatedAt: T0 }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const job1 = async (p) => (((await ls(p, "settings")).find((s) => s.id === "jobs") || {}).items || []).find((j) => j.id === "j1") || {};
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
const cell = (p, d) => p.evaluate((d) => {
  const c = document.querySelector(`#bt6Cal button[data-day="${d}"]`);
  return c ? { off: c.classList.contains("off"), label: c.getAttribute("aria-label") || "", dot: getComputedStyle(c, "::after").content } : null;
}, d);
const pickDay = async (p, d) => { if ((await p.getAttribute(`#bt6Cal button[data-day="${d}"]`, "aria-pressed")) !== "true") { await p.click(`#bt6Cal button[data-day="${d}"]`); await wait(p, 300); } };
const dayRow = async (p, d, id) => { await pickDay(p, d); return p.evaluate((id) => document.querySelector(`#bt6Cal li:has([data-edit="${id}"])`)?.innerText.replace(/\s+/g, " ").trim() || "", id); };
async function check(p, when, bandYen = "4,300 円") {
  const a = await cell(p, "2026-12-12"), bb = await cell(p, "2026-12-05");
  ok(a && !a.off && a.dot === "none" && !/予定とちがう/.test(a.label) && a.label.includes("勤務 1 回・5 時間 30 分"), `85. ${when}：予定とちがう勤務の日（12/12）に点がなく、「予定とちがう勤務あり」とも読み上げない（勤務 1 回・5 時間 30 分は読み上げる）`, a);
  ok(bb && !bb.off && bb.dot === "none" && bb.label.includes("勤務 1 回・5 時間"), `${when}：予定どおりの日（12/5）もいままでどおり`, bb);
  const ra = await dayRow(p, "2026-12-12", "a");
  ok(ra.startsWith("17:00〜22:30") && ra.includes("5 時間 30 分") && ra.includes("5,625 円"), `${when}：12/12 は働いた時間（17:00〜22:30）で数える：5,625 円`, ra);
  const rc = await dayRow(p, "2026-12-08", "c");
  ok(rc.startsWith("06:00〜10:00") && rc.includes(bandYen), `${when}：時間帯の時給アップは数えたまま：12/8 は ${bandYen}`, rc);
}
const form = (p) => p.evaluate(() => {
  const f = document.querySelector('#jobForms [data-job="j1"]'), g = (k) => f?.querySelector(`[data-f="${k}"]`)?.value;
  const band = f?.querySelector(".bt4-band");
  return { head: (band?.innerText || "").includes("時間帯の時給アップ（早朝など）"), from: g("bandFrom"), to: g("bandTo"), plus: g("bandPlus"),
    note: /決めた時間帯に働いた分は|1時間あたりこの額を足して数えます。/.test((document.getElementById("moneySettingsBody") || document.body).innerText),
    foot: band ? band.querySelectorAll("p").length : -1 };
});
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  await check(p, "はじめ");
  const a = (await ls(p, "shifts")).find((x) => x.id === "a") || {};
  ok(a.start === "17:00" && a.end === "22:30" && a.plan?.start === "17:00" && a.plan?.end === "22:00", "12/12 の予定（17:00〜22:00）はデータに残る", a);
  ok(!(await wide(p)), "バイトのページ：横にはみ出さない");

  // 84. the settings: 時間帯の時給アップ with its fields, without the note under it; changed to +150 円, saved and counted
  await p.click("#moneySettings"); await wait(p, 700);
  let f = await form(p);
  ok(f.head && f.from === "06:00" && f.to === "09:00" && f.plus === "100", "84. 設定の「時間帯の時給アップ（早朝など）」と始まり・終わり・円は残る", f);
  ok(!f.note && f.foot === 0, "84. その下の「決めた時間帯に働いた分は、1時間あたりこの額を足して数えます。」は出ない", f);
  await p.fill('#jobForms [data-job="j1"] [data-f="bandPlus"]', "150"); await wait(p, 900);
  const j1 = await job1(p);
  ok(j1.band && j1.band.from === "06:00" && j1.band.to === "09:00" && Number(j1.band.plus) === 150, "84. 時給アップを 150 円に変えると、そのまま保存される", j1.band);
  ok(!(await wide(p)), "バイトの設定：横にはみ出さない");
  await p.keyboard.press("Escape"); await wait(p, 500);
  await check(p, "設定を閉じたあと", "4,450 円");
  ok(!p.errs.length && !p.real.length, "エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);

  // after a reload: the same
  await p.reload(); await wait(p, 900);
  await check(p, "読み込み直したあと", "4,450 円");
  await p.click("#moneySettings"); await wait(p, 700);
  f = await form(p);
  ok(f.head && f.plus === "150" && !f.note, "読み込み直したあと：設定は 150 円のまま、説明の文は出ない", f);
  ok(!p.errs.length && !p.real.length, "読み込み直したあと：エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();

  // 320 wide, dark
  p = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const c = await cell(p, "2026-12-12");
  ok(c && !c.off && c.dot === "none" && !/予定とちがう/.test(c.label), "320幅・ダーク：12/12 に点はない", c);
  ok(!(await wide(p)), "320幅・ダーク：バイトのページは横にはみ出さない");
  await p.click("#moneySettings"); await wait(p, 700);
  f = await form(p);
  ok(f.head && f.from === "06:00" && !f.note && !(await wide(p)), "320幅・ダーク：設定の時給アップは残り、説明の文はなく、横にはみ出さない", f);
  ok(!p.errs.length && !p.real.length, "320幅・ダーク：エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
