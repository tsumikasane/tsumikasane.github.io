// 日付を選ぶ (the day on wheels) on ルーティーン, 日記, からだ and 勉強: its キャンセル taken out at the user's call (2026-12-16,
// offer 42, tools/REMOVED.md), as the month picker's was (2026-12-09, calnompcancel). On each page, the day pressed: 日付を
// 選ぶ with 完了 alone on its bar, no キャンセル anywhere on the sheet; wheels turned, then a tap above the sheet or Esc: put
// away, the page on the day it was; turned and 完了: that day. A new plan keeps its キャンセル. Dark at 320 wide: the same,
// nothing going out sideways. No page errors; the real notification server never asked. (The items are made up)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { turn, goDay, dayOn } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-16", T = (d, hm = "21:00") => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  routines: [{ id: "r1", name: "ストレッチ", createdAt: T("2026-10-01") }],
  journal: [{ id: "2026-12-10", text: "例の日記", updatedAt: T("2026-12-10") }],
  subjects: [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-08-01") }],
};
const PAGES = [["routine", "#sec-routine", "ルーティーン"], ["journal", "#sec-journal", "日記"], ["diet", "#sec-diet", "からだ"], ["study", "#sec-study", "勉強"]];
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
// the sheet as it shows: open on 日付を選ぶ, the words on its bar, any キャンセル on it, the band, sideways scroll
const sheet = (p) => p.evaluate(() => {
  const s = document.getElementById("daySheet"), head = document.getElementById("sheetHead");
  const shown = (x) => !!x && !x.hidden && x.getClientRects().length > 0 && getComputedStyle(x).visibility !== "hidden";
  return { open: !!s.open && !document.getElementById("dayPickView").hidden, title: document.getElementById("sheetTitle").textContent,
    words: [...head.children].filter((x) => shown(x) && x.textContent.trim()).map((x) => x.textContent.trim()),
    cancel: [...s.querySelectorAll("button")].filter((x) => shown(x) && /キャンセル/.test(x.textContent)).length + (shown(document.getElementById("sheetCancel")) ? 1 : 0),
    band: [...document.querySelectorAll("#dpWheels .wheel-col")].map((c) => c.querySelector(".wheel-item.on")?.textContent ?? null),
    wide: document.documentElement.scrollWidth > innerWidth || s.scrollWidth > s.clientWidth };
});
const isOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
const press = async (p, sec) => { await p.waitForFunction(() => !document.getElementById("daySheet").open); await p.click(sec + " .datenav .dp-btn"); await wait(p, 700); };
(async () => {
  const b = await chromium.launch();
  for (const [tab, sec, name] of PAGES) {
    const p = await device(b);
    await seed(p, DATA, tab); await wait(p, 1000);
    // 1. the day pressed: 日付を選ぶ, 完了 alone on its bar, no キャンセル
    await press(p, sec);
    let s = await sheet(p);
    ok(s.open && s.title === "日付を選ぶ" && JSON.stringify(s.words) === '["日付を選ぶ","完了"]' && !s.cancel && JSON.stringify(s.band) === '["2026年12月","16日（水）"]',
      `1. ${name}: 日付を選ぶ, 完了 alone on its bar, no キャンセル; the wheels at 2026年12月16日`, s);
    // 2. turned to 10日, a tap above the sheet: put away, the day as it was
    await turn(p, "dpD-2026-12-10"); await wait(p, 500);
    await p.mouse.click(200, 40); await wait(p, 800);
    ok(!(await isOpen(p)) && (await dayOn(p, sec)) === DAY, `2. ${name}: turned, then a tap above the sheet: put away, the day as it was`, await dayOn(p, sec));
    // 3. turned to 10日, Esc: the same
    await press(p, sec);
    await turn(p, "dpD-2026-12-10"); await wait(p, 500);
    await p.keyboard.press("Escape"); await wait(p, 800);
    ok(!(await isOpen(p)) && (await dayOn(p, sec)) === DAY, `3. ${name}: turned, then Esc: put away, the day as it was`, await dayOn(p, sec));
    // 4. turned and 完了: that day
    await goDay(p, "2026-12-10", sec);
    ok((await dayOn(p, sec)) === "2026-12-10", `4. ${name}: turned to 12月10日 and 完了: that day`, await dayOn(p, sec));
    ok(!p.errs.length && !p.real.length, `${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  // 5. a new plan keeps its キャンセル
  let p = await device(b);
  await seed(p, DATA, "calendar"); await wait(p, 900);
  await p.click("#calAdd"); await wait(p, 900);
  const words = await p.evaluate(() => [...document.getElementById("sheetHead").children].filter((x) => !x.hidden && x.getClientRects().length && x.textContent.trim()).map((x) => x.textContent.trim()));
  ok(words[0] === "キャンセル" && words.includes("追加"), "5. a new plan: キャンセル and 追加 on its bar, kept", words);
  await p.click("#sheetCancel"); await wait(p, 900);
  ok(!(await isOpen(p)), "5. its キャンセル: put away");
  await p.context().close();
  // 6. dark, 320 wide: the same on ルーティーン, nothing going out sideways
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await seed(p, DATA, "routine"); await wait(p, 1000);
  await press(p, "#sec-routine");
  const s = await sheet(p);
  ok(s.open && JSON.stringify(s.words) === '["日付を選ぶ","完了"]' && !s.cancel && !s.wide, "6. dark, 320 wide: 完了 alone on the bar, no キャンセル, no sideways scroll", s);
  await p.mouse.click(160, 30); await wait(p, 800);
  ok(!(await isOpen(p)) && (await dayOn(p)) === DAY, "6. a tap above the sheet: put away, the day as it was");
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
