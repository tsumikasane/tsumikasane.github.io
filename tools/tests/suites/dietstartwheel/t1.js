// からだ (the user's call, 2026-12-08: 「ダイエットページの設定のダイエットを始めた日の日にち設定ボタンをドラムロール式にして」):
// 設定's はじめた日, ダイエットを始めた日 on wheels. In place of its date field a grey capsule saying the day as the pages' day
// buttons do (2026/11/01; 未設定 till one is set), the label naming it and level with it; pressed, the 年月 and the 日（曜日） on
// two wheels under it (案B, the user's call, 2026-12-27; the year, the month and the day on three before; each on the day, in the band),
// nothing saved by opening; pressed again, shut; shut too as the gear opens. A wheel come to rest saves the day (はじめてから
// counted from it), the wheels not drawn again; days past today on them too (the user's call, 2026-12-28, dietstartahead), 年月 turned to a month without that day, its
// last, one far away as well; the keys turn a wheel too. はずす (under the capsule while open, with a day set, taking the day away): taken out at
// the user's call, 2026-12-17, tools/REMOVED.md: none, open or shut, the wheels straight under the capsule, a day set kept as
// the wheels leave it. With none set (未設定, はじめてから from the first
// weight's day) the wheels start at the first weight's day, else today. はじめてから's 始めた日を決める: the
// gear, the capsule focused. The same day's calls (the words only): 「決めるまでは、最初に体重を記録した日（○月○日（○））から
// 数えます。」 and, サイズと体型写真のお知らせ off, 「毎月決めた日に、サイズ（ウエストなど）を測って体型の写真を撮るよう、お知らせ
// します。」 nowhere, their lines hidden, no gap left; 「からだの「はじめてから」を数えはじめる日です。」 (no weight): taken out at
// the user's call too, 2026-12-10: nowhere, its line hidden, no gap left. 320
// wide: the wheels inside the form, no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-04", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const START = { id: "dietStart", date: "2026-11-01", updatedAt: T("2026-11-01", "09:00") };
const WEIGHTS = ["2026-10-20", "2026-11-01", "2026-11-20", DAY].map((d, i) => ({ id: d, date: d, kg: [64, 63.6, 62.8, 62.2][i], createdAt: T(d, "07:30") }));
const GONE = ["決めるまでは", "最初に体重を記録した日（", "毎月決めた日に", "サイズ（ウエストなど）を測って体型の写真を撮るよう"];
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
// a wheel turned to an option, as a flick that comes to rest there
async function turn(p, id) {
  await p.evaluate((id) => { const it = document.getElementById(id), col = it.parentElement; col.scrollTop = it.offsetTop - col.firstElementChild.offsetTop; }, id);
  await wait(p, 450);
}
// はじめた日: its head, the label and what it names, a date field seen or not, the capsule (its words, its words for a
// reader, open or not), はずす, the wheels (each one's day, in the band or not, its last row), the line under it, where
// they sit and how level the label is with the capsule, the sheet's words, what has focus, sideways scroll
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none" && n.getClientRects().length > 0;
  const rr = (n) => { if (!n) return null; const r = n.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; };
  const form = document.getElementById("dt4StartForm"), pill = document.getElementById("dt4StartPill"), pick = document.getElementById("dt4StartPick"), clear = document.getElementById("dt4StartClear"), foot = document.getElementById("dt4StartFoot"), sheet = document.getElementById("daySheet");
  const band = pick.querySelector(".wheel-band")?.getBoundingClientRect();
  const cols = [...pick.querySelectorAll(".wheel-col")].map((c) => {
    const on = c.querySelector('[aria-selected="true"]'), r = on?.getBoundingClientRect(), mid = r ? (r.top + r.bottom) / 2 : null;
    return { label: c.getAttribute("aria-label"), role: c.getAttribute("role"), on: on?.id ?? null, text: on?.textContent ?? null, inBand: !!band && mid !== null && mid > band.top && mid < band.bottom,
      last: c.lastElementChild?.id ?? null, off: c.querySelectorAll('[role="option"].off').length };
  });
  const label = form.querySelector("label");
  // how far the label's words sit under the capsule's middle (their middles), in px
  const lv = (l, b) => { const g = document.createRange(); g.selectNodeContents(l); const a = g.getBoundingClientRect(), r = b.getBoundingClientRect(); return Math.round(((a.top + a.bottom) - (r.top + r.bottom)) / 2); };
  return { head: form.previousElementSibling?.textContent.trim(), label: label?.textContent.trim(), labelFor: label?.htmlFor, dates: [...form.querySelectorAll("input")].filter(shown).length, value: document.getElementById("dt4Start").value,
    pill: { text: pill.textContent, aria: pill.getAttribute("aria-label"), open: pill.getAttribute("aria-expanded"), controls: pill.getAttribute("aria-controls"), cls: pill.className, shown: shown(pill) },
    clear: shown(clear) ? clear.textContent : null, gone: !clear && ![...form.querySelectorAll("button")].some((x) => x.textContent.trim() === "はずす") && !form.innerText.includes("はずす"), wheels: shown(pick) ? cols : null, empty: !pick.children.length, foot: shown(foot) ? foot.textContent : null,
    at: { form: rr(form), pill: rr(pill), clear: shown(clear) ? rr(clear) : null, wheel: rr(pick.querySelector(".wheel")) }, level: label ? lv(label, pill) : null,
    sheet: sheet.innerText.replace(/\s+/g, ""), focus: document.activeElement?.id ?? null, side: document.documentElement.scrollWidth - innerWidth, sheetSide: sheet.scrollWidth - sheet.clientWidth };
});
// はじめてから on the からだ page: the days and the words under it
const since = (p) => p.evaluate(() => { const b = document.getElementById("dt4Since"); return b && !b.hidden ? b.innerText.replace(/\s+/g, "") : null; });
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function gear(p) { await p.click("#wtSettings"); await wait(p, 900); await p.locator("#dt4StartPill").scrollIntoViewIfNeeded(); await wait(p, 200); }

(async () => {
  const b = await chromium.launch();
  const p = await device(b, { weights: WEIGHTS, settings: [START] });

  // 1. the gear's はじめた日: a grey capsule saying 2026/11/01, ダイエットを始めた日 naming it (level with it), no date field
  // seen; shut (no wheels, no はずす); no words under it
  await gear(p);
  let s = await look(p);
  ok(s.head === "はじめた日" && s.label === "ダイエットを始めた日" && s.labelFor === "dt4StartPill" && s.dates === 0 && s.value === "2026-11-01", "1. はじめた日: ダイエットを始めた日 naming the capsule, no date field seen", s);
  ok(s.pill.shown && s.pill.cls === "when-pill" && s.pill.text === "2026/11/01" && s.pill.aria === "ダイエットを始めた日、2026/11/01" && s.pill.open === "false" && s.pill.controls === "dt4StartPick", "1. the capsule: 2026/11/01, shut", s.pill);
  ok(Math.abs(s.level) <= 2, "1. the label level with the capsule", s.level);
  ok(s.wheels === null && s.empty && s.clear === null && s.gone && s.foot === null, "1. no wheels, no はずす, no words under it", { wheels: s.wheels, clear: s.clear, gone: s.gone, foot: s.foot });

  // 2. pressed: 年月 and 日 on wheels under it, each on 2026年11月 1日, in the band; no はずす (taken out 2026-12-17), the
  // wheels straight under the capsule; nothing saved by opening
  await p.click("#dt4StartPill"); await wait(p, 600);
  s = await look(p);
  ok(s.pill.open === "true" && s.wheels?.length === 2 && J(s.wheels.map((c) => c.label)) === J(["年月", "日"]) && s.wheels.every((c) => c.role === "listbox"), "2. pressed: 年月 and 日 on wheels", s.wheels);
  ok(J(s.wheels?.map((c) => c.on)) === J(["dt4StartYM-2026-11", "dt4StartD-2026-11-01"]) && s.wheels.every((c) => c.inBand), "2. each on 2026年 11月 1日, in the band", s.wheels);
  ok(s.clear === null && s.gone && s.at.wheel?.t >= s.at.pill.b && s.at.wheel.t - s.at.pill.b <= 16 && s.at.wheel.l >= s.at.form.l && s.at.wheel.r <= s.at.form.r && Math.abs(s.level) <= 2 && s.side <= 0,
    "2. no はずす; the wheels straight under the capsule, inside the form; the label level with the capsule", { at: s.at, gone: s.gone, level: s.level });
  ok(J(await setting(p, "dietStart")) === J(START) && s.pill.text === "2026/11/01", "2. nothing saved by opening", await setting(p, "dietStart"));

  // 3. the day turned to 10日: 2026-11-10 kept, the capsule says 2026/11/10, the wheels as turned (not drawn again); no
  // words under it. Pressed again: shut. 完了: はじめてから from 11月10日（火）, 25日目
  await p.evaluate(() => { document.querySelector("#dt4StartPick .wheel").dataset.mark = "1"; });
  await turn(p, "dt4StartD-2026-11-10");
  s = await look(p);
  const same = await p.evaluate(() => document.querySelector("#dt4StartPick .wheel")?.dataset.mark === "1");
  ok((await setting(p, "dietStart"))?.date === "2026-11-10" && s.value === "2026-11-10" && s.pill.text === "2026/11/10" && s.pill.open === "true", "3. 10日: 2026-11-10 kept, the capsule says 2026/11/10", { set: await setting(p, "dietStart"), pill: s.pill });
  ok(same && J(s.wheels?.map((c) => c.on)) === J(["dt4StartYM-2026-11", "dt4StartD-2026-11-10"]) && s.wheels.every((c) => c.inBand), "3. the wheels as turned, not drawn again", { same, wheels: s.wheels });
  ok(s.foot === null && !GONE.some((x) => s.sheet.includes(x)), "3. no words under it", s.foot);
  await p.click("#dt4StartPill"); await wait(p, 400);
  s = await look(p);
  ok(s.pill.open === "false" && s.wheels === null && s.empty && s.clear === null && s.pill.text === "2026/11/10", "3. pressed again: shut", { pill: s.pill, clear: s.clear });
  await p.click("#sheetDone"); await wait(p, 700);
  let c = await since(p);
  ok(c && c.startsWith("はじめてから25日目") && c.includes("11月10日（火）から数えています。") && c.includes("始めた日を変える"), "3. はじめてから: from 11月10日（火）, 25日目", c);

  // 4. the gear again: shut as it opens. Opened, 年月 turned to 12月: 12月10日, past today, kept (the user's call,
  // 2026-12-28, dietstartahead; today, the last day there was, before); then today, 2026/12/04
  await gear(p);
  s = await look(p);
  ok(s.pill.open === "false" && s.wheels === null, "4. the gear again: shut as it opens", s.pill);
  await p.click("#dt4StartPill"); await wait(p, 600);
  await turn(p, "dt4StartYM-2026-12"); await wait(p, 500);
  s = await look(p);
  ok((await setting(p, "dietStart"))?.date === "2026-12-10" && s.pill.text === "2026/12/10" && s.wheels?.every((c) => c.inBand && !c.off), "4. 12月10日, past today: kept, none paler", { set: await setting(p, "dietStart"), wheels: s.wheels });
  await turn(p, "dt4StartD-2026-12-04"); await wait(p, 500);
  s = await look(p);
  ok((await setting(p, "dietStart"))?.date === DAY && s.pill.text === "2026/12/04" && J(s.wheels?.map((c) => c.on)) === J(["dt4StartYM-2026-12", "dt4StartD-2026-12-04"]) && s.wheels.every((c) => c.inBand),
    "4. today: 2026/12/04, the wheels on it", { set: await setting(p, "dietStart"), wheels: s.wheels });

  // 5. 2月 (2026-02-04 kept, ten months away); 1月31日 on the days, the 年月 following; then 年月 to 2月 (28 days): 2026/02/28
  await turn(p, "dt4StartYM-2026-02"); await wait(p, 300);
  ok((await setting(p, "dietStart"))?.date === "2026-02-04", "5. 2月: 2026-02-04 kept", await setting(p, "dietStart"));
  await turn(p, "dt4StartD-2026-01-31"); await wait(p, 500);
  s = await look(p);
  ok((await setting(p, "dietStart"))?.date === "2026-01-31" && s.wheels?.[0].on === "dt4StartYM-2026-01" && s.wheels[0].inBand, "5. 1月31日 on the days: kept, the 年月 at 2026年1月", { set: await setting(p, "dietStart"), wheels: s.wheels });
  await turn(p, "dt4StartYM-2026-02"); await wait(p, 500);
  s = await look(p);
  ok((await setting(p, "dietStart"))?.date === "2026-02-28" && s.pill.text === "2026/02/28" && J(s.wheels?.map((c) => c.on)) === J(["dt4StartYM-2026-02", "dt4StartD-2026-02-28"]) && s.wheels.every((c) => c.inBand),
    "5. 年月 to 2月 from 1月31日: 2026/02/28, its last", { set: await setting(p, "dietStart"), wheels: s.wheels });

  // 6. the keys: 年月's ↑, 2026/01/28; then a year back on it, 2025/02/28
  await p.focus("#dt4StartPick .wheel-col"); await p.keyboard.press("ArrowUp"); await wait(p, 500);
  s = await look(p);
  ok((await setting(p, "dietStart"))?.date === "2026-01-28" && s.pill.text === "2026/01/28" && J(s.wheels?.map((c) => c.on)) === J(["dt4StartYM-2026-01", "dt4StartD-2026-01-28"]) && s.wheels.every((c) => c.inBand), "6. 年月's ↑: 2026/01/28", { pill: s.pill.text, wheels: s.wheels });
  await turn(p, "dt4StartYM-2025-02"); await wait(p, 500);
  s = await look(p);
  ok((await setting(p, "dietStart"))?.date === "2025-02-28" && s.pill.text === "2025/02/28" && J(s.wheels?.map((c) => c.on)) === J(["dt4StartYM-2025-02", "dt4StartD-2025-02-28"]) && s.wheels.every((c) => c.inBand),
    "6. 年月 to 2025年2月: 2025/02/28", { set: await setting(p, "dietStart"), pill: s.pill.text, wheels: s.wheels });

  // 7. open with a day set: no はずす (taken out 2026-12-17); pressed again: shut, the day kept as the wheels left it
  // (2025-02-28). 完了: はじめてから from 2025年2月28日（金）, 645日目
  ok(s.wheels && s.clear === null && s.gone, "7. open with a day set: no はずす", { clear: s.clear, gone: s.gone });
  await p.click("#dt4StartPill"); await wait(p, 400);
  s = await look(p);
  ok((await setting(p, "dietStart"))?.date === "2025-02-28" && s.value === "2025-02-28" && s.pill.text === "2025/02/28" && s.pill.open === "false" && s.wheels === null && s.clear === null && s.gone && s.foot === null,
    "7. pressed again: shut, 2025-02-28 kept, still no はずす", { set: await setting(p, "dietStart"), pill: s.pill, gone: s.gone });
  await p.click("#sheetDone"); await wait(p, 700);
  c = await since(p);
  ok(c && c.startsWith("はじめてから645日目") && c.includes("2025年2月28日（金）から数えています。") && c.includes("始めた日を変える"), "7. はじめてから: from 2025年2月28日（金）, 645日目", c);

  // 8. none set (weights only): はじめてから from the first weight's day, 10月20日（火）, 46日目; its 始めた日を決める: the gear,
  // the capsule (未設定, its words for a reader too) focused; no 「決めるまでは、最初に体重を記録した日（…）から数えます。」, its
  // line hidden. Pressed: the wheels on the first weight's day, 2026年10月20日; no はずす; nothing saved. Pressed again: shut,
  // still none
  const n = await device(b, { weights: WEIGHTS });
  c = await since(n);
  ok(c && c.startsWith("はじめてから46日目") && c.includes("10月20日（火）から数えています。") && c.includes("始めた日を決める"), "8. none set: はじめてから from the first weight's day, 10月20日（火）, 46日目", c);
  await n.evaluate(() => [...document.querySelectorAll("#dt4Since button")].find((x) => x.textContent === "始めた日を決める")?.scrollIntoView({ block: "center" }));
  await wait(n, 300);
  await n.locator("#dt4Since button", { hasText: "始めた日を決める" }).click(); await wait(n, 900);
  s = await look(n);
  ok(s.focus === "dt4StartPill" && s.pill.text === "未設定" && s.pill.aria === "ダイエットを始めた日、未設定" && s.pill.open === "false", "8. 始めた日を決める: the gear, the capsule focused", { focus: s.focus, pill: s.pill });
  ok(s.foot === null && !GONE.some((x) => s.sheet.includes(x)), "8. no 「決めるまでは、最初に体重を記録した日（…）から数えます。」, its line hidden", { foot: s.foot, gone: GONE.filter((x) => s.sheet.includes(x)) });
  await n.click("#dt4StartPill"); await wait(n, 600);
  s = await look(n);
  ok(J(s.wheels?.map((c) => c.on)) === J(["dt4StartYM-2026-10", "dt4StartD-2026-10-20"]) && s.wheels.every((c) => c.inBand) && s.clear === null && s.gone && s.pill.text === "未設定" && !(await setting(n, "dietStart")),
    "8. pressed: on the first weight's day (2026年10月20日), no はずす, nothing saved", { wheels: s.wheels, clear: s.clear });
  await n.click("#dt4StartPill"); await wait(n, 400);
  s = await look(n);
  ok(s.wheels === null && s.pill.text === "未設定" && !(await setting(n, "dietStart")), "8. pressed again: shut, still none", s.pill);
  ok(![p, n].some((x) => x.errs.length || x.real.length), "8. no page errors, the real notification server never asked", [p, n].map((x) => ({ errs: x.errs, real: x.real })));

  // 9. no weight, no day: 未設定; 「からだの「はじめてから」を数えはじめる日です。」 (taken out at the user's call, 2026-12-10,
  // tools/REMOVED.md) nowhere, its line hidden, サイズの目標 straight under はじめた日 (no gap left); pressed, the wheels on
  // today (2026年12月4日), nothing saved
  const q = await device(b, {});
  await gear(q);
  s = await look(q);
  ok(s.pill.text === "未設定" && s.foot === null && !s.sheet.includes("を数えはじめる日です") && !s.sheet.includes("「はじめてから」を数え"), "9. no weight: 未設定, no 「からだの「はじめてから」を数えはじめる日です。」, its line hidden", { pill: s.pill.text, foot: s.foot });
  const g9 = await q.evaluate(() => {
    const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none";
    const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
    const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
    const form = document.getElementById("dt4StartForm"), next = vis(form.nextElementSibling), ref = document.getElementById("bodyForm"), refNext = vis(ref.nextElementSibling);
    return { next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(form, next), ref: refNext ? `${refNext.tagName}:${refNext.textContent.trim()}` : null, refGap: gap(ref, refNext) };
  });
  ok(g9.next === "H3:サイズの目標" && g9.ref === "H3:メンテナンスカロリーの計算" && g9.gap === g9.refGap, "9. サイズの目標 straight under, no gap left", g9);
  await q.click("#dt4StartPill"); await wait(q, 600);
  s = await look(q);
  ok(J(s.wheels?.map((c) => c.on)) === J(["dt4StartYM-2026-12", "dt4StartD-2026-12-04"]) && s.wheels.every((c) => c.inBand) && !(await setting(q, "dietStart")), "9. pressed: the wheels on today (2026年12月4日), nothing saved", s.wheels);

  // 10. サイズと体型写真のお知らせ, off: no 「毎月決めた日に、…お知らせします。」, its line hidden; 基礎代謝の計算 straight under its
  // fields, as far as メンテナンスカロリーの計算 is under 基礎代謝の計算's (no gap left)
  const z = await q.evaluate(() => {
    const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none";
    const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
    const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
    const form = document.getElementById("dt11SizeForm"), f = document.getElementById("dt11SizeFoot"), next = vis(form.nextElementSibling), ref = document.getElementById("bodyForm"), refNext = vis(ref.nextElementSibling);
    return { head: form.previousElementSibling?.textContent.trim(), on: document.getElementById("dt11SizeOn").checked, foot: { shown: shown(f), text: f.textContent }, next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(form, next),
      ref: refNext ? `${refNext.tagName}:${refNext.textContent.trim()}` : null, refGap: gap(ref, refNext) };
  });
  ok(z.head === "サイズと体型写真のお知らせ" && !z.on && !z.foot.shown && z.foot.text === "", "10. サイズと体型写真のお知らせ off: no 「毎月決めた日に、…お知らせします。」, its line hidden", z);
  ok(z.next === "H3:基礎代謝の計算" && z.ref === "H3:メンテナンスカロリーの計算" && z.gap === z.refGap, "10. 基礎代謝の計算 straight under, no gap left", z);

  // 11. 320 wide: open, no はずす, the wheels straight under the capsule inside the form, each on 2026年 11月 1日; no
  // sideways scroll
  const r = await device(b, { weights: WEIGHTS, settings: [START] }, { viewport: { width: 320, height: 700 } });
  await gear(r);
  await r.click("#dt4StartPill"); await wait(r, 600);
  s = await look(r);
  ok(J(s.wheels?.map((c) => c.on)) === J(["dt4StartYM-2026-11", "dt4StartD-2026-11-01"]) && s.wheels.every((c) => c.inBand), "11. 320 wide: each on 2026年 11月 1日, in the band", s.wheels);
  ok(s.clear === null && s.gone && s.at.wheel?.t >= s.at.pill.b && s.at.wheel.t - s.at.pill.b <= 16 && s.at.wheel.l >= s.at.form.l && s.at.wheel.r <= s.at.form.r && s.at.pill.r <= s.at.form.r && s.side <= 0 && s.sheetSide <= 0,
    "11. 320 wide: no はずす, the wheels straight under the capsule inside the form; no sideways scroll", { at: s.at, side: s.side, sheetSide: s.sheetSide });

  // 12. no errors; the real notification server never asked
  ok([q, r].every((x) => !x.errs.length && !x.real.length), "12. no page errors, the real notification server never asked", [q, r].map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
