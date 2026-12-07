// カレンダー's 予定の検索 (the user's calls, 2026-11-30, each asked twice): 「人と場所 場所 有楽町駅 1回 回数と、最後の日（きょう
// まで）。押すと、その人・場所の予定を探します。」 and 「予定の多い曜日と時間帯 … この8週間（10/6〜11/30）で、いちばん多いのは
// 土曜日の12時台（3 時間）」, taken out. Neither under the search though plans have their people, places and hours;
// the other lists there (予定の時間: taken out 2026-12-02); a place's or a person's plans found by its name typed; the plans (with their
// people and places) as they were; カレンダーでできること without them; no errors
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-30";
const T0 = Date.parse("2026-10-01T09:00:00+09:00");
// the user's own: 有楽町駅 once (11/28 土 12:00〜15:00), and a few more with people and hours
const EVENTS = [
  { id: "e1", title: "映画", date: "2026-11-28", time: "12:00", endTime: "15:00", place: "有楽町駅", createdAt: T0 },
  { id: "e2", title: "ゼミ", date: "2026-11-24", time: "13:00", endTime: "14:30", with: ["田中さん"], place: "3号館", createdAt: T0 },
  { id: "e3", title: "皇居ラン", date: "2026-12-04", time: "09:30", endTime: "10:30", createdAt: T0 },
];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1 });
  await seed(p, { events: EVENTS }, "calendar"); await p.waitForTimeout(800);
  // 1. the search opened: neither 人と場所 nor 予定の多い曜日と時間帯
  await p.click("#calFind"); await p.waitForTimeout(800);
  const v = await p.evaluate(() => { const f = document.getElementById("findView"); return { shown: !!f && !f.hidden, heads: [...f.querySelectorAll("h3.group-head")].map((h) => h.textContent),
    els: f.querySelectorAll(".cal9-people, .cal9-who, .cal16-heat, [data-wh]").length, words: (f.innerText.match(/人と場所|予定の多い曜日と時間帯|いちばん多いのは|押すと、その人・場所の予定を探します/) || [null])[0] }; });
  ok(v.shown && !v.els && !v.words && !v.heads.includes("人と場所") && !v.heads.includes("予定の多い曜日と時間帯"), "1. 予定を探す: no 人と場所, no 予定の多い曜日と時間帯", v);
  // 2. 予定の時間 (kept until 2026-12-02; 空き時間を探す, then 予定の時間 too: taken out at the user's call, 2026-12-02,
  // tools/REMOVED.md): not there
  ok(!v.heads.includes("予定の時間") && !(await p.$("#findView .cal-sum")), "2. 予定の時間: taken out too", v.heads);
  await p.locator("#findView").screenshot({ path: out + "/calfindcards-find.png" }).catch(() => {});
  // 3. a place's plans found by the name typed (a person's, by いっしょの人: not since it was taken out at the user's call,
  // 2026-12-03, tools/REMOVED.md)
  await p.fill("#findText", "有楽町駅"); await p.waitForTimeout(500);
  let found = await p.evaluate(() => document.getElementById("findList").innerText.replace(/\s+/g, " "));
  ok(found.includes("映画") && !found.includes("ゼミ"), "3. 有楽町駅: 映画", found.slice(0, 100));
  await p.fill("#findText", "田中さん"); await p.waitForTimeout(500);
  found = await p.evaluate(() => document.getElementById("findList").innerText.replace(/\s+/g, " "));
  ok(!found.includes("ゼミ") && !found.includes("映画"), "3. 田中さん: not found by いっしょの人 (taken out 2026-12-03)", found.slice(0, 100));
  // 4. the plans as they were
  ok(JSON.stringify(await ls(p, "events")) === JSON.stringify(EVENTS), "4. the plans (with their people and places) as they were");
  // 5. カレンダーでできること: without them
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  if (await p.evaluate(() => !!document.querySelector("dialog[open]"))) { await p.keyboard.press("Escape"); await p.waitForTimeout(500); }
  await p.click("#calSettings"); await p.waitForTimeout(800);
  await p.click("#cal18HelpOpen"); await p.waitForTimeout(400);
  const help = await p.evaluate(() => document.getElementById("cal18HelpList")?.innerText.replace(/\s+/g, " ") || "");
  // (its row of 移動時間: 「支度の時間。」 since 移動時間 (2026-12-03) and 帰りの移動時間 (2026-12-04) were taken out at the user's call;
  // that row too since 支度の時間 was, 2026-12-07)
  ok(!/人と場所|予定の多い曜日と時間帯|予定の時間|移動の時間/.test(help) && !help.includes("支度の時間。") && !help.includes("移動時間") && help.includes("写真のある予定"), "5. カレンダーでできること: without them (予定の時間 too, 2026-12-02; 支度の時間, 2026-12-07)", help.slice(0, 60));
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
