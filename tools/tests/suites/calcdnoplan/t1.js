// カレンダー's カウントダウン page with no plan ahead (the user's call, 2026-12-08: カウントダウンで予定がない場合、「予定は
// まだありません」と表示して, tools/REMOVED.md): 「予定はまだありません」 alone on the page, in a card, its words in the middle in
// the muted colour, read out as they are (the card the page had for its words before, 「これからの予定はありません。予定の
// 「カウントダウン」をオンにすると、ここに出ます。」, taken out at the user's call, 2026-12-07: none of those words): no plan at
// all, plans gone by only, 320 wide (the words on one line, in the card), in the dark (readable). The page open, a plan put in
// (here from another tab): the plan in place of the words; it taken out again: the words again. Kept: the button at 月・週's
// right with no plan (カウントダウン, 予定なし; read out, 「これからの予定はありません」); with a plan ahead, the nearest plan,
// no 「予定はまだありません」; the plans gone by as they were. No sideways scroll at 320 wide; no errors, the real notification
// server never asked. (The plans here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-08", T0 = Date.parse("2026-12-01T09:00:00+09:00");
const WORDS = "予定はまだありません";
// gone by only: 前の会 last night, 締切 the 1st (marked for カウントダウン), 朝会 this morning (over by 10:00)
const PAST = [
  { id: "g1", date: "2026-12-07", time: "18:00", title: "前の会", createdAt: T0 },
  { id: "g2", date: "2026-12-01", title: "締切", count: true, createdAt: T0 },
  { id: "g3", date: DAY, time: "08:00", endTime: "09:00", title: "朝会", createdAt: T0 },
];
const AHEAD = { id: "n1", date: "2026-12-10", time: "13:00", title: "面談", createdAt: T0 };
// the words taken out before, any of them, anywhere on the page
const GONE = /これからの予定はありません|をオンにすると、ここに出ます|カウントダウンにした予定はありません|いちばん近い予定です/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the page (shown, the tab, the name over it), what is on it, the words' card (its words, a card, the words in the middle, their
// colour and the muted colour, the card's colour, hidden from a screen reader or not, the lines the words take, the words inside
// the card), the nearest plan, the plans listed, the old words anywhere, the page's words, how far the page sticks out
const look = (p) => p.evaluate((src) => {
  const page = document.getElementById("cdPage"), sec = document.getElementById("sec-countdown"), cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect();
  const kids = [...page.children].filter((e) => cs(e).display !== "none"), box = page.querySelector(":scope > .empty");
  const m = document.createElement("span"); m.style.color = "var(--muted)"; document.body.append(m); const muted = cs(m).color; m.remove();
  let lines = 0, inside = null;
  if (box) {
    const g = document.createRange(); g.selectNodeContents(box); const rs = [...g.getClientRects()], b = r(box);
    lines = new Set(rs.map((x) => Math.round(x.top))).size;
    inside = rs.every((x) => x.left >= b.left - .5 && x.right <= b.right + .5 && x.top >= b.top - .5 && x.bottom <= b.bottom + .5);
  }
  return { tab: document.documentElement.dataset.tab, shown: !sec.hidden && sec.getClientRects().length > 0, title: document.getElementById("navTitle").textContent.trim(),
    kids: kids.map((e) => e.className), text: box ? box.textContent : null, card: !!box && box.classList.contains("card"),
    center: box ? cs(box).textAlign : null, color: box ? cs(box).color : null, muted, bg: box ? cs(box).backgroundColor : null,
    unread: box ? !!box.closest("[aria-hidden='true']") : null, lines, inside,
    hero: page.querySelector(".cd-hero-name")?.textContent ?? null, rows: page.querySelectorAll("[data-cd]").length,
    said: document.body.innerText.replace(/\s+/g, " ").match(new RegExp(src))?.[0] ?? null, page: page.textContent.trim(),
    side: document.documentElement.scrollWidth - innerWidth };
}, GONE.source);
// the words alone, in a card, in the middle, in the muted colour, read out, on one line inside the card; none of the old words
const words = (v) => v.tab === "countdown" && v.shown && v.title === "カウントダウン" && J(v.kids) === J(["card empty"]) && v.text === WORDS && v.page === WORDS
  && v.card && v.center === "center" && v.color === v.muted && v.unread === false && v.lines === 1 && v.inside && !v.rows && !v.said;
const brief = (v) => ({ tab: v.tab, shown: v.shown, title: v.title, kids: v.kids, text: v.text, page: v.page, center: v.center, color: v.color, muted: v.muted, unread: v.unread, lines: v.lines, inside: v.inside, rows: v.rows, said: v.said });
// how readable: the contrast of the words on the card (WCAG)
const rel = (c) => { const [r, g, b] = (c.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [rel(a), rel(b)].sort((m, n) => n - m); return Math.round((x + 0.05) / (y + 0.05) * 100) / 100; };
const errs = [], real = [];
async function device(b, events, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); return x.abort(); });
  await seed(p, { events }, "calendar"); await wait(p, 600);
  return p;
}
const toPage = async (p) => { await p.click("#calCd"); await wait(p, 900); return look(p); };
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the plans changed from another tab: a plan put in (add) or taken out (drop, by its id)
const change = (p, op, x) => p.evaluate(({ P, op, x }) => { const k = P + "events", evs = JSON.parse(localStorage.getItem(k) || "[]");
  localStorage.setItem(k, JSON.stringify(op === "add" ? [...evs, x] : evs.filter((e) => e.id !== x))); window.dispatchEvent(new StorageEvent("storage", { key: k })); }, { P, op, x });
(async () => {
  const b = await chromium.launch();
  let p = await device(b, []);
  // 1. the button at 月・週's right with no plan: 予定はまだありません alone, read out the same (the user's call, 2026-12-19,
  // 「132,133,134,135をお願い」: カウントダウン over 予定なし, read out これからの予定はありません, till then)
  const btn = await p.evaluate(() => { const x = document.getElementById("calCd"); return { text: x.textContent, label: x.getAttribute("aria-label") }; });
  ok(btn.text === "予定はまだありません" && btn.label === "カウントダウン：予定はまだありません。押すと一覧", "1. the button at 月・週's right with no plan: 予定はまだありません alone", btn);
  // 2. pressed, no plan at all: 「予定はまだありません」 alone, in a card, in the middle, muted, read out, on one line; none of the old words
  let v = await toPage(p);
  ok(words(v), "2. no plan: 「予定はまだありません」 alone in a card (in the middle, muted, read out, one line); none of the old words", brief(v));
  // 3. the page open, a plan put in (another tab): the plan in place of the words; taken out again: the words again
  await change(p, "add", AHEAD); await wait(p, 700);
  v = await look(p);
  ok(v.tab === "countdown" && v.hero === "面談" && !v.text && !v.page.includes(WORDS), "3. a plan put in: the plan (面談) in place of 「予定はまだありません」", { tab: v.tab, hero: v.hero, kids: v.kids, page: v.page });
  await change(p, "drop", AHEAD.id); await wait(p, 700);
  v = await look(p);
  ok(words(v), "3. taken out again: 「予定はまだありません」 again", brief(v));
  await done(p);

  // 4. plans gone by only (one marked): 「予定はまだありません」 alone; the plans kept as they were
  p = await device(b, PAST);
  v = await toPage(p);
  ok(words(v), "4. plans gone by only: 「予定はまだありません」 alone", brief(v));
  ok(J((await ls(p, "events")).map((e) => [e.id, e.date, e.title, !!e.count])) === J(PAST.map((e) => [e.id, e.date, e.title, !!e.count])), "4. the plans gone by kept as they were", await ls(p, "events"));
  await done(p);

  // 5. kept: a plan ahead: the nearest plan, no 「予定はまだありません」 (as before)
  p = await device(b, [...PAST, AHEAD]);
  v = await toPage(p);
  ok(v.hero === "面談" && J(v.kids) === J(["card cd-hero-card"]) && !v.page.includes(WORDS) && !v.said, "5. a plan ahead: the nearest plan (面談), no 「予定はまだありません」 (as before)", { hero: v.hero, kids: v.kids, page: v.page, said: v.said });
  await done(p);

  // 6. 320 wide: the words alone, on one line in the card; nothing out sideways
  p = await device(b, [], { viewport: { width: 320, height: 700 } });
  v = await toPage(p);
  ok(words(v) && v.side <= 0, "6. 320 wide: 「予定はまだありません」 alone, on one line in the card, nothing out sideways", { ...brief(v), side: v.side });
  await done(p);

  // 7. in the dark: the words alone, readable on the card
  p = await device(b, [], { colorScheme: "dark" });
  v = await toPage(p);
  const c = v.color && v.bg ? contrast(v.color, v.bg) : 0;
  ok(words(v) && c >= 4.5, "7. dark: 「予定はまだありません」 alone, readable on the card (contrast ≥ 4.5)", { ...brief(v), bg: v.bg, contrast: c });
  await done(p);

  // 8. no errors; the real notification server never asked
  ok(!errs.length && !real.length, "8. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
