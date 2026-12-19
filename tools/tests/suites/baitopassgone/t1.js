// バイト, two taken out at the user's call, 2026-12-19 (「77、78をお願い」):
// 77. no 「定期券の期限」 card on the page (a job's pass within 14 days), and no 「定期券の期限」 field in バイト先の設定; the
//     day typed before kept as saved, when the job is saved again too; 早めに着く, next to it, as it was (till 2026-12-19:
//     its field taken out too, at the user's call (「80をお願い」); its 10 kept as saved; the job saved again through 電話).
// 78. no 「まだ仮のシフト（○）」 card (with 確定にする and まとめて確定); the 仮 kept on the shifts; 給料の見込み's 「仮のシフト ○ 回を
//     ふくみます。」 with ぜんぶ確定にする kept, and it makes them 確定.
// 次のバイト and シフト希望を出したか in a row as before. After a reload too; dark and 320 wide; no errors; the real
// notification server never asked. (Made-up job and times)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-19";
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, more = {}) => ({ id, date, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0, ...more });
const JOB = { id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25, early: 10, pass: "2026-12-26" };
const DATA = {
  shifts: [S("n1", "2026-12-20", { tentative: true }), S("n2", "2026-12-12"), S("n3", "2026-12-24", { tentative: true })],
  settings: [{ id: "jobs", items: [JOB], updatedAt: T0 }, { id: "bt16", tentChk: true, passChk: true, hide: [], updatedAt: T0 }],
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
  const job = document.getElementById("moneyJob"), t = (e) => (e?.innerText || "").replace(/\s+/g, " ").trim();
  const ids = [...document.getElementById("bt3Next").parentElement.children].map((e) => e.id), i = ids.indexOf("bt3Next");
  return {
    pass: !!document.getElementById("bt16Pass") || t(job).includes("定期券"),
    tent: !!document.getElementById("bt16Tent") || t(job).includes("まだ仮のシフト") || !!job.querySelector(".bt16-tents, #bt16FixAll"),
    est: t(document.querySelector("#jobSum .bt6-tent")),
    next: t(document.getElementById("bt3Next")),
    order: ids.slice(i, i + 2),
  };
});
async function kept(p) {
  const sh = await ls(p, "shifts"), j = ((await setting(p, "jobs")).items || [])[0] || {};
  return { pass: j.pass, tent: sh.filter((x) => x.tentative).map((x) => x.id).sort().join() };
}
async function check(p, when) {
  const g = await page(p);
  ok(!g.pass, `77. ${when}：ページに「定期券の期限」のカードがない`, g);
  ok(!g.tent, `78. ${when}：「まだ仮のシフト（○）」のカードがない`, g);
  ok(g.est.includes("仮のシフト 2 回をふくみます") && g.est.includes("ぜんぶ確定にする"), `78. ${when}：給料の見込みの「仮のシフト 2 回をふくみます。」と「ぜんぶ確定にする」は残る`, g.est);
  ok(g.next.startsWith("次のバイト") && g.next.includes("12/20") && JSON.stringify(g.order) === JSON.stringify(["bt3Next", "bt16Asked"]), `${when}：次のバイトは残り、すぐ下にシフト希望のカード`, g);
  const k = await kept(p);
  ok(k.pass === "2026-12-26" && k.tent === "n1,n3", `77・78. ${when}：定期券の期限と仮のシフトのデータは残る`, k);
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  await check(p, "はじめ");
  // 77. バイト先の設定: no 定期券の期限 field; 早めに着く as it was; saved again, the 期限 kept
  await p.click("#moneySettings"); await wait(p, 700);
  const f = await p.evaluate(() => { const g = (k) => document.querySelector(`#jobForms [data-job="j1"] [data-f="${k}"]`); return { pass: !!g("pass"), words: document.getElementById("jobForms").innerText.includes("定期券"), early: g("early")?.value ?? null, tel: !!g("tel") }; });
  ok(!f.pass && !f.words && f.early === null && f.tel, "77. バイト先の設定に「定期券の期限」の欄がない（早めに着くの欄も 2026-12-19 に消した）", f);
  ok(!(await wide(p)), "バイトの設定：横にはみ出さない");
  await p.fill('#jobForms [data-job="j1"] [data-f="tel"]', "03-0000-0000"); await wait(p, 900);
  const j = ((await setting(p, "jobs")).items || [])[0] || {};
  ok(j.tel === "03-0000-0000" && j.early === 10 && j.pass === "2026-12-26", "77. バイト先を保存し直しても、定期券の期限と早めに着くのデータは残る", j);
  await p.keyboard.press("Escape"); await wait(p, 500);
  // after a reload: the same
  await p.reload(); await wait(p, 900);
  await check(p, "読み込み直したあと");
  // 78. ぜんぶ確定にする makes them 確定
  await p.click("#jobSum .bt6-tent .link-btn"); await wait(p, 500);
  const sh = await ls(p, "shifts");
  ok(!sh.some((x) => x.tentative) && !(await p.$("#jobSum .bt6-tent")) && !(await p.$("#bt16Tent")), "78. 「ぜんぶ確定にする」で確定になる（まだ仮のシフトのカードは出ない）", sh.map((x) => [x.id, !!x.tentative]));
  ok(!p.errs.length && !p.real.length, "エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();

  // 320 wide, dark
  p = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const g = await page(p);
  ok(!g.pass && !g.tent && g.est.includes("ぜんぶ確定にする"), "320幅・ダーク：2つともなく、見込みの「ぜんぶ確定にする」は残る", g);
  ok(!(await wide(p)), "320幅・ダーク：バイトのページは横にはみ出さない");
  await p.click("#moneySettings"); await wait(p, 700);
  ok(!(await p.$('#jobForms [data-f="pass"]')) && !(await wide(p)), "320幅・ダーク：バイトの設定に欄がなく、横にはみ出さない");
  ok(!p.errs.length && !p.real.length, "320幅・ダーク：エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
