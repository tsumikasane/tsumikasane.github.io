// つみかさね's きょうのタイムライン (the user's call, 2026-12-10: 「「時刻の決まった予定・バイト・ToDoが、時間の順にここに並びます」の
// 文言を削除して」): a day with no plan, shift nor ToDo with a time today, the tile its head and 「なし」 alone; the words
// nowhere on the page, no line under なし where they were (the tile ends at なし and its padding). A day with one: the
// next big, as before. Dark and 320 wide the same, no sideways scroll. No errors; the real notification server never
// asked. (The plans are made up)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-10", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const WORDS = "時刻の決まった予定・バイト・ToDoが、時間の順にここに並びます";
const ev = (id, title, o = {}) => ({ id, title, date: DAY, createdAt: T0, ...o });
async function device(b, data, o = {}) {
  const p = await phone(b, at("13:10", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "tsumi"); await wait(p, 1200);
  return p;
}
// the tile as it reads: its words, its parts, and what is under なし
const look = (p, WORDS) => p.evaluate((WORDS) => {
  const t = document.querySelector('#tsTiles > .tile[data-tile="h3line"]');
  if (!t) return null;
  const big = t.querySelector(".big"), tr = t.getBoundingClientRect(), br = big?.getBoundingClientRect();
  const after = big ? [...t.children].filter((n) => n.compareDocumentPosition(big) & Node.DOCUMENT_POSITION_PRECEDING && n.getBoundingClientRect().height > 0) : [];
  return {
    text: t.innerText.replace(/[\s  ]+/g, ""), big: big ? big.textContent.trim() : null, sub: !!t.querySelector(".sub"),
    next: t.querySelector(".h3-next-big")?.innerText.replace(/[\s  ]+/g, "") ?? null, band: !!t.querySelector(".h3-day"),
    after: after.length, gap: br ? Math.round(tr.bottom - br.bottom - parseFloat(getComputedStyle(t).paddingBottom)) : null,
    anywhere: document.body.innerText.includes(WORDS), wide: document.documentElement.scrollWidth - innerWidth,
  };
}, WORDS);
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
const none = (g) => !!g && g.text === "きょうのタイムラインなし" && g.big === "なし" && !g.sub && !g.band && g.next === null && g.after === 0 && g.gap <= 1 && !g.anywhere && g.wide <= 0;

(async () => {
  const b = await chromium.launch();

  // ---- 1. nothing with a time today (tomorrow's plan alone): the head and 「なし」, no words, no line under なし
  let p = await device(b, { events: [ev("e4", "あしたの予定", { date: "2026-12-11", time: "09:00" })] });
  let g = await look(p, WORDS);
  ok(none(g), "1. nothing today: 「きょうのタイムライン」 and 「なし」 alone, the words nowhere, nothing under なし", g);
  clean(p, "1");
  await p.context().close();

  // ---- 2. nothing at all: the same
  p = await device(b, {});
  g = await look(p, WORDS);
  ok(none(g), "2. no data: 「なし」 alone, the words nowhere", g);
  clean(p, "2");
  await p.context().close();

  // ---- 3. a plan and a ToDo with a time: the next big, the band, as before
  p = await device(b, { events: [ev("e2", "打ち合わせ", { time: "14:00", endTime: "15:00" })],
    todos: [{ id: "t1", text: "レポートを出す", due: DAY, time: "20:00", done: false, createdAt: T0 }] });
  g = await look(p, WORDS);
  ok(g && g.next === "14:00打ち合わせ" && g.band && !g.anywhere && g.text.includes("レポートを出す") && g.wide <= 0, "3. a plan today: 打ち合わせ big, the band, the ToDo under it, as before", g);
  clean(p, "3");
  await p.context().close();

  // ---- 4. dark, 320 wide: 「なし」 alone, no sideways scroll
  p = await device(b, {}, { colorScheme: "dark", viewport: { width: 320, height: 640 } });
  g = await look(p, WORDS);
  ok(none(g), "4. dark, 320 wide: 「なし」 alone, nothing under it, no sideways scroll", g);
  clean(p, "4");
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
