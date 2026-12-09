// カレンダー (the user's call, 2026-11-30): the gear's 「古い予定の整理」 (1・2・3年より前, ありません/○件, 削除, 「終わった予定
// （繰り返しは終わったもの）をまとめて削除します。授業の時間割の予定は残します。」) taken out. With plans over two years
// ago, a repeat ended and a class: none of it in the gear; 「最近削除した予定」 kept at the gear's foot (it came after
// ほかのカレンダー's list, the words under it taken out, 2026-12-03, then the list itself the same day: after 家計簿のバイト
// now, カレンダーでできること after it); the plans as they were; not named among what the calendar does; no errors
// (カレンダーでできること: taken out at the user's call, 2026-12-09, tools/REMOVED.md, calnohelp: where this looked into it,
// it now finds none of it in the gear)
// (「最近削除した予定」: taken out too at the user's call, 2026-12-09, tools/REMOVED.md, calnodeleted: the gear's foot now
// 家計簿のバイト)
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
    const group = document.getElementById("labelsGroup"), shown = (x) => x.getClientRects().length > 0, kids = [...group.children].filter(shown);
    return { text: document.body.innerText, old: !!document.querySelector(".cal6-old, #cal6OldDel, #cal6OldYears, #cal6OldN"), trash: !!document.querySelector("#cal9Trash, .cal9-trash"),
      last: kids.length ? kids[kids.length - 1].id || kids[kids.length - 1].className : null };
  });
  ok(!g.old && !/古い予定の整理|まとめて削除します|授業の時間割の予定は残します/.test(g.text), "1. no 「古い予定の整理」 in the gear (old plans there to tidy)", { old: g.old });
  ok(!g.trash && g.last === "cjBox", "2. the gear's foot: 家計簿のバイト, the last (「最近削除した予定」, kept there till then, and カレンダーでできること after it: taken out at the user's call, 2026-12-09)", { trash: g.trash, last: g.last });
  await p.locator("#cjBox").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnooldtidy.png" });
  ok(JSON.stringify(await ls(p, "events")) === JSON.stringify(EVS), "3. the plans as they were");
  // (the row it was named in, ほかのカレンダー's 「.ics と表（CSV）の書き出し・読み込み。」: taken out with it, 2026-12-03)
  ok(await p.evaluate(() => !document.getElementById("cal18Help") && !/できること/.test(document.getElementById("daySheet").innerText)), "4. not named among what the calendar does: カレンダーでできること itself taken out (2026-12-09)");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
