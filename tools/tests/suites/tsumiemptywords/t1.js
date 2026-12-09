// つみかさね's words while there is no record (the user's call, 2026-12-09): 「つみあげるページの「記録すると、ここにブロックが
// 積みあがります」の文言を削除して」 (つみかさね's page, the only place they were). With no record: the page without them, and
// no room left where they were (the stairs at the card's top); light, dark, 320 wide; nothing out sideways. Kept: the
// stairs, their 「まだブロックがありません。」 for a screen reader, 「つみあげるのページで記録する」 (pressed, つみあげる). With
// records: the blocks stacked as before, the words not there either; the records as they were. The words a block not yet
// done says (「完了すると、ここに積みあがります」「チェックすると、ここに積みあがります」) kept. No errors; the real notification
// server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const WORDS = "記録すると、ここにブロックが積みあがります";
const MEALS = [
  { id: "m1", date: today, slot: "朝食", text: "パンとたまご", createdAt: T(today, "08:00") },
  { id: "m0", date: "2026-12-08", slot: "夕食", text: "カレー", createdAt: T("2026-12-08", "19:00") },
];
const JOURNAL = [{ id: "2026-12-08", date: "2026-12-08", text: "よく歩いた", createdAt: T("2026-12-08", "21:00") }];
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
// つみかさね's card as it shows: the words anywhere on the page, their line, what is first in the card and how far below
// the card's own top room, the stairs, what they say for a screen reader, the way to record
const look = (p) => p.evaluate((W) => {
  const card = document.querySelector("#sec-tsumi .tsumi-card"), r = card.getBoundingClientRect(), cs = getComputedStyle(card);
  const first = [...card.children].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden");
  const canvas = document.getElementById("tsumiCanvas"), text = document.body.innerText;
  return {
    tab: document.documentElement.dataset.tab,
    words: text.includes(W) || text.includes("ここにブロックが積みあがります"),
    line: !!document.getElementById("tsumiSub"),
    first: first ? first.id || first.className : null,
    gap: first ? Math.round(first.getBoundingClientRect().top - r.top - parseFloat(cs.paddingTop) - parseFloat(cs.borderTopWidth)) : null,
    stairs: canvas ? Math.round(canvas.getBoundingClientRect().height) : 0,
    said: canvas?.getAttribute("aria-label") || "",
    rec: [...document.querySelectorAll("#sec-tsumi button")].filter((x) => x.getClientRects().length && x.textContent.trim() === "つみあげるのページで記録する").length,
    wide: document.documentElement.scrollWidth > innerWidth,
  };
}, WORDS);
const empty = (s) => s.tab === "tsumi" && !s.words && !s.line && s.first === "tsumiBody" && Math.abs(s.gap) <= 1 && s.stairs > 40 && s.said === "まだブロックがありません。" && s.rec === 1 && !s.wide;
(async () => {
  const b = await chromium.launch();
  // ---- 1. light, no record at all
  let p = await device(b);
  await seed(p, {}, "tsumi"); await wait(p, 1200);
  let s = await look(p);
  ok(empty(s), "1. light, no record: つみかさね without the words nor their line, the stairs at the card's top; the stairs, 「まだブロックがありません。」 and 「つみあげるのページで記録する」 kept", s);
  // 2. 「つみあげるのページで記録する」 pressed: つみあげる
  await p.click('#sec-tsumi button:has-text("つみあげるのページで記録する")'); await wait(p, 900);
  const tab = await p.evaluate(() => document.documentElement.dataset.tab);
  ok(tab === "home", "2. 「つみあげるのページで記録する」 pressed: つみあげる", tab);
  // 4. the words a block not yet done says, kept
  const page = await p.evaluate(() => fetch(location.pathname).then((r) => r.text()));
  ok(page.includes("完了すると、ここに積みあがります") && page.includes("チェックすると、ここに積みあがります"), "4. a block not yet done: 「完了すると、ここに積みあがります」「チェックすると、ここに積みあがります」 kept");
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 3. with records: the blocks stacked as before, the words not there
  p = await device(b);
  await seed(p, { meals: MEALS, journal: JOURNAL }, "tsumi"); await wait(p, 1200);
  s = await look(p);
  ok(s.tab === "tsumi" && /^これまでの記録 [1-9]\d* こが、/.test(s.said) && s.stairs > 40 && !s.words && !s.line && s.rec === 0 && !s.wide, "3. with records: the blocks stacked as before; no words, no line", s);
  const meals = await ls(p, "meals"), journal = await ls(p, "journal");
  ok(meals.length === MEALS.length && MEALS.every((m) => meals.some((x) => x.id === m.id && x.text === m.text)) && journal.length === 1 && journal[0].text === "よく歩いた", "3. the records as they were", { meals, journal });
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 5. dark and 6. 320 wide, no record
  for (const [n, opts] of [["5. dark", { colorScheme: "dark" }], ["6. 320 wide", { viewport: { width: 320, height: 700 } }]]) {
    p = await device(b, opts);
    await seed(p, {}, "tsumi"); await wait(p, 1200);
    s = await look(p);
    ok(empty(s), `${n}, no record: no words nor their line, the stairs at the card's top; nothing out sideways`, s);
    ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
