// つみあげる：目標のタイル (the user's call, 2026-12-07: 「つみあげるページの目標タイルの「目標を立ててみましょう」の文言を
// 削除して」, the words alone): with no goal at all, the tile its head and まだ alone, nothing under them, the words nowhere
// on the page; its head still opens 目標's page. Kept, as before: with goals and none of them to come, すべて達成 and
// 「新しい目標を立ててみましょう。」 under it; with a goal to come, the days left and 「…」の期限まで. 320 wide: the same, no
// sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-07", GONE = "目標を立ててみましょう。";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const rest = (n) => Array(n).fill(null);
// one achieved; one going on, its 期限 to come
const DONE = { id: "g2", title: "10km を走る", criterion: "10km を止まらずに", deadline: "2026-11-30", depth: 2, done: true, doneAt: T("2026-11-28", 18), createdAt: T("2026-10-01", 9),
  mandala: [{ t: "5km", d: true, at: T("2026-10-20", 9) }, { t: "10km", d: true, at: T("2026-11-28", 18) }, ...rest(6)] };
const ON = { id: "g1", title: "TOEIC 800点をとる", criterion: "TOEIC 800点", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-11-01", 9),
  mandala: [{ t: "単語" }, { t: "模試" }, ...rest(6)] };
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "home"); await wait(p, 1000);
  return p;
}
// the goal tile: what is in it (its parts), its name, its big words and their unit, the line under them; the words anywhere
// on the page; sideways scroll
async function goalTile(p) {
  const part = await toTile(p, "goal");
  const t = await p.evaluate((GONE) => {
    const x = document.querySelector('#homeTiles > .tile[data-tile="goal"]');
    if (!x) return null;
    const big = x.querySelector(":scope > .big");
    return { kids: [...x.children].map((c) => c.classList[0]), name: x.querySelector(".tile-head .lbl")?.textContent || null,
      big: big ? big.firstChild?.textContent || "" : null, unit: big?.querySelector("small")?.textContent || null,
      sub: x.querySelector(":scope > .sub")?.textContent ?? null, said: document.body.innerText.includes(GONE) || x.textContent.includes(GONE),
      side: document.documentElement.scrollWidth - innerWidth };
  }, GONE);
  return t && { part, ...t };
}
const bare = (t) => !!t && J(t.kids) === J(["tile-head", "big"]) && t.name === "目標" && t.big === "まだ" && t.unit === null && t.sub === null && !t.said && t.side <= 0;

(async () => {
  const b = await chromium.launch();

  // 1. no goal at all: the tile, its head and まだ alone, nothing under them; the words nowhere on the page; no sideways scroll
  const p = await device(b, {});
  let t = await goalTile(p);
  ok(bare(t), "1. no goal: 目標's tile, まだ alone (no 「目標を立ててみましょう。」)", t);

  // 2. its head pressed: 目標's page, as before
  await p.click('#homeTiles > .tile[data-tile="goal"] .tile-head'); await wait(p, 800);
  const tab = await p.evaluate(() => document.documentElement.dataset.tab);
  ok(tab === "goal", "2. its head: 目標's page", tab);

  // 3. a goal achieved, none to come: すべて達成, 「新しい目標を立ててみましょう。」 under it, as before
  const q = await device(b, { goals: [DONE] });
  t = await goalTile(q);
  ok(!!t && t.big === "すべて達成" && t.sub === "新しい目標を立ててみましょう。", "3. all achieved: すべて達成, 「新しい目標を立ててみましょう。」 kept", t);

  // 4. a goal to come: the days left, 「TOEIC 800点をとる」の期限まで, as before
  const r = await device(b, { goals: [ON, DONE] });
  t = await goalTile(r);
  ok(!!t && /^\d+$/.test(t.big) && t.unit === "日" && t.sub === "「TOEIC 800点をとる」の期限まで", "4. a goal to come: its days left, 「…」の期限まで", t);

  // 5. 320 wide, no goal: the same, no sideways scroll
  const s = await device(b, {}, { viewport: { width: 320, height: 700 } });
  t = await goalTile(s);
  ok(bare(t), "5. 320 wide, no goal: まだ alone; no sideways scroll", t);

  // 6. no errors; the real notification server never asked
  const all = [p, q, r, s];
  ok(all.every((x) => !x.errs.length && !x.real.length), "6. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
