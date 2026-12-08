// カレンダー: カウントダウン pressed, a page of its own (the user's call, 2026-12-03: 「カウントダウンを押すと下から予定一覧が
// 出てくるけど、これを別のカウントダウンのページに飛ぶように修正して」), in place of the list rising from below. The button at
// 月・週's right as it was; pressed: the page (カウントダウン in the top bar, back to カレンダー, the calendar's tab still lit), no
// list from below. The nearest large (its name, its day and time, the days left in big figures), the rest under it nearest
// first (its label's colour, name, day and time, days left); one gone by or not marked, not there. A press opens its day
// over the page, back to the page as it closes (a keyboard back on what it pressed); 戻る to the calendar. The page follows
// the plans as they change; #countdown opens it. One today: きょう; none marked: the nearest plan alone (the words the list
// had under it, 「カウントダウンにした予定はありません。いちばん近い予定です。…ここに出ます。」, taken out at the user's call,
// 2026-12-08, the words alone: test calcdnearnote); no plan: 「予定はまだありません」 alone (the user's call, 2026-12-08: test
// calcdnoplan; the list's words before, 「これからの予定はありません。予定の「カウントダウン」をオンにすると、ここに出ます。」, taken
// out at the user's call, 2026-12-07, the words alone). 320 wide, no sideways scroll; in the dark, readable. No page errors;
// the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DATA = {
  labels: [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "orange", createdAt: 2 }],
  events: [
    { id: "c1", date: "2026-11-21", time: "09:00", endTime: "12:00", title: "期末試験", count: true, labelId: "l1", createdAt: T0 },
    { id: "c2", date: "2026-11-29", title: "面接", count: true, createdAt: T0 },
    { id: "c3", date: "2026-12-01", title: "誕生日", count: true, labelId: "l2", createdAt: T0 },
    { id: "c4", date: "2027-01-10", endDate: "2027-01-12", title: "スキー旅行", count: true, labelId: "l2", createdAt: T0 },
    { id: "c0", date: "2026-11-01", title: "終わった試験", count: true, createdAt: T0 },
    { id: "n1", date: "2026-11-12", time: "13:00", title: "面談", createdAt: T0 },
  ],
};
const look = (p) => p.evaluate(() => {
  const css = (n, k) => (n ? getComputedStyle(n)[k] : null), r = (n) => n.getBoundingClientRect();
  const sec = document.getElementById("sec-countdown"), menuCal = document.querySelector('#menu button[data-tab="calendar"]'), nav = document.getElementById("navTitle");
  const items = [...document.querySelectorAll("#cdPage [data-cd]")].map((x) => {
    const left = x.querySelector(".cd-hero-left, .cd-left"), body = x.querySelector(".body"), rr = r(x), lr = r(left), card = x.closest(".card");
    return { d: x.dataset.cd.split("|")[2], hero: x.classList.contains("cd-hero"), tag: x.tagName,
      name: x.querySelector(".cd-hero-name, .text")?.textContent, when: x.querySelector(".cd-hero-when, .sub")?.textContent, left: left?.textContent,
      label: x.getAttribute("aria-label"), big: parseFloat(css(left?.querySelector("b"), "fontSize")), bigColor: css(left?.querySelector("b"), "color"),
      nameColor: css(x.querySelector(".cd-hero-name, .text"), "color"), dot: css(x.querySelector(".cd-dot"), "backgroundColor"),
      apart: !body || r(body).right <= lr.left + .5, inCard: lr.right <= r(card).right + .5 && rr.left >= r(card).left - .5, h: Math.round(rr.height) };
  });
  return { hash: location.hash, tab: document.documentElement.dataset.tab, shown: !sec.hidden && sec.getClientRects().length > 0,
    calHidden: document.getElementById("sec-calendar").hidden, title: nav.textContent, titleOp: css(nav, "opacity"),
    back: document.getElementById("backBtn").hidden ? null : document.getElementById("backBtn").getAttribute("aria-label"),
    calLit: !!menuCal && menuCal.classList.contains("on") && menuCal.getAttribute("aria-current") === "true",
    sheet: document.getElementById("daySheet").open, menu: document.getElementById("todoMenu").open, sheetTitle: document.getElementById("sheetTitle").textContent,
    items, foot: document.querySelector("#cdPage > .group-foot")?.textContent || "", empty: document.querySelector("#cdPage > .empty")?.textContent || "",
    page: document.getElementById("cdPage").textContent.trim(), said: document.body.innerText.includes("これからの予定はありません"),
    card: css(document.querySelector("#cdPage .card"), "backgroundColor"), wide: document.documentElement.scrollWidth > innerWidth };
});
const rgb = (p, name) => p.evaluate((name) => { const s = document.createElement("span"); s.style.color = `var(${name})`; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; }, name);
const lum = (c) => { const [r, g, b] = (c.match(/\d+(\.\d+)?/g) || []).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
async function device(b, data, hash = "calendar", o = {}) {
  const p = await phone(b, at("10:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); return x.abort(); });
  await seed(p, data, hash); await wait(p, 600);
  return p;
}
const toPage = async (p) => { await p.click("#calCd"); await wait(p, 900); return look(p); };
const closeDay = async (p) => { await p.keyboard.press("Escape"); await wait(p, 700); };
const names = (v) => v.items.map((x) => `${x.name}|${x.d}|${x.left}`);
const errs = [], real = []; // (every phone's, seen at the end)
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
(async () => {
  const b = await chromium.launch();
  let p = await device(b, DATA);
  // 1. the button at 月・週's right, as it was; pressed, the page
  const btn = await p.evaluate(() => { const x = document.getElementById("calCd"); return { text: x.textContent, label: x.getAttribute("aria-label"), shown: x.getClientRects().length > 0 }; });
  ok(btn.shown && btn.text === "期末試験あと12日" && btn.label === "カウントダウン：「期末試験」まであと12日。押すと一覧", "1. the button at 月・週's right, as it was", btn);
  let v = await toPage(p);
  ok(v.hash === "#countdown" && v.tab === "countdown" && v.shown && v.calHidden, "1. pressed: the countdown page, the calendar put away", { hash: v.hash, tab: v.tab, shown: v.shown, calHidden: v.calHidden });
  ok(!v.menu && !v.sheet, "1. no list rising from below (nor any sheet)", { menu: v.menu, sheet: v.sheet });
  ok(v.title === "カウントダウン" && v.titleOp === "1" && v.back === "カレンダーに戻る" && v.calLit, "1. カウントダウン in the top bar, back to カレンダー, the calendar's tab lit", { title: v.title, op: v.titleOp, back: v.back, lit: v.calLit });
  await p.screenshot({ path: out + "/page-393.png" });
  // 2. the nearest large; the rest under it, nearest first; gone by and unmarked, not there
  const [hero, ...rows] = v.items;
  ok(hero && hero.hero && hero.tag === "BUTTON" && hero.name === "期末試験" && hero.when === "11月21日（土）・09:00〜12:00" && hero.left === "あと12日" && hero.big >= 48,
    "2. the nearest large: 期末試験, 11月21日（土）・09:00〜12:00, あと 12 日 in big figures", hero);
  ok(hero && hero.label === "「期末試験」の日を開く（11月21日（土）・09:00〜12:00・あと12日）", "2. its name for screen readers", hero && hero.label);
  ok(JSON.stringify(rows.map((x) => [x.name, x.when, x.left])) === JSON.stringify([["面接", "11/29（日）・終日", "あと20日"], ["誕生日", "12/1（火）・終日", "あと22日"], ["スキー旅行", "2027/1/10（日）・終日", "あと62日"]]),
    "2. the rest under it, nearest first: day (next year's with its year) and time, days left", rows.map((x) => [x.name, x.when, x.left]));
  ok(rows.every((x) => x.tag === "BUTTON" && x.big >= 18 && x.apart && x.inCard && /^「.+」の日を開く（.+・あと\d+日）$/.test(x.label)), "2. each a button, the days at its right in figures, apart from its words", rows);
  ok(!v.items.some((x) => /終わった試験|面談/.test(x.name)), "2. one gone by and one not marked: not there");
  const gray = await rgb(p, "--lc-gray"), orange = await rgb(p, "--lc-orange");
  ok(rows[0]?.dot === gray && rows[1]?.dot === orange && rows[2]?.dot === orange, "2. each with its label's colour (none: grey)", { dots: rows.map((x) => x.dot), gray, orange });
  ok(!v.wide, "2. no sideways scroll");
  // 3. a row pressed: its day over the page; closed, the page as it was
  await p.click('#cdPage .cd-list [data-cd$="|c2|2026-11-29"]'); await wait(p, 800);
  v = await look(p);
  ok(v.sheet && v.sheetTitle.includes("11月29日") && v.tab === "countdown", "3. 面接 pressed: its day (11月29日) opens over the page", { sheet: v.sheet, title: v.sheetTitle, tab: v.tab });
  await closeDay(p);
  v = await look(p);
  ok(!v.sheet && v.tab === "countdown" && v.shown && v.items.length === 4, "3. closed: back on the page", { sheet: v.sheet, tab: v.tab, n: v.items.length });
  // the large one pressed: its day
  await p.click("#cdPage .cd-hero"); await wait(p, 800);
  v = await look(p);
  ok(v.sheet && v.sheetTitle.includes("11月21日"), "3. the large one pressed: its day (11月21日)", v.sheetTitle);
  await closeDay(p);
  // from the keyboard: back on what was pressed
  await p.focus('#cdPage [data-cd$="|c3|2026-12-01"]'); await p.keyboard.press("Enter"); await wait(p, 800);
  v = await look(p);
  ok(v.sheet && v.sheetTitle.includes("12月1日"), "3. from the keyboard: 誕生日's day", v.sheetTitle);
  await closeDay(p);
  const back = await p.evaluate(() => document.activeElement?.dataset?.cd || document.activeElement?.id || document.activeElement?.tagName);
  ok(String(back).endsWith("|c3|2026-12-01"), "3. closed: the keyboard back on 誕生日's row", back);
  // 4. 戻る: the calendar
  await p.click("#backBtn"); await wait(p, 900);
  v = await look(p);
  const calShown = await p.evaluate(() => !document.getElementById("sec-calendar").hidden && document.getElementById("calCd").getClientRects().length > 0);
  ok(v.hash === "#calendar" && v.tab === "calendar" && calShown && !v.shown, "4. 戻る: the calendar, its countdown button there", { hash: v.hash, tab: v.tab, calShown });
  // 5. the page follows the plans as they change (here from another tab)
  v = await toPage(p);
  await p.evaluate((P) => { const k = P + "events", evs = JSON.parse(localStorage.getItem(k));
    evs.push({ id: "c5", date: "2026-11-14", title: "文化祭", count: true, createdAt: Date.now() }); localStorage.setItem(k, JSON.stringify(evs));
    window.dispatchEvent(new StorageEvent("storage", { key: k })); }, P);
  await wait(p, 700);
  v = await look(p);
  ok(JSON.stringify(names(v).slice(0, 2)) === JSON.stringify(["文化祭|2026-11-14|あと5日", "期末試験|2026-11-21|あと12日"]) && v.items[0].hero && v.items.length === 5,
    "5. a countdown added: the page follows (文化祭 large, 期末試験 first under it)", names(v));
  await done(p);
  // 6. #countdown opens the page; 戻る to the calendar
  p = await device(b, DATA, "countdown");
  v = await look(p);
  ok(v.tab === "countdown" && v.shown && v.items.length === 4 && v.back === "カレンダーに戻る", "6. #countdown: the page", { tab: v.tab, n: v.items.length, back: v.back });
  await p.click("#backBtn"); await wait(p, 900);
  ok((await look(p)).tab === "calendar", "6. and 戻る: the calendar");
  await done(p);
  // 7. one today: きょう, in the calendar's colour
  p = await device(b, { events: [{ id: "t1", date: "2026-11-09", time: "18:00", title: "発表会", count: true, createdAt: T0 }, DATA.events[1]] });
  v = await toPage(p);
  const cal = await rgb(p, "--c-cal");
  ok(v.items[0]?.name === "発表会" && v.items[0].left === "きょう" && v.items[0].bigColor === cal && v.items[0].label === "「発表会」の日を開く（11月9日（月）・18:00・きょう）", "7. one today: きょう", v.items[0]);
  ok(v.items[1]?.left === "あと20日", "7. and the next under it", v.items[1]);
  await p.screenshot({ path: out + "/page-today.png" });
  await done(p);
  // 8. none marked: the nearest plan alone (the words the list had under it, 「カウントダウンにした予定はありません。いちばん
  // 近い予定です。予定の「カウントダウン」をオンにすると、ここに出ます。」: taken out at the user's call, 2026-12-08)
  p = await device(b, { events: [DATA.events[5], { id: "n0", date: "2026-11-09", time: "08:00", endTime: "09:00", title: "朝会", createdAt: T0 }] });
  v = await toPage(p);
  ok(v.items.length === 1 && v.items[0].name === "面談" && v.items[0].when === "11月12日（木）・13:00" && v.items[0].left === "あと3日", "8. none marked: the nearest plan large (today's is over)", v.items);
  ok(!v.foot && !/カウントダウンにした予定はありません|いちばん近い予定です|をオンにすると、ここに出ます/.test(v.page), "8. nothing under it (no 「カウントダウンにした予定はありません。…ここに出ます。」)", { foot: v.foot, page: v.page });
  await p.screenshot({ path: out + "/page-near.png" });
  await done(p);
  // 9. no plan at all: 「予定はまだありません」 alone (the user's call, 2026-12-08; 「これからの予定はありません。予定の
  // 「カウントダウン」をオンにすると、ここに出ます。」 taken out at the user's call, 2026-12-07), still the countdowns' page
  p = await device(b, {});
  v = await toPage(p);
  ok(v.tab === "countdown" && v.shown && v.title === "カウントダウン" && !v.items.length && v.empty === "予定はまだありません" && v.page === "予定はまだありません" && !v.foot && !v.said,
    "9. no plan: 「予定はまだありません」 alone (no 「これからの予定はありません。…ここに出ます。」)", { tab: v.tab, shown: v.shown, title: v.title, n: v.items.length, empty: v.empty, foot: v.foot, page: v.page, said: v.said });
  await done(p);
  // 10. 320 wide
  p = await device(b, DATA, "calendar", { viewport: { width: 320, height: 700 } });
  v = await toPage(p);
  ok(!v.wide && v.items.length === 4 && v.items.every((x) => x.apart && x.inCard), "10. 320 wide: no sideways scroll, the days apart from the words, in the card", v.items.map((x) => [x.name, x.apart, x.inCard]));
  await p.screenshot({ path: out + "/page-320.png", fullPage: true });
  await done(p);
  // 11. in the dark
  p = await device(b, DATA, "calendar", { colorScheme: "dark" });
  v = await toPage(p);
  ok(lum(v.card) < .2 && lum(v.items[0].nameColor) > .8 && lum(v.items[0].bigColor) > .8 && lum(v.items[1].nameColor) > .8, "11. dark: light words on a dark card", { card: v.card, name: v.items[0].nameColor, big: v.items[0].bigColor });
  ok(v.items.slice(1).every((x) => lum(x.dot) > .25), "11. dark: the dots seen", v.items.map((x) => x.dot));
  await p.screenshot({ path: out + "/page-dark.png" });
  await done(p);
  ok(!errs.length && !real.length, "12. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `${fails} FAIL` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
