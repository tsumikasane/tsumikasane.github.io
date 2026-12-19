// つみあげる：設定のタイルの出し方 (the user's call, 2026-12-07: 「つみあげるページの設定の「日記を書いた、ルーティーンがぜんぶ
// できた、などできょうの分が済んだタイルは、名前の横に✓が付いて文字が薄くなります。下の「まだ」「完了」では、きょう開いたタ
// イルと、きょう記録を入れたタイルが完了に移ります（次の日は、また全部まだに戻ります）。夜のタイルは、あしたの準備です。タイ
// ルを長押しすると、その場で動かしたり、大きさを変えたり、隠したりできます。」の文言を削除して」, the words alone): the gear's
// タイルの出し方, its card (済んだタイル, 夜のタイル; きょうの準備's hours, till they were taken out with its tile, 2026-12-15) with nothing under it, the words nowhere (in the sheet, nor on
// the page); タイルの見本 as far under that card as 天気 is under 誕生日・記念日's (24px); the words under つみあげるのタイル
// (「チェックを付けたタイルが、…」) taken out too (2026-12-07, homelistnote). Kept, as before: 夜のタイル 21:00 kept;
// 済んだタイル そのまま, 日記 written today in 完了 with no ✓; 印をつける again, ✓ by its name and its words grey; a tile
// opened today in 完了; a tile held down, its size and このタイルを隠す (前へ・後ろへ taken out at the user's call, 2026-12-13),
// the tile hidden; the next day, every
// tile まだ again. 320 wide: the same, no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { toTile, allTiles } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-11-09", NEXT = "2026-11-10";
const GONE = ["日記を書いた、ルーティーンがぜんぶできた、などできょうの分が済んだタイルは", "名前の横に✓が付いて文字が薄くなります", "下の「まだ」「完了」では",
  "きょう開いたタイルと、きょう記録を入れたタイルが完了に移ります", "次の日は、また全部まだに戻ります", "夜のタイルは、あしたの準備です。", "タイルを長押しすると、その場で動かしたり、大きさを変えたり、隠したりできます。"];
// 日記, written today
const data = () => ({ journal: [{ id: DAY, date: DAY, text: "きょうは晴れ", createdAt: Date.parse(`${DAY}T08:00:00+09:00`) }] });
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data(), "home"); await wait(p, 1000);
  return p;
}
// the gear's タイルの出し方: what is in it, its heading and rows, the words anywhere (the page as it shows, and the sheet's words,
// those hidden too), how far タイルの見本's heading is under its card, and 天気's under 誕生日・記念日's; anything under
// つみあげるのタイル's list (nothing, 2026-12-07); sideways scroll
async function look(p) {
  return p.evaluate((GONE) => {
    const s = document.getElementById("h2Set"), form = s?.querySelector(":scope > form"), sh = document.getElementById("daySheet");
    const next = document.querySelector("#h5Set > h3.group-head"), card5 = document.querySelector("#h5Set > form.add");
    let wx = document.getElementById("h5Set")?.nextElementSibling || null;
    while (wx && !wx.matches("h3.group-head")) wx = wx.nextElementSibling;
    const said = document.body.innerText + "\n" + (document.getElementById("tilesGroup")?.textContent || "");
    const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
    return { kids: s ? [...s.children].map((x) => x.tagName) : null, head: s?.querySelector(":scope > h3")?.textContent || null,
      rows: form ? [...form.querySelectorAll(".flabel")].map((x) => x.textContent.trim()).filter(Boolean) : null,
      words: GONE.filter((w) => said.includes(w)), next: next?.textContent || null, gap: gap(form, next), wx: wx?.textContent || null, gapWx: gap(card5, wx),
      listFoot: document.querySelector("#tileList + p.group-foot")?.textContent || "",
      side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
  }, GONE);
}
const bare = (s) => !!s && J(s.kids) === J(["H3", "FORM"]) && s.head === "タイルの出し方" && J(s.rows) === J(["済んだタイル", "夜のタイル"]) && !s.words.length
  // (天気 under タイルの見本, and its 24px the measure: moved to 天気's page's 場所 at the user's call, 2026-12-19, 「128,129,130,131をお願い」;
  // nothing comes under タイルの見本 now, and its 20–28px kept)
  && s.next === "タイルの見本" && s.gap >= 20 && s.gap <= 28 && s.wx === null && !s.listFoot;
const home = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "home") || {}, P);
const gear = async (p) => { await p.click("#homeSettings"); await wait(p, 700); await p.locator("#h2Set").scrollIntoViewIfNeeded(); await wait(p, 300); };
const shut = async (p) => { await p.locator("#sheetDone").click(); await wait(p, 600); };
// a tile: the part it is in, ✓ by its name, its words grey
async function mark(p, k) {
  const part = await toTile(p, k);
  if (!part) return null;
  const x = await p.evaluate((k) => { const t = document.querySelector(`#homeTiles > .tile[data-tile="${k}"]`); return t ? { check: !!t.querySelector(".tile-head .h2-check"), grey: t.classList.contains("h2-done") } : null; }, k);
  return x && { part, ...x };
}
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: the gear's タイルの出し方, its card, nothing under it; タイルの見本 24px under it, as 天気 under 誕生日・記念日's;
  // nothing under つみあげるのタイル's list either (「チェックを付けたタイルが、…」 taken out, 2026-12-07)
  const p = await device(b);
  await gear(p);
  let s = await look(p);
  ok(bare(s), "1. タイルの出し方: 済んだタイル・夜のタイル (きょうの準備's hours taken out with its tile, 2026-12-15), nothing under them (no 「日記を書いた、…隠したりできます。」); タイルの見本 24px under (no 天気 after it, moved to 天気's page 2026-12-19); nothing under つみあげるのタイル's list", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. 夜のタイル 21:00: kept, as before
  await p.fill("#h2PmFrom", "21:00"); await wait(p, 400);
  let h = await home(p);
  ok(h.pmFrom === "21:00", "2. 夜のタイル 21:00: kept", h);

  // 3. 済んだタイル そのまま: kept; 日記 (written today) in 完了, no ✓
  await p.selectOption("#h2Done", "off"); await wait(p, 400);
  h = await home(p);
  await shut(p);
  let j = await mark(p, "journal");
  ok(h.done === "off" && !!j && j.part === "done" && !j.check && !j.grey, "3. そのまま: kept; 日記 written today in 完了, no ✓", { done: h.done, j });

  // 4. 印をつける again: 日記 in 完了, ✓ by its name, its words grey
  await gear(p);
  await p.selectOption("#h2Done", "mark"); await wait(p, 400);
  h = await home(p);
  await shut(p);
  j = await mark(p, "journal");
  ok(h.done === "mark" && !!j && j.part === "done" && j.check && j.grey, "4. 印をつける: 日記 in 完了, ✓ by its name, its words grey", { done: h.done, j });

  // 5. a tile opened today (勉強, its page): back on つみあげる, in 完了
  await toTile(p, "study");
  await p.click('#homeTiles > .tile[data-tile="study"] .tile-head'); await wait(p, 700);
  const tab = await p.evaluate(() => document.documentElement.dataset.tab);
  await p.click('.menu button[data-tab="home"]'); await wait(p, 2600);
  ok(tab === "study" && (await toTile(p, "study")) === "done", "5. 勉強 opened today: in 完了", tab);

  // 6. a tile held down (ToDo): its size, このタイルを隠す (前へ・後ろへ: taken out at the user's call, 2026-12-13); hidden, not on つみあげる
  await toTile(p, "todo");
  await p.evaluate(() => document.querySelector('#homeTiles > .tile[data-tile="todo"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await wait(p, 400);
  const items = await p.$$eval("#h2TileGroup button", (l) => l.map((x) => x.textContent));
  ok(!items.some((x) => x === "前へ" || x === "後ろへ") && items.some((x) => x === "横いっぱいにする" || x === "半分の大きさにする") && items.includes("このタイルを隠す"), "6. held down: its size, このタイルを隠す (no 前へ・後ろへ)", items);
  await p.locator("#h2TileGroup button", { hasText: "このタイルを隠す" }).click(); await wait(p, 600);
  h = await home(p);
  const tiles = await allTiles(p);
  ok((h.hidden || []).includes("todo") && !tiles.includes("todo") && tiles.includes("journal"), "6. このタイルを隠す: ToDo hidden, not on つみあげる", { hidden: h.hidden, tiles });

  // 7. the next day: every tile まだ again (日記 and 勉強), no ✓
  await p.context().clock.setFixedTime(at("10:00", NEXT));
  await p.reload(); await wait(p, 1000);
  const jn = await mark(p, "journal"), st = await mark(p, "study");
  ok(!!jn && jn.part === "todo" && !jn.check && !jn.grey && !!st && st.part === "todo", "7. the next day: 日記 and 勉強 まだ again, no ✓", { jn, st });

  // 8. 320 wide: the same, no sideways scroll
  const r = await device(b, { viewport: { width: 320, height: 700 } });
  await gear(r);
  s = await look(r);
  ok(bare(s) && s.side <= 0, "8. 320 wide: タイルの出し方 with nothing under it, タイルの見本 24px under; no sideways scroll", s);

  // 9. no errors; the real notification server never asked
  const all = [p, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "9. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
