// つみあげる：設定のタイルの見本 (the user's call, 2026-12-07: 「つみあげるページの設定の「押すと、その見本のタイルだけを出しま
// す。出したあとで、上の一覧から1つずつ選びなおせます。タイルを長押しすると、名前と数字だけに「たたむ」こともできます。」の
// 文言を削除して」, the words alone): the gear's タイルの見本, its four sets with nothing under them (the words nowhere in the
// sheet, nor on the page), 誕生日・記念日 under them a card of its own (apart, not touching them). Kept, as before: a set
// pressed, its tiles alone; the list above choosing again one by one; ぜんぶ, all back; a tile held down, 「たたむ（名前と数字
// だけにする）」, its name and number only, ひらく back. 320 wide: the same, no sideways scroll. No errors; the real
// notification server never asked
// (シンプル ToDo alone, 日記 chosen again, since 天気 and リンク, shown and not, went to つみかさね's page, 2026-12-09)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { toTile, allTiles } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const GONE = ["押すと、その見本のタイルだけを出します。", "出したあとで、上の一覧から1つずつ選びなおせます。", "タイルを長押しすると、名前と数字だけに「たたむ」こともできます。"];
const SETS = ["シンプル", "ToDoとお金", "記録をしっかり", "ぜんぶ"]; // (ToDoとお金: 予定とToDo before 2026-12-19, the user's call 「128,129,130,131をお願い」)
async function device(b, o = {}) {
  const p = await phone(b, at("10:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, "home"); await wait(p, 1000);
  return p;
}
// the gear's タイルの見本: what is in it, the sets' names, the words anywhere (the page as it shows, and the sheet's words,
// those hidden too), how far 誕生日・記念日 is under the sets, sideways scroll
async function sets(p) {
  return p.evaluate((GONE) => {
    const s = document.getElementById("h5Set"), ul = s?.querySelector("ul.h5-sets"), form = s?.querySelector("form");
    const said = document.body.innerText + "\n" + (document.getElementById("tilesGroup")?.textContent || "");
    return { kids: s ? [...s.children].map((x) => x.tagName) : null,
      names: ul ? [...ul.querySelectorAll("button[data-set] .h5-set-name")].map((x) => x.firstChild.textContent) : null,
      words: GONE.filter((w) => said.includes(w)), gap: ul && form ? Math.round(form.getBoundingClientRect().top - ul.getBoundingClientRect().bottom) : null,
      side: document.documentElement.scrollWidth - innerWidth };
  }, GONE);
}
const bare = (s) => !!s && J(s.kids) === J(["H3", "UL", "FORM"]) && J(s.names) === J(SETS) && !s.words.length && s.gap >= 8 && s.gap <= 24;
const hidden = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "home") || {}).hidden || [], P);
const picked = (p, k) => p.evaluate((k) => document.querySelector(`#tileList li[data-key="${k}"] .tile-pick`)?.getAttribute("aria-checked") ?? null, k);
const shut = async (p) => { await p.locator("#sheetDone").click(); await wait(p, 600); };
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: the gear's タイルの見本, its four sets, nothing under them; 誕生日・記念日 a card of its own under them
  const p = await device(b);
  await p.click("#homeSettings"); await wait(p, 700);
  let s = await sets(p);
  ok(bare(s), "1. タイルの見本: the four sets, nothing under them (no 「押すと、その見本のタイルだけを出します。…」); 誕生日・記念日 apart under them", s);
  ok(!!s && s.side <= 0, "1. no sideways scroll", s && s.side);

  // 2. シンプル pressed: its tiles alone, as before
  await p.click('#h5Set [data-set="simple"]'); await wait(p, 500);
  let h = await hidden(p);
  ok(!h.includes("todo") && h.includes("journal") && (await picked(p, "journal")) === "false" && (await picked(p, "todo")) === "true",
    "2. シンプル: its tiles alone (ToDo shown, 日記 not)", h);

  // 3. the list above: 日記 chosen again, one by one, as before; on つみあげる, those chosen, not the others
  await p.click('#tileList li[data-key="journal"] .tile-pick'); await wait(p, 400);
  h = await hidden(p);
  ok(!h.includes("journal") && (await picked(p, "journal")) === "true", "3. the list above: 日記 chosen again", h);
  await shut(p);
  const tiles = await allTiles(p);
  ok(tiles.includes("journal") && tiles.includes("todo") && h.length > 0 && h.every((k) => !tiles.includes(k)), "3. on つみあげる: 日記 and シンプル's, not the others", { tiles, hidden: h });

  // 4. ぜんぶ: all back, as before
  await p.click("#homeSettings"); await wait(p, 700);
  await p.click('#h5Set [data-set="all"]'); await wait(p, 500);
  h = await hidden(p);
  ok(h.length === 0, "4. ぜんぶ: all back", h);
  await shut(p);

  // 5. a tile held down: たたむ（名前と数字だけにする）, its name and number only; ひらく, back, as before
  await toTile(p, "todo");
  await p.evaluate(() => document.querySelector('#homeTiles > .tile[data-tile="todo"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await wait(p, 400);
  const fold = p.locator("#h2TileGroup button", { hasText: "たたむ（名前と数字だけにする）" });
  ok((await fold.count()) === 1, "5. held down: 「たたむ（名前と数字だけにする）」 in its menu");
  await fold.click(); await wait(p, 500);
  const f = await p.evaluate(() => { const t = document.querySelector('#homeTiles > .tile[data-tile="todo"]'); return t ? { fold: t.classList.contains("h5-fold"), open: !!t.querySelector(".h5-unfold") } : null; });
  ok(!!f && f.fold && f.open, "5. たたむ: its name and number only, with ひらく", f);
  await p.click('#homeTiles > .tile[data-tile="todo"] .h5-unfold'); await wait(p, 400);
  ok(!(await p.$('#homeTiles > .tile[data-tile="todo"].h5-fold')), "5. ひらく: back as before");

  // 6. 320 wide: the same, no sideways scroll
  const r = await device(b, { viewport: { width: 320, height: 700 } });
  await r.click("#homeSettings"); await wait(r, 700);
  s = await sets(r);
  ok(bare(s) && s.side <= 0, "6. 320 wide: the sets with nothing under them, 誕生日・記念日 apart; no sideways scroll", s);

  // 7. no errors; the real notification server never asked
  const all = [p, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "7. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
