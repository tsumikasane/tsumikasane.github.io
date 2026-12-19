// 勉強: four things taken out at the user's call (2026-12-19: 「93、94、95、96をお願い」, tools/REMOVED.md).
// 93: 勉強カレンダー on a month with nothing studied has no 「○年○月の勉強はまだありません。」 under its key (nothing there; a
// month with records keeps 「勉強した日 ○ 日・合計 …」), and 「この1週間の勉強を文字で送る」 on 7 days with nothing studied says
// nothing and sends nothing (no 「この1週間の勉強はまだありません」); on a week with records it sends the week as before.
// 94: a 教材 not moved on in the last 4 weeks has no 「この4週間は進んでいません」 under it; one moving on keeps 「このペースだと
// …ごろ終わり」. 95: 置き時計 shows the time alone, no date nor day of the week (閉じる kept). 96: 勉強's date row is the day
// alone on any day, no きのう beside the day before, no きょうへ on another day; today picked on the wheels. The records and
// the settings as they were; 320 and dark: inside the page, no sideways scroll; no errors; the real notification server
// never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const AT = (s) => new Date(s + "+09:00");
const T = (d, hm = "21:00") => Date.parse(`${d}T${hm}:00+09:00`);
const today = "2026-12-19";
// 英語 and 数学; 教材 単語帳 (英語, 200 ページ, last moved on 11/14: not in the last 4 weeks) and 問題集 (数学, 100 ページ, moved on
// 11/25 and 12/01); a record in September, none in October, none in the last 7 days
const MATS = [{ id: "bk", name: "単語帳", sub: "en", total: 200, unit: "ページ" }, { id: "pb", name: "問題集", sub: "ma", total: 100, unit: "ページ" }];
const DATA = {
  subjects: [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-08-01") }, { id: "ma", name: "数学", color: "green", order: 1, createdAt: T("2026-08-01") }],
  study: [{ id: "s0", date: "2026-09-20", subjectId: "en", minutes: 30, note: "例のメモA", createdAt: T("2026-09-20") },
    { id: "s1", date: "2026-11-14", subjectId: "en", minutes: 45, mat: "bk", upto: 140, createdAt: T("2026-11-14") },
    { id: "s2", date: "2026-11-25", subjectId: "ma", minutes: 30, mat: "pb", upto: 20, createdAt: T("2026-11-25") },
    { id: "s3", date: "2026-12-01", subjectId: "ma", minutes: 40, mat: "pb", upto: 40, createdAt: T("2026-12-01") }],
  settings: [{ id: "studyMats", list: MATS, updatedAt: 1 }],
};
const GONE = /まだありません|この4週間は進んでいません|この1週間の勉強はまだありません/;
async function open(b, o = {}) {
  const p = await phone(b, AT(today + "T21:00:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    window.__shared = [];
    Object.defineProperty(navigator, "share", { configurable: true, value: async (d) => { window.__shared.push(d); } });
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "study"); await p.waitForTimeout(1000);
  return p;
}
const flat = (s) => (s ?? "").replace(/[\s　 ]+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const kept = async (p) => ({ study: await ls(p, "study"), settings: (await ls(p, "settings")).filter((x) => x.id === "studyMats") });
// 勉強カレンダー: its month, the words under its key, its swatches
const cal = (p) => p.evaluate(() => ({ shown: !document.getElementById("stCalCard").hidden, month: document.querySelector("#stCalNav .rt-cal-mo")?.textContent ?? null,
  subs: [...document.querySelectorAll("#stCalKey p")].map((x) => x.innerText.replace(/\s+/g, "")), sw: document.querySelectorAll("#stCalKey .stc-sw").length,
  key: document.getElementById("stCalKey").innerText, back: !document.querySelector('#stCalNav button[aria-label="前の月"]')?.disabled }));
const prevMonth = async (p) => { await p.click('#stCalNav button[aria-label="前の月"]'); await p.waitForTimeout(400); };
// a 教材's row: its name, the words under it (the pace's, alone)
const mats = (p) => p.evaluate(() => [...document.querySelectorAll("#stMatList > li")].map((li) => ({ name: li.querySelector(".st-row-name")?.textContent.trim(),
  pace: li.querySelector(".st2-pace")?.textContent ?? null, all: li.innerText.replace(/\s+/g, "") })));
const row = (p) => p.evaluate(() => { const n = document.querySelector("#sec-study .datenav");
  return n ? [...n.children].map((x) => x.tagName.toLowerCase() + (x.classList.contains("dp-btn") ? ".dp-btn" : "") + ":" + x.textContent.trim()).join("|") : null; });
const toast = (p) => p.evaluate(() => ({ show: document.getElementById("status").classList.contains("show"), text: document.getElementById("status").textContent }));
const clock = (p) => p.evaluate(() => { const d = document.getElementById("h6Clock"); return { open: !!d?.open, lines: d ? [...d.querySelectorAll("p")].map((x) => x.textContent) : [],
  date: !!document.getElementById("h6CDate"), text: d ? d.innerText.replace(/\s+/g, " ").trim() : "", btns: d ? [...d.querySelectorAll("button")].map((x) => x.textContent.trim()) : [] }; });
const fits = (p) => p.evaluate(() => ({ wide: document.documentElement.scrollWidth > innerWidth,
  inside: [...document.querySelectorAll("#sec-study .datenav > *, #stCalKey > *")].every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5; }) }));

(async () => {
  const b = await chromium.launch();
  const p = await open(b);
  const before = await kept(p);
  const text0 = flat(await p.evaluate(() => document.getElementById("sec-study").innerText));
  ok(!GONE.test(text0), "0. none of the words taken out anywhere on 勉強's page", text0.match(GONE));

  // 93. 勉強カレンダー: 12月 and 11月 with records keep their line; 10月, nothing studied: no line; 9月 its line again
  let c = await cal(p);
  ok(c.shown && c.month === "2026年12月" && c.subs.length === 1 && /^勉強した日1日/.test(c.subs[0]) && c.sw === 4, "93. 12月 (a record): 「勉強した日 1 日・合計 …」 kept, the key's 4 swatches", c);
  await prevMonth(p); c = await cal(p);
  ok(c.month === "2026年11月" && c.subs.length === 1 && /^勉強した日2日/.test(c.subs[0]), "93. 11月 (records): its line kept", c);
  await prevMonth(p); c = await cal(p);
  ok(c.month === "2026年10月" && c.subs.length === 0 && !/まだありません|勉強した日/.test(c.key) && c.sw === 4, "93. 10月 (nothing studied): no 「2026年10月の勉強はまだありません。」, nothing under the key; its swatches kept", c);
  await prevMonth(p); c = await cal(p);
  ok(c.month === "2026年9月" && c.subs.length === 1 && /^勉強した日1日/.test(c.subs[0]) && !c.back, "93. 9月 (a record): its line; the first month (no 前の月)", c);

  // 93. この1週間の勉強を文字で送る on 12/13〜12/19 (nothing studied): nothing said, nothing sent
  ok(await p.isVisible("#st2Share"), "93. 「この1週間の勉強を文字で送る」 kept");
  await p.click("#st2Share"); await p.waitForTimeout(500);
  let t = await toast(p), sent = await p.evaluate(() => window.__shared.length);
  ok(!(t.show && /この1週間の勉強はまだありません/.test(t.text)) && !/この1週間の勉強はまだありません/.test(t.text) && sent === 0,
    "93. pressed on 7 days with nothing studied: no 「この1週間の勉強はまだありません」, nothing sent", { t, sent });

  // 94. 単語帳 (not moved on in 4 weeks): no 「この4週間は進んでいません」; 問題集 keeps 「このペースだと …ごろ終わり」
  let m = await mats(p);
  const bk = m.find((x) => x.name === "単語帳"), pb = m.find((x) => x.name === "問題集");
  ok(bk && bk.pace === null && !/この4週間は進んでいません/.test(bk.all) && /140\/200/.test(bk.all), "94. 単語帳: no 「この4週間は進んでいません」, its 140 / 200 kept", bk);
  ok(pb && /^このペースだと/.test(pb.pace || "") && /ごろ終わり/.test(pb.pace || ""), "94. 問題集 (moving on): 「このペースだと …ごろ終わり」 kept", pb);

  // 96. the date row: today the day alone; 12/18 (the day before) the day alone, no きのう nor きょうへ; 12/01 the day alone
  ok((await row(p)) === "button.dp-btn:2026/12/19", "96. today: the day alone", await row(p));
  await goDay(p, "2026-12-18", "#sec-study");
  ok((await row(p)) === "button.dp-btn:2026/12/18", "96. 12/18 (the day before): the day alone, no きのう nor きょうへ", await row(p));
  await goDay(p, "2026-12-01", "#sec-study");
  ok((await row(p)) === "button.dp-btn:2026/12/01", "96. 12/01: the day alone, no きょうへ", await row(p));

  // 93. on 12/01, the 7 days 11/25〜12/01 have records: the week sent as before
  await p.click("#st2Share"); await p.waitForTimeout(500);
  const sh = await p.evaluate(() => window.__shared.slice());
  ok(sh.length === 1 && /^11\/25〜12\/1の勉強\n合計/.test(sh[0].text || "") && /数学/.test(sh[0].text || ""), "93. a week with records: sent as before", sh);
  ok(!(await toast(p)).text.includes("まだありません"), "93. nothing said of an empty week");
  // back to today on the wheels
  await goDay(p, today, "#sec-study");
  ok((await row(p)) === "button.dp-btn:2026/12/19", "96. today picked on the wheels: the day alone", await row(p));

  // 95. 置き時計: the time alone, 閉じる kept
  await p.click('#stTiles [data-tile="stclock"] .tile-head'); await p.waitForTimeout(600);
  let k = await clock(p);
  ok(k.open && JSON.stringify(k.lines) === '["21:00"]' && !k.date && !/12月19日|（土）|\d+月\d+日/.test(k.text), "95. 置き時計: the time alone (no date, no day of the week)", k);
  ok(JSON.stringify(k.btns) === '["閉じる"]', "95. 閉じる kept", k.btns);
  await p.click("#h6CClose"); await p.waitForTimeout(400);
  ok(!(await clock(p)).open, "95. 閉じる: closed");

  // the records and the settings as they were
  ok(JSON.stringify(await kept(p)) === JSON.stringify(before), "the records and the 教材 as they were");
  await p.reload(); await p.waitForTimeout(1000);
  ok(JSON.stringify(await kept(p)) === JSON.stringify(before), "the records and the 教材 as they were after a reload");
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 320 and dark: the same, inside the page
  const d = await open(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await prevMonth(d); await prevMonth(d);
  c = await cal(d);
  let f = await fits(d);
  ok(c.month === "2026年10月" && c.subs.length === 0 && !f.wide && f.inside, "320 dark: 10月, nothing under the key; inside the page", { c, f });
  await goDay(d, "2026-12-18", "#sec-study");
  f = await fits(d);
  ok((await row(d)) === "button.dp-btn:2026/12/18" && !f.wide && f.inside, "320 dark: 12/18 the day alone, inside the page", { r: await row(d), f });
  m = await mats(d);
  ok(m.find((x) => x.name === "単語帳")?.pace === null, "320 dark: 単語帳 with no 「この4週間は進んでいません」");
  await d.click('#stTiles [data-tile="stclock"] .tile-head'); await d.waitForTimeout(600);
  k = await clock(d);
  ok(k.open && JSON.stringify(k.lines) === '["21:00"]' && !k.date, "320 dark: 置き時計 the time alone", k);
  ok(!d.errs.length && !d.real.length, "no page errors there, the real notification server never asked", { errs: d.errs, real: d.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
