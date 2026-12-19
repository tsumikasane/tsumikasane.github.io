// きょう ⑧⑨⑩: ふりかえり, あしたの準備, カウントダウン (⑧ きょうのふりかえり's tile: taken out at the user's call, 2026-12-02;
// these see it gone, at any hour)
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed, T0 } = require("./lib");
const { toTile, part } = require("../homeparts/parts"); // (きょう まだ・完了, 2026-11-25: a tile with its record put in today, or opened, is in 完了)
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-09", tmr = "2026-11-10";
const tileText = async (p, key) => (await toTile(p, key), p.evaluate((key) => { const t = document.querySelector(`.tile[data-tile="${key}"]`); return t ? t.innerText.replace(/\s+/g, " ").trim() : null; }, key));
const order = (p) => p.evaluate(() => [...document.querySelectorAll("#homeTiles > .tile")].map((t) => t.dataset.tile).join(","));
// ⑩ カウントダウン: at the calendar's foot, at 週's right, since the user's call (2026-11-27: きょう's tile moved there): its
// words (the name, the days left) and its label, drawn with the calendar whatever the page; pressed, the list (on a page of
// its own since the user's call, 2026-12-03: read as the list was, 期末試験　11/21（土）・あと12日, then back to the page it was
// pressed from)
const cdBar = (p) => p.evaluate(() => { const x = document.getElementById("calCd"); return x ? { text: x.textContent, label: x.getAttribute("aria-label") } : null; });
const cdList = async (p) => { const from = await p.evaluate(() => document.documentElement.dataset.tab);
  await p.evaluate(() => document.getElementById("calCd").click()); await p.waitForTimeout(800);
  const l = await p.evaluate(() => [...document.querySelectorAll("#cdPage [data-cd]")].map((x) => { const [y, m, d] = x.dataset.cd.split("|")[2].split("-").map(Number);
    return `${x.querySelector(".cd-hero-name, .text").textContent}　${m}/${d}（${"日月火水木金土"[new Date(y, m - 1, d).getDay()]}）・${x.querySelector(".cd-hero-left, .cd-left").textContent}`; }));
  await p.evaluate((from) => document.querySelector(`#menu button[data-tab="${from}"]`)?.click(), from); await p.waitForTimeout(600); return l; };
const rvGone2 = (p) => p.evaluate(() => !document.querySelector('.tile[data-tile="review"]') && !document.getElementById("homeTiles").textContent.includes("日記は書きました"));
const at21 = Date.parse("2026-11-09T21:00:00+09:00");
const DATA = {
  todos: [
    { id: "t1", text: "洗濯", done: true, doneAt: at21 - 3600e3, due: today, createdAt: T0 },
    { id: "t2", text: "レポート提出", done: false, due: tmr, createdAt: T0 },
    { id: "t3", text: "本を返す", done: false, due: tmr, createdAt: T0 },
  ],
  study: [{ id: "s1", date: today, minutes: 90, createdAt: at21 - 7200e3 }],
  workouts: [{ id: "w1", date: today, type: "ランニング", km: 4, minutes: 26, createdAt: at21 - 9000e3 }, { id: "w2", date: today, type: "筋トレ", exercise: "レッグプレス", reps: 20, sets: 3, createdAt: at21 - 8000e3 }],
  meals: [{ id: "m1", date: today, slot: "朝食", text: "パン", kcal: 450, createdAt: T0 }, { id: "m2", date: today, slot: "夕食", text: "カレー", kcal: 900, createdAt: T0 }],
  weights: [{ id: today, date: today, kg: 65.2, createdAt: T0 }],
  expenses: [{ id: "x1", date: today, kind: "out", category: "食費", amount: 1200, createdAt: T0 }, { id: "x2", date: today, kind: "in", category: "給与", amount: 50000, createdAt: T0 }],
  events: [
    { id: "e1", date: tmr, time: "09:00", endTime: "10:30", title: "ゼミ", createdAt: T0 },
    { id: "e2", date: tmr, time: "13:00", title: "面談", createdAt: T0 },
    { id: "c1", date: "2026-11-21", title: "期末試験", count: true, createdAt: T0 },
    { id: "c2", date: "2026-11-29", time: "10:00", title: "面接", count: true, createdAt: T0 },
    { id: "c3", date: "2025-12-01", title: "誕生日", repeat: "yearly", count: true, createdAt: T0 },
    { id: "c4", date: "2026-10-01", title: "終わった試験", count: true, createdAt: T0 },
  ],
  shifts: [{ id: "h1", date: tmr, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0 }],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1200, fare: 0, night: true, cutoff: 0, payday: 25 }], updatedAt: T0 }],
};
function forecast() {
  const hours = [], prob = [];
  for (const d of [today, tmr]) for (let h = 0; h < 24; h++) { hours.push(`${d}T${String(h).padStart(2, "0")}:00`); prob.push(5); }
  return { daily: { time: [today, tmr], weather_code: [3, 1], temperature_2m_max: [16.2, 20.1], temperature_2m_min: [8.8, 11.0], precipitation_probability_max: [20, 10] }, hourly: { time: hours, precipitation_probability: prob } };
}
(async () => {
  const b = await chromium.launch();
  // 21:00: the evening's one on top (two, till きょうのふりかえり was taken out, 2026-12-02)
  let p = await phone(b, at("21:00"));
  await p.route("https://api.open-meteo.com/**", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(forecast()) }));
  await seed(p, DATA);
  await p.evaluate((P) => localStorage.setItem(P + "wxPlace", JSON.stringify({ lat: 35.68, lon: 139.77, at: Date.now() })), P);
  await p.reload(); await p.waitForTimeout(1000);
  // (きょうの予定, after 天気 here till it was taken out at the user's call, 2026-12-03, tools/REMOVED.md: none now; 天気, next
  // to the evening's one till it went to つみかさね's page, 2026-12-09: not here)
  ok((await order(p)).startsWith("tomorrow,") && !(await order(p)).split(",").includes("weather") && !(await order(p)).split(",").includes("calendar") && !(await order(p)).includes("countdown") && !(await order(p)).includes("review"), "21:00 (まだ: ToDo, one done today, in 完了; カウントダウン at the calendar's foot; きょうのふりかえり and きょうの予定 gone): " + await order(p));
  // ⑧ きょうのふりかえり: not in either part (まだ, 完了), nor its words, its 日記を書く or its 文字で送る
  const rvGone = async () => { const r = [];
    for (const w of ["todo", "done"]) { await part(p, w); r.push(await p.evaluate(() => !document.querySelector('.tile[data-tile="review"], .rv-act, .h2-share')
      && !document.getElementById("homeTiles").textContent.includes("きょうのふりかえり"))); }
    return r.every(Boolean); };
  ok(await rvGone(), "⑧ gone: no きょうのふりかえり tile, in まだ or 完了");
  await part(p, "todo");
  const tm = await tileText(p, "tomorrow"); // (its バイト 「○:○○〜○:○○」 taken out at the user's call, 2026-12-15: none)
  ok(tm.includes("予定 09:00 ゼミ、13:00 面談") && tm.includes("ToDo レポート提出、本を返す") && !tm.includes("バイト") && !tm.includes("17:00〜22:00") && tm.includes("運動 ラン 4 km・レッグカール・ラットプルダウン・アームカール") && tm.includes("天気 晴れ 20° / 11°・降水確率 10%"), "⑨ " + tm);
  const cd = await cdBar(p), cdl = await cdList(p);
  ok(cd.text === "期末試験あと12日" && cd.label === "カウントダウン：「期末試験」まであと12日。押すと一覧" && JSON.stringify(cdl) === JSON.stringify(["期末試験　11/21（土）・あと12日", "面接　11/29（日）・あと20日", "誕生日　12/1（火）・あと22日"]),
    "⑩ at the calendar's foot, the list pressed (終わった試験 not among them)", { cd, cdl });
  await p.screenshot({ path: out + "/evening-393.png", fullPage: true });
  // 日記: its own tile still opens it (⑧'s 日記を書く went with ⑧)
  await toTile(p, "journal");
  await p.locator('.tile[data-tile="journal"] .tile-head').click(); await p.waitForTimeout(700);
  ok(await p.evaluate(() => document.documentElement.dataset.tab) === "journal", "日記's own tile opens 日記");
  // あしたの準備's head: its own page (2026-11-19, the user's call; the calendar at tomorrow before)
  await p.goto(URL0 + "#home"); await p.reload(); await p.waitForTimeout(800);
  await p.locator('.tile[data-tile="tomorrow"] .tile-head').click(); await p.waitForTimeout(800);
  const tp = await p.evaluate(() => ({ open: document.getElementById("daySheet").open, title: document.getElementById("sheetTitle").textContent, plans: document.querySelectorAll("#tpPlans li").length, due: document.getElementById("tpDue")?.textContent || "" }));
  ok(tp.open && tp.title === "あしたの準備" && tp.plans >= 2 && tp.due.includes("レポート提出"), "⑨ its head: the あしたの準備 page " + JSON.stringify(tp));
  // the tiles' settings say when the evening's show
  await p.goto(URL0 + "#home"); await p.reload(); await p.waitForTimeout(800);
  await p.locator("#homeSettings").click(); await p.waitForTimeout(500);
  const notes = await p.evaluate(() => [...document.querySelectorAll("#tileList li")].filter((li) => li.querySelector(".tnote")).map((li) => li.dataset.key + ":" + li.querySelector(".tnote").textContent));
  // (きょう その2, 2026-11-13, added tiles of their own times: きょうの準備, きのうの書き忘れ)
  const keys = await p.evaluate(() => [...document.querySelectorAll("#tileList li")].map((li) => li.dataset.key));
  ok(notes.includes("tomorrow:夜8時から") && !keys.includes("review") && keys.includes("tomorrow"), "the settings (きょうのふりかえり not among the tiles): " + notes.join(" "), keys);
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();
  // 14:15: no evening ones; 21:30 with 日記 written: still none (⑧ said so, till it was taken out)
  p = await phone(b, at("14:15"));
  await seed(p, DATA);
  ok(!(await order(p)).includes("review") && !(await order(p)).includes("tomorrow"), "14:15: not shown: " + await order(p));
  await p.close();
  p = await phone(b, at("21:30"));
  await seed(p, { ...DATA, journal: [{ id: today, date: today, text: "いい日だった", createdAt: T0 }] });
  ok(!(await order(p)).includes("review") && (await order(p)).startsWith("tomorrow,") && await rvGone2(p), "⑧ gone, 日記 written: " + await order(p));
  await p.close();
  // ⑩ one today; none at all
  p = await phone(b, at("10:00"));
  await seed(p, { events: [{ id: "c1", date: today, time: "18:00", title: "発表会", count: true, createdAt: T0 }] });
  ok((await cdBar(p)).text === "発表会きょう" && (await cdBar(p)).label === "カウントダウン：「発表会」は、きょう。押すと一覧", "⑩ today", await cdBar(p));
  await p.close();
  // (since 2026-11-16, the user's call: with none marked for it, the nearest plan to come in place of the word on how to
  // mark one; with no plan at all, said so)
  p = await phone(b, at("10:00"));
  await seed(p, { events: [{ id: "n1", date: "2026-11-12", time: "13:00", title: "面談", createdAt: T0 }, { id: "n2", date: "2026-11-20", title: "旅行", createdAt: T0 },
    { id: "n0", date: today, time: "08:00", endTime: "09:00", title: "朝会", createdAt: T0 }] });
  const nx = await cdBar(p), nxl = await cdList(p);
  ok(nx.text === "面談あと3日" && nx.label === "カウントダウン：次の予定「面談」まであと3日。押すと一覧" && JSON.stringify(nxl) === JSON.stringify(["面談　11/12（木）・あと3日"]), "⑩ none marked: the nearest plan (today's is over)", { nx, nxl });
  await p.close();
  p = await phone(b, at("10:00"));
  await seed(p, { events: [{ id: "n3", date: today, time: "15:00", title: "歯医者", createdAt: T0 }] });
  ok((await cdBar(p)).text === "歯医者きょう" && (await cdBar(p)).label === "カウントダウン：次の予定「歯医者」は、きょう。押すと一覧", "⑩ none marked: today's still to come", await cdBar(p));
  await p.close();
  p = await phone(b, at("10:00"));
  await seed(p, {});
  // (予定はまだありません, since the user's call, 2026-12-19; カウントダウン over 予定なし, read out これからの予定はありません, till then)
  ok((await cdBar(p)).text === "予定はまだありません" && (await cdBar(p)).label === "カウントダウン：予定はまだありません。押すと一覧" && (await cdList(p)).length === 0, "⑩ no plan at all", await cdBar(p));
  // the plan forms: カウントダウン on a new plan, then off in its edit form
  await p.goto(URL0 + "#calendar"); await p.reload(); await p.waitForTimeout(700);
  await p.locator("#calAdd").click(); await p.waitForTimeout(500);
  await p.locator("#planTitle").fill("模試");
  ok(await p.isChecked("#planCount") === false, "⑩ a new plan: カウントダウン off at first");
  await p.locator('label[for="planCount"]').click().catch(() => {}); 
  if (!(await p.isChecked("#planCount"))) await p.locator("#planCount").check({ force: true });
  await p.locator("#planSave").click(); await p.waitForTimeout(600);
  let ev = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "events") || "[]").find((e) => e.title === "模試"), P);
  ok(ev && ev.count === true, "⑩ saved with it: " + JSON.stringify(ev));
  await p.goto(URL0 + "#home"); await p.reload(); await p.waitForTimeout(700);
  ok((await cdBar(p)).text.startsWith("模試") && !(await p.$('.tile[data-tile="countdown"]')), "⑩ at the calendar's foot (not on きょう)", await cdBar(p));
  // edit: off
  await p.goto(URL0 + "#calendar"); await p.reload(); await p.waitForTimeout(700);
  const opened = await p.evaluate((id) => { const b = document.querySelector(`#calGrid .cal-day[data-day="${new Date().toISOString().slice(0, 10)}"]`); return !!b; }, ev.id);
  await p.evaluate(() => document.querySelector("#calGrid .cal-day.sel, #calGrid .cal-day.today")?.click()); await p.waitForTimeout(600);
  await p.evaluate(() => [...document.querySelectorAll("#calDayList .row-btn")].find((x) => x.textContent.includes("模試"))?.click()); await p.waitForTimeout(600);
  ok(await p.isChecked("#edCount") === true, "⑩ its edit form: on");
  await p.locator("#edCount").uncheck({ force: true });
  await p.locator("#sheetSave").click(); await p.waitForTimeout(600);
  ev = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "events") || "[]").find((e) => e.title === "模試"), P);
  ok(ev && !ev.count, "⑩ off: " + JSON.stringify(ev));
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();
  // dark, 320, for a look
  for (const [name, o] of [["evening-320", { viewport: { width: 320, height: 640 } }], ["evening-393d", { colorScheme: "dark" }]]) {
    p = await phone(b, at("21:00"), o);
    await seed(p, DATA);
    await p.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) && !p.errs.length, `${name}: nothing wider than the screen, no errors`, p.errs);
    await p.close();
  }
  await b.close();
  console.log(fails ? `${fails} FAILED` : "all OK");
})();
