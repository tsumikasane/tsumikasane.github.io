// カレンダー (the user's call, 2026-11-30): the gear's 「古い予定の整理」 (1・2・3年より前, ありません/○件, 削除, 「終わった予定
// （繰り返しは終わったもの）をまとめて削除します。授業の時間割の予定は残します。」) taken out. With plans over two years
// ago, a repeat ended and a class: none of it in the gear; 「最近削除した予定」 kept, just after ほかのカレンダー's list (the words under it: taken out, 2026-12-03); the
// plans as they were; not named among what the calendar does; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const EVS = [
  { id: "o1", title: "昔の面接", date: "2024-05-10", time: "10:00", endTime: "11:00", createdAt: 1 },
  { id: "o2", title: "昔の英会話", date: "2023-04-03", time: "18:00", endTime: "19:00", repeat: "weekly", repeatUntil: "2024-03-25", createdAt: 2 },
  { id: "o3", title: "昔の授業", date: "2023-04-04", time: "09:00", endTime: "10:30", repeat: "weekly", repeatUntil: "2023-07-25", cls: "c1", createdAt: 3 },
  { id: "n1", title: "ゼミ", date: "2026-12-02", time: "10:00", endTime: "11:30", createdAt: 4 },
];
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T09:00:00+09:00`), { deviceScaleFactor: 1 });
  await seed(p, { events: EVS }, "calendar"); await p.waitForTimeout(800);
  await p.click("#calSettings"); await p.waitForTimeout(900);
  const g = await p.evaluate(() => {
    const t = document.getElementById("cal9Trash"), card = t?.closest(".card"), prev = card?.previousElementSibling;
    return { text: document.body.innerText, old: !!document.querySelector(".cal6-old, #cal6OldDel, #cal6OldYears, #cal6OldN"), trash: !!t,
      afterList: !!prev && prev.matches("ul.list") && prev.contains(document.getElementById("icsExport")) }; // (the words under it, between them: taken out, 2026-12-03)
  });
  ok(!g.old && !/古い予定の整理|まとめて削除します|授業の時間割の予定は残します/.test(g.text), "1. no 「古い予定の整理」 in the gear (old plans there to tidy)", { old: g.old });
  ok(g.trash && g.afterList, "2. 「最近削除した予定」 kept, just after ほかのカレンダー's list", g);
  await p.locator("#cal9Trash").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnooldtidy.png" });
  ok(JSON.stringify(await ls(p, "events")) === JSON.stringify(EVS), "3. the plans as they were");
  const src = await p.evaluate(async () => (await fetch(location.pathname)).text());
  ok(!src.includes("書き出し・読み込み、古い予定の整理") && src.includes(".ics と表（CSV）の書き出し・読み込み。"), "4. not named among what the calendar does");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
