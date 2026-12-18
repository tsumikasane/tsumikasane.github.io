// カレンダー (the user's call, 2026-12-16, offers 40 and 41, tools/REMOVED.md): the gear's 家計簿のバイト 「休憩を長さから」
// (a shift made from a plan given a rest by its length) taken out with what it did, and 「この週を印刷」 (a day's 文字で送る)
// and 「時間割を印刷」 (under the timetable) taken out. In the gear, a job not linked yet: no such switch or words, what つなぐ
// will do right under どの予定; つなぐ: the shifts get no rest (7, 9 and 5 hours alike), autoRest set before kept as it was.
// A day's 文字で送る: no この週を印刷, its other chips kept; the timetable: no 時間割を印刷 (時間割を文字で送る and 時間割を画像で
// 送る taken out too, 2026-12-18; この週を画像で with them); nothing ever printed. Dark at 320 wide: the same, nothing going out sideways. No page errors; the real
// notification server never asked. (The job, the plans and the class are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-16";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "授業", color: "green", createdAt: 2 }];
const EVENTS = [
  { id: "k1", title: "英語", date: "2026-10-07", time: "10:40", endTime: "12:10", repeat: "weekly", repeatUntil: "2027-01-31", cls: "c1", labelId: "l2", createdAt: 1 },
  { id: "e1", title: "例の予定A", date: DAY, time: "15:00", endTime: "16:00", labelId: "l1", createdAt: 2 },
  { id: "e2", title: "カフェ", date: "2026-12-17", time: "10:00", endTime: "17:00", createdAt: 3 },
  { id: "e3", title: "カフェ", date: "2026-12-18", time: "10:00", endTime: "19:00", createdAt: 4 },
  { id: "e4", title: "カフェ", date: "2026-12-19", time: "16:00", endTime: "21:00", createdAt: 5 },
];
const TT = { id: "timetable", from: "2026-10-01", to: "2027-01-31", items: [{ id: "c1", wd: 3, p: 2, name: "英語" }], updatedAt: T0 };
const JOBS = { id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 0 }], updatedAt: T0 };
const DATA = { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", updatedAt: T0 }, { id: "bt4", autoRest: true, updatedAt: T0 }, TT, JOBS] };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || {};
const device = async (b, o = {}) => {
  const p = await phone(b, at("10:30", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; window.__printed = 0; window.print = () => { window.__printed++; }; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "calendar"); await wait(p, 900);
  return p;
};
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth || document.getElementById("daySheet").scrollWidth > document.getElementById("daySheet").clientWidth);
// the gear's 家計簿のバイト before つなぐ: any 休憩を長さから, what comes right after どの予定
const gear = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), by = document.getElementById("cjBy"), after = by?.closest(".ffield")?.nextElementSibling;
  return { rest: !!document.getElementById("cjRest") || /休憩を長さから/.test(sheet.innerText) || [...document.querySelectorAll("#cjBox input[type=checkbox]")].length > 0,
    after: after ? after.id || after.className : null, afterText: after ? after.innerText.replace(/\s+/g, " ").trim().slice(0, 40) : null };
});
const shareChips = (p) => p.evaluate(() => ({ chips: [...document.querySelectorAll("#dayShareBox [data-share]")].map((x) => x.dataset.share), said: /この週を印刷|印刷/.test(document.getElementById("dayShareBox").innerText) }));
const ttBox = (p) => p.evaluate(() => {
  const shown = (x) => !!x && !x.hidden && x.getClientRects().length > 0;
  return { print: !!document.getElementById("cal18TTPrint") || /時間割を印刷/.test(document.getElementById("daySheet").innerText),
    kept: ["cal8TTShare", "cal15TTImg"].filter((id) => shown(document.getElementById(id))) };
});
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  // 1–2. the gear: a job, not linked: no 休憩を長さから, つなぐ's preview right under どの予定
  await p.click("#calSettings"); await wait(p, 900);
  await p.locator("#cjBox").scrollIntoViewIfNeeded();
  let g = await gear(p);
  ok(!g.rest, "1. the gear's 家計簿のバイト: no 休憩を長さから (no switch, no words)", g);
  ok(g.after === "cjPreview" && /^いまの予定から、3回分が勤務になります。/.test(g.afterText || ""), "2. what つなぐ will do right under どの予定 (3回分)", g);
  // 3. つなぐ: the shifts get no rest, by any length; autoRest set before kept
  await p.click("#cjOn"); await wait(p, 900);
  const sh = Object.fromEntries((await ls(p, "shifts")).filter((s) => s.id.startsWith("cj-")).map((s) => [s.id, [s.start, s.end, s.rest]]));
  ok(JSON.stringify(sh) === JSON.stringify({ "cj-e2-2026-12-17": ["10:00", "17:00", 0], "cj-e3-2026-12-18": ["10:00", "19:00", 0], "cj-e4-2026-12-19": ["16:00", "21:00", 0] })
    || (Object.keys(sh).length === 3 && Object.values(sh).every((x) => x[2] === 0)), "3. つなぐ: 3 shifts, none given a rest (7, 9 and 5 hours)", sh);
  ok((await setting(p, "bt4")).autoRest === true, "3. autoRest set before: kept as it was", await setting(p, "bt4"));
  await p.click("#cjOff"); await wait(p, 900);
  ok(!(await gear(p)).rest, "3. つなぐのをやめる: still no 休憩を長さから");
  await p.keyboard.press("Escape"); await wait(p, 700);
  // 4. a day's 文字で送る: no この週を印刷, the others kept
  await p.click('#calGrid .cal-day[aria-label^="12月16日"]'); await wait(p, 900);
  await p.click("#dayShare"); await wait(p, 500);
  const s = await shareChips(p);
  ok(!s.chips.includes("week-print") && !s.said && ["day", "week", "free", "month"].every((k) => s.chips.includes(k)) && !s.chips.includes("week-image"), "4. 文字で送る: no この週を印刷; この日の予定・この週の予定・空き時間・この月の予定 kept (この週を画像で taken out, 2026-12-18)", s);
  await p.keyboard.press("Escape"); await wait(p, 700);
  // 5. the timetable: no 時間割を印刷 (文字で送る and 画像で送る taken out too, 2026-12-18)
  await p.click("#calSettings"); await wait(p, 900);
  await p.click("#calTTOpen"); await wait(p, 1000);
  const t = await ttBox(p);
  ok(!t.print && JSON.stringify(t.kept) === '[]', "5. the timetable: no 時間割を印刷 (時間割を文字で送る・時間割を画像で送る taken out too, 2026-12-18)", t);
  ok((await p.evaluate(() => window.__printed)) === 0, "6. nothing printed");
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 7. dark, 320 wide: the same, nothing going out sideways
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await p.click("#calSettings"); await wait(p, 900);
  g = await gear(p);
  ok(!g.rest && g.after === "cjPreview" && !(await wide(p)), "7. dark, 320 wide: the gear without 休憩を長さから, no sideways scroll", g);
  await p.click("#calTTOpen"); await wait(p, 1000);
  const t2 = await ttBox(p);
  ok(!t2.print && JSON.stringify(t2.kept) === '[]' && !(await wide(p)), "7. dark, 320 wide: the timetable without 時間割を印刷 (the two 送る taken out too, 2026-12-18), no sideways scroll", t2);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
