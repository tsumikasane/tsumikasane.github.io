// ToDo (the user's call, 2026-12-09: 「Todoの「きょうは選ばない」機能を削除して」): きょうやる's card, none picked, offers
// 「きょうやるを選ぶ」 alone: 「きょうは選ばない」 (the card away for the rest of the day) taken out with what it did, nowhere
// in the page, in the morning too, on a narrow phone in the dark too. A mark of it left on this device from before (pressed
// today): the card there all the same, the mark left as it was (きょうやるだけ表示 too). Opened again, the card there.
// きょうやるを選ぶ, きょうやるだけ表示 and すべてのToDoに戻る as they were. The ToDos as they were but the one picked; no errors
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const TODOS = [
  { id: "a", text: "レポートを出す", done: false, due: "2026-12-09", createdAt: T("2026-12-01") },
  { id: "b", text: "英単語 50語", done: false, due: "2026-12-11", createdAt: T("2026-12-05") },
  { id: "c", text: "図書館の本を返す", done: false, createdAt: T("2026-12-06") },
];
const GONE = "きょうは選ばない";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const raw = (p, k) => p.evaluate(({ P, k }) => localStorage.getItem(P + k), { P, k });
// the card (null when not shown): its words, its buttons, its parts, its buttons inside it
const card = (p) => p.evaluate(() => {
  const box = document.getElementById("tdFocusCard");
  if (!box || box.hidden || !box.getClientRects().length) return null;
  const b = box.getBoundingClientRect(), btns = [...box.querySelectorAll("button")];
  return { text: box.innerText.replace(/\s+/g, " ").trim(), buttons: btns.map((x) => x.textContent.trim()), parts: [...box.children].map((x) => x.className).join(),
    inside: btns.every((x) => { const r = x.getBoundingClientRect(); return r.left >= b.left - 0.5 && r.right <= b.right + 0.5 && r.top >= b.top - 0.5 && r.bottom <= b.bottom + 0.5; }) };
});
// the words anywhere in the page, shown or not (its scripts and styles left out), and a button saying them
const inPage = (p) => p.evaluate((g) => {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest("script, style, template") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  let s = "";
  for (let n = w.nextNode(); n; n = w.nextNode()) s += n.data;
  return s.includes(g) || [...document.querySelectorAll("button, [aria-label]")].some((x) => (x.textContent || "").includes(g) || (x.getAttribute("aria-label") || "").includes(g));
}, GONE);
const shut = async (p) => { await p.evaluate(() => { const s = document.getElementById("daySheet"); if (s.open) s.close(); }); await p.waitForTimeout(600); };
const device = async (b, when, o = {}, mark = null) => {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1, ...o });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos: TODOS }, "todo");
  if (mark) { await p.evaluate(({ P, mark }) => localStorage.setItem(P + "tdPickSkip", mark), { P, mark }); await p.reload(); }
  await p.waitForTimeout(900);
  return p;
};
(async () => {
  const b = await chromium.launch();

  // ① none picked, past the morning: the card offers きょうやるを選ぶ alone; 「きょうは選ばない」 nowhere
  const p = await device(b, "2026-12-09T18:30:00+09:00");
  let c = await card(p);
  ok(!!c && c.text.startsWith("きょうやる") && J(c.buttons) === J(["きょうやるを選ぶ"]), "① the card: きょうやるを選ぶ alone", c);
  ok(!(await inPage(p)), "① 「きょうは選ばない」 nowhere in the page");
  ok(!!c && c.parts === "td-fc-head,td-fc-acts" && c.inside, "① its head, then its one button, inside it", c);

  // ② opened again: the card there (nothing took it away for the day)
  await p.reload(); await p.waitForTimeout(900);
  c = await card(p);
  ok(!!c && J(c.buttons) === J(["きょうやるを選ぶ"]) && !(await inPage(p)), "② opened again: the card there, as it was", c);
  ok(p.errs.length === 0, "② no errors", p.errs);
  await p.context().close();

  // ③ a mark of 「きょうは選ばない」 left on this device from before, pressed today: the card there all the same, the mark kept
  const q = await device(b, "2026-12-09T18:30:00+09:00", {}, "2026-12-09");
  c = await card(q);
  ok(!!c && J(c.buttons) === J(["きょうやるを選ぶ"]) && !(await inPage(q)), "③ an old mark of today's: the card there all the same", c);
  ok((await raw(q, "tdPickSkip")) === "2026-12-09", "③ the mark left as it was", await raw(q, "tdPickSkip"));

  // ④ きょうやるを選ぶ, one picked; きょうやるだけ表示, すべてのToDoに戻る: as they were; the mark still left as it was
  await q.locator("#tdFocusCard button", { hasText: "きょうやるを選ぶ" }).click(); await q.waitForTimeout(700);
  ok((await q.evaluate(() => document.getElementById("sheetTitle").textContent)) === "きょうやるを選ぶ", "④ きょうやるを選ぶ: the sheet to pick");
  await q.click('#tdPanelBody [data-pick="a"]'); await q.waitForTimeout(400);
  await shut(q);
  c = await card(q);
  ok(!!c && c.text.includes("0/1") && c.buttons.includes("きょうやるだけ表示") && !c.buttons.includes("選び直す") && !c.buttons.includes(GONE), "④ one picked: how far, its buttons (選び直す beside きょうやるだけ表示: taken out, 2026-12-21)", c);
  await q.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await q.waitForTimeout(1000);
  c = await card(q);
  ok(!!c && c.buttons.includes("すべてのToDoに戻る") && c.buttons.includes("選び直す") && !(await inPage(q)), "④ きょうやるだけ表示: today's alone, as it was (its 選び直す kept)", c);
  await q.locator("#tdFocusCard button", { hasText: "すべてのToDoに戻る" }).click(); await q.waitForTimeout(1000);
  c = await card(q);
  ok(!!c && c.text.includes("0/1") && c.buttons.includes("きょうやるだけ表示"), "④ すべてのToDoに戻る: the list, the card at its foot", c);
  ok((await raw(q, "tdPickSkip")) === "2026-12-09", "④ the mark still left as it was", await raw(q, "tdPickSkip"));
  const ts = await ls(q, "todos");
  ok(J(ts.map((t) => [t.id, t.today || null, t.done])) === J([["a", "2026-12-09", false], ["b", null, false], ["c", null, false]]), "④ the ToDos as they were, but the one picked", ts.map((t) => [t.id, t.today, t.done]));
  ok(q.errs.length === 0, "④ no errors", q.errs);
  await q.context().close();

  // ⑤ the morning: きょうやるを選ぶ alone (its words, 「おはようございます。…」: taken out at the user's call, 2026-12-09,
  // todonomorning)
  const m = await device(b, "2026-12-09T08:30:00+09:00");
  c = await card(m);
  ok(!!c && !c.text.includes("おはようございます") && J(c.buttons) === J(["きょうやるを選ぶ"]) && !(await inPage(m)), "⑤ the morning: きょうやるを選ぶ alone (its words: taken out, 2026-12-09)", c);
  ok(m.errs.length === 0, "⑤ no errors", m.errs);
  await m.context().close();

  // ⑥ a narrow phone in the dark, at night: the same, the button inside the card
  const n = await device(b, "2026-12-09T21:00:00+09:00", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  c = await card(n);
  ok(!!c && J(c.buttons) === J(["きょうやるを選ぶ"]) && c.inside && !(await inPage(n)), "⑥ 320, dark: きょうやるを選ぶ alone, inside the card", c);
  ok(n.errs.length === 0, "⑥ no errors", n.errs);

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
