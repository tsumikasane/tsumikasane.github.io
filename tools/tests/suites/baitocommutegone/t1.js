// バイト, taken out at the user's call, 2026-12-19 (「79、80をお願い」):
// 79. no 「今週（○〜○）は ○ 時間・上限 ○ 時間まで あと ○ 時間」 on the page; no 「1週間の上限」 (heading and field) in the settings;
//     no 「○〜○の週は ○ 時間で、上限の ○ 時間を超えています」 when a shift that goes past it is put in. The 上限 set stays saved
//     (月の目標 saved again too).
// 80. no 「通勤」 and 「早めに着く」 fields for a job, and none of what came from them: 「もう家を出る時刻です（通勤 ○ 分・○ 分前に
//     着く）」 and 「家に着くのは ○:○○ ごろ」 on 次のバイト, 「移動もふくめると 1時間あたり ○円」 on 給料の見込み, 「（移動もふくめると
//     ○円）」 in バイト先をくらべる. The job's 通勤 and 早めに着く stay saved (the job saved again too).
// Kept: 次のバイト with its 持ち物, 月の目標's line, バイト先をくらべる. After a reload too; dark and 320 wide; no errors; the real
// notification server never asked. (Made-up jobs, times and money)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-19";
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, more = {}) => ({ id, date, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0, ...more });
const J1 = { id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25, commute: 30, early: 10, bring: "エプロン" };
const J2 = { id: "j2", name: "例のバイト先", wage: 1200, fare: 0, cutoff: 0, payday: 10 };
const DATA = {
  shifts: [S("a1", "2026-12-14"), S("a2", "2026-12-15"), S("a3", "2026-12-16"), S("a4", today, { start: "12:20", end: "17:00" }),
    S("b1", "2026-12-10", { start: "10:00", end: "15:00", jobId: "j2" }), S("b2", "2026-12-03", { start: "10:00", end: "15:00", jobId: "j2" })],
  settings: [{ id: "jobs", items: [J1, J2], updatedAt: T0 }, { id: "bt3", weekMax: 20, aim: 30000, updatedAt: T0 }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id) || {};
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
const txt = (p, sel) => p.evaluate((sel) => (document.querySelector(sel)?.innerText || "").replace(/\s+/g, " ").trim(), sel);
const GONE = /今週（[^）]*）は|上限 \d+ 時間|上限の \d+ 時間|もう家を出る時刻|家に着くのは|移動もふくめると|通勤 往復/;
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
const page = (p) => p.evaluate((src) => {
  const t = (e) => (e?.innerText || "").replace(/\s+/g, " ").trim(), job = document.getElementById("moneyJob");
  const hit = (t(job).match(new RegExp(src)) || [null])[0];
  return {
    hit, wx: !!job.querySelector(".bt11-wx, .bt5-go"),
    next: t(document.getElementById("bt3Next")), aim: t(document.getElementById("bt3Aim2")),
    sum: t(document.querySelector('#jobSum .job-block')), cmp: t(document.getElementById("bt9Cmp")),
  };
}, GONE.source);
async function kept(p) {
  const jobs = (await setting(p, "jobs")).items || [], j1 = jobs.find((j) => j.id === "j1") || {}, bt3 = await setting(p, "bt3");
  return { commute: j1.commute, early: j1.early, weekMax: bt3.weekMax, aim: bt3.aim, tel: j1.tel };
}
async function check(p, when) {
  const g = await page(p);
  ok(!g.hit && !g.wx, `79・80. ${when}：バイトのページに「今週…上限」「もう家を出る時刻です」「家に着くのは」「移動もふくめると」が出ない`, g);
  ok(g.next.startsWith("次のバイト") && g.next.includes("12:20") && g.next.includes("持ち物：エプロン"), `${when}：次のバイト（持ち物も）は残る`, g.next);
  ok(g.aim.includes("12月分の目標") && g.aim.includes("30,000"), `${when}：月の目標の行は残る`, g.aim);
  ok(g.sum.includes("カフェ") && !/移動もふくめると/.test(g.sum), `80. ${when}：給料の見込みに「移動もふくめると」がない`, g.sum);
  ok(g.cmp.includes("バイト先をくらべる") && g.cmp.includes("1時間あたり") && !/移動もふくめると/.test(g.cmp), `80. ${when}：バイト先をくらべるは残り、「（移動もふくめると ○円）」がない`, g.cmp);
  const k = await kept(p);
  ok(k.commute === 30 && k.early === 10 && k.weekMax === 20, `79・80. ${when}：1週間の上限・通勤・早めに着くのデータは残る`, k);
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  await check(p, "はじめ");

  // 79. a shift past the week's 上限: nothing said (勤務を記録しました: taken out 2026-12-19)
  await p.click('#bt6Cal button[data-day="2026-12-17"]'); await wait(p, 300);
  await p.locator("#bt6Cal .bt6-cal-day button", { hasText: "この日に勤務を入れる" }).click(); await wait(p, 500);
  await p.fill("#reStart", "17:00"); await p.fill("#reEnd", "22:00"); await p.fill("#reRest", "0");
  await p.click("#recSave"); await wait(p, 700);
  const nw = (await ls(p, "shifts")).find((x) => x.date === "2026-12-17");
  const said = await txt(p, "#status");
  ok(nw && nw.start === "17:00" && nw.end === "22:00", "79. 上限を超える勤務も入る", nw);
  ok(!/記録しました/.test(said) && !/上限|時間を超え/.test(said), "79. 勤務を入れたときに「○〜○の週は ○ 時間で、上限の ○ 時間を超えています」が出ない", said);
  ok(!(await page(p)).hit, "79. 勤務を入れたあとも、ページに「今週…上限」が出ない", await page(p));

  // the settings: no 1週間の上限, no 通勤・早めに着く
  await p.click("#moneySettings"); await wait(p, 700);
  const f = await p.evaluate(() => {
    const heads = [...document.querySelectorAll("h3.group-head")].map((h) => h.textContent.trim()), g = (k) => document.querySelector(`#jobForms [data-job="j1"] [data-f="${k}"]`);
    const forms = (document.getElementById("jobForms")?.innerText || "");
    return { week: heads.includes("1週間の上限") || !!document.getElementById("bt3WeekForm") || !!document.getElementById("bt3WeekMax"),
      commute: !!g("commute") || forms.includes("通勤"), early: !!g("early") || forms.includes("早めに着く"),
      aim: heads.includes("月の目標") && !!document.getElementById("bt3Aim"), wall: heads.includes("1年の目安"), tel: !!g("tel"), bring: !!g("bring") };
  });
  ok(!f.week, "79. バイトの設定に「1週間の上限」（見出しと欄）がない", f);
  ok(!f.commute && !f.early, "80. バイト先の設定に「通勤」「早めに着く」の欄がない", f);
  ok(f.aim && f.wall && f.tel && f.bring, "設定の月の目標・1年の目安・電話・持ち物は残る", f);
  ok(!(await wide(p)), "バイトの設定：横にはみ出さない");
  // saved again: the job (through 電話) and 月の目標
  await p.fill('#jobForms [data-job="j1"] [data-f="tel"]', "03-0000-0000"); await wait(p, 900);
  await p.fill("#bt3Aim", "45000"); await p.dispatchEvent("#bt3Aim", "change"); await wait(p, 900);
  const k = await kept(p);
  ok(k.tel === "03-0000-0000" && k.aim === 45000 && k.commute === 30 && k.early === 10 && k.weekMax === 20, "79・80. バイト先と月の目標を保存し直しても、上限・通勤・早めに着くのデータは残る", k);
  await p.keyboard.press("Escape"); await wait(p, 500);
  ok(!p.errs.length && !p.real.length, "エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);

  // after a reload: the same
  await p.reload(); await wait(p, 900);
  const g2 = await page(p);
  ok(!g2.hit && !g2.wx && g2.next.includes("持ち物：エプロン") && g2.aim.includes("45,000") && !/移動もふくめると/.test(g2.cmp), "読み込み直したあと：どれも出ず、次のバイト・月の目標・くらべるは残る", g2);
  ok(!p.errs.length && !p.real.length, "読み込み直したあと：エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();

  // 320 wide, dark
  p = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const g = await page(p);
  ok(!g.hit && !g.wx && g.next.startsWith("次のバイト") && g.cmp.includes("バイト先をくらべる"), "320幅・ダーク：どれも出ず、次のバイトとくらべるは残る", g);
  ok(!(await wide(p)), "320幅・ダーク：バイトのページは横にはみ出さない");
  await p.click("#moneySettings"); await wait(p, 700);
  ok(!(await p.$('#jobForms [data-f="commute"], #jobForms [data-f="early"], #bt3WeekMax')) && !(await wide(p)), "320幅・ダーク：バイトの設定に欄がなく、横にはみ出さない");
  ok(!p.errs.length && !p.real.length, "320幅・ダーク：エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
