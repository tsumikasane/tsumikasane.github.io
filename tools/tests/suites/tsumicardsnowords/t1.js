// つみかさね's page with no records (the user's call, 2026-12-09): 「つみかさねページの「まだ記録がありません。「つみあげる」から
// 記録すると、ここに積み重なっていきます。」の文言を削除して」 (the words under the search with no records, in a card of their own,
// on つみかさね's page, the only place they were). Without them: nothing there, no card, no room left where they were (the
// list バックアップと記録の設定 where the cards began, the search's own gap under it); light, dark, 320 wide; nothing out sideways. Kept: the
// search (words typed and taken away, still nothing there); with records, the cards as before (the words not there either);
// the records as they were. No errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const WORDS = "積み重なっていきます";
const JOURNAL = [{ id: "2026-12-08", date: "2026-12-08", text: "よく歩いた", createdAt: T("2026-12-08", "21:00") }, { id: today, date: today, text: "本を読んだ", createdAt: T(today, "08:00") }];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
// the cards' place as it shows: the words anywhere on the page; what it holds, whether it has a box; the search; what comes
// just above the list under it (バックアップと記録の設定), and how far above, against the search's own gap under it (the page's, less
// what the search takes back: as far as the cards were from it)
const look = (p) => p.evaluate((W) => {
  const s = document.querySelector("#sumCards"), list = s.nextElementSibling, sec = s.closest("section"), box = document.querySelector("#recAllBox");
  let prev = list.previousElementSibling; while (prev && !prev.getClientRects().length) prev = prev.previousElementSibling;
  return { tab: document.documentElement.dataset.tab, words: document.body.innerText.includes(W), kids: s.children.length, shown: !!s.getClientRects().length,
    text: s.innerText.replace(/\s+/g, ""), search: !!box.getClientRects().length, above: prev ? prev.id || prev.className : null,
    gap: prev ? Math.round(list.getBoundingClientRect().top - prev.getBoundingClientRect().bottom) : null, pageGap: parseFloat(getComputedStyle(sec).rowGap),
    searchGap: Math.round(parseFloat(getComputedStyle(sec).rowGap) + parseFloat(getComputedStyle(box).marginBottom)),
    list: list.innerText.replace(/\s+/g, ""), wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS);
// with none: nothing there, no box; the search, then バックアップと記録の設定 where the cards began
const empty = (s) => !!s && s.tab === "tsumi" && !s.words && !s.kids && !s.shown && s.search && s.above === "recAllBox" && s.gap === s.searchGap && s.searchGap > 0
  && s.list.startsWith("バックアップと記録の設定") && !s.wide;
const clean = (p) => ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
(async () => {
  const b = await chromium.launch();
  // ---- 1. light, none: no words nor their card; then words looked for and taken away: still nothing there
  let p = await device(b);
  await seed(p, {}, "tsumi"); await wait(p, 1200);
  let s = await look(p);
  ok(empty(s), "1. light, none: no words nor their card; the search, then バックアップと記録の設定 where the cards began", s);
  await p.fill("#recAll", "テスト"); await wait(p, 500);
  s = await look(p);
  ok(!s.shown && !s.words && await p.isVisible("#recFound"), "1. words looked for: what was found in their place, no words", s);
  await p.click("#recAllClear"); await wait(p, 500);
  s = await look(p);
  ok(!s.kids && !s.shown && !s.words && s.gap === s.searchGap && await p.isHidden("#recFound"), "1. the words taken away: still nothing there, no room", s);
  clean(p);
  await p.context().close();

  // ---- 2. with records: the cards as before, no words; the records as they were
  p = await device(b);
  await seed(p, { journal: JOURNAL }, "tsumi"); await wait(p, 1200);
  s = await look(p);
  ok(s.kids >= 1 && s.shown && s.text.includes("日記") && !s.words && !s.wide, "2. with records: the cards as before (日記 among them), no words", s);
  const journal = await ls(p, "journal");
  ok(journal.length === 2 && journal[1].text === "本を読んだ", "2. the records as they were", journal);
  clean(p);
  await p.context().close();

  // ---- 3. dark and 4. 320 wide, none
  for (const [n, opts] of [["3. dark", { colorScheme: "dark" }], ["4. 320 wide", { viewport: { width: 320, height: 700 } }]]) {
    p = await device(b, opts);
    await seed(p, {}, "tsumi"); await wait(p, 1200);
    s = await look(p);
    ok(empty(s), `${n}, none: no words nor their card; the search, then バックアップと記録の設定 where the cards began; nothing out sideways`, s);
    clean(p);
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
