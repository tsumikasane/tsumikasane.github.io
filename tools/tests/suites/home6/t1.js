// きょう その6 ①〜⑩, through the hook build at 8804 and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8804/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
const { part, toTile } = require("../homeparts/parts");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const flat = (s) => (s ?? "").replace(/[\s  ]+/g, "");
const H = (p, f, ...a) => p.evaluate(({ f, a }) => window.__h6[f](...a), { f, a });
const shown = (p) => p.$$eval("#homeTiles > .tile", (l) => l.map((t) => t.dataset.tile));
const hold = (p, k) => p.evaluate((k) => document.querySelector(`.tile[data-tile="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k);
const closeSheet = async (p) => { await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await p.waitForTimeout(600); };
const more = async (p, cls) => { await p.click("#h6MoreBtn"); await p.waitForTimeout(300); await p.click(`#h6MenuGroup .${cls}`); await p.waitForTimeout(500); };
async function open(b, when) {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.addInitScript(() => {
    // (the browser's ear: what it would hear; the screen kept on; the share sheet, its files kept)
    window.SpeechRecognition = class { start() { setTimeout(() => { this.onresult?.({ results: [[{ transcript: "勉強30分" }]] }); this.onend?.(); }, 50); } stop() { this.onend?.(); } };
    window.__wake = [];
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async (t) => { window.__wake.push("on:" + t); return { release: async () => { window.__wake.push("off"); } }; } } });
    navigator.canShare = () => true;
    navigator.share = async (d) => { window.__shared = { title: d.title, files: (d.files || []).map((f) => [f.name, f.type, f.size]) }; };
  });
  await seed(p, D.all(), "home"); await p.waitForTimeout(1000);
  return p;
}
(async () => {
  const b = await chromium.launch();
  let p = await open(b, "2026-11-14T10:00:00+09:00");
  const all0 = await shown(p);

  // ⑦ the next days off was taken out (the user's call, 2026-11-16): nothing of it under the date
  ok(!(await p.$("#h6Rest")) && !(await p.evaluate(() => document.getElementById("sec-home").innerText.includes("次の休み"))), "⑦ no 次の休み (taken out)");

  // ① when a tile shows: 天気, evenings only (from its menu)
  await hold(p, "weather"); await p.waitForTimeout(300);
  await p.locator("#h2TileGroup button", { hasText: "出すとき" }).click(); await p.waitForTimeout(400);
  ok((await p.$$eval("#h2TileGroup [data-when]", (l) => l.map((x) => x.dataset.when))).join(",") === "always,am,day,pm,wd,we", "① the choices");
  await p.click('#h2TileGroup [data-when="pm"]'); await p.waitForTimeout(500);
  ok((await H(p, "prefs")).when?.weather === "pm" && !(await shown(p)).includes("weather"), "① 夜だけ: kept, not shown at 10:00");
  ok(flat(await p.textContent("#status")).includes("「天気」を夜だけ出します（いまは出ません）"), "① said", await p.textContent("#status"));
  // ⑧ the guide and ② the settings. (① 出すときを決めたタイル, the tiles with a when and いつも出す on each, and ③ タイルの表示,
  // ふつう・コンパクト・大きい文字, with their words: taken out at the user's call, 2026-11-27, tools/REMOVED.md; よく使う順
  // and the tiles' list, its note of when, kept)
  await p.click("#homeSettings"); await p.waitForTimeout(700);
  const gear = flat(await p.evaluate(() => document.getElementById("daySheet").innerText));
  ok(!gear.includes("出すときを決めたタイル") && !gear.includes("朝だけ・夜だけ・平日だけなどにできます") && !(await p.$("#h6WhenList")), "① no 出すときを決めたタイル in the gear's sheet", gear.slice(0, 160));
  ok(!(await p.$("#h6Look")) && !gear.includes("タイルの表示") && !gear.includes("コンパクト") && !gear.includes("大きい文字") && gear.includes("よく使う順") && !!(await p.$("#h6SortUse")), "③ no タイルの表示 (よく使う順 kept)");
  ok(flat(await p.textContent('#tileList li[data-key="weather"]')).includes("夜だけ"), "① its note in the tiles' list");
  await closeSheet(p);
  const ws = await p.evaluate(() => { const v = JSON.parse(localStorage.getItem("tsumikasane:settings") || "[]"); return v.find((x) => x.id === "home")?.when || {}; });
  ok(ws.weather === "pm", "① its when kept with the account", ws);
  // ③ a look picked before (コンパクト, kept with the account) read by nothing: the tiles as they are. (天気 back to いつも, as
  // its 長押し menu does once it shows in the evening)
  await p.evaluate(() => { const k = "tsumikasane:settings", v = JSON.parse(localStorage.getItem(k) || "[]"), h = v.find((x) => x.id === "home"); if (h) { h.look = "compact"; delete h.when.weather; localStorage.setItem(k, JSON.stringify(v)); } });
  await p.reload(); await p.waitForTimeout(1000);
  ok(!(await p.$eval("#homeTiles", (g) => g.classList.contains("h6-compact") || g.classList.contains("h6-large"))) && (await H(p, "prefs")).look === "compact" && (await shown(p)).includes("weather"), "③ コンパクト picked before: kept, the tiles as they are (① 天気 back)");
  const ar = await p.$eval('.tile[data-tile="journal"]', (t) => [getComputedStyle(t).aspectRatio, Math.round(t.getBoundingClientRect().height), Math.round(t.getBoundingClientRect().width)]);
  ok(ar[0] !== "auto", "③ half tiles square as ever", ar);

  // ④ the figures hidden, and shown
  await more(p, "h6-hide-btn");
  await toTile(p, "money"); // (きょう まだ・完了, 2026-11-25: a tile with its record put in today, or opened, is in 完了)
  const bl = await p.$eval('.tile[data-tile="money"] .big', (x) => getComputedStyle(x).filter);
  ok(await p.$eval("#homeTiles", (g) => g.classList.contains("h6-hide")) && bl.includes("blur") && (await p.getAttribute('.tile[data-tile="money"] .big', "aria-hidden")) === "true", "④ money blurred, out of a reader's way", bl);
  ok(!(await p.$eval('.tile[data-tile="todo"] .big', (x) => getComputedStyle(x).filter)).includes("blur"), "④ ToDo's as it was");
  await p.click("#h6ShowBtn"); await p.waitForTimeout(400);
  ok(!(await p.$eval("#homeTiles", (g) => g.classList.contains("h6-hide"))) && !(await p.$("#h6ShowBtn")), "④ 数字を出す");
  await part(p, "todo");

  // ⑤ by voice was taken out (the user's call, 2026-11-16), and すぐに記録 with its field (2026-11-19)
  ok(!(await p.$(".h6-mic")) && !(await p.$("#h4LineIn")), "⑤ no voice button, no すぐに記録 (both taken out)");

  // ⑥ the clock
  await more(p, "h6-clock-btn");
  ok(await p.evaluate(() => document.getElementById("h6Clock").open) && (await p.textContent("#h6CTime")) === "10:00" && (await p.textContent("#h6CDate")) === "11月14日（土）"
    && !(await p.$("#h6CWx, #h6CNext")) && !/次は|いま「|降水確率/.test(await p.textContent("#h6Clock")), "⑥ the time and the date (its weather and next plan: taken out at the user's call, 2026-11-30)", [await p.textContent("#h6CTime"), await p.textContent("#h6Clock")]);
  ok((await p.evaluate(() => window.__wake.join(","))) === "on:screen", "⑥ the screen kept on");
  await p.screenshot({ path: out + "/h6-clock.png" });
  await p.click("#h6CClose"); await p.waitForTimeout(300);
  ok(!(await p.evaluate(() => document.getElementById("h6Clock").open)) && (await p.evaluate(() => window.__wake.join(","))) === "on:screen,off", "⑥ closed, let go");

  // ⑧ what the page can do, and a tile's own (25 tiles: 33 before 水分 and きょうのテーマ were taken out, 2026-11-20, 31
  // before きょうの記録・今週のまとめ・ことしのまとめ・あの日から went to つみかさね's page, 2026-11-26, 27 before これから1週間
  // was taken out, 2026-11-27, 26 before 続けている記録 went to つみかさね's page, the same day, and 25 before 次にすること
  // was taken out, the same day too)
  await more(p, "h6-guide-btn");
  const dts = await p.$$eval("#h6GuideBody dt[data-about]", (l) => l.map((x) => x.dataset.about));
  ok(await p.evaluate(() => document.getElementById("h6Guide").open) && dts.length >= 23 && dts.includes("h5links") && !["quick", "h4mood", "h4watch", "h4breath", "h5mood", "h3water", "h3theme", "h3recs", "h3week", "h5since", "h5year", "h4week", "h3streak", "h3now", "countdown"].some((k) => dts.includes(k)), "⑧ every tile's word", dts.length);
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  await hold(p, "calendar"); await p.waitForTimeout(300);
  await p.locator("#h2TileGroup button", { hasText: "このタイルについて" }).click(); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.getElementById("h6Guide").open) && await p.$eval("#h6About-calendar", (x) => x.classList.contains("spot")), "⑧ このタイルについて: its own, lit up");
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);

  // ⑩ the day as a picture
  const rows = await H(p, "rows");
  ok(JSON.stringify(rows.map(([k]) => k)) === JSON.stringify(["つみかさね", "ToDo", "勉強", "睡眠", "水分", "テーマ"]) && !rows.some(([k]) => /支出|体重/.test(k)), "⑩ what goes in (no money, no weight)", rows);
  await more(p, "h6-pic-btn"); await p.waitForTimeout(600);
  const sh = await p.evaluate(() => window.__shared);
  ok(sh && sh.files.length === 1 && sh.files[0][0] === "tsumikasane-2026-11-14.png" && sh.files[0][1] === "image/png" && sh.files[0][2] > 20000, "⑩ a picture to the share sheet", sh);

  // ② the order of use
  // (on メモ: 書く, 保存 and 消す. 水分, pressed before, was taken out 2026-11-20, and きょうの気分 before it, 2026-11-19;
  // the presses are said in the gear's sheet as it is drawn again with the records, so the memo is kept and then emptied)
  await p.click('.tile[data-tile="h4memo"] .h4-memo-write'); await p.waitForTimeout(300);
  await p.fill("#h4MemoIn", "牛乳"); await p.click('.tile[data-tile="h4memo"] .h4-memo-save'); await p.waitForTimeout(400);
  await p.click('.tile[data-tile="h4memo"] .h4-memo-clear'); await p.waitForTimeout(400);
  ok((await H(p, "uses")).h4memo >= 3, "② presses counted", await H(p, "uses"));
  await p.click("#homeSettings"); await p.waitForTimeout(600);
  ok(flat(await p.textContent("#h6UseNote")).startsWith("この端末でよく押すタイル：メモ（"), "② the counts said", await p.textContent("#h6UseNote"));
  await p.click("#h6SortUse"); await p.waitForTimeout(400);
  ok((await H(p, "prefs")).order?.[0] === "h4memo", "② メモ first", (await H(p, "prefs")).order?.slice(0, 3));
  await p.locator("#sheetStatus button:visible").first().click(); await p.waitForTimeout(400);
  ok(!(await H(p, "prefs")).order, "② 元に戻す");
  await closeSheet(p);

  // ⑨ the place on きょう kept: カレンダー and back
  await p.evaluate(() => window.scrollTo(0, 1500)); await p.waitForTimeout(300);
  const y0 = await p.evaluate(() => window.scrollY);
  await p.click('.menu button[data-tab="calendar"]'); await p.waitForTimeout(700);
  ok((await H(p, "tab")) === "calendar", "⑨ カレンダー opened");
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(700);
  const y1 = await p.evaluate(() => window.scrollY);
  ok(y0 > 1000 && Math.abs(y1 - y0) < 5, "⑨ back where it was", [y0, y1]);
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();

  // (⑦ taken out) a Tuesday and a week on: the page as it is, the line under the date with タイルへ移動 and その他
  p = await open(b, "2026-11-17T12:00:00+09:00");
  ok(!(await p.$("#h6Rest")) && !!(await p.$("#h4Head #h5JumpBtn")) && !!(await p.$("#h4Head #h6MoreBtn")), "⑦ none, and the line under the date as it was");
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  await p.screenshot({ path: out + "/h6-top.png" });
  await p.close();
  p = await open(b, "2026-11-24T12:00:00+09:00");
  ok(!(await p.$("#h6Rest")), "⑦ none (11/24)");
  await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(200);
  await p.screenshot({ path: out + "/h6-dark.png" });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "no sideways scroll");
  ok(!p.errs.length, "no page errors (11/24)", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
