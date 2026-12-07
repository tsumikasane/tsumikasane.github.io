// カレンダー その12 ①〜⑩ (on the hooked copy at 8818)
process.env.URL0 = process.env.URL0 || "http://localhost:8818/";
const { chromium } = require("playwright");
const { phone, seed, at, P } = require("./lib");
const { make, today, weather } = require("./data");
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
const alarms = (p) => p.evaluate(() => window.__cal12.alarms(Date.now()));
const iso = (a) => (a ? new Date(a.at).toISOString() : null);
const catchShare = (p) => p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
const shared = (p) => p.evaluate(() => window.__shared);
async function open(when = "16:00", day = today, data = make()) {
  const t = at(when, day), p = await phone(b, t, { deviceScaleFactor: 1 });
  await p.context().route("**/api.open-meteo.com/**", (r) => r.abort()); // (the forecast kept is the test's own)
  await p.context().route("**/air-quality-api.open-meteo.com/**", (r) => r.abort());
  await seed(p, { ...data, ...weather(t.getTime()) }, "calendar"); await p.waitForTimeout(900);
  return p;
}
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

  // ⑦ the way there too short after ゼミ: with 移動時間 taken out at the user's call (2026-12-03, tools/REMOVED.md),
  // nothing said (面接's 30 分 kept, not used; ⑦ itself kept)
  await openDayOf(p, "11月16日");
  const list = nos(await txt(p, "#calDayList"));
  ok(!list.includes("移動が間に合いません") && !list.includes("おくれ"), "⑦ (移動時間 taken out) not in the day's list", list);
  // ③ 帰る時刻 not in it (taken out at the user's call, 2026-12-07, tools/REMOVED.md; its 帰り ○分・○:○ ごろ着く, by その8's
  // 帰りの移動時間, taken out 2026-12-04; 飲み会's 23:30 and 30 分 kept, not used)
  ok(!list.includes("に帰る") && !list.includes("帰り") && !list.includes("ごろ着く"), "③ 帰る時刻 not in the day's list (taken out; nor 帰り ○分・○:○ ごろ着く)", list);
  await p.locator("#calDayList .row-btn", { hasText: "面接" }).first().click(); await p.waitForTimeout(700);
  ok(await p.isHidden("#edLate") && !(await p.$("#edTravel")), "⑦ (移動時間 taken out) not in the form, no 移動時間", await txt(p, "#edLate"));
  await closeSheet(p);

  // ③ the form and its notification: none (帰る時刻 taken out, 2026-12-07)
  await openPlan(p, "11月16日", "飲み会");
  ok(!(await p.$("#edHome, #edHomeFoot")) && !(await p.$("#edTravelBack")) && !(await p.$("#edTravelBackFoot")) && !(await txt(p, "#daySheet")).includes("に出る"), "③ not in the form (帰る時刻 and 帰りの移動時間 taken out: no field, no 23:30 に出る)");
  // ⑩ words to send to the one met
  await catchShare(p);
  ok((await txt(p, ".cal12-meet .cal12-head")) === "待ち合わせの連絡（19:00から）", "⑩ offered for the one at a place (3 hours before its start; its 集合 and いっしょの人: taken out, 2026-12-03)", await txt(p, ".cal12-meet"));
  await p.click('.cal12-meet [data-msg="いまから向かいます"]'); await p.waitForTimeout(200);
  await p.click('.cal12-meet [data-msg="10分おくれます"]'); await p.waitForTimeout(200);
  await p.click('.cal12-meet [data-msg="着きました"]'); await p.waitForTimeout(200);
  const sent = (await shared(p)).map((x) => x.text);
  ok(sent[0] === "いまから向かいます。" && sent[1] === "すみません、10分ほどおくれます（19:10ごろ着きます）。" && sent[2] === "着きました（居酒屋）。", "⑩ the words (from its start, at its place: 集合 taken out, 2026-12-03; no ごろ着きます with いまから向かいます: 移動時間 taken out, 2026-12-03)", sent);
  await closeSheet(p);
  let al = await alarms(p);
  ok(!al.some((a) => /^cal-home:/.test(a.tag)), "③ no そろそろ帰る時間 (23:15 till 帰る時刻 was taken out, 2026-12-07)", al.filter((a) => /^cal-home:/.test(a.tag)));
  const e5 = (await ls(p, "events")).find((e) => e.id === "e5");
  ok(e5 && e5.travelBack === 30 && e5.home === "23:30", "③ 飲み会's 帰る時刻 (23:30) and 帰りの移動時間 (30 分) kept as they were", e5);

  // ② the rain (雨の予報のとき, its 10 minutes kept in the settings, rain in the forecast): taken out at the user's call with
  // 出発のお知らせ (2026-11-30, tools/REMOVED.md): no notification; and with 移動時間 taken out (2026-12-03), 通院 tomorrow
  // busy from its start (its 30 分 kept, not used), no 出発 said
  ok(!al.some((a) => /^cal-(leave|soon):/.test(a.tag)), "② no 出発のお知らせ", al.map((a) => a.tag));
  ok(JSON.stringify(await p.evaluate(() => window.__cal12.free("2026-11-17"))) === "[[540,600],[660,1320]]", "② the free hours: busy from 10:00, its start (no rain's minutes, 移動時間 not used)", await p.evaluate(() => window.__cal12.free("2026-11-17")));
  await openDayOf(p, "11月17日");
  ok(!nos(await txt(p, "#calDayList")).includes("出発") && !(await txt(p, "#calDayList")).includes("雨の予報"), "② the day's list: no 出発 (移動時間 taken out), no rain's", await txt(p, "#calDayList"));
  await p.locator("#calDayList .row-btn", { hasText: "通院" }).first().click(); await p.waitForTimeout(700);
  ok(!(await p.$("#edTravel, #edTravelFoot")) && !(await txt(p, "#evEdit")).includes("雨の予報"), "② the form: no 移動時間 nor 09:30 に出発 (taken out, 2026-12-03)");
  await closeSheet(p);
  const sigRain = await p.evaluate(() => window.__cal12.sig());

  // ⑤⑥ 英会話 on Wednesday (⑤ the message's 元に戻す: taken out, 2026-12-02; the ToDo put back, for what is sent after)
  await openPlan(p, "11月18日", "英会話");
  ok((await txt(p, ".cal12-hw .cal12-head")) === "次の回（11/25（水））までにやること", "⑤ offered", await txt(p, ".cal12-hw"));
  await p.fill("#cal12Hw", "単語を覚える");
  const kept5 = await keep(p);
  await p.click('[data-k="hw-add"]'); await p.waitForTimeout(700);
  let td = (await ls(p, "todos")).find((t) => t.fromPlan === "e6");
  ok(td && td.text === "英会話：単語を覚える" && td.due === "2026-11-25" && !td.done, "⑤ the ToDo", td);
  ok(nos(await txt(p, ".cal12-hw-list")) === "単語を覚える期限11/25（水）", "⑤ listed there", await txt(p, ".cal12-hw-list"));
  ok(await noUndo(p), "⑤ said, with no 元に戻す");
  await putBack(p, kept5);
  ok(!(await ls(p, "todos")).some((t) => t.fromPlan === "e6"), "⑤ (put back as it was kept)");
  ok(!!(await alarms(p)).find((a) => a.tag === "e6:2026-11-18"), "⑥ its alarm as it is");
  await p.click('[data-k="mute"]'); await p.waitForTimeout(600);
  ok(JSON.stringify((await ev(p, "e6")).mute) === '["2026-11-18"]', "⑥ kept", (await ev(p, "e6")).mute);
  al = await alarms(p);
  ok(!al.find((a) => a.tag === "e6:2026-11-18") && !!al.find((a) => a.tag === "e6:2026-11-25"), "⑥ that turn's alone gone");
  await closeSheet(p);
  await openDayOf(p, "11月18日");
  ok(nos(await txt(p, "#calDayList")).includes("この回はお知らせなし"), "⑥ said in the day's list");
  await p.locator("#calDayList .row-btn", { hasText: "英会話" }).first().click(); await p.waitForTimeout(700);
  await p.click('[data-k="mute"]'); await p.waitForTimeout(600);
  ok(!(await ev(p, "e6")).mute, "⑥ back");
  await closeSheet(p);

  // ① the free hours sent (この空き時間を文字で送る・予定のない日を文字で送る): taken out with 空き時間を探す at the user's
  // call (2026-12-02, tools/REMOVED.md)
  await p.click("#calFind"); await p.waitForTimeout(700);
  ok(!(await p.$('[data-k="free-share"], .cal12-free-share, .cal5-free')) && !/文字で送る|空き時間を探す/.test(await txt(p, "#findView")), "① (taken out) no free hours to send in 予定");
  await closeSheet(p);

  // (⑧ by voice taken out: the user's call, 2026-11-23)
  await p.click("#calAdd"); await p.waitForTimeout(700);
  ok((await p.getAttribute("#planSay", "placeholder")) === "お知らせのひとこと", "(その11 ② the field's name alone)");
  ok(!(await p.$("#cal12Mic")) && !(await p.$(".cal12-title")), "⑧ no 声で入れる by the name (taken out)");
  await p.fill("#planTitle", "あした15時 歯医者"); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector("#planParse button, .plan-parse button")?.click()); await p.waitForTimeout(300);
  ok((await p.inputValue("#planTitle")) === "歯医者" && (await p.inputValue("#planDate")) === "2026-11-17" && (await p.inputValue("#planTime")) === "15:00" && (await p.inputValue("#planEndTime")) === "16:00", "⑧ heard and put in", [await p.inputValue("#planTitle"), await p.inputValue("#planDate"), await p.inputValue("#planTime")]);
  // ⑦ in a new plan's form, ③ none there (帰る時刻 taken out, 2026-12-07), saved without it
  await setVal(p, "planDate", today); await setVal(p, "planTime", "17:00"); await p.waitForTimeout(150);
  ok(!(await p.$("#planTravel")) && await p.isHidden("#planLate"), "⑦ not said in a new plan's form, no 移動時間 there (taken out, 2026-12-03)", await txt(p, "#planLate"));
  ok(!(await p.$("#planHome, #planHomeFoot")), "③ no 帰る時刻 in a new plan's form (taken out, 2026-12-07)");
  await p.click("#planSave"); await p.waitForTimeout(700);
  const made = (await ls(p, "events")).find((e) => e.title === "歯医者");
  ok(made && !("home" in made) && !("travel" in made) && !("travelBack" in made), "③ saved (no home, travel nor travelBack: 帰る時刻, 移動時間 and 帰りの移動時間 taken out)", made);
  await closeSheet(p);

  // ⑨ countdown's notifications, from the gear
  await p.click("#calSettings"); await p.waitForTimeout(800);
  ok(!(await p.$("#cal12Rain")) && !(await p.$("#cal12RainFoot")) && !(await p.$("#calLeaveOn")), "② not in the gear (雨の予報のとき and 出発のお知らせ taken out)");
  await p.click("#cal12CountOn"); await p.waitForTimeout(400);
  ok(JSON.stringify((await setting(p, "calendar")).count12) === '{"on":true,"at":"09:00","days":[7,1]}', "⑨ on", (await setting(p, "calendar")).count12);
  await p.click('#cal12CountDays [data-n="3"]'); await p.waitForTimeout(400);
  al = (await alarms(p)).filter((a) => a.tag.startsWith("cal-count:"));
  ok(al.map((a) => a.tag + "@" + iso(a)).sort().join(" ") === "cal-count:e7:2026-12-01:1@2026-11-30T00:00:00.000Z cal-count:e7:2026-12-01:3@2026-11-28T00:00:00.000Z cal-count:e7:2026-12-01:7@2026-11-24T00:00:00.000Z", "⑨ 7日前・3日前・前の日 at 9:00", al.map((a) => a.tag));
  ok(al.find((a) => a.tag.endsWith(":7")).title === "「旅行」まで、あと7日" && al.find((a) => a.tag.endsWith(":1")).title === "あしたは「旅行」", "⑨ their words");
  await closeSheet(p);
  ok(sigRain !== (await p.evaluate(() => window.__cal12.sig())), "the server is sent them again");
  ok(!p.errs.length, "no error on the way", p.errs);

  // ④ the timetable, during 1限
  p = await open("10:00");
  await p.evaluate(() => window.__cal12.tt()); await p.waitForTimeout(800);
  ok(nos(await txt(p, ".cal12-tt")) === "いま1限線形代数（A101）・10:30まで次3限英語（3号館201）・13:00から", "④ now and next", await txt(p, ".cal12-tt"));
  ok(await p.evaluate(() => document.getElementById("tt-1-1").classList.contains("cal12-now") && document.getElementById("tt-1-3").classList.contains("cal12-next")), "④ their cells marked");
  await closeSheet(p);
  p = await open("16:00");
  await p.evaluate(() => window.__cal12.tt()); await p.waitForTimeout(800);
  ok(nos(await txt(p, ".cal12-tt")) === "きょうの授業は終わり次は11/23（月）1限線形代数（A101）・09:00から", "④ after the day's", await txt(p, ".cal12-tt"));
  await closeSheet(p);
  ok(!p.errs.length, "no error on the way", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
