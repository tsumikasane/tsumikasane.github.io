// つみかさね's あの日から and 続けている記録 with none (the user's call, 2026-12-09): 「つみかさねページのあの日からの「「禁煙」
// 「つきあって」など、ある日から何日たったかを数えられます」の文言を削除して」 and 「つみかさねぺーじの続いている記録の
// 「2日続けて記録すると、何日続いているかがここに出ます」の文言を削除して」 (each tile's only words then, on つみかさね's page,
// the only place they were). Without them: あの日から its name and 足す right under it, 続けている記録 its name alone, no room
// left where they were; light, dark, 320 wide; nothing out sideways. Kept: both tiles where they were; 足す (pressed, a day
// added as before, its days on the tile); with days put in or records two days running, the tiles as before; the records
// and settings as they were. No errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const SINCE_W = "ある日から何日たったかを数えられます", STREAK_W = "何日続いているかがここに出ます";
const ORDER = "h3recs,tssum,h5since,h3streak,h3time,weather,h3line,h4memo,h5links,goal"; // (tssum, まとめ: 今週・今月・ことしのまとめ in one, 2026-12-10, tsumisum; h3time, the year's ring: from つみあげる, 2026-12-09, tsumiyearring; 天気・きょうのタイムライン・メモ・リンク
// after it: from つみあげる too, 2026-12-09, tsumimoved)
const JOURNAL = [{ id: "2026-12-08", date: "2026-12-08", text: "よく歩いた", createdAt: T("2026-12-08", "21:00") }, { id: today, date: today, text: "本を読んだ", createdAt: T(today, "08:00") }];
const SINCE = [{ id: "a1", name: "テスト", date: "2026-08-06" }];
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
// the two tiles as they show: the words anywhere on the page; each tile's words, what it holds, its 足す and how far it is
// under the name, how far the tile's bottom is under its last part; the tiles' order
const look = (p) => p.evaluate(({ SW, TW }) => {
  const one = (k) => {
    const t = document.querySelector(`#tsTiles [data-tile="${k}"]`);
    if (!t) return null;
    const head = t.querySelector(".tile-head"), btn = t.querySelector(".h5-edit-btn"), last = t.lastElementChild, y = (e, s) => Math.round(e.getBoundingClientRect()[s]);
    return { text: t.innerText.replace(/\s+/g, ""), kids: t.children.length, sub: !!t.querySelector(".sub"), rows: t.querySelectorAll("li").length,
      btn: btn ? btn.textContent : null, plus: !!btn?.querySelector('use[href="#i-plus"]'), gap: btn ? y(btn, "top") - y(head, "bottom") : null, below: y(t, "bottom") - y(last, "bottom") };
  };
  return { tab: document.documentElement.dataset.tab, words: document.body.innerText.includes(SW) || document.body.innerText.includes(TW),
    since: one("h5since"), streak: one("h3streak"), order: [...document.querySelectorAll("#tsTiles > .tile")].map((t) => t.dataset.tile).join(),
    wide: document.documentElement.scrollWidth > innerWidth };
}, { SW: SINCE_W, TW: STREAK_W });
// with none: あの日から its name and 足す (a ＋ since 2026-12-10, suites/tsumisinceplus) right under it, 続けている記録 its name alone; nothing under either but its padding
const empty = (s) => !!s && s.tab === "tsumi" && !s.words && s.order === ORDER && !s.wide && !!s.since && !!s.streak
  && s.since.text === "あの日から" && s.since.kids === 2 && !s.since.sub && s.since.btn === "" && s.since.plus && s.since.gap >= 0 && s.since.gap <= 16 && s.since.below >= 0 && s.since.below <= 20
  && s.streak.text === "続けている記録" && s.streak.kids === 1 && !s.streak.sub && s.streak.below >= 0 && s.streak.below <= 20;
const clean = (p) => ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
(async () => {
  const b = await chromium.launch();
  // ---- 1. light, none: no words nor their lines; then 足す as before
  let p = await device(b);
  await seed(p, {}, "tsumi"); await wait(p, 1200);
  let s = await look(p);
  ok(empty(s), "1. light, none: no words nor their lines; あの日から its name and 足す, 続けている記録 its name alone, where they were", s);
  await p.click('#tsTiles [data-tile="h5since"] .h5-edit-btn'); await wait(p, 400);
  await p.fill("#h5SinceName", "テスト"); await p.fill("#h5SinceDate", "2026-08-06"); await p.click(".h5-add-go"); await wait(p, 400);
  await p.click(".h5-done"); await wait(p, 500);
  s = await look(p);
  const set = (await ls(p, "settings")).find((x) => x.id === "h5since");
  ok(!!s.since && s.since.text.startsWith("あの日からテスト125日") && s.since.text.endsWith("編集") && s.since.rows === 1 && !s.words && set?.items?.[0]?.name === "テスト" && set.items[0].date === "2026-08-06",
    "1. 足す as before: a day added, its days on the tile, saved", { since: s.since, set });
  clean(p);
  await p.context().close();

  // ---- 2. a day put in and records two days running: the tiles as before, no words
  p = await device(b);
  await seed(p, { journal: JOURNAL, settings: [{ id: "h5since", items: SINCE, updatedAt: T("2026-12-01", "10:00") }] }, "tsumi"); await wait(p, 1200);
  s = await look(p);
  ok(!!s.since && !!s.streak && s.since.text === "あの日からテスト125日編集" && s.streak.text === "続けている記録日記2日きょうも記録" && !s.words && s.order === ORDER && !s.wide,
    "2. with a day and records two days running: the tiles as before (「あと75日で200日」 taken out, 2026-12-28)", s);
  const journal = await ls(p, "journal"), set2 = (await ls(p, "settings")).find((x) => x.id === "h5since");
  ok(journal.length === 2 && journal[1].text === "本を読んだ" && JSON.stringify(set2?.items) === JSON.stringify(SINCE), "2. the records and the days as they were", { journal, set2 });
  clean(p);
  await p.context().close();

  // ---- 3. dark and 4. 320 wide, none
  for (const [n, opts] of [["3. dark", { colorScheme: "dark" }], ["4. 320 wide", { viewport: { width: 320, height: 700 } }]]) {
    p = await device(b, opts);
    await seed(p, {}, "tsumi"); await wait(p, 1200);
    s = await look(p);
    ok(empty(s), `${n}, none: no words nor their lines; あの日から its name and 足す, 続けている記録 its name alone; nothing out sideways`, s);
    clean(p);
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
