// ToDo (the user's call, 2026-12-09: 「Todoの「おはようございます。きょうやるToDoを選んで、1日を始めましょう。選んだものだけを
// 表示して集中できます。」の文言を削除して」): きょうやる's card, none picked, before 11:00: its words taken out with their
// line, as past the morning since the user's call earlier that day (todofocusnowords): its head, and right under it its
// button (きょうやるを選ぶ), no room left; the words, nor a bit of them, anywhere in the page, at 08:30, at 02:30 and at
// 10:59 (11:00 and 18:30 as they were). Kept as they were: きょうやるを選ぶ (the sheet, its words at the top); one picked
// there, the card with how far (0/1, きょうやるだけ表示, 選び直す); 選び直す, none picked again, the offer without the words;
// opened again, the same. The ToDos as they were but the one picked. A narrow phone in the dark the same, its button inside
// the card, no sideways scroll. No errors; the real notification server never asked
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-09";
const T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const TODOS = [
  { id: "a", text: "レポートを出す", done: false, due: "2026-12-09", createdAt: T("2026-12-01") },
  { id: "b", text: "英単語 50語", done: false, due: "2026-12-11", createdAt: T("2026-12-05") },
  { id: "c", text: "図書館の本を返す", done: false, createdAt: T("2026-12-06") },
];
const GONE = "おはようございます。きょうやるToDoを選んで、1日を始めましょう。選んだものだけを表示して集中できます。";
const BITS = ["おはようございます", "1日を始めましょう", "選んだものだけを表示して集中できます"];
const LEAD = "きょうやるToDoを選んでください。選んだものは一覧から「きょうやる」に移り、それだけを表示して集中できます。";
const flat = (s) => (s ?? "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
// the words, or the bits of them found, anywhere in the page, shown or not (its scripts and styles left out)
const inPage = (p) => p.evaluate((bits) => {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest("script, style, template") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  let t = "";
  for (let n = w.nextNode(); n; n = w.nextNode()) t += n.data;
  t = t.replace(/\s+/g, "");
  return bits.filter((s) => t.includes(s));
}, [flat(GONE), ...BITS]);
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
const offer = (c) => !!c && c.parts === "td-fc-head,td-fc-acts" && c.texts.length === 0 && J(c.buttons) === J(["きょうやるを選ぶ"]);
async function device(b, hm, o = {}) {
  const p = await phone(b, new Date(`${DAY}T${hm}:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { todos: TODOS }, "todo"); await p.waitForTimeout(900);
  return p;
}
(async () => {
  const b = await chromium.launch();

  // ① the morning (08:30), none picked: the head, and right under it its button; the words gone with their line
  const p = await device(b, "08:30");
  let c = await card(p);
  ok(offer(c), "① 08:30, none picked: the card is its head, then its button, no line between", c);
  ok(!!c && c.text === "きょうやるきょうやるを選ぶ", "① nothing else in it", c);
  ok(!!c && c.room >= 6 && c.room <= 10, "① no room left: from its head to its button, the card's gap alone", c);
  let found = await inPage(p);
  ok(!found.length, "① 「おはようございます。…」 not anywhere in the page, nor a bit of it", found);

  // ② きょうやるを選ぶ: the sheet (its words at the top — 「きょうやるToDoを選んでください。…」 — taken out at the user's call,
  // 2026-12-17: todopickbynowords); one picked there, the card shows how far (as it did)
  await p.locator("#tdFocusCard button", { hasText: "きょうやるを選ぶ" }).click(); await p.waitForTimeout(700);
  const sheet = await p.evaluate(() => ({ title: document.getElementById("sheetTitle")?.textContent || "", body: (document.getElementById("tdPanelBody")?.innerText || "").replace(/\s+/g, "") }));
  ok(sheet.title === "きょうやるを選ぶ" && !sheet.body.includes(flat(LEAD)), "② きょうやるを選ぶ: the sheet, its words at the top gone (2026-12-17)", sheet);
  await p.click('#tdPanelBody [data-pick="a"]'); await p.waitForTimeout(400);
  await closeSheet(p);
  c = await card(p);
  ok(!!c && c.text.includes("0/1") && c.buttons.includes("きょうやるだけ表示") && !c.buttons.includes("選び直す"), "② one picked: the card shows how far, as it did (選び直す beside きょうやるだけ表示: taken out, 2026-12-21)", c);
  const ts = await ls(p, "todos");
  ok(J(ts.map((t) => [t.id, t.today || null, t.done])) === J([["a", DAY, false], ["b", null, false], ["c", null, false]]), "② the ToDos as they were, but the one picked", ts.map((t) => [t.id, t.today, t.done]));

  // ③ 選び直す (under きょうやるだけ since 2026-12-21, the one beside きょうやるだけ表示 taken out), the one picked taken out,
  // back to the whole list: the offer again, without the words
  await p.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await p.waitForTimeout(900);
  await p.locator("#tdFocusCard button", { hasText: "選び直す" }).click(); await p.waitForTimeout(700);
  await p.click('#tdPanelBody [data-pick="a"]'); await p.waitForTimeout(400);
  await closeSheet(p);
  await p.locator("#tdFocusCard button", { hasText: "すべてのToDoに戻る" }).click(); await p.waitForTimeout(900);
  c = await card(p); found = await inPage(p);
  ok(!(await ls(p, "todos")).find((t) => t.id === "a").today && offer(c) && !found.length, "③ none picked again: the offer, without the words", { c, found });

  // ④ opened again: the same
  await p.reload(); await p.waitForTimeout(900);
  c = await card(p); found = await inPage(p);
  ok(offer(c) && !found.length, "④ opened again: the same, without the words", { c, found });
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ⑤ in the night's small hours (02:30) and at the morning's last minute (10:59) the same; past it (11:00, 18:30) as it was
  for (const hm of ["02:30", "10:59", "11:00", "18:30"]) {
    const q = await device(b, hm);
    c = await card(q); found = await inPage(q);
    ok(offer(c) && c.room >= 6 && c.room <= 10 && !found.length, `⑤ ${hm}: its head, then its button, the words not there`, { c, found });
    ok(!q.errs.length && !q.real.length, `⑤ ${hm}: no page errors, the real notification server never asked`, { errs: q.errs, real: q.real });
    await q.context().close();
  }

  // ⑥ a narrow phone in the dark, in the morning: the same, its button inside the card, no sideways scroll
  const n = await device(b, "08:30", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  c = await card(n); found = await inPage(n);
  const wide = await n.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  ok(offer(c) && c.room >= 6 && c.room <= 10 && c.inside && !wide, "⑥ 320, dark, 08:30: its head, then its button inside the card, no sideways scroll", { c, wide });
  ok(!found.length, "⑥ the words not there", found);
  ok(!n.errs.length && !n.real.length, "⑥ no page errors, the real notification server never asked", { errs: n.errs, real: n.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
