// カレンダー (the user's call, 2026-12-14: 「「終日予定」の切り替えボタンをカウントダウンと仮の予定と同じように高さを調整して」):
// 終日予定's switch in the form's second column, where 仮の予定's and カウントダウン's switches are (at the row's end till
// then), its words where 仮の予定's are; in 予定を編集 and 予定を追加, dark too. The switch in the row's middle, the row as
// tall as before. A press turns it on and off as before. 320 wide (one column): at the row's end as before, on one line, no
// sideways scroll; no errors; the real notification server never asked. (The plans here are made up; no labels)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-14";
const EVENTS = [{ id: "e1", title: "例の予定A", date: "2026-12-16", time: "14:00", endTime: "15:00", createdAt: 1 }];
const wait = (p, ms) => p.waitForTimeout(ms);
// where the switches and their words are, in a form (ed or plan)
const look = (p, f) => p.evaluate((f) => {
  const r = (x) => { const b = x.getBoundingClientRect(); return { l: Math.round(b.left), r: Math.round(b.right), t: b.top, b: b.bottom, mid: (b.top + b.bottom) / 2, h: Math.round(b.height) }; };
  const all = document.getElementById(f + "AllDay"), row = all.closest(".when-row");
  const sheet = all.closest("dialog") || all.closest("section");
  return { all: r(all), ten: r(document.getElementById(f + "Ten")), count: r(document.getElementById(f + "Count")),
    word: r(document.getElementById(f + "AllDayLabel")), tenWord: r(document.querySelector(`label[for="${f}Ten"]`)), row: r(row),
    on: all.checked, times: [...document.getElementById(f + "When").querySelectorAll('.when-pill[data-key$="Time"]')].filter((x) => x.getClientRects().length).length,
    wide: document.documentElement.scrollWidth > innerWidth || (sheet ? sheet.scrollWidth > sheet.clientWidth : false) };
}, f);
const near = (a, b, d = 1) => Math.abs(a - b) <= d;
const closeAll = async (p) => {
  for (let i = 0; i < 5 && (await p.evaluate(() => !!document.querySelector("dialog[open]"))); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
const openEdit = async (p) => {
  await p.click('#calGrid .cal-day[aria-label^="12月16日"]'); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: "例の予定A" }).first().click(); await wait(p, 900);
};
const openPlan = async (p) => { await p.click("#calAdd"); await wait(p, 900); };
// one form, two columns: the switch under 仮の予定's and カウントダウン's, its words under 仮の予定's, in the row's middle
const lined = (w, tag) => {
  ok(near(w.all.l, w.ten.l) && near(w.all.l, w.count.l), `${tag}：終日予定のボタンが仮の予定・カウントダウンのボタンと同じ左の位置`, [w.all.l, w.ten.l, w.count.l]);
  ok(w.all.r < w.row.r - 40, `${tag}：終日予定のボタンが行の右端ではない`, [w.all.r, w.row.r]);
  ok(near(w.word.l, w.tenWord.l), `${tag}：「終日予定」の文字が「仮の予定」の文字と同じ左の位置`, [w.word.l, w.tenWord.l]);
  ok(near(w.all.mid, w.row.mid, 2) && near(w.word.mid, w.row.mid, 2), `${tag}：ボタンと文字が行の上下まん中`, [w.all.mid, w.word.mid, w.row.mid]);
  ok(w.all.h === w.ten.h && w.all.h === w.count.h, `${tag}：ボタンの大きさが同じ`, [w.all.h, w.ten.h, w.count.h]);
  ok(w.row.h >= 50 && w.row.h <= 53, `${tag}：終日予定の行の高さは今までどおり`, w.row.h);
  ok(!w.wide, `${tag}：横にはみ出さない`);
};
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 予定を編集 (390 wide)
  await openEdit(p);
  let w = await look(p, "ed");
  ok(!w.on && w.times === 2, "1 予定を編集：終日予定はオフで、時刻が2つ出る", w);
  lined(w, "1 予定を編集");

  // 2. a press turns it on (no times) and off (the times back), the switch where it was
  await p.click("#edAllDay"); await wait(p, 600);
  let w2 = await look(p, "ed");
  ok(w2.on && w2.times === 0, "2 押すとオンになり、時刻が消える", w2);
  ok(near(w2.all.l, w.ten.l), "2 オンでもボタンは同じ左の位置", [w2.all.l, w.ten.l]);
  await p.click("#edAllDay"); await wait(p, 600);
  w2 = await look(p, "ed");
  ok(!w2.on && w2.times === 2, "2 もう一度押すとオフになり、時刻が戻る", w2);
  await closeAll(p);

  // 3. 予定を追加 (390 wide)
  await openPlan(p);
  w = await look(p, "plan");
  lined(w, "3 予定を追加");
  await p.click("#planAllDay"); await wait(p, 600);
  w2 = await look(p, "plan");
  ok(w2.on && w2.times === 0 && near(w2.all.l, w.ten.l), "3 予定を追加でも押すとオンになり、ボタンは同じ位置", w2);
  await closeAll(p);
  ok(p.errs.length === 0, "1〜3 エラーなし", p.errs);
  ok(p.real.length === 0, "1〜3 本物の通知サーバーに聞いていない", p.real);
  await p.context().close();

  // 4. dark: the same
  const d = await device(b, { colorScheme: "dark" });
  await openEdit(d);
  lined(await look(d, "ed"), "4 ダーク・予定を編集");
  await closeAll(d);
  await openPlan(d);
  lined(await look(d, "plan"), "4 ダーク・予定を追加");
  await closeAll(d);
  ok(d.errs.length === 0 && d.real.length === 0, "4 エラーなし・本物の通知サーバーに聞いていない", [d.errs, d.real]);
  await d.context().close();

  // 5. 320 wide (one column): the switch at the row's end as before, on one line, no sideways scroll
  const n = await device(b, { viewport: { width: 320, height: 700 } });
  for (const [f, go, tag] of [["ed", openEdit, "予定を編集"], ["plan", openPlan, "予定を追加"]]) {
    await go(n);
    const v = await look(n, f);
    ok(near(v.all.r, v.row.r), `5 320の幅・${tag}：ボタンは行の右端`, [v.all.r, v.row.r]);
    ok(near(v.word.l, v.row.l) && v.row.h <= 53, `5 320の幅・${tag}：1行で、文字は左`, v);
    ok(!v.wide, `5 320の幅・${tag}：横にはみ出さない`);
    await n.click(`#${f}AllDay`); await wait(n, 600);
    ok((await look(n, f)).on, `5 320の幅・${tag}：押すとオン`);
    await closeAll(n);
  }
  ok(n.errs.length === 0 && n.real.length === 0, "5 エラーなし・本物の通知サーバーに聞いていない", [n.errs, n.real]);
  await n.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0); })().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
