// カレンダー (found 2026-12-16, while making the pictures of the pending 修正案 37): 予定を編集, a repeating plan with
// すべての回 or この回以降 chosen, had its rows out of line: いつまでをボタンで (今月末・3か月・今年いっぱい), in the repeat's
// rows (.form-rows, display: contents), took one cell, not the form's width, so every row under it was pushed along (回数
// and 祝日はお休み beside the wrong fields, the labels on the right, the second column squeezed to nothing). Now a .full in
// .form-rows spans the form, as it does as the form's own. Checked: この回だけ, すべての回 and この回以降 with each label
// beside its own field; the buttons still at work; 予定を追加 with 毎週 as it was; dark, 320 wide; no sideways scroll; no
// errors; the real notification server never asked. (The labels and plans here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-16";
const LABELS = [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "r1", title: "例の予定A", date: "2026-12-02", time: "15:00", endTime: "16:30", repeat: "weekly", labelId: "l2", createdAt: 1 },
  { id: "b1", title: "例の予定B", date: today, time: "18:00", endTime: "20:00", labelId: "l1", createdAt: 2 },
];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// the form's look: its two columns, and each label shown with the field after it, side by side on one line
const look = (p, id) => p.evaluate((id) => {
  const f = document.getElementById(id), s = document.getElementById("daySheet");
  const cols = getComputedStyle(f).gridTemplateColumns.split(" ").map(parseFloat);
  const shown = (x) => x && x.getClientRects().length && getComputedStyle(x).visibility !== "hidden";
  const bad = [], seen = [];
  for (const l of f.querySelectorAll(".flabel")) {
    const v = l.nextElementSibling;
    if (!shown(l) || !v || !v.classList.contains("ffield") || !shown(v)) continue;
    const a = l.getBoundingClientRect(), c = v.getBoundingClientRect(), name = l.textContent.trim();
    seen.push(name);
    const side = a.right <= c.left + 1 && Math.abs((a.top + a.bottom) / 2 - (c.top + c.bottom) / 2) < 30; // (two columns: beside it)
    const over = a.bottom <= c.top + 2 && c.top - a.bottom < 40 && Math.abs(a.left - c.left) < 4; // (one column, narrow: over it)
    if (!(cols.length === 2 ? side : over)) bad.push(name);
  }
  const q = id === "evEdit" ? document.getElementById("edUntilQuick") : document.getElementById("planUntilQuick");
  return { cols, bad, seen, quick: shown(q) ? getComputedStyle(q).gridColumn : "hidden",
    wide: Math.max(document.documentElement.scrollWidth - innerWidth, s.scrollWidth - s.clientWidth) };
}, id);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [] }, "calendar"); await wait(p, 900);
  return p;
}
async function openA(p) {
  await p.click(`#calGrid .cal-day[aria-label^="12月16日"]`); await wait(p, 900);
  await p.locator("#calDayList .row-btn", { hasText: "例の予定A" }).first().click(); await wait(p, 1000);
}
const fine = (g, min) => (min ? g.cols.length === 2 && g.cols[1] > min : g.cols.length >= 1) && !g.bad.length && g.wide <= 0;
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  await openA(p);
  // 1. この回だけ (the repeat's rows not shown)
  let g = await look(p, "evEdit");
  ok(fine(g, 100), "1. この回だけ: two columns, each label beside its field", g);
  // 2–3. すべての回: the repeat's rows, いつまでをボタンで across the form, 回数 and 祝日はお休み beside their own fields
  await p.click('#edScope [data-scope="all"]'); await wait(p, 700);
  g = await look(p, "evEdit");
  ok(fine(g, 100) && g.quick === "1 / -1", "2. すべての回: two columns (not squeezed); いつまでをボタンで across the form", g);
  ok(["繰り返し", "回数", "祝日はお休み", "通知", "ラベル"].every((w) => g.seen.some((x) => x.startsWith(w))) && !g.bad.length, "3. すべての回: 繰り返し・回数・祝日はお休み・通知・ラベル each beside its own field", g);
  // 4. the buttons at work: 今月末 puts 12/31 in いつまで
  await p.locator("#edUntilQuick .chip-btn", { hasText: "今月末" }).click(); await wait(p, 500);
  const u = await p.evaluate(() => document.getElementById("edUntil").value);
  ok(u === "2026-12-31", "4. 今月末 pressed: いつまで 12/31", u);
  // 5. この回以降
  await p.click('#edScope [data-scope="after"]'); await wait(p, 700);
  g = await look(p, "evEdit");
  ok(fine(g, 100), "5. この回以降: two columns, each label beside its field", g);
  await closeSheet(p);
  // 6. 予定を追加 with 毎週: as it was
  await p.click("#calAdd"); await wait(p, 800);
  await p.selectOption("#planRepeat", "weekly"); await wait(p, 600);
  g = await look(p, "planForm");
  ok(fine(g, 100) && g.quick === "1 / -1", "6. 予定を追加, 毎週: two columns, いつまでをボタンで across the form, each label beside its field", g);
  await closeSheet(p);
  const evs = await ls(p, "events");
  ok(evs.length === 2 && evs.find((e) => e.id === "r1")?.repeat === "weekly" && !evs.find((e) => e.id === "r1")?.repeatUntil, "6a. nothing saved by looking (the plans as they were)", evs.length);
  ok(!p.errs.length && !p.real.length, "7. no page errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 8. dark, 320 wide: すべての回 in line; no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await openA(q);
  await q.click('#edScope [data-scope="all"]'); await wait(q, 700);
  g = await look(q, "evEdit");
  ok(fine(g, 0) && g.quick === "1 / -1", "8. dark, 320 wide, すべての回: each label with its own field (over it, as the narrow form has them); no sideways scroll", g);
  await closeSheet(q);
  ok(!q.errs.length && !q.real.length, "8a. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
