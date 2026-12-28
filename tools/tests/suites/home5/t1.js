// きょう その5 ①〜⑩, through the hook build at 8803 and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8803/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
const { allTiles } = require("../homeparts/parts");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const flat = (s) => (s ?? "").replace(/[\s  ]+/g, "");
const tileTxt = (p, k) => p.evaluate((k) => document.querySelector(`.tile[data-tile="${k}"]`)?.innerText ?? null, k).then(flat);
const H = (p, f, ...a) => p.evaluate(({ f, a }) => window.__h5[f](...a), { f, a });
const lsOf = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const shown = (p) => p.$$eval("#homeTiles > .tile", (l) => l.map((t) => t.dataset.tile));
async function open(b, when) {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, D.all(), "home"); await p.waitForTimeout(1000);
  return p;
}
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
(async () => {
  const b = await chromium.launch();
  let p = await open(b, "2026-11-14T07:30:00+09:00");
  const keys = await shown(p);
  ok(!keys.includes("h5yday") && !keys.includes("h5links") && !keys.includes("h5mood"), "the new tiles on きょう (きのうのまとめ taken out, 2026-12-11; 気分と睡眠 taken out; リンク on つみかさね's page, 2026-12-09)", keys);
  // ④ あの日から and ⑩ ことしのまとめ: on つみかさね's page (the user's call, 2026-11-26), not on きょう
  const onTs = await p.$$eval("#tsTiles > .tile", (l) => l.map((t) => t.dataset.tile));
  // (⑩ まとめ's ことし since the user's call, 2026-12-10: 今週・今月・ことしのまとめ in one, tsumisum)
  ok(!keys.includes("h5since") && !keys.includes("h5year") && !keys.includes("tssum") && onTs.includes("h5since") && onTs.includes("tssum") && !onTs.includes("h5year"), "④⑩ on つみかさね's page, not on きょう", { keys, onTs });

  // ⑨ birthdays and anniversaries under the date
  const an = await p.$$eval("#h5Head .h5-anniv", (l) => l.map((x) => x.textContent.replace(/\s+/g, "")));
  ok(JSON.stringify(an) === JSON.stringify(["🎂きょうは「誕生日」（20歳）", "🎉あと4日（11/18）：「記念日」（6周年）"]), "⑨ today's birthday, an anniversary in 4 days", an);

  // ⑥ yesterday, きのうのまとめ: taken out at the user's call (2026-12-11, tools/REMOVED.md), in the morning too
  const yd = await tileTxt(p, "h5yday"), homeW = flat(await p.$eval("#homeTiles", (e) => e.innerText));
  ok(yd === "" && !homeW.includes("きのうのまとめ") && !homeW.includes("運動ラン3km"), "⑥ no きのうのまとめ in the morning (taken out 2026-12-11)", { yd, homeW: homeW.slice(0, 200) });

  // ⑦ 気分と睡眠 went with きょうの気分 (taken out, the user's call 2026-11-19)
  ok(!(await p.$(".h5-msd")), "⑦ no 気分と睡眠 (taken out)");

  // ⑩ the year
  // (its tile, まとめ's ことし since 2026-12-10, tsumisum: ことし pressed)
  await p.evaluate(() => document.querySelector('#tsTiles [data-tile="tssum"] [data-sum="year"]').click());
  const yr = await tileTxt(p, "tssum"), x = await H(p, "year");
  ok(!("of" in x) && x.study === 165 && x.moveDays === 2 && x.km === 8 && x.diary === 2 && x.done === 2 && x.kg === -2, "⑩ the year's sums (the year's days so far, for 「2026年の 318日のうち」, gone with those words, 2026-12-03)", x);
  ok(yr.includes("勉強2時間45分") && yr.includes("運動した日2日ラン8km") && yr.includes("ToDo2件完了") && yr.includes("体重−2.0kg1/10（土）から") && yr.includes("記録した日") && !yr.includes("日のうち") && !yr.includes("2026年の"), "⑩ its tile (no 「2026年の 318日のうち」, taken out 2026-12-03)", yr);

  // ④ the days since
  ok(JSON.stringify(await H(p, "since", { date: "2026-08-06" })) === JSON.stringify({ n: 100, now: "きょうで100日" }), "④ 100 days today");
  ok(JSON.stringify(await H(p, "since", { date: "2025-11-14" })) === JSON.stringify({ n: 365, now: "きょうで1年" }), "④ a year today");
  ok(JSON.stringify(await H(p, "since", { date: "2026-10-01" })) === JSON.stringify({ n: 44 }), "④ its days alone (the next round number to come: taken out, 2026-12-28, IMG_2171, tools/REMOVED.md)");
  ok(JSON.stringify(await H(p, "since", { date: "2025-11-20" })) === JSON.stringify({ n: 359 }), "④ nor the year to come");
  await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(600); // (on つみかさね's page since 2026-11-26)
  await p.click('.tile[data-tile="h5since"] .h5-edit-btn'); await p.waitForTimeout(300);
  await p.fill("#h5SinceName", "禁煙"); await p.fill("#h5SinceDate", "2026-08-06"); await p.click(".h5-add-go"); await p.waitForTimeout(400);
  await p.click(".h5-done"); await p.waitForTimeout(300);
  ok((await H(p, "setting", "h5since"))?.items?.[0]?.name === "禁煙" && (await tileTxt(p, "h5since")).startsWith("あの日から禁煙100日きょうで100日"), "④ added on the tile, said", await tileTxt(p, "h5since"));

  // ⑤ links (on つみかさね's page too, since the user's call, 2026-12-09)
  ok((await H(p, "url", "example.ac.jp/portal")) === "https://example.ac.jp/portal" && (await H(p, "url", "javascript:alert(1)")) === null && (await H(p, "url", "ふつうの文")) === null, "⑤ https only, put in front when missing");
  await p.click('.tile[data-tile="h5links"] .h5-edit-btn'); await p.waitForTimeout(300);
  await p.fill("#h5LinkName", "大学"); await p.fill("#h5LinkUrl", "example.ac.jp/portal"); await p.click('.tile[data-tile="h5links"] .h5-add-go'); await p.waitForTimeout(400);
  await p.fill("#h5LinkUrl", "javascript:alert(1)"); await p.click('.tile[data-tile="h5links"] .h5-add-go'); await p.waitForTimeout(300);
  await p.click('.tile[data-tile="h5links"] .h5-done'); await p.waitForTimeout(300);
  const ln = await p.$$eval(".h5-link", (l) => l.map((a) => [a.textContent, a.getAttribute("href"), a.target, a.rel]));
  ok(JSON.stringify(ln) === JSON.stringify([["大学", "https://example.ac.jp/portal", "_blank", "noopener noreferrer"]]), "⑤ one link, the bad one refused", ln);
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(600);

  // ⑧ went with すぐに記録 (taken out, the user's call 2026-11-19)
  ok(!(await p.$("#h4LineIn")) && !(await p.$(".h5-to-diary")), "⑧ no line to type in (taken out)");
  await p.screenshot({ path: out + "/h5-top.png" });

  // ① a tile folded from its menu, and opened again (ToDo's: きょうの予定's, folded here before, taken out at the user's
  // call, 2026-12-03, tools/REMOVED.md)
  const hold = (k) => p.evaluate((k) => document.querySelector(`.tile[data-tile="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k);
  await hold("todo"); await p.waitForTimeout(300);
  await p.locator("#h2TileGroup button", { hasText: "たたむ" }).click(); await p.waitForTimeout(500);
  const f = await p.$eval('.tile[data-tile="todo"]', (t) => [t.classList.contains("h5-fold"), t.classList.contains("wide"), getComputedStyle(t.querySelector("ul.td-tile") || t).display, getComputedStyle(t.querySelector(".sub") || t).display, Math.round(t.getBoundingClientRect().height)]);
  ok((await H(p, "prefs")).fold?.includes("todo") && f[0] && !f[1] && f[2] === "none" && f[3] === "none" && f[4] < 150, "① folded: kept, half, its list and the line under its number hidden, short", f);
  ok(flat(await tileTxt(p, "todo")) === "ToDo0件ひらく", "① its name and number (none to do; no きょうまで after 件 since 2026-12-07, the user's call)", await tileTxt(p, "todo"));
  await p.click('.tile[data-tile="todo"] .h5-unfold'); await p.waitForTimeout(400);
  ok(!(await H(p, "prefs")).fold?.includes("todo") && !(await p.$('.tile[data-tile="todo"].h5-fold')) && flat(await tileTxt(p, "todo")) === "ToDo0件すべて完了", "① ひらく: as before", await tileTxt(p, "todo"));

  // ③ to a tile (タイルへ移動): taken out at the user's call (2026-12-02, tools/REMOVED.md): no button on the line under
  // the date (nor under the birthdays), no list of the tiles to go to; (その他, left on that line: gone with its one item,
  // 置き時計, moved to 勉強's page as a tile, 2026-12-05)
  await p.evaluate(() => window.scrollTo(0, 0));
  ok(!(await p.$("#h5JumpBtn, #h5Jump, #h5JumpGroup, .h5-jump-btn")) && !/タイルへ移動/.test(await p.evaluate(() => document.body.innerText)) && !(await p.$("#h6MoreBtn")), "③ (taken out) タイルへ移動: no button, no list (and no その他: 置き時計 moved to 勉強's page)");

  // ② a set (the message's 元に戻す: taken out at the user's call, 2026-12-02)
  await p.click("#homeSettings"); await p.waitForTimeout(700);
  await p.click('#h5Set [data-set="simple"]'); await p.waitForTimeout(500);
  ok((await H(p, "prefs")).hidden?.includes("journal"), "② シンプル: the others hidden");
  ok(await noUndo(p), "② said, with no 元に戻す");
  await p.click("#h5AnnivOn"); await p.waitForTimeout(200);
  ok((await H(p, "prefs")).noAnniv === true, "⑨ off in the gear's sheet");
  await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await p.waitForTimeout(600);
  const simple = await shown(p);
  ok(JSON.stringify(simple.filter((k) => !["review", "tomorrow", "prep", "missed"].includes(k)).sort()) === JSON.stringify(["todo"]), "② シンプル: those alone, ToDo (きのうのまとめ taken out, 2026-12-11; 次にすること taken out, 2026-11-27; きょうの予定, 2026-12-03; 天気 and きょうのタイムライン on つみかさね's page, 2026-12-09)", simple);
  ok(!(await p.$("#h5Head .h5-anniv")), "⑨ none when off");
  await p.click("#homeSettings"); await p.waitForTimeout(700);
  await p.click('#h5Set [data-set="all"]'); await p.waitForTimeout(400);
  await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await p.waitForTimeout(600);
  ok((await allTiles(p)).length === keys.length, "② ぜんぶ: all back (まだ and 完了 " + "together since 2026-11-25)", (await allTiles(p)).length);
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  await p.screenshot({ path: out + "/h5-home.png", fullPage: true });
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();

  // the afternoon: no きのうのまとめ (nor in the morning, since 2026-12-11)
  p = await open(b, "2026-11-14T13:00:00+09:00");
  ok(!(await shown(p)).includes("h5yday"), "⑥ not after the morning");
  await p.emulateMedia({ colorScheme: "dark" }); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/h5-dark.png", fullPage: true });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "no sideways scroll");
  ok(!p.errs.length, "no page errors (afternoon)", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
