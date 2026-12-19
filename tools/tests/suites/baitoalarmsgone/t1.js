// バイト, taken out at the user's call, 2026-12-19 (「82をお願い」):
// 82. no 「これから届くお知らせ（○）」 card at the foot of バイト's page (opened: the next 7 days' お知らせ of バイト, each its time
//     and what it says; 「この先7日に届くバイトのお知らせはありません。…」 when none; 「この端末で受け取る」 when they were off).
//     The お知らせ themselves are still sent (checked in baito10 with its hook).
// Kept: 次のバイト, the month's 「契約は ○ まで」, バイト先をくらべる; the job's 契約の終わる日 and its お知らせ in the settings (the job
// saved again too). After a reload too; dark and 320 wide; no errors; the real notification server never asked. (Made-up jobs,
// times and money)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-19";
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, more = {}) => ({ id, date, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0, ...more });
// カフェ's contract ends 2027-01-02: its お知らせ 7 days before (12/26 9:00) is in the next 7 days
const J1 = { id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25, contractEnd: "2027-01-02" };
const J2 = { id: "j2", name: "例のバイト先", wage: 1200, fare: 0, cutoff: 0, payday: 10 };
const DATA = {
  shifts: [S("a1", "2026-12-14"), S("a2", "2026-12-15"), S("a3", "2026-12-21"),
    S("b1", "2026-12-10", { start: "10:00", end: "15:00", jobId: "j2" }), S("b2", "2026-12-03", { start: "10:00", end: "15:00", jobId: "j2" })],
  settings: [{ id: "jobs", items: [J1, J2], updatedAt: T0 }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id) || {};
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
const page = (p) => p.evaluate(() => {
  const t = (e) => (e?.innerText || "").replace(/\s+/g, " ").trim(), job = document.getElementById("moneyJob");
  const all = t(job);
  return {
    card: !!document.getElementById("bt10AlarmsCard") || !!document.getElementById("bt10AlarmsHead") || !!document.getElementById("bt10AlarmsBody"),
    words: (all.match(/これから届くお知らせ|この先7日に届くバイトのお知らせ|この端末で受け取る|契約の終わる日が近づいています/) || [null])[0],
    last: [...job.querySelectorAll(":scope details.card, :scope .card")].filter((e) => !e.hidden && e.offsetParent).map((e) => e.id).filter(Boolean).slice(-1)[0] || null,
    next: t(document.getElementById("bt3Next")), cmp: t(document.getElementById("bt9Cmp")),
    cafe: t([...document.querySelectorAll("#jobSum .job-block")].find((b) => b.innerText.includes("カフェ"))),
  };
});
async function check(p, when) {
  const g = await page(p);
  ok(!g.card && !g.words, `82. ${when}：バイトのページに「これから届くお知らせ（○）」のカードがない（中の言葉も出ない）`, g);
  ok(g.next.startsWith("次のバイト") && g.next.includes("17:00"), `${when}：次のバイトは残る`, g.next);
  ok(/契約は 1月2日（土） まで（あと 14 日）/.test(g.cafe), `${when}：見込みの「契約は ○ まで」は残る`, g.cafe);
  ok(g.cmp.includes("バイト先をくらべる") && g.cmp.includes("1時間あたり"), `${when}：バイト先をくらべるは残る`, g.cmp);
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  await check(p, "はじめ");
  ok(!(await wide(p)), "バイトのページ：横にはみ出さない");

  // the settings: the contract's end and its お知らせ, kept; saved again, still there
  await p.click("#moneySettings"); await wait(p, 700);
  const f = await p.evaluate(() => { const g = (k) => document.querySelector(`#jobForms [data-job="j1"] [data-f="${k}"]`); return { end: g("contractEnd")?.value, al: g("contractAlarm")?.checked, set: (document.getElementById("moneySettingsBody") || document.body).innerText.includes("これから届くお知らせ") }; });
  ok(f.end === "2027-01-02" && f.al === true, "設定の「契約の終わる日」とそのお知らせのチェックは残る", f);
  await p.fill('#jobForms [data-job="j1"] [data-f="tel"]', "03-0000-0000"); await wait(p, 900);
  const j1 = ((await setting(p, "jobs")).items || []).find((j) => j.id === "j1") || {};
  ok(j1.tel === "03-0000-0000" && j1.contractEnd === "2027-01-02" && j1.contractAlarm !== false, "バイト先を保存し直しても、契約の終わる日とお知らせはそのまま", j1);
  ok(!(await wide(p)), "バイトの設定：横にはみ出さない");
  await p.keyboard.press("Escape"); await wait(p, 500);
  await check(p, "設定を閉じたあと");
  ok(!p.errs.length && !p.real.length, "エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);

  // after a reload: the same
  await p.reload(); await wait(p, 900);
  await check(p, "読み込み直したあと");
  ok(!p.errs.length && !p.real.length, "読み込み直したあと：エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();

  // 320 wide, dark
  p = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const g = await page(p);
  ok(!g.card && !g.words && g.next.startsWith("次のバイト") && g.cmp.includes("バイト先をくらべる"), "320幅・ダーク：カードはなく、次のバイトとくらべるは残る", g);
  ok(!(await wide(p)), "320幅・ダーク：バイトのページは横にはみ出さない");
  ok(!p.errs.length && !p.real.length, "320幅・ダーク：エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
