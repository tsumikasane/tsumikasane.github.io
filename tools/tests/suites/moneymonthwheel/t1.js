// 家計簿's month over まとめ and バイト (the user's call, 2026-12-14: 「「前月 翌月」家計簿まとめバイトページのこの文言を削除して。
// 代わりに「2026年12月」だけ残し、ドラムロール式で月を選択できるようにして」): ‹ 前月 and 翌月 › gone, the month alone, a
// button; pressed, the wheels (年・月) at the month shown; 完了 goes to the month picked, putting the sheet away keeps it;
// 今月へ (kept then): taken out at the user's call, 2026-12-19, 「64をお願い」, the month picked on the wheels alone; バイト's 勤務カレンダー follows; none over 家計簿's own part (as before); by the keyboard, back on the button;
// dark and 320 wide; no errors; the real notification server never asked. (Made-up amounts, notes and job)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { pickMoneyMonth } = require("../r17/moneymonth");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-14";
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const X = (id, date, amount, memo) => ({ id, date, kind: "out", category: "食費", amount, memo, createdAt: T0 });
const DATA = {
  expenses: [X("d1", "2026-12-05", 5000, "例のメモ"), X("n1", "2026-11-20", 3000, "例のメモB")],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, cutoff: 0, payday: 25, color: "blue" }], updatedAt: T0 }],
};
const nav = (p) => p.evaluate(() => {
  const n = document.getElementById("monthNav"), b = document.getElementById("moneyMonthBtn"), r = b?.getBoundingClientRect(), cs = b && getComputedStyle(b);
  return { shown: !n.hidden && !!n.getClientRects().length, text: n.innerText.replace(/\s+/g, " ").trim(), btn: b?.textContent || null,
    buttons: [...n.querySelectorAll("button")].map((x) => x.textContent.trim()), steps: n.querySelectorAll(".navbtn, .cur").length,
    popup: b?.getAttribute("aria-haspopup"), h: r ? Math.round(r.height) : 0, left: r ? Math.round(r.left) : 0, right: r ? Math.round(r.right) : 0,
    color: cs?.color, bg: cs?.backgroundColor, wide: document.scrollingElement.scrollWidth };
});
const sheet = (p) => p.evaluate(() => ({ open: !!document.getElementById("daySheet")?.open, wheels: !!document.querySelector("#mpWheels")?.getClientRects().length,
  y: document.querySelector('#mpWheels [id^="mpY-"][aria-selected="true"]')?.id || null, m: document.querySelector('#mpWheels [id^="mpM-"][aria-selected="true"]')?.id || null }));
const statsText = (p) => p.evaluate(() => document.getElementById("moneyStats").innerText);
const part = async (p, x) => { await p.click(`#moneyParts button[data-part="${x}"]`); await wait(p, 500); };
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money"); await wait(p, 700);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. まとめ: the month alone, a button; no ‹ 前月 nor 翌月 ›; no 今月へ on this month
  await part(p, "stats");
  let n = await nav(p);
  ok(n.shown && n.btn === "2026年12月" && n.buttons.length === 1 && !/前月|翌月|‹|›/.test(n.text) && !n.steps && n.popup === "dialog", "1. まとめ: 「2026年12月」だけ（前月・翌月なし）", n);
  ok(n.h >= 44, "1. 押しやすい高さ（44以上）", n.h);
  // 2. pressed: the wheels at the month shown
  await p.click("#moneyMonthBtn"); await wait(p, 600);
  let s = await sheet(p);
  ok(s.open && s.wheels && s.y === "mpY-2026" && s.m === "mpM-12", "2. 押すと年・月のドラムロール（2026年12月から）", s);
  // 3. 11月 picked, 完了: the month moves, まとめ with it; no 今月へ (taken out, 2026-12-19)
  await p.click("#mpM-11"); await wait(p, 550); await p.click("#sheetDone"); await wait(p, 700);
  n = await nav(p); let t = await statsText(p);
  ok(!(await sheet(p)).open && n.btn === "2026年11月" && n.buttons.length === 1 && !n.text.includes("今月へ") && !/前月|翌月/.test(n.text), "3. 11月を選んで完了 → 2026年11月（今月へは出ない）", n);
  ok(t.includes("例のメモB"), "3. まとめも11月に", t.slice(0, 200));
  // 4. put away without 完了: the month kept
  await p.click("#moneyMonthBtn"); await wait(p, 600);
  s = await sheet(p);
  ok(s.y === "mpY-2026" && s.m === "mpM-11", "4. 開き直すと11月から", s);
  await p.click("#mpM-9"); await wait(p, 550); await p.keyboard.press("Escape"); await wait(p, 800);
  n = await nav(p);
  ok(!(await sheet(p)).open && n.btn === "2026年11月", "4. 9月を回しても、完了せずに閉じれば11月のまま", n.btn);
  // 5. back to this month on the wheels (今月へ taken out, 2026-12-19)
  ok(!(await p.locator("#monthNav .chip-btn").count()), "5. 今月へはない");
  await pickMoneyMonth(p, "2026-12"); await wait(p, 500);
  n = await nav(p); t = await statsText(p);
  ok(n.btn === "2026年12月" && n.buttons.length === 1 && t.includes("例のメモ") && !t.includes("例のメモB"), "5. ドラムロールで2026年12月に戻る", n);
  // 6. バイト: the same button; 勤務カレンダー follows the month picked; まとめ too (one month for both)
  await part(p, "job");
  n = await nav(p);
  ok(n.shown && n.btn === "2026年12月" && n.buttons.length === 1 && !/前月|翌月/.test(n.text), "6. バイト: 「2026年12月」だけ", n);
  const calMonth = () => p.evaluate(() => document.querySelector("#bt6Cal button[data-day]")?.dataset.day.slice(0, 7) || null);
  const cal0 = await calMonth();
  await p.click("#moneyMonthBtn"); await wait(p, 600);
  await p.click("#mpY-2027"); await wait(p, 450); await p.click("#mpM-1"); await wait(p, 550); await p.click("#sheetDone"); await wait(p, 700);
  n = await nav(p);
  ok(cal0 === "2026-12" && n.btn === "2027年1月" && (await calMonth()) === "2027-01", "6. バイト: 2027年1月を選ぶと勤務カレンダーも1月", [cal0, n.btn, await calMonth()]);
  await part(p, "stats");
  n = await nav(p);
  ok(n.btn === "2027年1月" && n.buttons.length === 1 && !n.text.includes("今月へ"), "6. まとめに移っても2027年1月（今月へはない）", n);
  await pickMoneyMonth(p, "2026-12"); await wait(p, 500);
  // 7. 家計簿's own part: none, as before
  await part(p, "book");
  ok(!(await nav(p)).shown, "7. 家計簿のタブには出ない（前と同じ）");
  // 8. by the keyboard: Enter opens, Escape puts away, back on the button
  await part(p, "stats");
  await p.focus("#moneyMonthBtn"); await p.keyboard.press("Enter"); await wait(p, 600);
  s = await sheet(p);
  ok(s.open && s.m === "mpM-12", "8. キーボード：Enterで開く", s);
  await p.keyboard.press("Escape"); await wait(p, 800);
  ok(!(await sheet(p)).open && (await p.evaluate(() => document.activeElement?.id)) === "moneyMonthBtn", "8. Escapeで閉じて、月のボタンに戻る", await p.evaluate(() => document.activeElement?.id));
  ok(!p.errs.length && !p.real.length, "1〜8 エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  // 9. dark: the button readable, the wheels open
  const d = await device(b, { colorScheme: "dark" });
  await part(d, "stats");
  n = await nav(d);
  ok(n.btn === "2026年12月" && n.color !== n.bg, "9. ダーク：月のボタンが見える", n);
  await d.click("#moneyMonthBtn"); await wait(d, 600);
  s = await sheet(d);
  ok(s.open && s.wheels && s.m === "mpM-12", "9. ダーク：ドラムロールが開く", s);
  ok(!d.errs.length && !d.real.length, "9. エラーなし・本物の通知サーバーに聞いていない", [d.errs, d.real]);
  // 10. 320 wide, on another month (no 今月へ beside it, 2026-12-19): on one line, no sideways scroll
  const w = await device(b, { viewport: { width: 320, height: 700 } });
  await part(w, "stats");
  await w.click("#moneyMonthBtn"); await wait(w, 600); await w.click("#mpM-11"); await wait(w, 550); await w.click("#sheetDone"); await wait(w, 700);
  n = await nav(w);
  const chip = await w.evaluate(() => { const c = document.querySelector("#monthNav .chip-btn")?.getBoundingClientRect(), b = document.getElementById("moneyMonthBtn").getBoundingClientRect(); return c ? { top: Math.round(c.top - b.top), right: Math.round(c.right) } : null; });
  ok(n.btn === "2026年11月" && n.h < 60 && n.right <= 320 && n.wide <= 320 && chip === null && n.buttons.length === 1, "10. 320の幅：1行に収まり、横にはみ出さない（今月へなし）", [n, chip]);
  ok(!w.errs.length && !w.real.length, "10. エラーなし・本物の通知サーバーに聞いていない", [w.errs, w.real]);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
