// カレンダー's 予定の検索 (the magnifier), nothing typed (the user's calls, 2026-12-02, each asked twice): 空き時間を探す
// (これから2週間で 1〜5時間以上・予定のない日, and いつ 平日・土日・祝日・午前・午後・夜), its カウントダウン (あと2日 丸の内イルミ
// …, 「他の場所にあるカウントダウンはそのままで」) and これからの予定 (the plans by day, もっと見る) taken out. Kept: 期限切れの
// ToDo there (予定の時間, over it: taken out too, 2026-12-02); what words typed find (これから, 過ぎた予定); the countdown at the calendar's foot (月・週's right)
// and its list pressed, a plan's カウントダウン switch, カウントダウンのお知らせ in the gear; the day's 文字で送る's 空き時間（7日）;
// カレンダーでできること's 一覧 without カウントダウン and 空き時間; the plans as they were; no errors
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-02";
const C = (d) => Date.parse(`${d}T20:00:00+09:00`);
// the user's own (their messages)
const EVENTS = [
  { id: "e1", title: "丸の内イルミ", date: "2026-12-04", time: "13:00", endTime: "19:00", count: true, createdAt: C("2026-11-27") },
  { id: "e2", title: "クリスマス", date: "2026-12-24", count: true, createdAt: C("2026-11-25") },
  { id: "e3", title: "皇居ラン", date: "2026-12-04", time: "09:30", endTime: "12:00", place: "有楽町駅", createdAt: C("2026-11-28") },
  { id: "e4", title: "卓球", date: "2026-12-03", time: "13:15", endTime: "15:00", repeat: "weekly", repeatUntil: "2026-12-17", createdAt: C("2026-11-20") },
  { id: "e5", title: "ゼミ", date: "2026-12-03", time: "17:05", endTime: "18:50", createdAt: C("2026-11-20") },
  { id: "e6", title: "歯医者", date: "2026-11-20", time: "16:00", endTime: "16:30", createdAt: C("2026-11-01") },
];
const TODOS = [
  { id: "t1", text: "レポートを出す", done: false, due: "2026-11-30", createdAt: C("2026-11-20") },
  { id: "t2", text: "年賀状を買う", done: false, due: "2026-12-10", createdAt: C("2026-11-20") },
];
const GONE = /空き時間を探す|これから2週間で|時間以上|予定のない日|カウントダウン|あと2日|あと22日|これからの予定|もっと見る|これから3か月|この先の予定/;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await sheetOpen(p)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const find = (p) => p.evaluate(() => {
  const f = document.getElementById("findView");
  return { shown: !f.hidden, heads: [...f.querySelectorAll("h3.group-head")].map((h) => h.textContent), text: f.innerText,
    els: [...f.querySelectorAll('.cal5-free, .cal5-free-list, [data-k^="free-"], .cal13-free-f, .cal12-free-share, .cal10-count, #findMore')].map((x) => x.className || x.id) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  await seed(p, { events: EVENTS, todos: TODOS }, "calendar"); await wait(p, 800);
  // 1. 予定の検索, nothing typed: no 空き時間を探す, カウントダウン or これからの予定, nor what was in them
  await p.click("#calFind"); await wait(p, 800);
  let v = await find(p);
  const names = ["丸の内イルミ", "クリスマス", "皇居ラン", "卓球", "ゼミ", "年賀状を買う"].filter((n) => v.text.includes(n));
  ok(v.shown && !v.els.length && !GONE.test(v.text) && !names.length, "1. 予定の検索: no 空き時間を探す, カウントダウン or これからの予定", { heads: v.heads, els: v.els, words: (v.text.match(GONE) || [])[0], names });
  // 2. kept there: 期限切れの ToDo (予定の時間, over it: taken out at the user's call, 2026-12-02, tools/REMOVED.md)
  ok(!v.heads.includes("予定の時間") && !(await p.$("#findView .cal-sum")) && v.heads.includes("期限切れの ToDo") && v.text.includes("レポートを出す"), "2. 期限切れの ToDo there (予定の時間: taken out too)", v.heads);
  await p.locator("#findView").screenshot({ path: out + "/calfindlists-find.png" }).catch(() => {});
  // 3. words typed: what is coming and what is past, found
  await p.fill("#findText", "イルミ"); await wait(p, 500);
  let found = await p.evaluate(() => document.getElementById("findList").innerText.replace(/\s+/g, " "));
  ok(found.includes("これから") && found.includes("丸の内イルミ") && !found.includes("皇居ラン"), "3. イルミ: 丸の内イルミ, under これから", found.slice(0, 120));
  await p.fill("#findText", "歯医者"); await wait(p, 500);
  found = await p.evaluate(() => document.getElementById("findList").innerText.replace(/\s+/g, " "));
  ok(found.includes("過ぎた予定") && found.includes("歯医者"), "3. 歯医者: under 過ぎた予定", found.slice(0, 120));
  await p.fill("#findText", "年賀状"); await wait(p, 500);
  found = await p.evaluate(() => document.getElementById("findList").innerText.replace(/\s+/g, " "));
  ok(found.includes("年賀状を買う"), "3. a ToDo's 期限 found too", found.slice(0, 120));
  await closeSheet(p);
  // 4. the countdown at the calendar's foot (月・週's right), kept: the nearest; pressed, the two, nearest first (on their own
  // page since the user's call, 2026-12-03: name, day, days left; back to the calendar with 戻る)
  const cdb = await p.evaluate(() => document.getElementById("calCd")?.textContent || "");
  ok(cdb === "丸の内イルミあと2日", "4. at 月・週's right: 丸の内イルミ あと2日", cdb);
  await p.evaluate(() => document.getElementById("calCd").click()); await wait(p, 800);
  const cds = await p.evaluate(() => [...document.querySelectorAll("#cdPage [data-cd]")].map((x) => `${x.querySelector(".cd-hero-name, .text").textContent}${x.dataset.cd.split("|")[2]}・${x.querySelector(".cd-hero-left, .cd-left").textContent}`));
  ok(JSON.stringify(cds) === '["丸の内イルミ2026-12-04・あと2日","クリスマス2026-12-24・あと22日"]', "4. pressed: the countdowns' page, nearest first", cds);
  await p.click("#backBtn"); await wait(p, 800);
  // 5. a plan's カウントダウン switch, kept
  await p.click("#calAdd"); await wait(p, 700);
  ok(!!(await p.$("#planCount")) && (await p.evaluate(() => document.querySelector("label[for=planCount]")?.textContent)) === "カウントダウン", "5. a new plan's カウントダウン, kept");
  await closeSheet(p);
  // 6. the day's 文字で送る: 空き時間（7日）, kept
  await p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
  await p.evaluate(() => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith("12月3日")).click()); await wait(p, 700);
  await p.click("#dayShare"); await wait(p, 300);
  ok((await p.textContent('#dayShareBox [data-share="free"]')) === "空き時間（7日）", "6. the day's 文字で送る: 空き時間（7日）, there");
  await p.click('#dayShareBox [data-share="free"]'); await wait(p, 500);
  const sent = await p.evaluate(() => window.__shared.map((x) => x.text || ""));
  ok(sent.length === 1 && sent[0].length > 0, "6. 空き時間（7日） sent", sent);
  await closeSheet(p);
  // 7. the gear: カウントダウンのお知らせ, kept; カレンダーでできること's 一覧 without カウントダウン and 空き時間
  await p.click("#calSettings"); await wait(p, 800);
  ok((await p.evaluate(() => document.getElementById("daySheet").innerText)).includes("カウントダウンのお知らせ"), "7. カウントダウンのお知らせ in the gear, kept");
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const help = await p.evaluate(() => [...document.querySelectorAll("#cal18HelpList dt")].map((dt) => [dt.textContent, dt.nextElementSibling?.textContent || ""]));
  const list = help.filter(([n]) => n === "一覧").map(([, h]) => h), cdHelp = (help.find(([n]) => n === "カウントダウン") || [])[1] || "";
  ok(JSON.stringify(list) === '["日にち未定の予定、写真のある予定。"]' && cdHelp.includes("「月・週」の右"), "7. カレンダーでできること: 一覧 without カウントダウン and 空き時間; カウントダウン's own kept", { list, cdHelp });
  // 8. the plans and the ToDos as they were
  ok(JSON.stringify(await ls(p, "events")) === JSON.stringify(EVENTS) && JSON.stringify(await ls(p, "todos")) === JSON.stringify(TODOS), "8. the plans and the ToDos as they were");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
