// ToDo (the user's call, 2026-12-01): 期限のボタン in the gear with あした at its top, on at first (the あした that was always
// by きょう). On: by きょう in a new ToDo and in a ToDo's sheet, pressed, its 期限 tomorrow. Off: kept, in neither (きょう and
// the other buttons as before). On again: back. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01", TMR = "2026-12-02"; // (a Tuesday: 週末 the 5th)
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const rows = (p) => p.evaluate(() => [...document.querySelectorAll("#td11QuickList li")].map((li) => [li.querySelector("label")?.textContent, !!li.querySelector("input")?.checked]));
const shownQuick = (p, sel) => p.evaluate((sel) => [...(document.querySelector(sel)?.children || [])].filter((b) => !b.hidden && getComputedStyle(b).display !== "none").map((b) => b.textContent), sel);
const gear = async (p) => { await p.click("#todoSettings"); await p.waitForTimeout(900); await p.locator("#td11QuickList").scrollIntoViewIfNeeded(); };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { todos: [{ id: "t1", text: "レポートを出す", due: "2026-12-04", createdAt: 1 }] }, "todo"); await p.waitForTimeout(800);
  // 1. the gear: あした first, on; the others off
  await gear(p);
  let r = await rows(p);
  ok(JSON.stringify(r) === '[["あした",true],["あさって",false],["週末",false],["来週のはじめ",false],["2週間後",false],["月末",false],["来月",false]]', "1. 期限のボタン: あした at the top, on; あさって〜来月 off", r);
  await p.screenshot({ path: out + "/todoquickd1.png" });
  await closeSheet(p);
  // 2. on: by きょう in a new ToDo; pressed, its 期限 tomorrow
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(800);
  const q2 = await shownQuick(p, "#todoQuick");
  await p.locator("#todoQuick button", { hasText: "あした" }).click(); await p.waitForTimeout(300);
  const due2 = await p.inputValue("#todoDue");
  ok(JSON.stringify(q2) === '["きょう","あした"]' && due2 === TMR, "2. on: a new ToDo's きょう・あした; あした pressed, its 期限 tomorrow", { q2, due2 });
  await closeSheet(p);
  // 3. off: kept; not in a new ToDo nor in a ToDo's sheet (きょう and 週末 there)
  await gear(p);
  await p.locator("#td11Quick_d1").click({ force: true }); await p.waitForTimeout(300);
  await p.locator("#td11Quick_wkend").click({ force: true }); await p.waitForTimeout(300);
  const set = (await ls(p, "settings")).find((x) => x.id === "td11");
  r = await rows(p);
  ok(set?.d1Off === true && JSON.stringify(set?.quick) === '["wkend"]' && r[0][1] === false && r[2][1] === true, "3a. あした off, 週末 on: kept", { set, r: r.slice(0, 3) });
  await closeSheet(p);
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(800);
  const q3 = await shownQuick(p, "#todoQuick");
  await closeSheet(p);
  await p.click('#todoList [data-edit="t1"]'); await p.waitForTimeout(800);
  const q3e = await shownQuick(p, "#recForm .quick-days");
  await closeSheet(p);
  ok(JSON.stringify(q3) === '["きょう","週末"]' && JSON.stringify(q3e) === '["きょう","週末"]', "3b. off: no あした in a new ToDo nor in a ToDo's sheet (きょう, 週末 there)", { q3, q3e });
  // 4. on again: back, in both
  await gear(p);
  await p.locator("#td11Quick_d1").click({ force: true }); await p.waitForTimeout(300);
  const set4 = (await ls(p, "settings")).find((x) => x.id === "td11");
  await closeSheet(p);
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(800);
  const q4 = await shownQuick(p, "#todoQuick");
  await closeSheet(p);
  await p.click('#todoList [data-edit="t1"]'); await p.waitForTimeout(800);
  const q4e = await shownQuick(p, "#recForm .quick-days");
  await closeSheet(p);
  ok(set4?.d1Off === false && JSON.stringify(q4) === '["きょう","あした","週末"]' && JSON.stringify(q4e) === '["きょう","あした","週末"]', "4. on again: あした back in both", { d1Off: set4?.d1Off, q4, q4e });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
