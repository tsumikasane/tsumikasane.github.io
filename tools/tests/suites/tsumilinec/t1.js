// つみかさね's きょうのタイムライン, 案C (the user's call, 2026-12-10: 「C案で」, of the three put to them): the one going on,
// else the next to begin, else one all day, big, with 「あと○分」 (「いま」 while it goes on) and 「○:○○まで」; under it the
// day as a band from 6:00 (earlier when one begins earlier, or it is earlier now) to 24:00, each plan and shift with a
// time a block in its hue (the calendar's: a plan its label's, gray with none; a shift 家計簿's), those over faded, a
// ToDo a ring over it, the minute now a line, the hours each 6 under it; under the band the others to come (all day ones
// last), each its time, a mark for its kind (a line in its hue; a ToDo's a ring) named for it to a screen reader, its
// name and 「〜」 its end. Those over on the band alone. No 「○件」, no row of its own for いま, no words 予定・バイト・ToDo.
// No band with nothing with a time; 「このあとはなし」 with nothing left to come. Its head a clock, opening the calendar.
// A day with nothing: 「なし」 as before. No sideways scroll at 320 wide (a long name in two lines at most), the same in
// the dark, no errors, the real notification server never asked. (The plans are made up)
// (2026-12-17, the user's call: 「あと○分」 taken out, tools/REMOVED.md, suites/todonoloadleftmap. 「いま」 and 「○:○○まで」
// kept; a ToDo next with no end: nothing under it)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-10", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const near = (a, b) => a != null && Math.abs(parseFloat(a) - b) < 0.05;
const ev = (id, title, o = {}) => ({ id, title, date: DAY, createdAt: T0, ...o });
const FULL = () => ({
  labels: [{ id: "l2", name: "遊び", color: "green", createdAt: 1 }],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1100, fare: 0, night: true, cutoff: 0, payday: 25 }], updatedAt: T0 }],
  events: [ev("e1", "英会話", { time: "10:30", endTime: "11:30" }), ev("e2", "打ち合わせ", { time: "14:00", endTime: "15:00", labelId: "l2" }), ev("e3", "説明会"),
    ev("e4", "あしたの予定", { date: "2026-12-11", time: "09:00" })],
  shifts: [{ id: "s1", date: DAY, start: "17:00", end: "21:00", rest: 0, jobId: "j1", createdAt: T0 }],
  todos: [{ id: "t1", text: "レポートを出す", due: DAY, time: "20:00", done: false, createdAt: T0 },
    { id: "t2", text: "終えたToDo", due: DAY, time: "16:00", done: true, doneAt: T0, createdAt: T0 }],
});
async function device(b, hm, data, o = {}) {
  const p = await phone(b, at(hm, DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "tsumi"); await wait(p, 1200);
  return p;
}
// the tile as it reads
const look = (p) => p.evaluate(() => {
  const t = document.querySelector('#tsTiles > .tile[data-tile="h3line"]');
  if (!t) return null;
  const q = (s) => t.querySelector(s), qa = (s) => [...t.querySelectorAll(s)], txt = (n) => (n ? n.innerText.replace(/[\s  ]+/g, "") : null);
  const name = q(".h3-next-n"), lh = name ? parseFloat(getComputedStyle(name).lineHeight) : 0;
  return {
    icon: q(".tile-head use")?.getAttribute("href") ?? null, count: !!q(".big"),
    big: txt(q(".h3-next-big")), sub: txt(q(".h3-next-sub")), lines: name ? Math.round(name.getBoundingClientRect().height / lh) : 0,
    rows: qa(".h3-line li").map(txt), list: !!q("ul.h3-line"),
    marks: qa(".h3-line .h3-mk").map((m) => [m.getAttribute("role"), m.getAttribute("aria-label"), m.classList.contains("ring"), m.style.getPropertyValue("--mk")]),
    band: !!q(".h3-day"), hidden: q(".h3-day")?.getAttribute("aria-hidden") ?? null,
    blocks: qa(".h3-day-blk").map((x) => [x.style.left, x.classList.contains("past"), x.style.getPropertyValue("--mk")]),
    rings: qa(".h3-day-todo").map((x) => [x.style.left, x.classList.contains("past")]),
    now: q(".h3-day-now")?.style.left ?? null, gone: q(".h3-day-gone")?.style.width ?? null,
    hours: qa(".h3-day-hours span").map((x) => [x.textContent, x.style.left]),
    old: !!q(".h3-nowline, .h3-kind"), text: txt(t),
  };
});
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();

  // ---- 1–4. 13:10: 打ち合わせ next, big; the band; the others to come under it; none of the list's words
  let p = await device(b, "13:10", FULL());
  let g = await look(p);
  ok(g && g.icon === "#i-clock" && !g.count && !g.old, "1. its head a clock; no 「○件」; no いま row nor kind words' spans", g && { icon: g.icon, count: g.count, old: g.old });
  ok(g.big === "14:00打ち合わせ" && g.sub === "15:00まで", "1. the next big: 14:00 打ち合わせ, 15:00まで (no あと○分, 2026-12-17)", { big: g.big, sub: g.sub });
  ok(JSON.stringify(g.rows) === JSON.stringify(["17:00カフェ〜21:00", "20:00レポートを出す", "終日説明会"]), "2. under the band the others to come, all day last; 英会話 (over), the ToDo done and tomorrow's not there", g.rows);
  ok(JSON.stringify(g.marks) === JSON.stringify([["img", "バイト", false, "var(--c-money)"], ["img", "ToDo", true, "var(--c-todo)"], ["img", "予定", false, "var(--lc-gray)"]]),
    "2. each a mark for its kind, in its hue (a ToDo's a ring), named for a screen reader", g.marks);
  ok(!/件|いま|予定|ToDo|バイト|英会話/.test(g.text), "2. no 「件」, 「いま」, 予定・ToDo・バイト in words, nor the one over in the list", g.text);
  ok(g.band && g.hidden === "true" && g.blocks.length === 3 && near(g.blocks[0][0], 25) && near(g.blocks[1][0], 44.444) && near(g.blocks[2][0], 61.111)
    && JSON.stringify(g.blocks.map((x) => [x[1], x[2]])) === JSON.stringify([[true, "var(--lc-gray)"], [false, "var(--lc-green)"], [false, "var(--c-money)"]]),
    "3. the band 6〜24: 英会話 (over, faded), 打ち合わせ (its label's green) and カフェ (家計簿's) where their hours are", g.blocks);
  ok(g.rings.length === 1 && near(g.rings[0][0], 77.778) && !g.rings[0][1] && near(g.now, 39.815) && near(g.gone, 39.815)
    && JSON.stringify(g.hours.map((h) => h[0])) === JSON.stringify(["6", "12", "18", "24"]) && near(g.hours[0][1], 0) && near(g.hours[3][1], 100),
    "3. the ToDo a ring at 20:00, the minute now a line at 13:10 (the part gone shaded), the hours 6 12 18 24", { rings: g.rings, now: g.now, gone: g.gone, hours: g.hours });
  ok((await side(p)) <= 0, "3. no sideways scroll");
  await p.click('#tsTiles > .tile[data-tile="h3line"] .tile-head'); await wait(p, 900);
  ok((await p.evaluate(() => document.documentElement.dataset.tab)) === "calendar", "4. its head: the calendar");
  clean(p, "1–4");
  await p.context().close();

  // ---- 5. 17:30, カフェ going on: 21:00まで (its 「いま」: taken out at the user's call, 2026-12-18); 打ち合わせ over, on the band alone
  p = await device(b, "17:30", FULL());
  g = await look(p);
  ok(g.big === "17:00カフェ" && g.sub === "21:00まで" && JSON.stringify(g.rows) === JSON.stringify(["20:00レポートを出す", "終日説明会"])
    && JSON.stringify(g.blocks.map((x) => x[1])) === JSON.stringify([true, true, false]), "5. 17:30: カフェ going on, big, 「21:00まで」 alone (no 「いま」); 打ち合わせ over (the band alone)", g);
  clean(p, "5");
  await p.context().close();

  // ---- 6. 22:00: nothing left with a time: the one all day big, nothing under it; the ToDo's ring faded
  p = await device(b, "22:00", FULL());
  g = await look(p);
  ok(g.big === "終日説明会" && g.sub === null && !g.list && g.blocks.every((x) => x[1]) && g.rings.length === 1 && g.rings[0][1], "6. 22:00: 説明会 (all day) big, no minutes, no list; all over on the band", g);
  clean(p, "6");
  await p.context().close();

  // ---- 7. nothing left at all: 「このあとはなし」, the band kept
  p = await device(b, "22:00", { events: [ev("e1", "英会話", { time: "10:30", endTime: "11:30" })] });
  g = await look(p);
  ok(g.big === "このあとはなし" && g.sub === null && !g.list && g.band && g.blocks.length === 1, "7. all over: 「このあとはなし」, the band with the one over", g);
  clean(p, "7");
  await p.context().close();

  // ---- 8. all day alone: no band
  p = await device(b, "13:10", { events: [ev("e3", "説明会")] });
  g = await look(p);
  ok(g.big === "終日説明会" && !g.band && !g.list, "8. one all day alone: it big, no band", g);
  clean(p, "8");
  await p.context().close();

  // ---- 9. a ToDo next: its time and the minutes, no end; hours past 3 as hours alone
  p = await device(b, "13:10", { todos: [{ id: "t1", text: "レポートを出す", due: DAY, time: "20:00", done: false, createdAt: T0 }] });
  g = await look(p);
  ok(g.big === "20:00レポートを出す" && g.sub === null && g.blocks.length === 0 && g.rings.length === 1, "9. a ToDo next: nothing under it (no あと6時間, 2026-12-17), no 「まで」; on the band a ring", g);
  clean(p, "9");
  await p.context().close();

  // ---- 10. early: 4:30, one at 5:00: the band from 4:00
  p = await device(b, "04:30", { events: [ev("e5", "ジョギング", { time: "05:00", endTime: "06:00" }), ev("e2", "打ち合わせ", { time: "14:00", endTime: "15:00" })] });
  g = await look(p);
  ok(g.big === "05:00ジョギング" && g.sub === "06:00まで" && near(g.now, 2.5) && near(g.blocks[0][0], 5) && JSON.stringify(g.hours.map((h) => h[0])) === JSON.stringify(["6", "12", "18", "24"]) && near(g.hours[0][1], 10),
    "10. 4:30: the band from 4:00 (the minute now at 2.5%, 5:00 at 5%), the hours from 6", g);
  clean(p, "10");
  await p.context().close();

  // ---- 11. a day with nothing: 「なし」 as before
  p = await device(b, "13:10", { events: [ev("e4", "あしたの予定", { date: "2026-12-11", time: "09:00" })] });
  g = await look(p);
  ok(g.text.includes("なし") && !g.band && g.big === null, "11. nothing today: 「なし」 as before", g.text);
  clean(p, "11");
  await p.context().close();

  // ---- 12. 320 wide, a long name next: two lines at most, no sideways scroll
  const long = FULL();
  long.events[1].title = "とても長い名前の打ち合わせがどこまでも続いていく日の予定です";
  p = await device(b, "13:10", long, { viewport: { width: 320, height: 640 } });
  g = await look(p);
  ok(g.lines >= 1 && g.lines <= 2 && (await side(p)) <= 0 && g.rows.length === 3, "12. 320 wide: the long name in two lines at most, no sideways scroll", { lines: g.lines, side: await side(p) });
  clean(p, "12");
  await p.context().close();

  // ---- 13. dark: the same
  p = await device(b, "13:10", FULL(), { colorScheme: "dark" });
  g = await look(p);
  ok(g.big === "14:00打ち合わせ" && g.sub === "15:00まで" && g.rows.length === 3 && g.blocks.length === 3, "13. dark: the same", g);
  clean(p, "13");
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
