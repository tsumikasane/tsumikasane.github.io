// カレンダー (the user's calls, 2026-11-30): 自分の休みの日 in the gear (its words first, then the whole of it) taken out.
// With a day off kept from before (創立記念日, 12/2): nothing of it in the gear; 12/2 not red nor named in the month, and the
// weekly 英会話 that rests on holidays there that day; the day kept in the settings as it was. A holiday still one: 11/23
// (勤労感謝の日) red and named, the weekly ゼミ resting on holidays not there that day but there on 11/30; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const cell = (p, md) => p.evaluate((md) => { const c = [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith(md)); return c ? { bars: [...c.querySelectorAll(".bar")].map((b) => b.textContent), hol: c.querySelector(".hol")?.textContent || "", red: c.classList.contains("hol") } : null; }, md);
const DAY = "2026-11-30";
const OFF = [{ id: "o1", name: "創立記念日", from: "2026-12-02", to: "2026-12-02" }];
const DATA = {
  events: [
    { id: "e1", title: "英会話", date: "2026-11-04", time: "18:00", endTime: "19:00", repeat: "weekly", noHol: true, createdAt: 1 },
    { id: "e2", title: "ゼミ", date: "2026-11-02", time: "10:00", endTime: "11:30", repeat: "weekly", noHol: true, createdAt: 2 },
  ],
  settings: [{ id: "calendar", offDays: OFF, updatedAt: 1 }],
};
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T09:00:00+09:00`), { deviceScaleFactor: 1 });
  await seed(p, DATA, "calendar"); await p.waitForTimeout(900);
  // 2. the month: the day off kept from before not a holiday
  let c = await cell(p, "12月2日");
  ok(c && !c.red && c.hol === "" && c.bars.includes("英会話"), "2. 12/2 (創立記念日 kept from before): not red nor named, 英会話 there", c);
  // 3. a holiday still one
  c = await cell(p, "11月23日");
  const c30 = await cell(p, "11月30日");
  ok(c && c.red && c.hol === "勤労感謝の日" && !c.bars.includes("ゼミ") && c30 && c30.bars.includes("ゼミ"), "3. 11/23 勤労感謝の日 red and named, ゼミ resting on it (there on 11/30)", [c, c30]);
  // 1. the gear
  await p.click("#calSettings"); await p.waitForTimeout(900);
  const g = await p.evaluate(() => ({ text: document.body.innerText, els: ["cal7OffName", "cal7OffFrom", "cal7OffTo", "cal7OffAdd"].filter((id) => document.getElementById(id)), list: !!document.querySelector(".cal7-offs, .cal7-off-add"),
    head: [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent === "自分の休みの日") }));
  ok(!g.head && !g.els.length && !g.list && !/自分の休みの日|学校や会社の休み|祝日のように赤く出ます/.test(g.text), "1. the gear: no 自分の休みの日 (見出し・名前・日にち・追加・一覧・説明)", g);
  await p.screenshot({ path: out + "/caloffnote.png" });
  // 4. the days kept as they were
  ok(JSON.stringify((await ls(p, "settings")).find((x) => x.id === "calendar")?.offDays) === JSON.stringify(OFF), "4. the days off kept in the settings as they were");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
