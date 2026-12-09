// カレンダー's 予定の検索, its 最近追加した予定 (the user's call, 2026-11-30: 「カレンダーページの予定の検索の「最近追加した予定
// 皇居ラン 12/4（金） 09:30・11/28に追加 丸の内イルミ 12/4（金） 13:00・11/27に追加 …」を削除して」, asked twice): the list
// taken out. Not under the search (the magnifier) though plans were put in these 7 days (空き時間を探す, これからの予定
// and 予定の時間, there too: taken out 2026-12-02), and words looked for found; the plans as they were; カレンダーでできること's 一覧
// without it; no errors
// (カレンダーでできること: taken out at the user's call, 2026-12-09, tools/REMOVED.md, calnohelp: where this looked into it,
// it now finds none of it in the gear)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-30";
const C = (d) => Date.parse(`${d}T20:00:00+09:00`);
// the user's own (their message): put in on 11/25〜11/28
const EVENTS = [
  { id: "e1", title: "皇居ラン", date: "2026-12-04", time: "09:30", endTime: "10:30", createdAt: C("2026-11-28") },
  { id: "e2", title: "丸の内イルミ", date: "2026-12-04", time: "13:00", endTime: "15:00", createdAt: C("2026-11-27") },
  { id: "e3", title: "ゼミ旅行", date: "2027-01-14", createdAt: C("2026-11-26") },
  { id: "e4", title: "ももか誕生日", date: "2027-01-07", createdAt: C("2026-11-25") },
  { id: "e5", title: "クリスマス", date: "2026-12-24", createdAt: C("2026-11-25") },
  { id: "e6", title: "歯医者", date: "2026-12-08", time: "16:00", endTime: "16:30", createdAt: C("2026-10-01") },
];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1 });
  await seed(p, { events: EVENTS }, "calendar"); await p.waitForTimeout(800);
  // 1. the search opened, nothing looked for: no 最近追加した予定
  await p.click("#calFind"); await p.waitForTimeout(800);
  const v = await p.evaluate(() => { const f = document.getElementById("findView"); return { shown: !!f && !f.hidden, recent: document.querySelectorAll(".cal13-recent").length, heads: [...f.querySelectorAll("h3.group-head")].map((h) => h.textContent), words: f.innerText.includes("最近追加した予定") || /に追加$/m.test(f.innerText) }; });
  ok(v.shown && !v.recent && !v.words && !v.heads.includes("最近追加した予定"), "1. 予定を探す: no 最近追加した予定", v);
  // 2. 予定の時間 (空き時間を探す and これからの予定, the plans by day, then 予定の時間 too: taken out at the user's call,
  // 2026-12-02, tools/REMOVED.md): not there
  ok(!(await p.$("#findView .cal-sum")) && !v.heads.includes("予定の時間"), "2. 予定の時間: taken out too", v.heads);
  await p.locator("#findView").screenshot({ path: out + "/calrecent-find.png" }).catch(() => {});
  // 3. words looked for: found
  await p.fill("#findText", "ラン"); await p.waitForTimeout(500);
  const found = await p.evaluate(() => document.getElementById("findList").innerText.replace(/\s+/g, " "));
  ok(found.includes("皇居ラン") && !found.includes("丸の内イルミ"), "3. ラン looked for: 皇居ラン", found.slice(0, 120));
  // 4. the plans as they were
  ok(JSON.stringify(await ls(p, "events")) === JSON.stringify(EVENTS), "4. the plans as they were");
  // 5. カレンダーでできること's 一覧: without it
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  if (await p.evaluate(() => !!document.querySelector("dialog[open]"))) { await p.keyboard.press("Escape"); await p.waitForTimeout(500); }
  await p.click("#calSettings"); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !document.getElementById("cal18Help") && !/できること/.test(document.getElementById("daySheet").innerText)), "5. カレンダーでできること: taken out (2026-12-09), none of it in the gear");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
