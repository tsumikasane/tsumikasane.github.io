// ToDo (the user's call, 2026-12-09: 「Todoの「まだ何もありません。右上の＋から追加できます。」の文言を削除して」): the words
// in the list with no ToDo at all taken out; the list (its white band) hidden then, nothing under 見通し・編集・その他.
// Kept: ＋ adding one shows the list again; the like words (none fitting a search, till 2026-12-17: nothing said now; none done yet in 完了 too, till
// 2026-12-09: taken out then at the user's call, suites/tododonenowords, nothing there now). No errors
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const GONE = ["まだ何もありません", "右上の＋から追加できます"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the list (shown, its rows, its words) and what is shown last on the page
const look = (p) => p.evaluate(() => {
  const l = document.getElementById("todoList"), sec = document.getElementById("sec-todo");
  const shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
  const kids = [...sec.children].filter(shown);
  return {
    shown: shown(l), rows: l.querySelectorAll("li [data-check]").length, empties: l.querySelectorAll("li.empty").length,
    words: l.innerText.replace(/\s+/g, ""), page: sec.innerText.replace(/\s+/g, ""), last: kids.length ? kids[kids.length - 1].className : null,
  };
});
(async () => {
  const b = await chromium.launch();
  const when = new Date("2026-12-09T21:00:00+09:00");
  const p = await phone(b, when, { deviceScaleFactor: 1 });
  await seed(p, {}, "todo"); await p.waitForTimeout(1000);

  // ① no ToDo at all: no words, no list, nothing under the tools
  let s = await look(p);
  ok(!s.shown && s.rows === 0 && s.empties === 0, "① no ToDo: the list hidden (no white band), no rows", s);
  ok(GONE.every((w) => !s.page.includes(w)), "① 「まだ何もありません。」「右上の＋から追加できます。」 not on the page", s.page);
  ok(s.last === "rec-skip-foot", "① no room left: 見通し・編集・その他 and きょうは記録しない the last things shown", s.last);

  // ② ＋ to add one: the list shows it
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  await p.fill("#todoText", "洗濯");
  await p.click("#todoSave"); await p.waitForTimeout(700);
  await p.click("#sheetCancel"); await p.waitForTimeout(500);
  s = await look(p);
  ok(s.shown && s.rows === 1 && s.words.includes("洗濯") && s.last !== "td-tools", "② one added with ＋: the list back with it", s);
  ok((await ls(p, "todos")).some((t) => t.text === "洗濯"), "② saved");

  // ③ the like words kept: none fitting a search (none done yet in 完了: its words taken out at the user's call, 2026-12-09,
  // suites/tododonenowords; nothing there now, the list hidden)
  await p.fill("#todoSearch", "zzz"); await p.waitForTimeout(500);
  s = await look(p);
  ok(!s.shown && s.empties === 0 && !s.page.includes("に合うToDoはありません"), "③ a search none fit: nothing said now, the list hidden (its words taken out at the user's call, 2026-12-17, suites/todonofitwords)", s);
  await p.fill("#todoSearch", ""); await p.waitForTimeout(400);
  await p.click('#todoParts [data-part="done"]'); await p.waitForTimeout(600);
  s = await look(p);
  ok(!s.shown && s.empties === 0 && !s.page.includes("完了したToDoは") && s.last === "td-tools", "③ 完了 with none done: nothing (its words taken out, 2026-12-09), the list hidden", s);
  await p.click('#todoParts [data-part="open"]'); await p.waitForTimeout(600);
  s = await look(p);
  ok(s.shown && s.rows === 1, "③ back to すべて: the one there", s);

  // ④ the last one deleted: no words, no list again
  await p.evaluate((P) => { localStorage.setItem(P + "todos", "[]"); }, P);
  await p.reload(); await p.waitForTimeout(1000);
  s = await look(p);
  ok(!s.shown && s.empties === 0 && GONE.every((w) => !s.page.includes(w)) && s.last === "rec-skip-foot", "④ none again (after a reload): no words, no list", s);
  ok(p.errs.length === 0, "no errors on the page", p.errs);

  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
