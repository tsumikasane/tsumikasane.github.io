// つみあげる：メモのタイル (the user's call, 2026-12-07: 「つみあげるページのメモの「買うものや、忘れないことを書いておけます」の
// 文言を削除して」, the words alone): with nothing written, the tile its name (メモ) and 書く alone, the words nowhere on the
// page; 書く opens the field, and written and 保存, what was written shows with なおす and 消す, as before; 消す, its name
// and 書く alone again. Its このタイルについて taken out (the user's call, 2026-12-07, homenoabout). 320 wide: the
// same, no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
// (the tile on つみかさね's page since the user's call, 2026-12-09: 「つみあげるページのメモタイルとリンクタイルをつみかさねページの
// ほうに移して」. Looked for there, つみかさね's page shown, in place of つみあげる's まだ・完了)
const toTile = async (p, k) => {
  if ((await p.evaluate(() => document.documentElement.dataset.tab)) !== "tsumi") { await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(800); }
  return (await p.$(`#tsTiles > .tile[data-tile="${k}"]`)) ? "tsumi" : null;
};
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const GONE = "書いておけます", TILE = '#tsTiles > .tile[data-tile="h4memo"]';
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", "2026-12-07"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, "tsumi"); await wait(p, 1000);
  return p;
}
// the memo tile: what is in it (its parts), its name, the line under it, its buttons, what is written, the field; the
// words anywhere on the page; sideways scroll
async function memo(p) {
  await toTile(p, "h4memo");
  return p.evaluate(({ GONE, TILE }) => {
    const x = document.querySelector(TILE);
    if (!x) return null;
    return { kids: [...x.children].map((c) => c.classList[0]), name: x.querySelector(".tile-head .lbl")?.textContent ?? null,
      sub: x.querySelector(":scope > .sub")?.textContent ?? null, btns: [...x.querySelectorAll("button")].map((b) => b.textContent.trim()),
      text: x.querySelector(".h4-memo-text")?.textContent ?? null, field: !!x.querySelector("#h4MemoIn"),
      said: document.body.innerText.includes(GONE) || x.textContent.includes(GONE), side: document.documentElement.scrollWidth - innerWidth };
  }, { GONE, TILE });
}
const bare = (t) => !!t && J(t.kids) === J(["tile-head", "h3-btns"]) && t.name === "メモ" && t.sub === null && J(t.btns) === J(["書く"]) && !t.field && !t.said && t.side <= 0;
const kept = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "h4memo") || {}).text ?? null, P);

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, nothing written: メモ and 書く alone, no 「…を書いておけます」 anywhere; no sideways scroll
  const p = await device(b);
  let t = await memo(p);
  ok(bare(t), "1. nothing written: メモ and 書く alone (no 「買うものや、わすれないことを書いておけます」)", t);

  // 2. 書く: the field, ready to type in; written and 保存: what was written, なおす and 消す, as before
  await p.click(`${TILE} .h4-memo-write`); await wait(p, 400);
  const focus = await p.evaluate(() => document.activeElement?.id ?? null);
  t = await memo(p);
  ok(focus === "h4MemoIn" && !!t && t.field && J(t.btns) === J(["保存", "やめる"]) && !t.said, "2. 書く: the field, ready to type in (保存・やめる)", { focus, t });
  await p.fill("#h4MemoIn", "牛乳\nたまご"); await p.click(`${TILE} .h4-memo-save`); await wait(p, 500);
  t = await memo(p);
  ok((await kept(p)) === "牛乳\nたまご" && !!t && t.text === "牛乳\nたまご" && J(t.btns) === J(["なおす", "消す"]) && t.sub === null && !t.said,
    "2. 保存: what was written kept and shown, なおす and 消す", t);

  // 3. 消す: メモ and 書く alone again, the words not back
  await p.click(`${TILE} .h4-memo-clear`); await wait(p, 500);
  t = await memo(p);
  ok((await kept(p)) === null && bare(t), "3. 消す: メモ and 書く alone again (no 「…を書いておけます」)", t);

  // 4. its menu (its このタイルについて: taken out at the user's call, 2026-12-07, homenoabout)
  await toTile(p, "h4memo");
  await p.evaluate((TILE) => document.querySelector(TILE).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), TILE); await wait(p, 400);
  const about = await p.evaluate(() => ({ menu: !!document.getElementById("h2TileMenu")?.open, items: [...document.querySelectorAll("#h2TileGroup button")].map((x) => x.textContent), guide: !!document.getElementById("h6Guide") }));
  ok(!about.menu && !about.guide, "4. no menu on つみかさね\'s page (as its other tiles there); no このタイルについて (taken out at the user\'s call, 2026-12-07)", about);
  await p.keyboard.press("Escape"); await wait(p, 300);

  // 5. 320 wide: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  t = await memo(q);
  ok(bare(t), "5. 320 wide, nothing written: メモ and 書く alone; no sideways scroll", t);

  // 6. no errors; the real notification server never asked
  const all = [p, q];
  ok(all.every((x) => !x.errs.length && !x.real.length), "6. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
