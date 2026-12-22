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
// (その他's items pressed, more: gone with その他, its one item, 置き時計, moved to 勉強's page as a tile at the user's call,
// 2026-12-05.) A page opened as the app is (勉強's, for the clock), and つみあげる again
const toPage = async (p, k) => { await p.goto(process.env.URL0 + "#" + k); await p.reload(); await p.waitForTimeout(1000); };
const homeText = (p) => p.evaluate(() => document.getElementById("sec-home").innerText);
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

  // ① when a tile shows: 日記, evenings only (from its menu; 天気 till it went to つみかさね's page, 2026-12-09, where the
  // tiles have no menu)
  await hold(p, "journal"); await p.waitForTimeout(300);
  await p.locator("#h2TileGroup button", { hasText: "出すとき" }).click(); await p.waitForTimeout(400);
  ok((await p.$$eval("#h2TileGroup [data-when]", (l) => l.map((x) => x.dataset.when))).join(",") === "always,am,day,pm,wd,we", "① the choices");
  await p.click('#h2TileGroup [data-when="pm"]'); await p.waitForTimeout(500);
  ok((await H(p, "prefs")).when?.journal === "pm" && !(await shown(p)).includes("journal"), "① 夜だけ: kept, not shown at 10:00");
  ok(flat(await p.textContent("#status")).includes("「日記」を夜だけ出します（いまは出ません）"), "① said", await p.textContent("#status"));
  // ⑧ the guide and ② the settings. (① 出すときを決めたタイル, the tiles with a when and いつも出す on each, and ③ タイルの表示,
  // ふつう・コンパクト・大きい文字, with their words: taken out at the user's call, 2026-11-27, tools/REMOVED.md; ② よく使う順,
  // 2026-12-07; the tiles' list, its note of when, kept)
  await p.click("#homeSettings"); await p.waitForTimeout(700);
  const gear = flat(await p.evaluate(() => document.getElementById("daySheet").innerText));
  ok(!gear.includes("出すときを決めたタイル") && !gear.includes("朝だけ・夜だけ・平日だけなどにできます") && !(await p.$("#h6WhenList")), "① no 出すときを決めたタイル in the gear's sheet", gear.slice(0, 160));
  ok(!(await p.$("#h6Look")) && !gear.includes("タイルの表示") && !gear.includes("コンパクト") && !gear.includes("大きい文字") && !gear.includes("よく使う順") && !(await p.$("#h6Set, #h6SortUse, #h6UseNote")), "③ no タイルの表示 (② よく使う順: taken out too, 2026-12-07)");
  ok(flat(await p.textContent('#tileList li[data-key="journal"]')).includes("夜だけ"), "① its note in the tiles' list");
  await closeSheet(p);
  const ws = await p.evaluate(() => { const v = JSON.parse(localStorage.getItem("tsumikasane:settings") || "[]"); return v.find((x) => x.id === "home")?.when || {}; });
  ok(ws.journal === "pm", "① its when kept with the account", ws);
  // ③ a look picked before (コンパクト, kept with the account) read by nothing: the tiles as they are. (日記 back to いつも, as
  // its 長押し menu does once it shows in the evening)
  await p.evaluate(() => { const k = "tsumikasane:settings", v = JSON.parse(localStorage.getItem(k) || "[]"), h = v.find((x) => x.id === "home"); if (h) { h.look = "compact"; delete h.when.journal; localStorage.setItem(k, JSON.stringify(v)); } });
  await p.reload(); await p.waitForTimeout(1000);
  ok(!(await p.$eval("#homeTiles", (g) => g.classList.contains("h6-compact") || g.classList.contains("h6-large"))) && (await H(p, "prefs")).look === "compact" && (await shown(p)).includes("journal"), "③ コンパクト picked before: kept, the tiles as they are (① 日記 back)");
  const ar = await p.$eval('.tile[data-tile="journal"]', (t) => [getComputedStyle(t).aspectRatio, Math.round(t.getBoundingClientRect().height), Math.round(t.getBoundingClientRect().width)]);
  ok(ar[0] !== "auto", "③ half tiles square as ever", ar);

  // ④ the figures hidden (その他's 数字をかくす（お金・体重など）, 数字を出す and the tiles blurred): taken out at the user's call
  // (2026-12-02, tools/REMOVED.md): not on the page (その他: gone, 2026-12-05); on a device that had hidden them (h6hide,
  // kept), money as it is
  ok(!(await p.$("#h6MoreBtn, .h6-hide-btn")) && !/数字をかくす|数字を出す/.test(await homeText(p)), "④ no 数字をかくす (taken out), no その他");
  await p.evaluate((P) => localStorage.setItem(P + "h6hide", "1"), P); await p.reload(); await p.waitForTimeout(1000);
  // (きょう まだ・完了, 2026-11-25: a tile with its record put in today, or opened, is in 完了. 家計簿's tile: お金's 家計簿
  // since the user's call, 2026-12-10, homeokane)
  await toTile(p, "okane");
  const bl = await p.$eval('.tile[data-tile="okane"] .dt-col[data-col="book"] .dt-val', (x) => [getComputedStyle(x).filter, x.getAttribute("aria-hidden")]);
  ok(!(await p.$eval("#homeTiles", (g) => g.classList.contains("h6-hide"))) && !(await p.$("#homeTiles > .tile.h6-secret")) && !bl[0].includes("blur") && bl[1] === null && !(await p.$("#h6ShowBtn")),
    "④ hidden before on this device: money as it is, out of no one's way, no 数字を出す", bl);
  ok((await p.evaluate((P) => localStorage.getItem(P + "h6hide"), P)) === "1", "④ what the device kept: left as it is");
  await part(p, "todo");

  // ⑤ by voice was taken out (the user's call, 2026-11-16), and すぐに記録 with its field (2026-11-19)
  ok(!(await p.$(".h6-mic")) && !(await p.$("#h4LineIn")), "⑤ no voice button, no すぐに記録 (both taken out)");

  // ⑥ the clock, from 勉強's page's tile (moved there from つみあげる's その他 at the user's call, 2026-12-05)
  await toPage(p, "study");
  await p.click('#stTiles [data-tile="stclock"] .tile-head'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => document.getElementById("h6Clock").open) && (await p.textContent("#h6CTime")) === "10:00" && !(await p.$("#h6CDate")) && !/11月14日|（土）/.test(await p.textContent("#h6Clock"))
    && !(await p.$("#h6CWx, #h6CNext")) && !/次は|いま「|降水確率/.test(await p.textContent("#h6Clock")), "⑥ the time alone (its date and day of the week: taken out at the user's call, 2026-12-19; its weather and next plan, 2026-11-30)", [await p.textContent("#h6CTime"), await p.textContent("#h6Clock")]);
  ok((await p.evaluate(() => window.__wake.join(","))) === "on:screen", "⑥ the screen kept on");
  await p.screenshot({ path: out + "/h6-clock.png" });
  await p.click("#h6CClose"); await p.waitForTimeout(300);
  ok(!(await p.evaluate(() => document.getElementById("h6Clock").open)) && (await p.evaluate(() => window.__wake.join(","))) === "on:screen,off", "⑥ closed, let go");
  await toPage(p, "home");

  // ⑧ このページでできること (the page's ways and every tile's word in one list): taken out at the user's call (2026-11-30,
  // tools/REMOVED.md); a tile's own word, from its menu (このタイルについて), taken out too (the user's call, 2026-12-07, homenoabout)
  ok(!(await p.$("#h6MoreBtn, .h6-guide-btn")) && !(await homeText(p)).includes("このページでできること"), "⑧ no このページでできること (taken out), no その他");
  // (ToDo's, in 完了 with one done today: きょうの予定's, asked here before, taken out at the user's call, 2026-12-03,
  // tools/REMOVED.md)
  await toTile(p, "todo");
  await hold(p, "todo"); await p.waitForTimeout(300);
  const about = await p.evaluate(() => ({ menu: !!document.getElementById("h2TileMenu")?.open, items: [...document.querySelectorAll("#h2TileGroup button")].map((x) => x.textContent), guide: !!document.getElementById("h6Guide") }));
  ok(about.menu && !about.items.includes("このタイルについて") && about.items.includes("タイルの設定") && !about.guide, "⑧ its menu: no このタイルについて (taken out at the user's call, 2026-12-07)", about);
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  await part(p, "todo"); // (まだ again)

  // ⑩ the day as a picture (1日のまとめを画像で送る): taken out at the user's call (2026-11-30, tools/REMOVED.md)
  ok(!(await p.$("#h6MoreBtn, .h6-pic-btn")) && !(await homeText(p)).includes("1日のまとめを画像で送る"), "⑩ no 1日のまとめを画像で送る (taken out); no その他 (置き時計, its last item, moved to 勉強's page, 2026-12-05)");

  // ② the order of use (よく使う順: タイルを、よく使う順に並べる, from this device's count of the presses on each tile): taken
  // out at the user's call (2026-12-07, tools/REMOVED.md): presses on メモ (書く, 保存 and 消す) counted no more, what was
  // counted before (h6use) left as it is; nothing of it in the gear's sheet; the order as it was
  await p.evaluate((P) => localStorage.setItem(P + "h6use", JSON.stringify({ journal: 5 })), P);
  const order0 = JSON.stringify((await H(p, "prefs")).order ?? null);
  await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(800); // (メモ・リンク on つみかさね's page since the user's call, 2026-12-09)
  await p.click('.tile[data-tile="h4memo"] .h4-memo-write'); await p.waitForTimeout(300);
  await p.fill("#h4MemoIn", "牛乳"); await p.click('.tile[data-tile="h4memo"] .h4-memo-save'); await p.waitForTimeout(400);
  await p.click('.tile[data-tile="h4memo"] .h4-memo-clear'); await p.waitForTimeout(400);
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(800);
  ok((await p.evaluate((P) => localStorage.getItem(P + "h6use"), P)) === JSON.stringify({ journal: 5 }), "② presses not counted; what was counted before left as it is", await p.evaluate((P) => localStorage.getItem(P + "h6use"), P));
  await p.click("#homeSettings"); await p.waitForTimeout(600);
  const gear2 = flat(await p.evaluate(() => document.getElementById("daySheet").innerText));
  ok(!gear2.includes("よく使う順") && !gear2.includes("この端末でよく押すタイル") && !gear2.includes("押した回数") && !(await p.$("#h6Set, #h6SortUse, #h6UseNote")), "② no よく使う順 in the gear's sheet");
  ok(JSON.stringify((await H(p, "prefs")).order ?? null) === order0, "② the order as it was");
  await closeSheet(p);

  // ⑨ the place on きょう kept: カレンダー and back (きょう shorter since 天気・きょうのタイムライン・メモ・リンク went to
  // つみかさね's page, 2026-12-09, and 目標 on 2026-12-22, きょうの運動 put into ダイエット's tile the same day: scrolled as
  // far as it goes)
  await p.evaluate(() => window.scrollTo(0, 1500)); await p.waitForTimeout(300);
  const y0 = await p.evaluate(() => window.scrollY);
  await p.click('.menu button[data-tab="calendar"]'); await p.waitForTimeout(700);
  ok((await H(p, "tab")) === "calendar", "⑨ カレンダー opened");
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(700);
  const y1 = await p.evaluate(() => window.scrollY);
  ok(y0 > 100 && Math.abs(y1 - y0) < 5, "⑨ back where it was", [y0, y1]);
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();

  // (⑦ taken out) a Tuesday and a week on: the page as it is, the line under the date not shown (その5's タイルへ移動 on
  // it: taken out, 2026-12-02; その他: gone with 置き時計's move to 勉強's page, 2026-12-05)
  p = await open(b, "2026-11-17T12:00:00+09:00");
  ok(!(await p.$("#h6Rest")) && !(await p.$("#h5JumpBtn")) && !(await p.$("#h6MoreBtn")) && (await p.$eval("#h4Head", (x) => x.hidden && !x.children.length)), "⑦ none, and the line under the date not shown (タイルへ移動 taken out; その他 gone)");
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
