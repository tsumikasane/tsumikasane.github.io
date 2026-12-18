// カレンダー その9 ①〜⑩ (on the hooked copy at 8815)
process.env.URL0 = process.env.URL0 || "http://localhost:8815/";
const { chromium } = require("playwright");
const { phone, seed, at, P } = require("./lib");
const { make, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const ev = async (p, id) => (await ls(p, "events")).find((e) => e.id === id);
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || null;
const openDayOf = async (p, md) => { await p.evaluate((md) => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith(md)).click(), md); await p.waitForTimeout(700); };
const openPlan = async (p, md, title) => { await openDayOf(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await p.waitForTimeout(700); };
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(700); } };
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const tabNow = (p) => p.evaluate(() => document.documentElement.dataset.tab);
async function open(data = make(), when = "10:30", day = today) { const p = await phone(b, at(when, day), { deviceScaleFactor: 1 }); await seed(p, data, "calendar"); await p.waitForTimeout(900); return p; }
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
let b;

(async () => {
  b = await chromium.launch();
  let p = await open();
  ok(!p.errs.length, "the page opens, no error", p.errs);

  // ① every six weeks: its turns, .ics, and the plan opened
  ok((await p.evaluate(() => window.__cal9.turns("2026-11-14"))).includes("美容院") && !(await p.evaluate(() => window.__cal9.turns("2026-11-21"))).includes("美容院") && (await p.evaluate(() => window.__cal9.turns("2026-12-26"))).includes("美容院"), "① 6週間ごと: 10/3, 11/14, 12/26");
  ok((await p.evaluate(() => window.__cal9.ics("e1"))).includes("RRULE:FREQ=WEEKLY;INTERVAL=6"), "① .ics with its INTERVAL");
  await openPlan(p, "11月14日", "美容院");
  ok((await p.inputValue("#edRepeat")) === "every6w" && (await p.evaluate(() => document.getElementById("edRepeat").selectedOptions[0].textContent)) === "6週間ごと", "① the plan opened says 6週間ごと");
  await closeSheet(p);
  // a new one every three weeks
  await p.click("#calAdd"); await p.waitForTimeout(700);
  await p.fill("#planTitle", "掃除");
  await p.selectOption("#planRepeat", "cal9:pick"); await p.waitForTimeout(300);
  ok(await p.isVisible("#planEvery9") && (await p.inputValue("#planRepeat")) === "", "① 間隔を決める… asks under the menu");
  await p.fill("#planEvery9N", "3"); await p.selectOption("#planEvery9U", "w"); await p.waitForTimeout(150);
  await p.click('#planEvery9 [data-k="every-ok"]'); await p.waitForTimeout(300);
  ok((await p.inputValue("#planRepeat")) === "every3w", "① 3週間ごと picked", await p.inputValue("#planRepeat"));
  await p.click("#planSave"); await p.waitForTimeout(700);
  const sweep = (await ls(p, "events")).find((e) => e.title === "掃除");
  ok(sweep && sweep.repeat === "every3w", "① saved", sweep);
  ok((await p.evaluate((d) => window.__cal9.turns(d), sweep && require_add(sweep.date, 21))).includes("掃除"), "① three weeks on, again");
  await closeSheet(p);

  // ② lines of words at once (the message's 元に戻す: taken out at the user's call, 2026-12-02)
  await openDayOf(p, "11月19日");
  await p.click("#cal9BulkBtn"); await p.waitForTimeout(300);
  await p.fill("#cal9BulkText", "10:00 ゼミ準備\nあした 14時 面接練習\n買い出し"); await p.waitForTimeout(300);
  const pre = await p.evaluate(() => [...document.querySelectorAll("#cal9BulkList li")].map((x) => x.innerText.replace(/\s+/g, " ")));
  ok(pre.length === 3 && pre[0] === "11/19（木） 10:00〜11:00 ゼミ準備" && pre[1] === "11/15（日） 14:00〜15:00 面接練習" && pre[2] === "11/19（木） 終日 買い出し", "② what each line makes", pre);
  await p.click("#cal9BulkAdd"); await p.waitForTimeout(700);
  let all = await ls(p, "events");
  ok(["ゼミ準備", "面接練習", "買い出し"].every((t) => all.some((e) => e.title === t)), "② all three added");
  ok(await noUndo(p), "② said, with no 元に戻す");
  await closeSheet(p);

  // ⑩ a past day's records
  await openDayOf(p, "11月12日");
  const rec = nos(await txt(p, "#cal9Rec"));
  ok(rec.includes("日記発表がんばった") && rec.includes("食事1件（昼食）") && rec.includes("体重60.2kg") && rec.includes("勉強1時間30分") && rec.includes("支出800円"), "⑩ the day's records", rec);
  await p.click('#cal9Rec [data-rec="日記"]'); await p.waitForTimeout(900);
  ok((await tabNow(p)) === "journal", "⑩ 日記 opens on its page", await tabNow(p));
  p = await open();

  // ③④ people and places in 予定: their card 人と場所 (田中さん 2回・11/10, 3号館 2回・11/12, … each pressed looked for) taken
  // out at the user's call (2026-11-30, tools/REMOVED.md); a place's plans found by the name typed (a person's, by their
  // いっしょの人: not since it was taken out at the user's call, 2026-12-03, tools/REMOVED.md)
  await p.click("#calFind"); await p.waitForTimeout(700);
  ok(!(await p.$(".cal9-people, .cal9-who")) && !(await txt(p, "#findView")).includes("人と場所"), "③④ (taken out) 人と場所: gone");
  await p.fill("#findText", "田中さん"); await p.waitForTimeout(500);
  let found = await txt(p, "#findList");
  ok((await p.inputValue("#findText")) === "田中さん" && !found.includes("ゼミ") && !found.includes("飲み会") && !found.includes("勉強会"), "③ 田中さん: not found by いっしょの人 (taken out 2026-12-03)", found.slice(0, 200));
  await p.fill("#findText", "3号館"); await p.waitForTimeout(500);
  found = await txt(p, "#findList");
  ok(found.includes("ゼミ") && found.includes("勉強会") && !found.includes("飲み会"), "④ 3号館's plans", found.slice(0, 200));
  await closeSheet(p);

  // ⑤ a while without 予定's notifications and ⑥ a day's limit taken out (the user's call, 2026-11-22): not in the gear;
  // with them kept from before (a while that covers ゼミ's turn, 8 時間), ゼミ's alarm still comes, and neither the day nor
  // a new plan says anything of a limit
  let al = await p.evaluate(() => window.__cal9.alarms(Date.now()));
  ok(al.some((a) => a.tag === "e2:2026-11-16"), "ゼミ's alarm as it is");
  await p.click("#calSettings"); await p.waitForTimeout(700);
  const gear = await txt(p, "#daySheet");
  ok(!(await p.$("#cal9QuietFrom")) && !(await p.$("#cal9Max")) && !gear.includes("予定のお知らせを休む") && !gear.includes("1日の予定の目安"), "⑤⑥ taken out: not in the gear");
  // ⑦ 最近削除した予定: taken out at the user's call (2026-12-09, tools/REMOVED.md, calnodeleted): not in the gear; the plan
  // deleted still in 記録's 最近削除した項目
  ok(!(await p.$("#cal9Trash, .cal9-trash")) && !gear.includes("最近削除"), "⑦ taken out: not in the gear");
  await closeSheet(p);
  await p.evaluate(() => document.getElementById("trashBtn").click()); await p.waitForTimeout(1000);
  ok((await tabNow(p)) === "trash" && (await txt(p, "#trashList")).includes("削除した予定"), "⑦ the plan deleted still in 記録's 最近削除した項目", [await tabNow(p), await txt(p, "#trashList")]);
  p = await open({ ...make(), settings: [{ id: "calendar", freeFrom: "09:00", freeTo: "22:00", busyMax: 8, quiet9: { from: "2026-11-16", to: "2026-11-17" }, updatedAt: 1 }] });
  al = await p.evaluate(() => window.__cal9.alarms(Date.now()));
  ok(al.some((a) => a.tag === "e2:2026-11-16"), "⑤ taken out: ゼミ's alarm comes in the while kept from before", al.map((a) => a.tag));
  await openDayOf(p, "11月17日");
  ok(!(await p.$("#cal4Day .cal9-over")), "⑥ taken out: the day over 8 時間 says nothing of it", await txt(p, "#cal4Day"));
  await closeSheet(p);
  await openDayOf(p, "11月16日");
  await p.click("#dayAdd"); await p.waitForTimeout(700);
  await setVal(p, "planTime", "12:00"); await setVal(p, "planEndTime", "20:00"); await p.waitForTimeout(300);
  ok(!(await p.$("#planBusy")), "⑥ taken out: nor the new plan");
  await closeSheet(p);

  // ⑧ よく使う tidied: its 整理 in the new plan's form went with that よく使う (the user's call, 2026-11-18); the day's よく使う
  // and the gear's よく使うに出さない予定 (one left out before listed, to bring back) taken out with it at the user's call,
  // 2026-12-09 (calnooften): none in the gear, the one left out kept in the settings as it was
  await p.click("#calAdd"); await p.waitForTimeout(700);
  ok(!(await p.$("#planOften")) && !(await p.$("#planOftenTool")) && !(await txt(p, "#planView")).includes("よく使う"), "⑧ no よく使う, no 整理 in the new plan's form");
  await closeSheet(p);
  await p.evaluate((P) => { const st = JSON.parse(localStorage.getItem(P + "settings") || "[]"); const c = st.find((x) => x.id === "calendar"); c.oftenHide = ["ジム\u000118:00\u000119:00\u0001"]; c.updatedAt = Date.now(); localStorage.setItem(P + "settings", JSON.stringify(st)); }, P);
  await p.reload(); await p.waitForTimeout(1200);
  await p.click("#calSettings"); await p.waitForTimeout(700);
  ok(!(await p.$("#cal9OftenBack")) && !(await txt(p, "#daySheet")).includes("よく使うに出さない予定"), "⑧ (taken out, 2026-12-09) no よく使うに出さない予定 in the gear");
  ok(JSON.stringify((await setting(p, "calendar")).oftenHide) === JSON.stringify(["ジム\u000118:00\u000119:00\u0001"]), "⑧ the one left out kept in the settings", await setting(p, "calendar"));
  await closeSheet(p);

  // ⑨ the week as a picture (この週を画像で): taken out at the user's call (2026-12-18, tools/REMOVED.md): not in 文字で送る,
  // nothing to draw it with; 文字で送る's other chips kept
  ok((await p.evaluate(() => window.__cal9.weekCanvas("2026-11-16"))) === null, "⑨ (taken out) nothing to draw the week's picture with");
  await openDayOf(p, "11月16日");
  await p.click("#dayShare"); await p.waitForTimeout(200);
  const chips9 = await p.evaluate(() => [...document.querySelectorAll("#dayShareBox [data-share]")].map((b) => b.dataset.share));
  ok(!chips9.includes("week-image") && !/この週を画像で/.test(await p.evaluate(() => document.getElementById("dayShareBox").innerText)) && ["day", "week", "free", "month"].every((k) => chips9.includes(k)), "⑨ (taken out) この週を画像で: not in 文字で送る; the other chips kept", chips9);
  await closeSheet(p);

  ok(!p.errs.length, "no error on the way", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });

function require_add(d, n) { const x = new Date(d + "T12:00:00"); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); }
