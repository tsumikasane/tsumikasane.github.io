// ToDo (the user's call, 2026-12-09: 「この文言を削除して」, on きょうやる's card): 「きょうやるToDoを選ぶと、それだけを
// 表示して集中できます。」 taken out with its line: the card offering to pick, past the morning, is its head and right under
// it its buttons, no room left; the words not anywhere in the page. (The morning's words on the card, おはようございます。…,
// kept here till they too were taken out at the user's call, 2026-12-09: todonomorning.) Kept: きょうやるを選ぶ (the sheet, its words at the top as they were; きょうは選ばない beside it, the card away for the
// day, taken out with what it did at the user's call, 2026-12-09, todopicknoskip);
// the card once some are picked. A narrow phone in the dark the same. No errors
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const TODOS = [
  { id: "a", text: "レポートを出す", done: false, due: "2026-12-09", createdAt: T("2026-12-01") },
  { id: "b", text: "英単語 50語", done: false, due: "2026-12-11", createdAt: T("2026-12-05") },
  { id: "c", text: "図書館の本を返す", done: false, createdAt: T("2026-12-06") },
];
const GONE = "きょうやるToDoを選ぶと、それだけを表示して集中できます。";
const MORNING = "おはようございます。きょうやるToDoを選んで、1日を始めましょう。選んだものだけを表示して集中できます。";
const LEAD = "きょうやるToDoを選んでください。選んだものは一覧から「きょうやる」に移り、それだけを表示して集中できます。";
const flat = (s) => (s ?? "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const todo = async (p, id) => (await ls(p, "todos")).find((t) => t.id === id);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
// the words anywhere in the page, shown or not (its scripts and styles left out)
const inPage = (p, s) => p.evaluate((s) => {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest("script, style, template") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  let t = "";
  for (let n = w.nextNode(); n; n = w.nextNode()) t += n.data;
  return t.replace(/\s+/g, "").includes(s.replace(/\s+/g, ""));
}, s);
// きょうやる's card: its parts in order, the words under its head, its buttons, the room from its head to its buttons
const card = (p) => p.evaluate(() => {
  const c = document.getElementById("tdFocusCard");
  if (!c || c.hidden || getComputedStyle(c).display === "none") return null;
  const head = c.querySelector(".td-fc-head"), acts = c.querySelector(".td-fc-acts"), b = c.getBoundingClientRect();
  return {
    parts: [...c.children].map((x) => x.className).join(), texts: [...c.querySelectorAll(".td-fc-text")].map((x) => x.textContent),
    text: c.innerText.replace(/\s+/g, ""), buttons: [...c.querySelectorAll("button")].map((x) => x.textContent.trim()),
    room: head && acts ? Math.round(acts.getBoundingClientRect().top - head.getBoundingClientRect().bottom) : null,
    inside: !!acts && [...acts.children].every((x) => { const r = x.getBoundingClientRect(); return r.left >= b.left - 0.5 && r.right <= b.right + 0.5; }),
  };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-12-09T18:30:00+09:00"), { deviceScaleFactor: 1 });
  await seed(p, { todos: TODOS }, "todo"); await p.waitForTimeout(900);

  // ① none picked, past the morning: the head, and right under it the buttons; the words gone with their line
  let c = await card(p);
  ok(!!c && c.parts === "td-fc-head,td-fc-acts" && c.texts.length === 0, "① the card: its head, then its buttons, no line between", c);
  ok(!!c && c.text.startsWith("きょうやる") && c.buttons.join() === "きょうやるを選ぶ", "① its head and its button (きょうは選ばない beside it till 2026-12-09)", c);
  ok(!!c && c.room >= 6 && c.room <= 10, "① no room left: from its head to its buttons, the card's gap alone", c);
  ok(!(await inPage(p, GONE)), "① 「きょうやるToDoを選ぶと、それだけを表示して集中できます。」 not anywhere in the page");

  // ② きょうやるを選ぶ: the sheet (its words at the top — 「きょうやるToDoを選んでください。…」 — taken out at the user's call,
  // 2026-12-17: todopickbynowords); one picked there, the card shows how far (as it did)
  await p.locator("#tdFocusCard button", { hasText: "きょうやるを選ぶ" }).click(); await p.waitForTimeout(700);
  const sheet = await p.evaluate(() => ({ title: document.getElementById("sheetTitle")?.textContent || "", body: (document.getElementById("tdPanelBody")?.innerText || "").replace(/\s+/g, "") }));
  ok(sheet.title === "きょうやるを選ぶ" && !sheet.body.includes(flat(LEAD)), "② きょうやるを選ぶ: the sheet, its words at the top gone (2026-12-17)", sheet);
  await p.click('#tdPanelBody [data-pick="a"]'); await p.waitForTimeout(400);
  await closeSheet(p);
  c = await card(p);
  ok((await todo(p, "a")).today === "2026-12-09" && !!c && c.text.includes("0/1") && c.buttons.includes("きょうやるだけ表示") && !c.buttons.includes("選び直す"), "② one picked: the card shows how far, as it did (選び直す beside きょうやるだけ表示: taken out, 2026-12-21)", c);
  ok(!(await inPage(p, GONE)), "② the words not there");

  // ③ 選び直す (under きょうやるだけ since 2026-12-21, the one beside きょうやるだけ表示 taken out), the one picked taken out,
  // back to the whole list: the offer again, without the words
  await p.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await p.waitForTimeout(900);
  await p.locator("#tdFocusCard button", { hasText: "選び直す" }).click(); await p.waitForTimeout(700);
  await p.click('#tdPanelBody [data-pick="a"]'); await p.waitForTimeout(400);
  await closeSheet(p);
  await p.locator("#tdFocusCard button", { hasText: "すべてのToDoに戻る" }).click(); await p.waitForTimeout(900);
  c = await card(p);
  ok(!(await todo(p, "a")).today && !!c && c.parts === "td-fc-head,td-fc-acts" && c.buttons.join() === "きょうやるを選ぶ" && !(await inPage(p, GONE)), "③ none picked again: the offer, without the words", c);

  // ④ opened again: the card as it was, without the words (its きょうは選ばない, the card away for the day: taken out at the
  // user's call, 2026-12-09, todopicknoskip)
  await p.reload(); await p.waitForTimeout(900);
  c = await card(p);
  ok(!!c && c.parts === "td-fc-head,td-fc-acts" && c.buttons.join() === "きょうやるを選ぶ" && !(await inPage(p, GONE)), "④ opened again: the card as it was, without the words", c);
  ok(p.errs.length === 0, "no errors on the page", p.errs);

  // ⑤ the morning: the same (its words, 「おはようございます。…」, kept under the head till they too were taken out at the
  // user's call, 2026-12-09, todonomorning)
  const m = await phone(b, new Date("2026-12-09T08:30:00+09:00"), { deviceScaleFactor: 1 });
  await seed(m, { todos: TODOS }, "todo"); await m.waitForTimeout(900);
  c = await card(m);
  ok(!!c && c.parts === "td-fc-head,td-fc-acts" && c.texts.length === 0 && !(await inPage(m, MORNING)), "⑤ the morning: its head, then its buttons (「おはようございます。…」: taken out, 2026-12-09)", c);
  ok(!!c && c.buttons.join() === "きょうやるを選ぶ" && !(await inPage(m, GONE)), "⑤ its button; the words taken out not there", c);
  ok(m.errs.length === 0, "no errors on the page (the morning)", m.errs);

  // ⑥ a narrow phone in the dark, at night: the same, its buttons inside the card
  const n = await phone(b, new Date("2026-12-09T21:00:00+09:00"), { viewport: { width: 320, height: 700 }, colorScheme: "dark", deviceScaleFactor: 1 });
  await seed(n, { todos: TODOS }, "todo"); await n.waitForTimeout(900);
  c = await card(n);
  ok(!!c && c.parts === "td-fc-head,td-fc-acts" && c.texts.length === 0 && c.room >= 6 && c.room <= 10 && c.inside, "⑥ 320, dark: its head, then its buttons, inside the card, no room left", c);
  ok(!(await inPage(n, GONE)), "⑥ the words not there");
  ok(n.errs.length === 0, "no errors on the page (320, dark)", n.errs);

  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
