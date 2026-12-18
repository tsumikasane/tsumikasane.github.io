// つみかさね その9 ①〜⑩
// 2026-12-16: 9 期間を再生 (この期間を再生・この1週間・今月) taken out at the user's call (tools/tests/suites/tsuminoplaybook): none in the gear
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-14"; // a Saturday
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const WD = ["日", "月", "火", "水", "木", "金", "土"], wd = (d) => WD[new Date(d + "T12:00:00Z").getUTCDay()];
const long = (d) => `${d.slice(0, 4) === "2026" ? "" : Number(d.slice(0, 4)) + "年"}${Number(d.slice(5, 7))}月${Number(d.slice(8))}日（${wd(d)}）`;
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim(), sel);
const rows = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel + " > li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()), sel);
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms = 300) => p.waitForTimeout(ms);
const errs = [];
async function open(b, data, hm) {
  const p = await phone(b, at(hm, today), { deviceScaleFactor: 1, permissions: ["clipboard-read", "clipboard-write"] });
  await p.addInitScript(() => { try { delete Navigator.prototype.share; } catch {} }); // (no share sheet here: the words are copied)
  await seed(p, data, "tsumi"); await wait(p, 1600);
  return p;
}

// as tsumi7's 59 days and today; 日記 20 days back with the weather, and three in 2025; からだ's 体調 and 睡眠 20 days back
const meals = [], study = [], workouts = [], journal = [], bodyDays = [], blocks = [];
const put = (d, t, kind) => blocks.push({ d, t, kind });
for (let i = 1; i <= 59; i++) {
  const d = addDays(today, -i);
  meals.push({ id: "m" + i, date: d, slot: "朝食", text: i % 2 ? "ラーメン" : "パン", kcal: 500, createdAt: T(d, "07:30") }); put(d, T(d, "07:30"), "食事");
  study.push({ id: "s" + i, date: d, minutes: 30, createdAt: T(d, "21:10") }); put(d, T(d, "21:10"), "勉強");
  if (i % 3 === 0) { workouts.push({ id: "w" + i, date: d, type: "ランニング", minutes: 30, km: 5, createdAt: T(d, "18:00") }); put(d, T(d, "18:00"), "運動"); }
  if (i <= 20) {
    journal.push({ id: d, date: d, text: "日記", wx: { word: ["晴れ", "くもり", "雨"][i % 3], icon: "sun", hi: 20, lo: 10 }, createdAt: T(d, "22:00") }); put(d, T(d, "22:00"), "日記");
    bodyDays.push({ id: d, date: d, cond: i % 2 ? "bad" : "good", bed: i % 2 ? "01:00" : "23:00", wake: i % 2 ? "06:00" : "07:00" });
  }
}
for (const d of ["2025-03-10", "2025-11-01", "2025-11-20"]) { journal.push({ id: d, date: d, text: "去年の日記", createdAt: T(d, "22:00") }); put(d, T(d, "22:00"), "日記"); }
[["パン", "07:30", "朝食"], ["うどん", "12:00", "昼食"], ["カレー", "13:00", "間食"], ["そば", "15:00", "間食"]].forEach(([text, hm, slot], j) => { meals.push({ id: "t" + j, date: today, slot, text, kcal: 400, createdAt: T(today, hm) }); });
put(today, T(today, "07:30"), "食事"); // (the day's 食事: one block since 2026-11-25, the user's call, at its first meal)
workouts.push({ id: "w0", date: today, type: "ランニング", minutes: 20, km: 3, createdAt: T(today, "18:00") }); put(today, T(today, "18:00"), "運動");
blocks.sort((a, b) => a.t - b.t);
const settings = [{ id: "tsumiDayBest", days: { "2026-11-12": "meal:m2", "2026-11-10": "meal:m4" }, updatedAt: 1 }, { id: "tsumiFav", keys: ["meal:m6", "study:2026-11-11"], updatedAt: 1 }];
const DATA = { meals, study, workouts, journal, bodyDays, settings };
const count = (from, to) => blocks.filter((b) => b.d >= from && b.d <= to).length;

(async () => {
  const b = await chromium.launch();
  let p = await open(b, DATA, "21:30");
  await p.click("#tsumiSettings"); await wait(p, 800);
  // 1 スタンプカード: 63 days with blocks: the 3rd card, 3 stamps (its words under it, 「あと ○ 日でいっぱい・いっぱいにしたカード ○ 枚」:
  // taken out at the user's call, 2026-12-13, tools/tests/suites/tsuminostampnote)
  ok((await txt(p, "#ts9Stamp")).startsWith("3 枚目 3 / 30") && !(await p.$("#ts9Stamp .sub")) && !(await txt(p, "#ts9Stamp")).includes("いっぱい") && (await p.locator("#ts9Stamp .ts9-stamp.on").count()) === 3
    && (await p.getAttribute("#ts9Stamp .ts9-stamp:first-child", "aria-label")) === "1 こ目、11月12日（木）", "1 the card being filled", await txt(p, "#ts9Stamp"));
  // 2 ゾロ目・連番のブロック: taken out (the user's call, 2026-12-01, tools/REMOVED.md): not in the gear
  ok(!(await p.$("#ts9Special")) && !(await p.$("#ts9SpecialHead")) && !(await txt(p, "#tsumiGroup")).includes("ゾロ目"), "2 (taken out) no ゾロ目・連番のブロック");
  // 3 きょうのいちばん: taken out (the user's call, 2026-12-01, tools/REMOVED.md): no picker, no days before; the days picked
  // kept with the account
  ok(!(await p.$("#ts9BestToday")) && !(await p.$("#ts9BestPast")) && !(await p.$("#ts9BestHead")) && !(await txt(p, "#tsumiGroup")).includes("きょうのいちばん"), "3 (taken out) no きょうのいちばん");
  const best = (await ls(p, "settings")).find((x) => x.id === "tsumiDayBest");
  ok(JSON.stringify(best?.days) === JSON.stringify({ "2026-11-12": "meal:m2", "2026-11-10": "meal:m4" }), "3 (taken out) the days picked kept", best?.days);
  // 4 天気とつみかさね: taken out (the user's call, 2026-11-19, tools/REMOVED.md), as 日記's weather is
  ok(!(await p.$("#ts9Wx")) && !(await p.$("#ts9WxHead")), "4 (taken out) no 天気とつみかさね");
  // 5 体調・睡眠とつみかさね
  ok(JSON.stringify(await rows(p, "#ts9Body")) === JSON.stringify(["体調がよい日 10 日 1日 3.3 こ", "体調がわるい日 10 日 1日 3.3 こ", "7時間以上寝た日 10 日 1日 3.3 こ", "6時間より短い日 10 日 1日 3.3 こ"]), "5 体調 and 睡眠", await rows(p, "#ts9Body"));
  // 8 去年とくらべる
  const lr = await rows(p, "#ts9Last"), now = count("2026-01-01", today), then = count("2025-01-01", "2025-11-14");
  ok(lr[0] === `ことし（1/1〜11/14） 去年より +${now - then}（去年の同じころまでは ${then} こ） ${now} こ` && lr.includes("3月 去年 1 こ・去年より −1 0 こ")
    && lr.includes(`9月 去年 0 こ・去年より +${count("2026-09-01", "2026-09-30")} ${count("2026-09-01", "2026-09-30")} こ`) && lr.includes(`11月 去年 1 こ・去年より +${count("2026-11-01", today) - 1} ${count("2026-11-01", today)} こ`) && lr.length === 5, "8 the year to today and each month, against last year", lr);
  // 10 お気に入りの一覧: taken out with お気に入り (the user's call, 2026-11-18, tools/REMOVED.md); the hearts stay kept
  ok(!(await p.$("#ts9Fav")) && !(await p.$("#ts9FavSend")) && !(await txt(p, "#tsumiGroup")).includes("お気に入り"), "10 no お気に入りの一覧");
  let words;
  // 7 今月・ことしを文字で送る: taken out with 送る・書き出す (the user's call, 2026-12-01, tools/REMOVED.md)
  ok(!(await p.$("#ts9SendMonth")) && !(await p.$("#ts9SendYear")) && !(await txt(p, "#tsumiGroup")).includes("文字で送る"), "7 (taken out) no 今月・ことしを文字で送る");
  // (期間をえらんで数える, its two days and count: taken out at the user's call, 2026-12-12, tools/REMOVED.md; 9 期間を再生's
  // buttons under where it was, この期間を再生・この1週間・今月: taken out at the user's call too, 2026-12-16, tools/tests/suites/tsuminoplaybook)
  ok(!(await p.$("#tsumiSpanHead")) && !(await p.$("#tsumiSpanFrom")) && !(await p.$("#tsumiSpanTo")) && !(await p.$("#tsumiSpanOut")) && !(await txt(p, "#tsumiGroup")).includes("期間をえらんで数える")
    && !(await p.$("#ts9PlaySpan")) && !(await p.$("#ts9PlayWeek")) && !(await p.$("#ts9PlayMonth")) && !(await txt(p, "#tsumiGroup")).includes("この期間を再生"), "(taken out) no 期間をえらんで数える; 9 (taken out) no この期間を再生・この1週間・今月");
  if (p.errs.length) errs.push(...p.errs);
  await p.close();

  // 1 a card filled today: 30 days to today
  const m2 = [];
  for (let i = 0; i < 30; i++) m2.push({ id: "c" + i, date: addDays(today, -i), slot: "朝食", text: "パン", createdAt: T(addDays(today, -i), "08:00") });
  p = await open(b, { meals: m2 }, "21:00");
  // its line under the stairs and its words in the flash, 「スタンプカード 1 枚目が、いっぱいになりました！」: taken out at the
  // user's call (2026-12-18, tools/REMOVED.md); its 紙ふぶき kept, once a day
  ok(!(await p.$("#ts9StampLine")) && !(await p.$("#ts9StampBtn")) && await p.isHidden("#ts9SpecialLine") && await p.isHidden("#ts9LongLine")
    && !(await p.evaluate(() => document.body.innerText.includes("いっぱいになりました"))), "1 (taken out) no line on the day it fills (2 6: none here)");
  await wait(p, 900);
  ok(!(await toast(p)).includes("いっぱいになりました") && (await p.evaluate((P) => localStorage.getItem(P + "tsumiStampSeen"), P)) === today, "1 its words not said; the day's check done", await toast(p));
  // once more, the day's mark cleared and the gear closed (つみかさね's checks run again): 紙ふぶき, no words
  await p.click("#tsumiSettings"); await wait(p, 700);
  await p.evaluate((P) => { localStorage.removeItem(P + "tsumiStampSeen"); window.__cf = 0; new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.classList?.contains("confetti")) window.__cf++; }).observe(document.body, { childList: true, subtree: true }); }, P);
  await p.evaluate(() => { const x = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((y) => y && !y.hidden); x?.click(); }); await wait(p, 1500);
  const cf = await p.evaluate(() => window.__cf);
  ok(cf >= 1 && !(await toast(p)).includes("いっぱいになりました"), "1 its 紙ふぶき kept (no words)", { cf, toast: await toast(p) });
  if (p.errs.length) errs.push(...p.errs);
  await p.close();

  // 2 the 111th today, 6 three days from passing the longest: 6 a day 20〜29 days back (10 on end), 7 a day 1〜6 back,
  // 9 today (7 on end now); ToDos done, a block each (食事 is one block a day since 2026-11-25, the user's call)
  const m3 = [];
  const add = (d, n) => { for (let j = 0; j < n; j++) { const at = T(d, `0${8 + Math.floor(j / 6)}:${String((j % 6) * 10).padStart(2, "0")}`); m3.push({ id: `${d}-${j}`, text: "パン" + j, done: true, doneAt: at, createdAt: at }); } };
  for (let i = 20; i <= 29; i++) add(addDays(today, -i), 6);
  for (let i = 1; i <= 6; i++) add(addDays(today, -i), 7);
  add(today, 9);
  p = await open(b, { todos: m3 }, "10:00");
  ok(m3.length === 111 && !(await p.$("#ts9SpecialLine")) && !(await p.$("#ts9SpecialBtn")), "2 (taken out) the 111th today: no line");
  ok((await txt(p, "#ts9LongBtn")) === "いちばん長い連続（10 日）を超えるまで、あと 4 日です（いま 7 日）", "6 the days to passing the longest", await txt(p, "#ts9LongBtn"));
  await wait(p, 900);
  ok(!(await toast(p)).includes("こ目（ゾロ目）"), "2 (taken out) nothing said of it", await toast(p));
  // (9 この期間を再生, this month's first day to today: taken out at the user's call, 2026-12-16)
  if (p.errs.length) errs.push(...p.errs);
  ok(!errs.length, "no errors: " + errs.join(" | "));
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
})();
