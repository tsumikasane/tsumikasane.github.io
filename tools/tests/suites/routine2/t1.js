// ルーティーン その2 ①〜⑩, through the hook build at 8872 (③'s お知らせ) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8872/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const flat = (s) => (s ?? "").replace(/[\s　 ]+/g, "");
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText ?? null, sel).then(flat);
const shown = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); return !!e && !e.closest("[hidden]") && e.getClientRects().length > 0; }, sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p, d = D.DAY) => (await ls(p, "routineDays")).find((x) => x.id === d);
const item = async (p, id) => (await ls(p, "routines")).find((x) => x.id === id);
const row = (p, id) => p.locator(`#rtList li[data-rt="${id}"]`);
const rowText = async (p, id) => flat(await row(p, id).innerText());
const names = (p) => p.evaluate(() => [...document.querySelectorAll("#rtList .rt-name")].map((i) => i.value).join(","));
const toast = (p) => txt(p, "#status");
async function open(b, hm) {
  const p = await phone(b, new Date(`${D.DAY}T${hm}:00+09:00`), { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, D.all(), "routine"); await p.waitForTimeout(800);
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
(async () => {
  const b = await chromium.launch();

  // ---- 7:30, before 薬's time
  let p = await open(b, "07:30");
  await p.screenshot({ path: "routine2-top.png" });
  // ② メモ under the name, ③ the time still to come (④ the minutes, 約5分: taken out with かかる時間, 2026-12-13)
  ok((await rowText(p, "r1")).includes("肩回しと前屈を30秒ずつ") && !(await rowText(p, "r1")).includes("約5分") && !(await rowText(p, "r1")).includes("日連続"), "② メモ on ストレッチ, no ④ 約5分 (かかる時間 taken out), no 「6日連続」 (taken out, 2026-12-13)", await rowText(p, "r1"));
  ok((await rowText(p, "r3")).includes("目安8:00") && !(await row(p, "r3").getAttribute("class")).includes("rt2-late-row"), "③ 目安 8:00, not gone by yet", await rowText(p, "r3"));
  ok(!/のこり\s*\d|約\s*\d+\s*分/.test(await txt(p, "#rtFoot")) && (await txt(p, "#rtFoot")).includes("1つずつ進める"), "④ no minutes left in the foot (かかる時間 taken out), the tools kept", await txt(p, "#rtFoot"));
  // ③ お知らせ: 薬's today at 8:00 and on the days to come
  let al = await p.evaluate(() => window.__rt2.alarms(Date.now()));
  const at8 = Date.parse(`${D.DAY}T08:00:00+09:00`);
  ok(al.length === 40 && al[0].at === at8 && al[0].tag === `rt2-by:r3:${D.DAY}` && al[0].body === "「薬を飲む」の時間です（朝ごはんのあと）" && al[0].url === "./#routine", "③ the reminders, today's first", al.slice(0, 2));
  // ⑥ ストレッチ checked: 7日連続, and ① its time kept (on the row, 「7:30にやった」 pressed to put it right, till it was
  // taken out at the user's call, 2026-12-05, tools/REMOVED.md)
  await row(p, "r1").locator(".check").click(); await p.waitForTimeout(300);
  ok(!(await toast(p)).includes("連続になりました"), "⑥ 7日連続: its words at the foot taken out (2026-12-19)", await toast(p));
  ok(!/\d:\d\dにやった/.test(await rowText(p, "r1")) && !(await row(p, "r1").locator(".rt2-at").count()) && (await day(p)).at.r1 === Date.parse(`${D.DAY}T07:30:00+09:00`), "① its time kept, not on the row", { row: await rowText(p, "r1"), at: (await day(p)).at });
  // ① the time put right: 7:05, from the row's menu (a long press, or a right-click), やった時刻を直す (the message's
  // 元に戻す: taken out at the user's call, 2026-12-02)
  await row(p, "r1").locator(".check").click({ button: "right" }); await p.waitForTimeout(300);
  await p.click("#rt6MenuGroup .ask-btn:has-text('やった時刻を直す')"); await p.waitForTimeout(300);
  ok(await shown(p, "#rt2AtAsk") && (await p.inputValue("#rt2AtInput")) === "07:30" && (await txt(p, "#rt2AtTitle")).includes("「ストレッチ」をやった時刻"), "① the time asked", await txt(p, "#rt2AtTitle"));
  ok(await shown(p, "#timeDlg"), "① on the wheels at once"); await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  await p.fill("#rt2AtInput", "09:00"); await p.click("#rt2AtSave"); await p.waitForTimeout(200);
  ok(await shown(p, "#rt2AtAsk") && (await txt(p, "#rt2AtTitle")).includes("まだ来ていない時刻"), "① not one still to come", await txt(p, "#rt2AtTitle"));
  await p.fill("#rt2AtInput", "07:05"); await p.click("#rt2AtSave"); await p.waitForTimeout(300);
  ok(!(await shown(p, "#rt2AtAsk")) && (await day(p)).at.r1 === Date.parse(`${D.DAY}T07:05:00+09:00`) && !/\d:\d\dにやった/.test(await rowText(p, "r1")), "① saved as 7:05 (not on the row)", (await day(p)).at);
  ok(await noUndo(p), "① said, with no 元に戻す");

  // ⑤ one at a time
  await p.locator("#rtFoot button", { hasText: "1つずつ進める" }).click(); await p.waitForTimeout(300);
  const step = async () => ({ head: await txt(p, "#rt2StepHead"), name: await txt(p, "#rt2StepName"), sub: await txt(p, "#rt2StepSub"), memo: await shown(p, "#rt2StepMemo") ? await txt(p, "#rt2StepMemo") : "", cheer: await shown(p, "#rt2StepCheer") ? await txt(p, "#rt2StepCheer") : "" });
  let s = await step();
  ok(await shown(p, "#rt2Step") && s.name === "歯みがき" && s.head === "のこり5項目" && !s.sub.includes("約") && !s.sub.includes("日連続中"), "⑤ opens on the first still to do (its 「○日連続中」: taken out at the user's call, 2026-12-19)", s);
  await p.click("#rt2StepDone"); await p.waitForTimeout(300);
  s = await step();
  ok(s.name === "薬を飲む" && s.cheer === "「歯みがき」が30日連続になりました" && s.memo === "朝ごはんのあと" && s.sub.includes("目安8:00"), "⑤ できた → the next, ⑥ 30日連続 said in it", s);
  ok((await day(p)).done.includes("r2"), "⑤ 歯みがき checked");
  await p.click("#rt2StepLater"); await p.waitForTimeout(200);
  s = await step();
  ok(s.name === "読書" && !(await day(p)).done.includes("r3"), "⑤ あとで → 読書", s);
  await p.click("#rt2StepDone"); await p.waitForTimeout(200);
  ok((await step()).name === "水を飲む" && (await day(p)).done.includes("r4"), "⑤ 読書 done → 水を飲む");
  await p.click("#rt2StepBack"); await p.waitForTimeout(200);
  ok((await step()).name === "読書" && !(await day(p)).done.includes("r4"), "⑤ ひとつ戻す: 読書 back", await day(p));
  await p.click("#rt2StepDone"); await p.waitForTimeout(200);
  ok(await shown(p, "#rt2StepOne") && (await txt(p, "#rt2StepOne")) === "1つ増やす（0→1）" && (await txt(p, "#rt2StepDone")) === "できた（8）", "⑤ 水 counted: 1つ増やす (no 杯: 単位 taken out, 2026-12-13)", await txt(p, "#rt2StepOne"));
  await p.click("#rt2StepOne"); await p.waitForTimeout(200);
  ok((await step()).name === "日記を書く" && (await day(p)).counts.r5 === 1, "⑤ +1, then the next", await day(p));
  await p.click("#rt2StepDone"); await p.waitForTimeout(200);
  ok((await step()).name === "薬を飲む", "⑤ then back to the one put off", await step());
  await p.click("#rt2StepDone"); await p.waitForTimeout(200);
  ok((await step()).name === "水を飲む" && !(await shown(p, "#rt2StepLater")), "⑤ the last: no あとで");
  await p.click("#rt2StepDone"); await p.waitForTimeout(400);
  ok(!(await shown(p, "#rt2Step")) && !(await toast(p)).includes("ぜんぶできました") && await p.evaluate(() => !!document.querySelector("canvas.confetti")) && (await day(p)).counts.r5 === 8, "⑤ all done: closed, the confetti (its word at the foot: taken out at the user's call, 2026-12-19)", await toast(p));
  // (① the time all were done before it, 「7:30に」: taken out at the user's call, 2026-12-05, tools/REMOVED.md)
  ok(!(await txt(p, "#rtFoot")).includes("ぜんぶできました") && !/\d:\d\dにぜんぶ/.test(await txt(p, "#rtFoot")), "① all done: nothing said under the list (ぜんぶできました taken out at the user's call, 2026-12-13), no time", await txt(p, "#rtFoot"));
  // ③ today's reminder gone once 薬 is done
  al = await p.evaluate(() => window.__rt2.alarms(Date.now()));
  ok(al.length === 39 && al[0].tag === "rt2-by:r3:2026-11-15", "③ today's gone once done", al.slice(0, 1));
  ok(!p.errs.length, "no errors (7:30)", p.errs);
  await p.close();

  // ---- 8:30: 薬's time gone by
  p = await open(b, "08:30");
  ok((await rowText(p, "r3")).includes("8:00を過ぎています") && (await row(p, "r3").getAttribute("class")).includes("rt2-late-row"), "③ 8:00を過ぎています", await rowText(p, "r3"));
  // ⑨ the 12 weeks: this week (11/8〜11/14) 20 of 34
  const wk = await p.evaluate(() => [...document.querySelectorAll("#rt2Weeks .st-day")].map((b) => [b.querySelector(".st-day-v").textContent, b.querySelector(".st-day-dn").textContent, b.getAttribute("aria-label")]));
  ok(wk.length === 12 && wk[11][0] === "59%" && wk[11][1] === "今週" && wk[11][2].includes("34 回のうち 20 回") && wk[0][1] === "8/23", "⑨ 12 weeks, this one 59%", wk.slice(-2));
  ok(/^12週で\d+%$/.test(await txt(p, "#rt2WeeksSum")), "⑨ the 12 weeks' rate", await txt(p, "#rt2WeeksSum"));
  await p.locator("#rt2Weeks .st-day").nth(10).click(); await p.waitForTimeout(300);
  ok((await p.evaluate(() => document.querySelector("#sec-routine .datenav .dp-btn")?.textContent.trim().replaceAll("/", "-"))) === "2026-11-07", "⑨ pressed: that week's last day", await p.evaluate(() => document.querySelector("#sec-routine .datenav .dp-btn")?.textContent.trim().replaceAll("/", "-")));
  await p.goto(p.url().split("#")[0] + "#routine"); await p.reload(); await p.waitForTimeout(800);
  // ⑥ 節目 in each item's record, ⑩ its 12 weeks
  const st2 = p.locator("#rtStats li").nth(1);
  ok(flat(await st2.innerText()).includes("7日30日") && !flat(await st2.innerText()).includes("連続まで"), "⑥ 歯みがき's 節目 (the next, 「○日連続まで あと ○ 日」: taken out at the user's call, 2026-12-12)", flat(await st2.innerText()));
  ok(!flat(await p.locator("#rtStats li").nth(4).innerText()).includes("連続まで"), "⑥ none said for one with no run", flat(await p.locator("#rtStats li").nth(4).innerText()));
  await st2.locator(".rt2-grid-btn").click(); await p.waitForTimeout(300);
  const g = await p.evaluate(() => { const li = document.querySelectorAll("#rtStats li")[1], cs = [...li.querySelectorAll(".rt2-grid .rt2-g")]; const n = (k) => cs.filter((c) => c.classList.contains(k)).length; return { all: cs.length, on: n("on"), miss: n("miss"), yet: n("yet"), rest: n("rest"), off: n("off"), now: n("now"), label: li.querySelector(".rt2-grid").getAttribute("aria-label"), mos: [...li.querySelectorAll(".rt2-g-mos span")].map((s) => s.textContent).filter(Boolean).join(","), btn: li.querySelector(".rt2-grid-btn").getAttribute("aria-expanded"), focus: document.activeElement === li.querySelector(".rt2-grid-btn") }; });
  ok(g.all === 84 && g.on === 73 && g.miss === 10 && g.yet === 1 && g.now === 1 && g.label === "この12週間で 83 日のうち 73 日できました" && g.mos === "8月,9月,10月,11月" && g.btn === "true" && g.focus, "⑩ 歯みがき's 12 weeks", g);
  // ⑦ the rest checked at once (the message's 元に戻す: taken out at the user's call, 2026-12-02; the day put back as it
  // was kept, for ⑧)
  const kept7 = await keep(p);
  await p.locator("#rtFoot button", { hasText: "のこりをぜんぶチェック" }).click(); await p.waitForTimeout(300);
  let dd = await day(p);
  ok(dd && dd.done.length === 6 && dd.counts.r5 === 8 && (await toast(p)).startsWith("のこりの6項目をチェックしました") && !(await toast(p)).includes("ぜんぶできました") && await p.evaluate(() => !!document.querySelector("canvas.confetti")) && (await txt(p, "#rtCount")) === "6/6", "⑦ all checked (「。きょうのルーティーンをぜんぶできました…」 after it: taken out, 2026-12-19), the confetti", { dd, t: await toast(p) });
  ok(await noUndo(p), "⑦ said, with no 元に戻す");
  await putBack(p, kept7);
  ok(!(await day(p)) && (await txt(p, "#rtCount")) === "0/6", "⑦ (put back as it was kept: the page takes it up)", await day(p));
  // ⑧ できた項目を下へ, in the gear
  await p.click("#rtSettings"); await p.waitForTimeout(400);
  ok(await shown(p, "#rt2DownOn") && !(await p.isChecked("#rt2DownOn")), "⑧ the switch in the gear, off");
  await p.locator("#rt2DownOn").click(); await p.waitForTimeout(300);
  ok((await ls(p, "settings")).find((x) => x.id === "rtDoneDown")?.on === true, "⑧ kept with the account");
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  await row(p, "r2").locator(".check").click(); await p.waitForTimeout(300);
  ok((await names(p)) === "ストレッチ,薬を飲む,読書,水を飲む,日記を書く,歯みがき", "⑧ 歯みがき done goes below", await names(p));
  // ②③ in ⋯: 読書's メモ, 21:00 with its お知らせ (④ かかる時間: taken out, 2026-12-13; its 15 分 kept as it was)
  await row(p, "r4").locator(".rt-opts").click(); await p.waitForTimeout(400);
  ok(await shown(p, "#rtiMemo") && !(await p.locator("#rtiMins").count()) && await shown(p, "#rtiBy") && !(await shown(p, "#rtiByOn")), "②③ the fields (no かかる時間), お知らせ hidden till a time is set");
  await p.fill("#rtiMemo", "10ページ"); await p.fill("#rtiBy", "21:00"); await p.waitForTimeout(100);
  ok(await shown(p, "#rtiByOn"), "③ お知らせ shows with a time");
  await p.locator("#rtiByOn").click();
  await p.click("#recSave"); await p.waitForTimeout(500);
  const r4 = await item(p, "r4");
  ok(r4.memo === "10ページ" && r4.mins === 15 && r4.by === "21:00" && r4.byOn === true, "②③ saved (its mins kept as they were)", r4);
  ok((await rowText(p, "r4")).includes("10ページ") && (await rowText(p, "r4")).includes("目安21:00") && !(await rowText(p, "r4")).includes("約"), "②③ on the row (no 約○分)", await rowText(p, "r4"));
  al = await p.evaluate(() => window.__rt2.alarms(Date.now()));
  ok(al.some((a) => a.tag === `rt2-by:r4:${D.DAY}` && a.at === Date.parse(`${D.DAY}T21:00:00+09:00`) && a.body === "「読書」の時間です（10ページ）"), "③ 読書's reminder at 21:00", al.filter((a) => /r4/.test(a.tag)).slice(0, 1));
  ok(!al.some((a) => a.tag === `rt2-by:r3:${D.DAY}`), "③ none today for 薬 (its time gone by)");
  // お休み ahead: no reminder that day
  await p.evaluate(() => { const k = "tsumikasane:routineDays", xs = JSON.parse(localStorage.getItem(k)); xs.push({ id: "2026-11-16", date: "2026-11-16", done: [], at: {}, rest: true, updatedAt: 1 }); localStorage.setItem(k, JSON.stringify(xs)); });
  await p.reload(); await p.waitForTimeout(800);
  al = await p.evaluate(() => window.__rt2.alarms(Date.now()));
  ok(!al.some((a) => /:2026-11-16$/.test(a.tag)) && al.some((a) => /:2026-11-17$/.test(a.tag)), "③ none on an お休みの日");
  // emptied, they go
  await row(p, "r4").locator(".rt-opts").click(); await p.waitForTimeout(400);
  await p.fill("#rtiMemo", ""); await p.fill("#rtiBy", ""); await p.click("#recSave"); await p.waitForTimeout(500);
  const r4b = await item(p, "r4");
  ok(!("memo" in r4b) && r4b.mins === 15 && !("by" in r4b) && !("byOn" in r4b), "②③ emptied: gone (its mins kept)", r4b);
  ok(!p.errs.length, "no errors (8:30)", p.errs);
  await p.screenshot({ path: "routine2-after.png", fullPage: true });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
