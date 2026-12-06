// ToDo (the user's call, 2026-12-06, asked twice: 「Todoの期限カレンダーの「ToDoを、期限の日に並べました。」「この月に
// 期限のToDoはありません\n日を押すと、その日のToDoが出ます。」の文言を削除して」): 見通し's 1か月 (期限カレンダー) without
// the words over it (「…ToDoを、期限の日に並べました。」, a list's 「「○」のToDoを…」 too), an empty month's 「この月に期限の
// ToDoはありません」 (its line gone, the days the last in the card) and 「日を押すと、その日のToDoが出ます。」 under it: no
// gap left. Kept: 1週間 / 1か月, the month's 「この月の期限 ○ 件（まだ ○ 件・期限切れ ○ 件）」, each day's count (red when
// gone by), ‹ ›, a day pressed showing its ToDos with 「○に追加」 (and 「この日が期限のToDoはありません。」), pressed again
// shut. The ToDos as they were. No sideways scroll at 320 wide; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-06", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const GONE = ["期限の日に並べました", "この月に期限のToDoはありません", "日を押すと、その日のToDoが出ます"];
// 12月: 12/10 two (レポートを出す, プレゼン準備), 12/04 one gone by, 12/02 one done, 12/15 one in 買い物; 1月: none
const DATA = () => ({
  todos: [
    { id: "a", text: "レポートを出す", done: false, due: "2026-12-10", createdAt: T0 },
    { id: "b", text: "プレゼン準備", done: false, due: "2026-12-10", createdAt: T0 + 1 },
    { id: "c", text: "申込書を出す", done: false, due: "2026-12-04", createdAt: T0 + 2 },
    { id: "d", text: "本を返す", done: true, doneAt: T0 - 86400e3, due: "2026-12-02", createdAt: T0 + 3 },
    { id: "e", text: "牛乳を買う", done: false, due: "2026-12-15", listId: "l1", createdAt: T0 + 4 },
    { id: "f", text: "部屋の掃除", done: false, due: "", createdAt: T0 + 5 },
  ],
  todoLists: [{ id: "l1", name: "買い物", createdAt: T0 }],
});
// the sheet's body: its words, what's in it, the gap between 1週間/1か月 and the card (and the seg's own margin), the card the
// last, the month's line, the days with a count, a day's list and its 追加, what's under the days in the card and how far the
// card goes past it (and its own padding)
const look = (p) => p.evaluate(() => {
  const body = document.getElementById("tdPanelBody"), kids = [...body.children], seg = body.querySelector(".td5-week-seg"), card = body.querySelector(".td5-cal");
  const inCard = card ? [...card.children] : [], last = inCard[inCard.length - 1], sum = body.querySelector(".td5-cal-sum");
  return { title: document.getElementById("sheetTitle").textContent, text: body.innerText.replace(/\s+/g, ""), kids: kids.map((k) => k.className || k.tagName),
    lead: !!body.querySelector(".td-panel-lead"), gap: seg && card ? Math.round(card.getBoundingClientRect().top - seg.getBoundingClientRect().bottom) : null,
    segMargin: seg ? parseFloat(getComputedStyle(seg).marginBottom) : null, cardLast: kids[kids.length - 1] === card, ym: body.querySelector(".td5-cal-ym")?.textContent ?? null,
    sum: sum ? sum.textContent : null, counts: [...body.querySelectorAll(".td5-cal-day")].filter((x) => x.querySelector(".td5-cal-c")).map((x) => [x.querySelector(".td5-cal-n").textContent, x.querySelector(".td5-cal-c").textContent, /late/.test(x.className)]),
    head: body.querySelector("h3.group-head")?.textContent ?? null, list: [...body.querySelectorAll(".td5-cal-list .row-link")].map((x) => x.textContent),
    empty: body.querySelector(".card.empty")?.textContent ?? null, add: body.querySelector(".td-plan-go button")?.textContent ?? null,
    lastInCard: last?.className || null, under: card && last ? Math.round(card.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null,
    pad: card ? parseFloat(getComputedStyle(card).paddingBottom) : null, side: document.documentElement.scrollWidth - innerWidth };
});
const said = (s) => GONE.filter((w) => s.text.includes(w));
const day = async (p, label) => { await p.click(`.td5-cal-day[aria-label^="${label}"]`); await wait(p, 300); };
async function device(b, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 800);
  return p;
}
async function month(p) {
  await p.click("#todoWeek"); await wait(p, 700);
  await p.locator(".td5-week-seg button", { hasText: "1か月" }).click(); await wait(p, 500);
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 見通し → 1か月 (12月): no 「ToDoを、期限の日に並べました。」 over it; 1週間/1か月 then the card, nothing between (the gap
  // the seg's own margin); the month's line and the days' counts as before; no 「日を押すと、その日のToDoが出ます。」, the card the last
  await month(p);
  let s = await look(p);
  ok(s.title === "期限カレンダー" && s.ym === "2026年12月", "1. 1か月: 期限カレンダー, 2026年12月", { title: s.title, ym: s.ym });
  ok(!said(s).length && !s.lead, "1. no 「ToDoを、期限の日に並べました。」 over it, nor 「日を押すと、その日のToDoが出ます。」", { said: said(s), lead: s.lead });
  ok(s.kids.length === 2 && s.gap === s.segMargin && s.cardLast, "1. 1週間/1か月 then the card, nothing between nor under (no gap)", { kids: s.kids, gap: s.gap, segMargin: s.segMargin });
  ok(s.sum === "この月の期限 5 件（まだ 4 件・期限切れ 1 件）" && J(s.counts) === J([["4", "1", true], ["10", "2", false], ["15", "1", false]]), "1. the month's line and the days' counts (4th red) as before", { sum: s.sum, counts: s.counts });

  // 2. 12/10 pressed: its ToDos and 「12/10（木）に追加」 as before; pressed again: shut, and nothing under the card
  await day(p, "12月10日");
  s = await look(p);
  ok(s.head === "12月10日（木）が期限のToDo" && J([...s.list].sort()) === J(["プレゼン準備", "レポートを出す"]) && s.add === "12/10（木）に追加" && !said(s).length, "2. a day pressed: its 2 ToDos and 「12/10（木）に追加」", { head: s.head, list: s.list, add: s.add });
  await day(p, "12月10日");
  s = await look(p);
  ok(!s.list.length && s.head === null && s.add === null && s.kids.length === 2 && s.cardLast && !said(s).length, "2. pressed again: shut, no 「日を押すと、…」, the card the last", { kids: s.kids, said: said(s) });

  // 3. › (2027年1月, no 期限): no 「この月に期限のToDoはありません」, its line gone, the days the last in the card (no gap); a day
  // pressed there: 「この日が期限のToDoはありません。」 and 追加 as before
  await p.click('.td5-cal-top [aria-label="次の月"]'); await wait(p, 400);
  s = await look(p);
  ok(s.ym === "2027年1月" && s.sum === null && !s.counts.length && !said(s).length, "3. an empty month: no 「この月に期限のToDoはありません」, no line", { ym: s.ym, sum: s.sum, said: said(s) });
  ok(s.lastInCard === "td5-cal-grid" && s.under === s.pad && s.kids.length === 2 && s.cardLast, "3. the days the last in the card, nothing left under them (no gap)", { last: s.lastInCard, under: s.under, pad: s.pad, kids: s.kids });
  await day(p, "1月8日");
  s = await look(p);
  ok(s.empty === "この日が期限のToDoはありません。" && s.add === "2027/1/8（金）に追加" && !said(s).length, "3. a day with none: 「この日が期限のToDoはありません。」 and 追加 as before", { empty: s.empty, add: s.add });
  await day(p, "1月8日");
  await p.click('.td5-cal-top [aria-label="前の月"]'); await wait(p, 400);
  ok((await look(p)).ym === "2026年12月", "3. ‹ back to 12月");

  // 4. 1週間 as before
  await p.locator(".td5-week-seg button", { hasText: "1週間" }).click(); await wait(p, 400);
  s = await look(p);
  ok(s.title === "週の見通し" && (await p.$(".td-week")) && !said(s).length, "4. 1週間: 週の見通し as before", { title: s.title });
  await p.click("#sheetDone"); await wait(p, 500);

  // 5. 買い物 picked: 1か月 with its own (12/15), no 「「買い物」のToDoを、期限の日に並べました。」
  await p.locator("#todoTabs button", { hasText: "買い物" }).click(); await wait(p, 500);
  await month(p);
  s = await look(p);
  ok(s.title === "期限カレンダー" && s.sum === "この月の期限 1 件（まだ 1 件）" && J(s.counts) === J([["15", "1", false]]) && !said(s).length && !s.text.includes("「買い物」の") && s.kids.length === 2, "5. a list: its own, no 「「買い物」のToDoを、…」", { title: s.title, sum: s.sum, counts: s.counts, kids: s.kids });
  await p.click("#sheetDone"); await wait(p, 500);
  await p.locator("#todoTabs button", { hasText: "ぜんぶ" }).click(); await wait(p, 400);

  // 6. the ToDos as they were; no errors; the real notification server never asked
  const kept = (await ls(p, "todos")).map((t) => `${t.id}:${t.text}:${t.due || "-"}:${!!t.done}`).sort();
  ok(J(kept) === J(DATA().todos.map((t) => `${t.id}:${t.text}:${t.due || "-"}:${!!t.done}`).sort()), "6. the ToDos as they were", kept);
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. 320 wide: 1か月, none of the words, the card the last, no sideways scroll
  const q = await device(b, 320);
  await month(q);
  s = await look(q);
  ok(s.title === "期限カレンダー" && !said(s).length && s.kids.length === 2 && s.gap === s.segMargin && s.side <= 0, "7. 320 wide: none of the words, no gap, no sideways scroll", { said: said(s), kids: s.kids, gap: s.gap, side: s.side });
  ok(!q.errs.length && !q.real.length, "7. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
