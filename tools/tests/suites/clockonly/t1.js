// きょう's 置き時計 (the user's call, 2026-11-30, with a screenshot of it): 「置き時計を時間と日付と曜日のみの表示にしてほしい」.
// The time alone (the date with its day of the week under it: taken out at the user's call, 2026-12-19, stnoemptyclock): no weather (晴れ 16° / 4°・降水確率 0%), no plan (いま「…」, 次は
// …) though a plan is on now and another later; 閉じる closes it; the plans as they were; no errors. (Opened from 勉強's
// page's tile since 2026-12-05: moved there from つみあげる's その他 at the user's call)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const today = "2026-11-30", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const EVENTS = [
  { id: "e1", title: "無形資産の経済分析", date: today, time: "14:40", endTime: "16:10", createdAt: T0 },
  { id: "e2", title: "映画", date: today, time: "19:00", endTime: "21:00", createdAt: T0 },
];
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${today}T15:10:00+09:00`), { deviceScaleFactor: 1 });
  await seed(p, { events: EVENTS }, "study"); await p.waitForTimeout(1000);
  await p.click('#stTiles [data-tile="stclock"] .tile-head'); await p.waitForTimeout(600);
  // 1. the time alone (its date and day of the week: taken out, 2026-12-19)
  const c = await p.evaluate(() => { const d = document.getElementById("h6Clock"); return { open: !!d?.open, lines: [...d.querySelectorAll("p")].map((x) => x.textContent), text: d.innerText.replace(/\s+/g, " ").trim(), btns: [...d.querySelectorAll("button")].map((x) => x.textContent) }; });
  ok(c.open && JSON.stringify(c.lines) === '["15:10"]' && !/11月30日|（月）/.test(c.text), "1. 置き時計: the time alone (no date, no day of the week)", c);
  ok(!(await p.$("#h6CWx, #h6CNext")) && !/いま「|次は|降水確率|°/.test(c.text), "1. no weather, no plan (one on now, another later)", c.text);
  ok(JSON.stringify(c.btns) === '["閉じる"]', "1. 閉じる kept", c.btns);
  await p.screenshot({ path: out + "/clockonly.png" });
  // 2. 閉じる
  await p.click("#h6CClose"); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => document.getElementById("h6Clock").open)), "2. 閉じる: closed");
  // 3. the plans as they were
  ok(JSON.stringify(await ls(p, "events")) === JSON.stringify(EVENTS), "3. the plans as they were");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
