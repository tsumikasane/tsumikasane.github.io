// #950 (2026-12-29): the pressable things are pressed where they are drawn, and stand tall enough to press.
// The user's call: 「ボタンが押しやすいかどうか…ユーザーの使いやすさを特に重点的にチェックしてバグ修正」. What was found by measuring
// every page: the gear lay over the ＋ beside it (目標), 上へ lay over 下へ (運動のメニュー, 費目), the arrows of three calendars
// lay under what came after them, five things stood under 32px tall, and pressing two buttons on an iPhone threw.
const { chromium } = require("playwright");
const { phone, seed, P, URL0 } = require("./lib");
const { NOW, data: mk } = require("./seed");
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
let fails = 0;
const ok = (c, what, got) => { if (!c) { fails++; console.log("FAIL", what, got === undefined ? "" : JSON.stringify(got).slice(0, 400)); } };
// every one of sel that is drawn, brought into sight and pressed at its middle and at the middle of its four sides (a round
// button has no corners to press): what is hit is it
const hits = (p, sel) => p.evaluate((sel) => {
  const out = { n: 0, bad: [] };
  for (const e of document.querySelectorAll(sel)) {
    if (!e.getClientRects().length) continue;
    e.scrollIntoView({ block: "center" });
    const r = e.getBoundingClientRect(); out.n++;
    for (const [fx, fy] of [[.5, .5], [.5, .12], [.5, .88], [.1, .5], [.9, .5]]) {
      const t = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy);
      if (!(t && (t === e || e.contains(t)))) out.bad.push(`${e.id || e.getAttribute("aria-label") || e.className} ${fx},${fy} -> ${t ? t.id || t.getAttribute("aria-label") || t.className || t.tagName : "nothing"}`);
    }
  }
  return out;
}, sel);
const tall = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((e) => e.getClientRects().length).map((e) => Math.round(e.getBoundingClientRect().height)), sel);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW); p.setDefaultTimeout(8000);
  const d = mk();
  const open = async (hash, key, v) => { if (key) await p.evaluate(([k, v]) => localStorage.setItem(k, v), [P + key, v]); await p.goto(URL0 + "#" + hash); await p.reload(); await p.waitForTimeout(700); };
  const press = (sel, text) => p.evaluate(([sel, text]) => { const x = [...document.querySelectorAll(sel)].find((e) => e.getClientRects().length && (!text || e.textContent.trim() === text)); if (x) x.click(); return !!x; }, [sel, text]);

  // 1. 目標: the gear and the ＋ beside it, each over its whole box
  await seed(p, d, "goal");
  let h = await hits(p, "#sec-goal .title-row .icon-btn");
  ok(h.n >= 2 && !h.bad.length, "1 目標: the gear and the ＋ are each pressed over their whole box", h);
  // 2. 目標's fold heads (18px of words): reached 8px above and below them, and what was pressed there before was nothing
  const fold = await p.evaluate(() => { const o = { n: 0, bad: [] }; for (const e of document.querySelectorAll(".g18-fold-head")) { if (!e.getClientRects().length) continue; e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); o.n++; for (const y of [r.top - 8, r.bottom + 8]) { const t = document.elementFromPoint(r.left + r.width / 2, y); if (!(t && (t === e || e.contains(t) || (y > r.top && t.closest("button, a, [role=button], summary, label, input, select"))))) o.bad.push(Math.round(y - r.top) + " -> " + (t ? t.className || t.tagName : "nothing")); } } return o; }); // (under it, a row of its own to press may come first)
  ok(fold.n > 0 && !fold.bad.length, "2 目標: a card's fold head is reached 8px past its words", fold);

  // 3. 家計簿の設定: 上へ and 下へ of the rows, each over its whole box
  await open("money", "moneyPart", "book");
  ok((await tall(p, "#exFind")).every((x) => x >= 36) && (await tall(p, "#exFind")).length === 1, "3a 明細を探す stands 36px tall", await tall(p, "#exFind"));
  await p.tap("#moneySettings"); await p.waitForTimeout(600);
  h = await hits(p, "#daySheet .wo-move-btns .icon-btn");
  ok(h.n >= 4 && !h.bad.length, "3b 家計簿の設定: 上へ and 下へ are each pressed over their whole box", h);

  // 4. the arrows of three calendars
  await open("diet", "dietPart", "weight");
  h = await hits(p, ".bd2-cal-nav .icon-btn");
  ok(h.n >= 2 && !h.bad.length, "4a からだ: the calendar's arrows are pressed over their whole box", h);
  await open("routine");
  h = await hits(p, ".rt-cal-nav .icon-btn");
  ok(h.n >= 2 && !h.bad.length, "4b ルーティーン: the calendar's arrows are pressed over their whole box", h);
  await p.evaluate(() => { const m = document.getElementById("rt5Mic"); if (m) m.hidden = false; }); // (the mic shows only where the browser can listen: shown here to press it)
  h = await hits(p, "#rt5Mic");
  ok(h.n === 1 && !h.bad.length, "4d ルーティーン: the mic is pressed over its whole box", h);
  ok((await tall(p, "#rtList input.rt-name")).length > 0 && (await tall(p, "#rtList input.rt-name")).every((x) => x >= 36), "4e ルーティーン: an item's name field stands 36px tall", await tall(p, "#rtList input.rt-name"));
  await open("todo", "td5View", JSON.stringify({ month: true }));
  await press("#todoWeek"); await p.waitForTimeout(600); // (the sheet of 週・月, with 1か月 chosen)
  h = await hits(p, ".td5-cal-top .icon-btn");
  ok(h.n >= 2 && !h.bad.length, "4c ToDo の月: the calendar's arrows are pressed over their whole box", h);

  // 5. 運動: グラフにするもの stands 36px tall; the menu's 上へ and 下へ
  await open("diet", "dietPart", "workout");
  ok((await tall(p, "#woChartPick")).every((x) => x >= 36) && (await tall(p, "#woChartPick")).length === 1, "5a 運動: グラフにするもの stands 36px tall", await tall(p, "#woChartPick"));
  await press(".wo-edit"); await p.waitForTimeout(600);
  h = await hits(p, ".wo-move-btns .icon-btn");
  ok(h.n >= 4 && !h.bad.length, "5b 運動のメニュー: 上へ and 下へ are each pressed over their whole box", h);

  // 6. nothing thrown on an iPhone by まとめて選ぶ (目標) and 固定費を追加 (家計簿の設定): what a press took out of the page
  // is skipped as the place is kept. (A guard only: the error was met while every page was measured, 2026-12-29, and the
  // presses below did not bring it back on the version before, so this case passes there too)
  const q = await phone(b, NOW, { userAgent: UA }); q.setDefaultTimeout(8000);
  q.on("console", (m) => { if (m.type() === "error" && /TypeError|ReferenceError/.test(m.text())) q.errs.push("console: " + m.text().slice(0, 200)); }); // (what is caught and written to the console counts too)
  await seed(q, d, "goal");
  const tapText = async (text) => { const at = await q.evaluate((text) => { const x = [...document.querySelectorAll("button")].find((e) => e.getClientRects().length && e.textContent.trim() === text); if (!x) return null; x.scrollIntoView({ block: "center" }); const r = x.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, text); if (!at) return false; await q.waitForTimeout(150); await q.touchscreen.tap(at[0], at[1]); await q.waitForTimeout(120); await q.evaluate(() => { const d = document.querySelector("dialog[open]"); if (d) d.scrollTop += 60; else scrollBy(0, 60); }); await q.waitForTimeout(600); return true; };
  ok(await tapText("まとめて選ぶ"), "6a 目標 has まとめて選ぶ");
  ok(!q.errs.length, "6a pressing まとめて選ぶ on an iPhone throws nothing", q.errs);
  await q.evaluate(([k, v]) => localStorage.setItem(k, v), [P + "moneyPart", "book"]);
  await q.goto(URL0 + "#money"); await q.reload(); await q.waitForTimeout(700);
  await q.tap("#moneySettings"); await q.waitForTimeout(600);
  ok(await tapText("固定費を追加"), "6b 家計簿の設定 has 固定費を追加");
  ok(!q.errs.length, "6b pressing 固定費を追加 on an iPhone throws nothing", q.errs);

  // 7. ことばで探す (つみかさねの設定): the Enter that settles a conversion leaves the keyboard up; a plain Enter puts it away
  await open("tsumi");
  await p.tap("#tsumiSettings"); await p.waitForTimeout(600);
  const ime = await p.evaluate(() => { const f = document.getElementById("tsumiFind"); f.focus(); f.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", isComposing: true, bubbles: true })); const kept = document.activeElement === f; f.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); return [kept, document.activeElement === f]; });
  ok(ime[0] === true && ime[1] === false, "7 ことばで探す: Enter while converting keeps the field; a plain Enter leaves it", ime);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
