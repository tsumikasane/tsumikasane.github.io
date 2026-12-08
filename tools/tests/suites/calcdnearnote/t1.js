// カレンダー's カウントダウン page (the user's call, 2026-12-08: カウントダウンの「カウントダウンにした予定はありません。いちばん
// 近い予定です。予定の「カウントダウン」をオンにすると、ここに出ます。」の文言を削除して, tools/REMOVED.md): with no plan marked
// for カウントダウン and plans ahead, the words that were under the nearest plan said nowhere on the page: the nearest a day
// ahead, the nearest today, 320 wide. No room left: the page ends at the nearest plan's card. Kept: that card (its name, its
// day and time, the days left; pressed, its day over the page, back to the page as it closes), the button at 月・週's right,
// the page with plans marked, 「予定はまだありません」 alone with no plan (the user's call, 2026-12-08: test calcdnoplan); the
// plans as they were. No sideways scroll at 320 wide; no
// errors, the real notification server never asked. (The plans here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-08", T0 = Date.parse("2026-12-01T09:00:00+09:00");
// none marked: 朝会 this morning (over by 10:00), 面談 the 10th 13:00〜14:00 (the nearest), ゼミ発表 the 15th (all day)
const EVENTS = [
  { id: "n0", date: DAY, time: "08:00", endTime: "09:00", title: "朝会", createdAt: T0 },
  { id: "n1", date: "2026-12-10", time: "13:00", endTime: "14:00", title: "面談", createdAt: T0 },
  { id: "n2", date: "2026-12-15", title: "ゼミ発表", createdAt: T0 },
];
// the words, any of them, anywhere on the page
const GONE = /カウントダウンにした予定はありません|いちばん近い予定です|をオンにすると、ここに出ます/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the page (shown, the tab), what is on it (its things shown, the last of them a card?), how far the page goes on past its last
// thing, the nearest plan's card (name, day and time, days left, its name to a screen reader), a foot, the words anywhere on
// the page, how far the page sticks out
const look = (p) => p.evaluate((src) => {
  const page = document.getElementById("cdPage"), cs = (e) => getComputedStyle(e), r = (e) => e.getBoundingClientRect(), t = (e) => e?.textContent.replace(/\s+/g, " ").trim() ?? null;
  const kids = [...page.children].filter((e) => cs(e).display !== "none"), last = kids[kids.length - 1], hero = page.querySelector(".cd-hero");
  return { tab: document.documentElement.dataset.tab, shown: !document.getElementById("sec-countdown").hidden, title: t(document.getElementById("navTitle")),
    kids: kids.map((e) => e.className), lastIsCard: !!last && last.classList.contains("card"),
    tail: last ? Math.round((r(page).bottom - parseFloat(cs(page).paddingBottom) - parseFloat(cs(page).borderBottomWidth) - r(last).bottom - parseFloat(cs(last).marginBottom)) * 10) / 10 : null,
    hero: hero && { name: t(hero.querySelector(".cd-hero-name")), when: t(hero.querySelector(".cd-hero-when")), left: t(hero.querySelector(".cd-hero-left")), label: hero.getAttribute("aria-label") },
    rows: [...page.querySelectorAll(".cd-list [data-cd] .text")].map((e) => e.textContent), foot: t(page.querySelector(".group-foot")),
    said: document.body.innerText.replace(/\s+/g, " ").match(new RegExp(src))?.[0] ?? null, page: t(page), side: document.documentElement.scrollWidth - innerWidth };
}, GONE.source);
const none = (v) => !v.foot && !v.said && !GONE.test(v.page);
const snug = (v) => J(v.kids) === J(["card cd-hero-card"]) && v.lastIsCard && Math.abs(v.tail) < 0.6;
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
(async () => {
  const b = await chromium.launch();
  let p = await device(b, EVENTS);
  // 1. kept: the button at 月・週's right, the nearest plan's name and the days left
  const btn = await p.evaluate(() => { const x = document.getElementById("calCd"); return { text: x.textContent, label: x.getAttribute("aria-label") }; });
  ok(btn.text === "面談あと2日" && btn.label === "カウントダウン：次の予定「面談」まであと2日。押すと一覧", "1. the button at 月・週's right as before (面談, あと2日)", btn);

  // 2. pressed: the page, the nearest plan alone; no 「カウントダウンにした予定はありません。いちばん近い予定です。…」
  let v = await toPage(p);
  ok(v.tab === "countdown" && v.shown && v.title === "カウントダウン" && none(v), "2. none marked, the nearest the 10th: no 「カウントダウンにした予定はありません。いちばん近い予定です。予定の「カウントダウン」をオンにすると、ここに出ます。」",
    { tab: v.tab, shown: v.shown, title: v.title, foot: v.foot, said: v.said });
  ok(snug(v), "2. no room left: the page ends at the nearest plan's card", { kids: v.kids, lastIsCard: v.lastIsCard, tail: v.tail });
  // 3. kept: the nearest plan's card, its name, day and time, days left; its name to a screen reader
  ok(J(v.hero) === J({ name: "面談", when: "12月10日（木）・13:00〜14:00", left: "あと2日", label: "「面談」の日を開く（12月10日（木）・13:00〜14:00・あと2日）" }) && !v.rows.length,
    "3. the nearest plan's card as before (面談, 12月10日（木）・13:00〜14:00, あと2日), nothing else", { hero: v.hero, rows: v.rows });
  // 4. kept: pressed, its day over the page; closed, the page again, none of it
  await p.click("#cdPage .cd-hero"); await wait(p, 900);
  const sheet = await p.evaluate(() => ({ open: document.getElementById("daySheet").open, title: document.getElementById("sheetTitle").textContent }));
  ok(sheet.open && /12月10日/.test(sheet.title), "4. pressed: its day over the page", sheet);
  await p.keyboard.press("Escape"); await wait(p, 700);
  v = await look(p);
  ok(v.tab === "countdown" && !(await p.evaluate(() => document.getElementById("daySheet").open)) && none(v) && snug(v), "4. closed: the page again, none of it, no room left", { tab: v.tab, said: v.said, kids: v.kids, tail: v.tail });
  ok(J((await ls(p, "events")).map((e) => [e.id, e.date, e.title, !!e.count])) === J(EVENTS.map((e) => [e.id, e.date, e.title, false])), "4. the plans kept as they were", await ls(p, "events"));
  await done(p);

  // 5. the nearest today (夕会 at 18:00, still to come): きょう, none of it, no room left
  p = await device(b, [...EVENTS, { id: "n3", date: DAY, time: "18:00", title: "夕会", createdAt: T0 }]);
  v = await toPage(p);
  ok(v.hero?.name === "夕会" && v.hero.left === "きょう" && v.hero.when === "12月8日（火）・18:00" && none(v) && snug(v), "5. the nearest today: きょう, none of it, no room left", { hero: v.hero, said: v.said, kids: v.kids, tail: v.tail });
  await done(p);

  // 6. kept: one marked (ゼミ発表): it large, none of the words (as before)
  p = await device(b, EVENTS.map((e) => (e.id === "n2" ? { ...e, count: true } : e)));
  v = await toPage(p);
  ok(v.hero?.name === "ゼミ発表" && v.hero.left === "あと7日" && none(v) && snug(v), "6. one marked: it large, none of the words (as before)", { hero: v.hero, said: v.said, kids: v.kids });
  await done(p);

  // 7. no plan: 「予定はまだありません」 alone (the user's call, 2026-12-08), none of the words
  p = await device(b, []);
  v = await toPage(p);
  ok(v.tab === "countdown" && v.shown && J(v.kids) === J(["card empty"]) && v.page === "予定はまだありません" && !v.said, "7. no plan: 「予定はまだありません」 alone, none of the words", { tab: v.tab, kids: v.kids, page: v.page, said: v.said });
  await done(p);

  // 8. 320 wide (none marked): none of it, no room left, nothing out sideways
  p = await device(b, EVENTS, { viewport: { width: 320, height: 700 } });
  v = await toPage(p);
  ok(v.hero?.name === "面談" && none(v) && snug(v) && v.side <= 0, "8. 320 wide: none of it, no room left, nothing out sideways", { side: v.side, said: v.said, kids: v.kids, tail: v.tail });
  await done(p);

  // 9. no errors; the real notification server never asked
  ok(!errs.length && !real.length, "9. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
