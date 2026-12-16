// カレンダー その6 ①〜⑩ (on the hooked copy at 8812)
process.env.URL0 = process.env.URL0 || "http://localhost:8812/";
const { chromium } = require("playwright");
const { phone, seed, at, P } = require("./lib");
const { make, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const ev = async (p, id) => (await ls(p, "events")).find((e) => e.id === id);
const openDayOf = async (p, md) => { await p.evaluate((md) => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith(md)).click(), md); await p.waitForTimeout(700); };
const openPlan = async (p, md, title) => { await openDayOf(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await p.waitForTimeout(700); };
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(700); } };
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
async function open(data = make(), when = "10:30", day = today) { const p = await phone(b, at(when, day), { deviceScaleFactor: 1 }); await seed(p, data, "calendar"); await p.waitForTimeout(900); return p; }
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
// what's kept, all of it (keep), put back as it was the way another tab of the app saving would (putBack: its storage
// listener takes the records up, the page left as it is): what these steps took back with 元に戻す, for the ones after
const keep = (p) => p.evaluate(() => JSON.stringify(Object.entries(localStorage)));
async function putBack(p, kept) {
  const q = await p.context().newPage();
  await q.goto(new URL("__blank__", p.url()).href); // (the same site, not the app)
  await q.evaluate((kept) => { const was = new Map(JSON.parse(kept)); for (const k of Object.keys(localStorage)) if (!was.has(k)) localStorage.removeItem(k); for (const [k, v] of was) if (localStorage.getItem(k) !== v) localStorage.setItem(k, v); }, kept);
  await q.close(); await p.waitForTimeout(600);
}
let b;

(async () => {
  b = await chromium.launch();
  let p = await open();
  ok(!p.errs.length, "the page opens, no error", p.errs);

  // ② the month summed up under the picker's wheels (「2026年11月のまとめ」): taken out at the user's call (2026-12-02,
  // tools/REMOVED.md): none there; nothing under the wheels (この月を印刷・PDFにする and ③ 日数で探す: taken out too,
  // 2026-12-02; 今月に戻る, 2026-12-03)
  await p.click("#calMonthBtn"); await p.waitForTimeout(800);
  const mp = await p.evaluate(() => { const v = document.getElementById("monthView"); return { sum: document.querySelectorAll("#cal6Sum, .cal6-sum, .cal6-sum-list").length, said: /のまとめ|いちばん多い日|予定の費用/.test(v.innerText),
    order: [...v.children].filter((x) => !x.hidden).map((x) => x.id || x.querySelector("button[id]")?.id || x.className) }; });
  ok(!mp.sum && !mp.said && JSON.stringify(mp.order) === JSON.stringify(["mpWheels"]), "② (taken out) the month summed up: none under the wheels; nothing else there (今月に戻る: taken out too, 2026-12-03)", mp);
  // ③ 日数で探す (the day a number of days from today, and that day at その日へ): taken out at the user's call (2026-12-02,
  // tools/REMOVED.md): nothing of it in the month picker
  const jump = await p.evaluate(() => { const v = document.getElementById("monthView"); return { els: document.querySelectorAll("#cal6JumpN, #cal6JumpGo, #cal6JumpTo, #cal6JumpWord, .cal6-jump").length, said: /日数で探す|きょうから|その日へ|日後/.test(v.innerText) }; });
  ok(!jump.els && !jump.said, "③ (taken out) 日数で探す: nothing of it in the month picker", jump);
  p = await open();

  // (⑨ today's plans: 終わり, いま: taken out at the user's call, 2026-12-16; あと何時間 before one, 2026-12-11; tools/REMOVED.md, calnoleft)
  await openDayOf(p, "11月14日");
  const rows = await p.evaluate(() => [...document.querySelectorAll("#calDayList li")].map((li) => li.innerText.replace(/\s+/g, "")));
  ok(rows.some((r) => r.includes("歯医者")) && rows.some((r) => r.includes("買い物")) && rows.some((r) => r.includes("映画")) && rows.every((r) => !/終わり|いま|あと/.test(r.replace(/買い物|歯医者|映画/g, ""))), "⑨ (taken out) no 終わり, no いま, no あと何分 (2026-12-16, 2026-12-11)", rows);
  await closeSheet(p);

  // ① a day's plans moved at once, said (the message's 元に戻す: taken out, 2026-12-02; put back, for ⑩ on 11/16)
  await openDayOf(p, "11月16日");
  ok(await p.isVisible("#cal6DayBtn"), "① まとめて動かす under the list");
  await p.click("#cal6DayBtn"); await p.waitForTimeout(300);
  ok((await p.inputValue("#cal6DayTo")) === "2026-11-17", "① the next day to begin with");
  const kept1 = await keep(p);
  await p.click('#cal6DayBox [data-k="day-move"]'); await p.waitForTimeout(700);
  ok((await ev(p, "e1")).date === "2026-11-17" && (await ev(p, "e3")).date === "2026-11-17", "① both moved", [(await ev(p, "e1")).date, (await ev(p, "e3")).date]);
  ok(await noUndo(p), "① said, with no 元に戻す");
  await putBack(p, kept1);
  ok((await ev(p, "e1")).date === "2026-11-16" && (await ev(p, "e3")).date === "2026-11-16", "① (put back as it was kept)");
  await closeSheet(p);
  // a repeating plan's turn: copied as its own, then moved (taken out of it)
  await openDayOf(p, "11月18日");
  await p.click("#cal6DayBtn"); await p.waitForTimeout(300);
  await p.click('#cal6DayBox [data-k="day-copy"]'); await p.waitForTimeout(700);
  let all = await ls(p, "events");
  ok(all.some((e) => e.title === "英会話" && e.date === "2026-11-19" && !e.repeat && e.labelId === "l2") && !(await ev(p, "e2")).skip, "① copied: a plan of its own, the repeat as it was");
  await closeSheet(p);
  await openDayOf(p, "11月25日");
  await p.click("#cal6DayBtn"); await p.waitForTimeout(300);
  await setVal(p, "cal6DayTo", "2026-11-27");
  await p.click('#cal6DayBox [data-k="day-move"]'); await p.waitForTimeout(700);
  all = await ls(p, "events");
  ok((await ev(p, "e2")).skip?.includes("2026-11-25") && all.some((e) => e.title === "英会話" && e.date === "2026-11-27" && !e.repeat), "① moved: the turn taken out, kept on its new day", (await ev(p, "e2")).skip);
  await closeSheet(p);

  // ⑩ a plan's 費用 in 家計簿: taken out at the user's call, 2026-12-04, tools/REMOVED.md (calnocost) — 飲み会, with its
  // 費用 from before, opened: no card of it, no 家計簿に入れる; nothing put in 家計簿; its 費用 kept as it was
  await openPlan(p, "11月16日", "飲み会");
  const sh = await txt(p, "#daySheet");
  ok(!(await p.$(".cal6-money, #cal6MoneyCat, [data-k='money-go'], [data-k='money-undo']")) && !/費用|4,000円|家計簿に入れる/.test(sh), "⑩ (taken out) no 費用 and no 家計簿に入れる in the plan", sh);
  const ex = await p.evaluate(() => window.__cal6.expenses());
  ok(!ex.some((x) => x.amount === 4000) && (await ev(p, "e3")).cost === 4000 && !(await ev(p, "e3")).exMade, "⑩ (taken out) nothing in 家計簿; its 費用 kept as it was", await ev(p, "e3"));
  // ⑦ the plan as a .ics file: カレンダーのファイル（.ics）で送る taken out of the plan opened at the user's call, 2026-12-07,
  // tools/REMOVED.md (calnoedcards): not in it. (What made the file kept as it was, unused: the one plan, with its repeat)
  ok(!(await p.$("#cal6Ics")) && !(await txt(p, "#daySheet")).includes("カレンダーのファイル"), "⑦ (taken out) no カレンダーのファイル（.ics）で送る in the plan");
  const ics = await p.evaluate(() => window.__cal6.ics("e2"));
  ok(ics.includes("SUMMARY:英会話") && ics.split("BEGIN:VEVENT").length === 2 && ics.includes("RRULE:FREQ=WEEKLY"), "⑦ the one plan, with its repeat", ics);
  await closeSheet(p);

  // ④ a place's 移動時間 (taken out with 移動時間 at the user's call, 2026-12-03, tools/REMOVED.md: no 移動時間 to put in, none
  // remembered for 3号館 — ゼミ's 30 分 kept), ⑤ 前と同じにする, ⑩ 費用 in the form (taken out, 2026-12-04: none in it)
  await p.click("#calAdd"); await p.waitForTimeout(700);
  await p.fill("#planTitle", "ゼミ発表");
  await setVal(p, "planTime", "13:00"); await p.waitForTimeout(150);
  await setVal(p, "planPlace", "3号館"); await p.waitForTimeout(200);
  ok(!(await p.$("#planTravel, #planTravelMemo")) && !(await txt(p, "#planForm")).includes("前と同じ 30 分"), "④ (taken out) no 移動時間 and none remembered for the place", await txt(p, "#planForm"));
  ok(!(await p.$("#planCost")) && !/費用/.test(await txt(p, "#planForm")), "⑩ (taken out) no 費用 in the form", await txt(p, "#planForm"));
  await p.click("#planSave"); await p.waitForTimeout(700);
  const ze = (await ls(p, "events")).find((e) => e.title === "ゼミ発表");
  ok(ze && !("travel" in ze) && !("cost" in ze), "⑩ saved without a 費用 (taken out; ④ no travel: taken out)", ze);
  await p.click("#calAdd"); await p.waitForTimeout(700);
  await p.fill("#planTitle", "美容院"); await p.waitForTimeout(200);
  ok(await p.isVisible("#planSame") && (await txt(p, "#planSame")).includes("前と同じにする"), "⑤ 前と同じにする for a name used before", await txt(p, "#planSame"));
  await p.click(".cal6-same-btn"); await p.waitForTimeout(300);
  ok((await p.inputValue("#planTime")) === "14:00" && (await p.inputValue("#planEndTime")) === "15:00" && (await p.inputValue("#planPlace")) === "駅前の美容院" && await p.isHidden("#planSame"), "⑤ filled in as that one, then put away");
  await closeSheet(p);

  // ⑥ 予定 narrowed to a label
  p = await open();
  await p.click("#calFind"); await p.waitForTimeout(700);
  ok((await p.locator("#cal6FindLabels .cal6-find-chip").count()) === 3, "⑥ すべて and the two labels");
  await p.click('#cal6FindLabels [data-l="l2"]'); await p.waitForTimeout(400);
  let list = await txt(p, "#findList");
  // nothing typed: every plan of the label, as found (the user's call, 2026-12-09: 「ラベルを選択してそのラベルごとに検索」;
  // nothing was listed from 2026-12-02, when これからの予定 was taken out, till then; calfindlabel); what is found, narrowed
  ok(/^これから .*飲み会.*英会話.* 過ぎた予定 .*美容院/.test(list) && !/ゼミ|映画|17:00〜22:00/.test(list), "⑥ nothing typed: 遊び's plans alone, これから then 過ぎた予定 (no shift)", list.slice(0, 300));
  await p.fill("#findText", "会"); await p.waitForTimeout(400);
  // what is found (その8 ⑨'s まとめて card over it, with the labels to pick from, left out)
  list = await p.evaluate(() => [...document.querySelectorAll("#findList > :not(.cal8-bulk)")].map((x) => x.innerText).join(" ").replace(/\s+/g, " ").trim());
  ok(list.includes("飲み会") && list.includes("英会話") && !list.includes("ゼミ") && !list.includes("映画") && !list.includes("17:00〜22:00"), "⑥ 遊び's plans alone (no shift)", list.slice(0, 400));
  await p.fill("#findText", "ゼミ"); await p.waitForTimeout(400);
  ok((await txt(p, "#findList")) === "見つかりませんでした。", "⑥ and in what is found", await txt(p, "#findList"));
  await p.click('#cal6FindLabels [data-l=""]'); await p.waitForTimeout(400);
  ok((await txt(p, "#findList")).includes("ゼミ"), "⑥ すべて again");
  await closeSheet(p);

  // ⑧ 古い予定の整理: taken out at the user's call (2026-11-30, tools/REMOVED.md): not in the gear; the old plans and the
  // class as they were (最近削除した予定, still there after it then: taken out too at the user's call, 2026-12-09,
  // tools/REMOVED.md, calnodeleted: not in the gear either)
  await p.click("#calSettings"); await p.waitForTimeout(700);
  const gear = await p.evaluate(() => ({ text: document.getElementById("daySheet").innerText, old: !!document.querySelector(".cal6-old, #cal6OldDel, #cal6OldYears"), trash: !!document.querySelector("#cal9Trash, .cal9-trash") }));
  ok(!gear.old && !/古い予定の整理|まとめて削除します/.test(gear.text) && !gear.trash && !/最近削除/.test(gear.text), "⑧ 古い予定の整理 not in the gear (nor 最近削除した予定: taken out, 2026-12-09)", { old: gear.old, trash: gear.trash });
  ok(!!(await ev(p, "e7")) && !!(await ev(p, "e8")) && !!(await ev(p, "e9")), "⑧ the old plans and the class as they were");

  ok(!p.errs.length, "no error on the way", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
