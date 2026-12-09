// カレンダー (the user's call, 2026-12-09: 「授業の時間割の「6限」を削除して」): 授業の時間割 (the sheet opened from the
// calendar's gear) runs 1限〜5限: its grid five rows (no 6限 row, none of its cells), 時限の時刻を変える five periods (no 6限
// and its two times); and so does what is made from it: 時間割を画像で送る (no 6限 drawn), 時間割を印刷 (five rows), 週's 時限の
// 帯 (five on a day of the term) and a class's 補講・振替 (five periods to pick). A class put in 6限 before stays, with its
// plans (made at 6限's time, read off the sheet), and 6限 shows while it is there (its own 補講 at 6限); この授業を消す: 6限
// gone. One in Saturday's 6限 with 土曜日も使う off doesn't bring it back (kept), 土曜日も使う on shows it. After a reload, and
// dark at 320 wide: the same, nothing going out sideways. No page errors; the real notification server never asked. (The
// classes' names are made up; the term and the periods' times are the app's own, read off the sheet where needed, not
// written here)
const { chromium } = require("playwright");
const { P, URL0, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = (x) => JSON.stringify(x);
const today = "2026-12-09", MON = "2026-12-14", TUE = "2026-12-15"; // (a Wednesday; the next Monday and Tuesday)
const FIVE = ["1限", "2限", "3限", "4限", "5限"], SIX = [...FIVE, "6限"];
const NUMS = (n) => Array.from({ length: n }, (_, i) => String(i + 1)), PICK = (xs) => xs.map((x, i) => `${i + 1}:${x}`);
// from before: 線形代数 in Tuesday's 6限, 英語 in Saturday's 6限 (土曜日も使う off); the term and the times the app's own
const OLD = { id: "timetable", items: [{ id: "c6", wd: 2, p: 6, name: "線形代数", room: "A101" }, { id: "c7", wd: 6, p: 6, name: "英語" }], updatedAt: T0 };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const kept = async (p) => ((await ls(p, "settings")).find((x) => x.id === "timetable")?.items || []).map((x) => `${x.id}:${x.wd}-${x.p}`).sort();
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const gear = async (p) => { await p.click("#calSettings"); await wait(p, 900); };
const openTT = async (p) => { await gear(p); await p.locator("#calTTOpen").scrollIntoViewIfNeeded(); await p.click("#calTTOpen"); await wait(p, 900); };
// the sheet 授業の時間割: the grid's period numbers, its cells (those of a 6th period, and those with a class), 時限の時刻を
// 変える's periods and fields, any 6限 in the sheet, and anything in it going out sideways
const sheet = (p) => p.evaluate(() => {
  const s = document.getElementById("daySheet"), body = document.getElementById("calPanelBody"), g = body?.querySelector(".tt-card .tt-grid");
  const shown = (x) => !!x && x.getClientRects().length > 0, sr = s.getBoundingClientRect(), cells = g ? [...g.querySelectorAll(".tt-cell")] : [];
  return { open: s.open, title: document.getElementById("sheetTitle")?.textContent ?? null,
    nums: g ? [...g.querySelectorAll(".tt-p strong")].map((x) => x.textContent) : null, cells: cells.length, p6: cells.filter((x) => /^tt-\d-6$/.test(x.id)).length,
    has: cells.filter((x) => x.classList.contains("has")).map((x) => x.id + ":" + (x.querySelector(".tt-name")?.textContent ?? "")),
    times: body ? [...body.querySelectorAll("details.tt-times .flabel")].map((x) => x.textContent) : null, fields: body ? body.querySelectorAll("details.tt-times input[type=time]").length : 0,
    six: !!body && ([...body.querySelectorAll("details.tt-times input")].some((x) => /^ttP6[ab]$/.test(x.id)) || body.innerText.includes("6限")),
    wide: document.documentElement.scrollWidth > innerWidth || (!!body && [...body.querySelectorAll("*")].filter(shown).some((x) => { const r = x.getBoundingClientRect(); return r.right > sr.right + 0.5 || r.left < sr.left - 0.5; })) };
});
const five = (t, cols) => t.open && t.title === "授業の時間割" && J(t.nums) === J(NUMS(5)) && t.cells === 5 * cols && t.p6 === 0 && J(t.times) === J(FIVE) && t.fields === 10 && !t.six;
const sixOn = (t, cols) => t.open && J(t.nums) === J(NUMS(6)) && t.cells === 6 * cols && t.p6 === cols && J(t.times) === J(SIX) && t.fields === 12;
const putIn = async (p, wd, per, name) => { await p.click(`#tt-${wd}-${per}`); await wait(p, 300); await p.fill("#ttName", name); await p.click("#ttSave"); await wait(p, 900); };
// 時間割を画像で送る: the words drawn on the picture (kept as it is made into a file)
const picture = async (p) => { await p.evaluate(() => { window.__pic = undefined; }); await p.click("#cal15TTImg"); await wait(p, 900); return p.evaluate(() => window.__pic ?? null); };
// 時間割を印刷: the rows' periods on paper, 6限 or not, the class in it
const print = async (p) => {
  await p.evaluate(() => {
    window.__printed = null;
    window.print = () => {
      const box = document.getElementById("cal8Print");
      window.__printed = box ? { rows: [...box.querySelectorAll("tbody tr > th")].map((x) => x.firstElementChild?.textContent ?? ""), six: box.textContent.includes("6限"), cls: box.textContent.includes("統計学") } : null;
      window.dispatchEvent(new Event("afterprint"));
    };
  });
  await p.click("#cal18TTPrint"); await wait(p, 600);
  return p.evaluate(() => window.__printed);
};
// a class's turn opened from the month (its day, then the class in the day's list): 補講・振替's periods and the one picked
const makeup = async (p, md, name) => {
  await p.evaluate((d) => [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith(d)).click(), md); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: name }).first().click(); await wait(p, 800);
  return p.evaluate(() => { const s = document.getElementById("cal16MkPer"); return s ? { opts: [...s.options].map((o) => o.value + ":" + o.textContent.split(" ")[0]), val: s.value } : null; });
};
const bands = (p, d) => p.evaluate((d) => [...document.querySelectorAll(`.tg-col[data-day="${d}"] .cal17-band`)].map((x) => x.textContent), d);
async function device(b, data = {}, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    const tb = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function (...a) { window.__pic = Array.isArray(this.drawn) ? [...this.drawn] : null; return tb.apply(this, a); };
    navigator.share = async () => {};
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "calendar"); await wait(p, 900);
  return p;
}

(async () => {
  const b = await chromium.launch();
  const errs = [], real = [];
  let p = await device(b);

  // 1. no class: the grid 1限〜5限 (no 6限 row, none of its cells), 時限の時刻を変える 1限〜5限 (no 6限, none of its two times)
  await gear(p);
  await p.check("#cal17Bands"); await wait(p, 400); // (週's 時限の帯 on, for 6)
  await p.locator("#calTTOpen").scrollIntoViewIfNeeded(); await p.click("#calTTOpen"); await wait(p, 900);
  const term = await p.evaluate(() => ({ from: document.getElementById("ttFrom").value, to: document.getElementById("ttTo").value }));
  let t = await sheet(p);
  ok(five(t, 5) && !t.has.length && !t.wide, "1. no class: the grid 1限〜5限 (no 6限 row or cell), 時限の時刻を変える 1限〜5限 (no 6限 and its times)", t);

  // 2. a class put in (統計学, 月曜 1限): the same; 時限の時刻を変える opened, the same
  await putIn(p, 1, 1, "統計学");
  t = await sheet(p);
  await p.click("#calPanelBody details.tt-times > summary"); await wait(p, 400);
  const t2 = await sheet(p);
  await p.click("#calPanelBody details.tt-times > summary"); await wait(p, 400);
  const k2 = await kept(p);
  ok(five(t, 5) && J(t.has) === J(["tt-1-1:統計学"]) && five(t2, 5) && !t2.wide && k2.length === 1 && k2[0].endsWith(":1-1"), "2. 統計学 put in (月曜 1限): the same, 時限の時刻を変える opened too", { t, t2, kept: k2 });

  // 3. 時間割を画像で送る: 1限〜5限 drawn with 統計学, no 6限
  const pic = await picture(p);
  ok(Array.isArray(pic) && FIVE.every((x) => pic.includes(x)) && !pic.includes("6限") && pic.some((x) => x.startsWith("統計学")), "3. 時間割を画像で送る: 1限〜5限 drawn with 統計学, no 6限",
    pic && pic.filter((x) => /限$|統計学/.test(x)));

  // 4. 時間割を印刷: five rows, 1限〜5限, 統計学 in
  const pr = await print(p);
  ok(pr && J(pr.rows) === J(FIVE) && !pr.six && pr.cls, "4. 時間割を印刷: five rows, 1限〜5限 (no 6限), 統計学 in", pr);
  await closeSheet(p);

  // 5. 統計学's turn (12月14日（月）) opened: 補講・振替's periods 1限〜5限, its own (1限) picked at first
  const mk = await makeup(p, "12月14日", "統計学");
  ok(term.from <= MON && MON <= term.to && mk && J(mk.opts) === J(PICK(FIVE)) && mk.val === "1", "5. 統計学's turn (12月14日（月）) opened: 補講・振替 1限〜5限 to pick (no 6限), its own 1限 at first", mk);
  await closeSheet(p);

  // 6. 週 with 時限の帯 on (the week of the day picked, 12月14日（月）, a day of the term): five bands, 1限〜5限
  await p.click('#calViews [data-view="week"]'); await wait(p, 900);
  const bs = await bands(p, MON);
  ok(J(bs) === J(FIVE), "6. 週 (時限の帯 on), 12月14日（月）: 1限〜5限's five bands, no 6限", bs);

  // 7. after a reload: the same (週's bands, then the sheet)
  await p.goto(URL0 + "#calendar"); await p.reload(); await wait(p, 1000);
  const bs2 = await bands(p, today);
  await openTT(p);
  t = await sheet(p);
  ok(J(bs2) === J(FIVE) && five(t, 5) && J(t.has) === J(["tt-1-1:統計学"]), "7. after a reload: the same (週's five bands, the sheet 1限〜5限)", { bs2, t });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // 8. from before, 線形代数 in Tuesday's 6限 (and 英語 in Saturday's, 土曜日も使う off): 6限 shown, 線形代数 in it; both kept
  p = await device(b, { settings: [OLD] });
  await openTT(p);
  t = await sheet(p);
  ok(sixOn(t, 5) && J(t.has) === J(["tt-2-6:線形代数"]) && J(await kept(p)) === J(["c6:2-6", "c7:6-6"]), "8. a class in 6限 from before (線形代数, 火曜): 6限 shown with it, 時限の時刻を変える 1限〜6限; kept", { t, kept: await kept(p) });

  // 9. 統計学 put in: 6限 still there; 線形代数's plans made every week at 6限's time (read off the sheet); 英語 (土曜日も使う off): none
  const at6 = await p.evaluate(() => ({ from: document.getElementById("ttP6a")?.value ?? "", to: document.getElementById("ttP6b")?.value ?? "" }));
  await putIn(p, 1, 1, "統計学");
  t = await sheet(p);
  let evs = await ls(p, "events");
  const e6 = evs.filter((e) => e.cls === "c6");
  ok(sixOn(t, 5) && /^\d\d:\d\d$/.test(at6.from) && e6.length === 1 && e6[0].title === "線形代数" && e6[0].repeat === "weekly" && e6[0].time === at6.from && e6[0].endTime === at6.to && evs.some((e) => e.cls && e.title === "統計学") && !evs.some((e) => e.cls === "c7"),
    "9. 統計学 put in: 6限 still there; 線形代数's plans every week at 6限's time (read off the sheet); none for 英語 (Saturday, off)", { has: t.has, nums: t.nums, plans: e6.length, same: e6[0] ? e6[0].time === at6.from && e6[0].endTime === at6.to : null, c7: evs.filter((e) => e.cls === "c7").length });
  await closeSheet(p);

  // 10. 線形代数's turn (12月15日（火）) opened: 補講・振替 1限〜6限, its own 6限 picked at first
  const mk6 = await makeup(p, "12月15日", "線形代数");
  ok(term.from <= TUE && TUE <= term.to && mk6 && J(mk6.opts) === J(PICK(SIX)) && mk6.val === "6", "10. 線形代数's turn (12月15日（火）) opened: 補講・振替 1限〜6限, its own 6限 at first", mk6);
  await closeSheet(p);

  // 11. この授業を消す (線形代数): 6限 gone, its plans too; 英語 in Saturday's 6限 (土曜日も使う off) kept, not bringing 6限 back
  await openTT(p);
  await p.click("#tt-2-6"); await wait(p, 400);
  await p.locator("#calPanelBody .tt-edit button", { hasText: "この授業を消す" }).click(); await wait(p, 900);
  t = await sheet(p);
  evs = await ls(p, "events");
  let k = await kept(p);
  ok(five(t, 5) && J(t.has) === J(["tt-1-1:統計学"]) && !k.some((x) => x.startsWith("c6:")) && k.includes("c7:6-6") && !evs.some((e) => e.cls === "c6") && evs.some((e) => e.cls && e.title === "統計学"),
    "11. この授業を消す (線形代数): 1限〜5限 (6限 gone), its plans gone; 英語 (Saturday's 6限, 土曜日も使う off) kept, 6限 not back", { t, kept: k, c6: evs.filter((e) => e.cls === "c6").length });

  // 12. 土曜日も使う on: 英語 in Saturday's 6限, 6限 shown; off again: 1限〜5限, 英語 kept
  await p.check("#ttSat"); await wait(p, 900);
  t = await sheet(p);
  const sat = t;
  await p.uncheck("#ttSat"); await wait(p, 900);
  t = await sheet(p);
  k = await kept(p);
  ok(sixOn(sat, 6) && J(sat.has) === J(["tt-1-1:統計学", "tt-6-6:英語"]) && five(t, 5) && k.includes("c7:6-6"), "12. 土曜日も使う on: 英語 in Saturday's 6限, 6限 shown; off again: 1限〜5限, 英語 kept", { sat, t, kept: k });

  // 13. after a reload: 1限〜5限, 英語 kept
  await closeSheet(p);
  await p.goto(URL0 + "#calendar"); await p.reload(); await wait(p, 1000);
  await openTT(p);
  t = await sheet(p);
  k = await kept(p);
  ok(five(t, 5) && J(t.has) === J(["tt-1-1:統計学"]) && k.includes("c7:6-6"), "13. after a reload: 1限〜5限, 英語 kept", { t, kept: k });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // 14. dark, 320 wide: 1限〜5限, a class put in and 時限の時刻を変える opened too, nothing going out sideways
  p = await device(b, {}, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openTT(p);
  const d1 = await sheet(p);
  await putIn(p, 3, 5, "英語");
  await p.click("#calPanelBody details.tt-times > summary"); await wait(p, 400);
  t = await sheet(p);
  ok(five(d1, 5) && !d1.wide && five(t, 5) && J(t.has) === J(["tt-3-5:英語"]) && !t.wide, "14. dark, 320 wide: 1限〜5限 (英語 in 水曜 5限, 時限の時刻を変える opened too), nothing going out sideways", { d1, t });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + (e && e.stack || e)); process.exit(1); });
