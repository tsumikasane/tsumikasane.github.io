// つみかさね's ことしのまとめ with nothing yet this year (the user's call, 2026-12-09): 「つみかさねページの今年のまとめの
// 「記録すると、2026年の合計がここに出ます」の文言を削除して」 (the tile's only words then, on つみかさね's page, the only place
// they were). Without them: the tile's name alone, no room left where they were (the tile as tall as its name and its own
// padding); light, dark, 320 wide; nothing out sideways. Kept: the tile, where it was (before あの日から; 今月のまとめ,
// added 2026-12-09, before it: tsumimonth); with records this year, its sums as before (記録した日, 日記) and the records
// as they were. The like words of the tiles beside it taken out too, at the user's call, 2026-12-09 (続けている記録's
// 「2日続けて記録すると、何日続いているかがここに出ます」, あの日から's 「「禁煙」「つきあって」など、ある日から何日たったかを数えられます」: tsumitilesnowords): with
// none, 続けている記録 its name alone, あの日から its name and 足す. No errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const WORDS = "記録すると、2026年の合計がここに出ます";
const MEALS = [{ id: "m1", date: today, slot: "朝食", text: "パンとたまご", createdAt: T(today, "08:00") }];
const JOURNAL = [{ id: "2026-12-07", date: "2026-12-07", text: "よく歩いた", createdAt: T("2026-12-07", "21:00") }];
const ORDER = "h3recs,tssum,h5since,h3streak,h3time,weather,h3line,h4memo,h5links,goal"; // (h5month, 今月のまとめ: added 2026-12-09, tsumimonth; tssum, まとめ: 今週・今月・ことしのまとめ in one, 2026-12-10, tsumisum; h3time, the year's ring: from つみあげる, the same day, tsumiyearring; 天気・きょうのタイムライン・メモ・リンク: from つみあげる, 2026-12-09, tsumimoved)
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
// the tile as it shows: the words anywhere on the page, what it holds, how far its bottom is below its name, its rows; the
// tiles' order; the tiles beside it with none. (まとめ's ことし since the user's call, 2026-12-10: 今週・今月・ことしのまとめ in
// one, tsumisum: ことし pressed, what is under 今週・今月・ことし and how far the tile's bottom is below them)
const look = (p) => p.evaluate((W) => {
  const tile = document.querySelector('#tsTiles [data-tile="tssum"]');
  if (!tile) return null;
  tile.querySelector('[data-sum="year"]')?.click();
  const r = tile.getBoundingClientRect(), head = tile.querySelector(".ts-sum-seg");
  const tx = (k) => document.querySelector(`#tsTiles [data-tile="${k}"]`)?.innerText.replace(/\s+/g, "") || "";
  return {
    tab: document.documentElement.dataset.tab,
    words: document.body.innerText.includes(W) || document.body.innerText.includes("の合計がここに出ます"),
    text: tile.innerText.replace(/\s+/g, ""),
    kids: tile.querySelector(".ts-sum-body")?.children.length ?? -1, sub: !!tile.querySelector(".sub"), big: !!tile.querySelector(".big"),
    rows: [...tile.querySelectorAll(".h5-year li")].map((li) => li.innerText.replace(/\s+/g, "")),
    below: head ? Math.round(r.bottom - head.getBoundingClientRect().bottom) : null,
    order: [...document.querySelectorAll("#tsTiles > .tile")].map((t) => t.dataset.tile).join(),
    // (their words, 「2日続けて記録すると、何日続いているかがここに出ます」 and 「「禁煙」「つきあって」など、ある日から何日たったかを数えられます」, taken out too, 2026-12-09)
    streak: tx("h3streak") === "続けている記録", since: tx("h5since") === "あの日から", // (its 足す a ＋ since 2026-12-10, suites/tsumisinceplus)
    wide: document.documentElement.scrollWidth > innerWidth,
  };
}, WORDS);
// nothing this year: the name alone, nothing under it but the tile's own padding; where it was; the tiles beside it with
// none (their like words taken out too)
const empty = (s) => !!s && s.tab === "tsumi" && !s.words && s.text === "まとめ今週今月ことし" && s.kids === 0 && !s.sub && !s.big && !s.rows.length
  && s.below >= 0 && s.below <= 20 && s.order === ORDER && s.streak && s.since && !s.wide;
(async () => {
  const b = await chromium.launch();
  // ---- 1. light, nothing yet this year
  let p = await device(b);
  await seed(p, {}, "tsumi"); await wait(p, 1200);
  let s = await look(p);
  ok(empty(s), "1. light, nothing this year: no words nor their line; ことしのまとめ its name alone, where it was; the tiles beside it with none, no words either", s);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 2. records this year: the sums as before, the words not there
  p = await device(b);
  await seed(p, { meals: MEALS, journal: JOURNAL }, "tsumi"); await wait(p, 1200);
  s = await look(p);
  ok(!!s && s.tab === "tsumi" && s.text.startsWith("まとめ今週今月ことし") && s.rows.includes("記録した日2日") && s.rows.includes("日記1日") && !s.words && s.order === ORDER && !s.wide,
    "2. records this year: the sums as before (記録した日 2日, 日記 1日); no words", s);
  const meals = await ls(p, "meals"), journal = await ls(p, "journal");
  ok(meals.length === 1 && meals[0].text === "パンとたまご" && journal.length === 1 && journal[0].text === "よく歩いた", "2. the records as they were", { meals, journal });
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 3. dark and 4. 320 wide, nothing yet this year
  for (const [n, opts] of [["3. dark", { colorScheme: "dark" }], ["4. 320 wide", { viewport: { width: 320, height: 700 } }]]) {
    p = await device(b, opts);
    await seed(p, {}, "tsumi"); await wait(p, 1200);
    s = await look(p);
    ok(empty(s), `${n}, nothing this year: no words nor their line, ことしのまとめ its name alone; nothing out sideways`, s);
    ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
