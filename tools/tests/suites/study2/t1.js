// 勉強 その2 ①〜⑩, as a user would (no hook build)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
const { goDay } = require("../rtdaywheel/pick"); // (勉強's 前日: taken out at the user's call, 2026-12-12; its day picked on the wheels)
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const flat = (s) => (s ?? "").replace(/[\s　 ]+/g, "");
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText ?? null, sel).then(flat);
const shown = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); return !!e && !e.closest("[hidden]") && e.getClientRects().length > 0; }, sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const rec = async (p, id) => (await ls(p, "study")).find((x) => x.id === id);
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id);
async function open(b, when) {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, D.all(), "study"); await p.waitForTimeout(1000);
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
// 科目 on a wheel since 2026-12-12 (the chips gone): its capsule opened if shut, then its row pressed
async function pickSubject(p, name) {
  if ((await p.getAttribute("#stSubjectPill", "aria-expanded")) !== "true") { await p.click("#stSubjectPill"); await p.waitForTimeout(400); }
  await p.locator('#stSubjectPick [role="option"]', { hasText: name }).click(); await p.waitForTimeout(500);
}
(async () => {
  const b = await chromium.launch();
  const p = await open(b, "2026-11-14T21:00:00+09:00");
  await p.screenshot({ path: "study2-top.png" });

  // ② 復習 (きょうの復習): taken out at the user's call (2026-11-19, tools/REMOVED.md)
  ok(!(await p.$("#st2RevCard")) && !(await p.$("#st2RevList")), "② 復習: gone");

  // ① 始めと終わりの時刻で入れる, ② 復習する, 勉強 ① +15分 +30分 +1時間: taken out at the user's call (2026-11-19, tools/REMOVED.md); 105 分 of 数学 put in from 時間
  ok(!(await p.$("#st2TimeOpen")) && !(await p.$("#st2TimeField")) && !(await p.$("#st2Rev")) && !(await p.$("#stQuick")), "①② and the +15分 buttons: gone");
  await p.fill("#stMin", "105"); await p.dispatchEvent("#stMin", "input");
  await pickSubject(p, "数学");
  await p.click("#studyForm button[type=submit]"); await p.waitForTimeout(600);
  const nw = (await ls(p, "study")).find((x) => x.date === D.DAY);
  ok(nw && nw.minutes === 105 && !("from" in nw) && !("rev" in nw), "put in, no 時刻 and no 復習", nw);
  ok(!(await txt(p, "#studyList")).includes("復習"), "no 復習 on its row", await txt(p, "#studyList"));

  // ③ a day with nothing: the last day studied before it, copied
  await goDay(p, "2026-11-13", "#sec-study"); // 11/13 has r1
  await goDay(p, "2026-11-12", "#sec-study"); // 11/12: none
  ok(await shown(p, "#st2Copy") && (await txt(p, "#st2Copy")).includes("11月10日（火）と同じにする"), "③ offered", await txt(p, "#st2Copy"));
  const kept3 = await keep(p);
  await p.click("#st2Copy button"); await p.waitForTimeout(600);
  const cp = (await ls(p, "study")).filter((x) => x.date === "2026-11-12");
  ok(cp.length === 2 && cp.some((x) => x.mat === "bk" && !x.upto && x.subjectId === "en") && cp.some((x) => x.subjectId === "ma" && x.note === "問題集"), "③ both copied (not how far)", cp);
  // (the message's 元に戻す: taken out at the user's call, 2026-12-02; the day put back as it was kept, for ⑩'s week below)
  // (「○と同じ ○ 件を記録しました」: taken out at the user's call, 2026-12-19, 「125の残りをお願い」: nothing said)
  ok(await p.evaluate(() => !(document.querySelector("#status.show")?.textContent || "").includes("記録しました") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す"))), "③ not said (taken out 2026-12-19), no 元に戻す");
  await putBack(p, kept3);
  ok(!(await ls(p, "study")).some((x) => x.date === "2026-11-12") && await shown(p, "#st2Copy"), "③ (put back as it was kept: offered again)");
  await goDay(p, "2026-11-14", "#sec-study"); // (勉強's きょうへ: taken out at the user's call, 2026-12-19; today picked on the wheels)

  // ④ 12 weeks
  const wk = await p.evaluate(() => [...document.querySelectorAll("#st2Weeks .st-day")].map((b) => b.getAttribute("aria-label")));
  ok(wk.length === 12 && wk[11].includes("記録なし") === false, "④ 12 bars, this week's", wk);
  // ⑤ the hours: most at night
  ok((await txt(p, "#st2HourFoot")).startsWith("いちばん多いのは夜"), "⑤ 夜 the most", await txt(p, "#st2HourFoot"));
  ok((await txt(p, "#st2HourList")).includes("朝5〜11時1時間"), "⑤ 朝 from the 始め (11/10)", await txt(p, "#st2HourList"));
  // ⑥ a subject pressed: its own record
  await p.click('#stSubSeg button:has-text("これまで")'); await p.waitForTimeout(200);
  await p.click('#stSubList li[data-st2-sub="ma"]'); await p.waitForTimeout(200);
  const more = await txt(p, '#stSubList li[data-st2-sub="ma"] .st2-sub-more');
  ok(more.includes("これまで") && more.includes("二次関数") === true, "⑥ its record", more);
  await p.click('#stSubList li[data-st2-sub="ma"] .st-row-top'); await p.waitForTimeout(200);
  ok(!(await p.$('#stSubList .st2-sub-more')), "⑥ pressed again: shut");
  // ⑦ 試験の結果
  const res = await txt(p, "#st2ResList");
  ok(res.startsWith("中間70%") && res.includes("前回（小テスト）より+10ポイント"), "⑦ 中間 70%, against 小テスト", res);
  await p.fill('#st2ResList input[aria-label="「中間」の点数"]', "85"); await p.dispatchEvent('#st2ResList input[aria-label="「中間」の点数"]', "change"); await p.waitForTimeout(300);
  await p.click("#st2Share"); await p.waitForTimeout(400); // (focus out)
  ok((await setting(p, "studyExams")).list.find((e) => e.id === "ex1").score === 85, "⑦ 点数 kept", await setting(p, "studyExams"));
  ok((await txt(p, "#st2ResList")).startsWith("中間85%"), "⑦ shown", await txt(p, "#st2ResList"));
  // ⑧ the 教材's pace: 40 pages in 29 days, 80 to go → 58 days → 1/11, after 期末 12/10
  ok((await txt(p, "#stMatList")).includes("このペースだと1/11ごろ終わり（期末の12/10には間に合いません）"), "⑧ its pace", await txt(p, "#stMatList"));
  // ⑩ the week in words (copied: no share in the test browser)
  await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await p.click("#st2Share"); await p.waitForTimeout(400);
  const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  ok(clip.startsWith("11/8〜11/14の勉強\n合計") && flat(clip).includes("・数学2時間45分") && clip.includes("試験：期末まであと26日"), "⑩ the week in words", clip);

  // ⑨ お知らせ: 復習's, then まだの日 too, taken out at the user's call (2026-11-19, tools/REMOVED.md): 勉強 has no お知らせ
  // under the gear now (科目・教材・試験 only)
  await p.click("#studySettings"); await p.waitForTimeout(800);
  ok(!(await p.$("#st2RevOn")) && !(await p.$("#st2RevAt")), "⑨ 復習's お知らせ: gone");
  ok(!(await p.$("#st2RemOn")) && !(await p.$("#st2RemAt")) && !(await p.$("#st2RemFoot")), "⑨ まだの日's お知らせ: gone");
  // the words under 科目 (「勉強の記録に付けて色分けできます。↑ ↓ で並べかえられます。…」): taken out at the user's call (2026-11-26, tools/REMOVED.md).
  // The subjects with their colours, ↑ ↓, しまう and ×, 科目を追加, and 教材's words stay
  const subs = await p.evaluate(() => { const g = document.getElementById("subjectsGroup"); return { shown: !g.hidden && g.offsetHeight > 0, words: g.innerText, rows: document.querySelectorAll("#subjectList > li").length, shelve: document.querySelectorAll("#subjectList .st-shelve").length, add: !!document.getElementById("subjectAdd")?.offsetHeight }; });
  ok(subs.shown && !/色分けできます|並べかえられます|「しまう」と|付いていた記録|科目なし」になります/.test(subs.words) && subs.rows > 0 && subs.shelve > 0 && subs.add, "科目's words: gone (the subjects with しまう and 科目を追加 kept)", subs);
  // the words under 教材 (「…何％まで進んだかが出ます。」) and under 試験 (「試験の日まであと何日かが…点数を入れられます。」): taken out
  // at the user's call (2026-11-27, tools/REMOVED.md); 教材を追加 and 試験を追加 stay
  ok(!/何％まで進んだかが出ます|教材と「どこまで」を入れると|試験の日まであと何日かが|点数を入れられます/.test(subs.words) && await p.isVisible("#stMatAdd") && await p.isVisible("#stExamAdd"), "教材's and 試験's words: gone (教材を追加, 試験を追加 kept)", subs.words.slice(-200));
  await p.click("#sheetDone"); await p.waitForTimeout(600);
  await p.screenshot({ path: "study2-cards.png", fullPage: true });

  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails} failed` : "ALL OK");
})().catch((e) => { console.log("FAIL " + e.message); process.exit(1); });
