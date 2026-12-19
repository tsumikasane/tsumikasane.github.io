// ルーティーン (the user's call, 2026-12-12: 「「ぜんぶできた日 1 日」この文言を削除して」): the words under 達成カレンダー's key,
// 「ぜんぶできた日 ○ 日」, taken out (words alone): not under the key; no gap (the card ends with the key: その4 ⑦ 印刷 and その7 ⑨ CSV under it taken out, 2026-12-12).
// Kept: the days marked ぜんぶ and the key's swatches; a month with お休みの日: nothing under the key (「お休み ○ 日」 taken out at the user's call, 2026-12-19; its 休 days kept).
// The month before, after a reload, 320 wide and dark the same; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-11-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-11-01") }];
const day = (d, done, extra = {}) => ({ id: d, date: d, done, at: Object.fromEntries(done.map((id) => [id, T(d, "07:10")])), updatedAt: T(d, "07:10"), ...extra });
const DAYS = [day("2026-11-20", ["r1", "r2"]), day("2026-11-21", [], { rest: true }), day("2026-12-10", ["r1"]), day(today, ["r1", "r2"])];
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}
// the card: its month, the key's words, its swatches, the days marked ぜんぶ, and the space between the key and the card's end
const look = (p) => p.evaluate(() => {
  const key = document.getElementById("rtCalKey"), steps = key.querySelector(".excal-steps"), card = document.getElementById("rtCalCard"), cs = getComputedStyle(card);
  const kb = key.getBoundingClientRect(), last = [...key.children].filter((e) => e.getBoundingClientRect().height > 0).pop().getBoundingClientRect();
  return { mo: document.querySelector("#rtCalNav .rt-cal-mo")?.textContent, key: key.innerText.replace(/\s+/g, " ").trim(), ps: key.querySelectorAll("p").length,
    steps: steps ? [...steps.querySelectorAll(".excal-step")].map((s) => s.textContent.trim()).join(",") : null,
    zenbu: [...document.querySelectorAll("#rtCal .rtc-d.lv4 .dn")].map((x) => x.textContent).join(","),
    under: Math.round(kb.bottom - last.bottom - parseFloat(getComputedStyle(key).paddingBottom)), end: Math.round(card.getBoundingClientRect().bottom - kb.bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth)), lastKey: card.lastElementChild === key,
    wide: document.documentElement.scrollWidth > innerWidth };
});
const STEPS = "達成"; // (one swatch: a day 達成 when one item or more was done, the user's call, 2026-12-13; 〜33%・〜66%・67%〜・ぜんぶ before)
const decOk = (l) => l.mo === "2026年12月" && l.key === "達成" && !l.ps && l.steps === STEPS && l.zenbu === "10,12" && Math.abs(l.under) <= 1 && Math.abs(l.end) <= 1 && l.lastKey;

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await p.locator("#rtCalCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  // 1. December: no 「ぜんぶできた日 ○ 日」; the key's swatches and the day marked ぜんぶ kept
  const l1 = await look(p);
  ok(l1.mo === "2026年12月" && !l1.key.includes("ぜんぶできた日") && !l1.ps && l1.steps === STEPS && l1.zenbu === "10,12", "1. 12月: no 「ぜんぶできた日 ○ 日」; the key and the days 達成 (10日 one of two, 12日 both) kept", l1);
  // 2. no gap: the key ends at its swatches, and the card ends with the key
  ok(Math.abs(l1.under) <= 1 && Math.abs(l1.end) <= 1 && l1.lastKey, "2. no gap: the key ends at its swatches, the card ends with it", l1);
  // 3. the month before (11月, an お休みの日 in it): nothing under the key (no ぜんぶできた日, no お休み ○ 日)
  await p.locator('#rtCalNav button[aria-label="前の月"]').click(); await wait(p, 400);
  const l3 = await look(p);
  ok(l3.mo === "2026年11月" && l3.key === "達成" && l3.ps === 0 && l3.zenbu === "20", "3. 11月: the key alone (no ぜんぶできた日, no お休み ○ 日); 20日's ぜんぶ kept", l3);
  await p.locator('#rtCalNav button[aria-label="次の月"]').click(); await wait(p, 400);
  ok(decOk(await look(p)), "3. back to 12月: the same as before", await look(p));
  // 4. after a reload: the same
  await p.reload(); await wait(p, 900);
  const l4 = await look(p);
  ok(decOk(l4), "4. after a reload: no words, no gap", l4);
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.locator("#rtCalCard").scrollIntoViewIfNeeded(); await wait(q, 300);
  const l5 = await look(q);
  ok(decOk(l5) && !l5.wide, "5. 320 wide, dark: no words, no gap, no sideways scroll", l5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
