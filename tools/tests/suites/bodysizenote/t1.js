// からだ (the user's call, 2026-12-05: 「ダイエットのからだページの設定の「毎月 ○ 日の ○:○○ に、この端末に届きます。」という
// 文言を削除して」, the numbers as ○): under 設定's サイズと体型写真のお知らせ, on and this device getting them, 「毎月 ○ 日の ○:○○ に、この端末に
// 届きます。」 gone: the line hidden, 基礎代謝の計算 straight under the fields, as far as under another (no gap left), the day
// and time changed too. Off, 「毎月決めた日に、サイズ（ウエストなど）を測って体型の写真を撮るよう、お知らせします。」 gone too
// (the user's call, 2026-12-08: the words only): the line hidden then as well, no gap left. Kept: お知らせ, 日 and 時刻 (kept as
// set), and on with the notifications not set up here, what to do (till it was taken out too, 2026-12-19, 「116,117をお願い」:
// the line hidden then as well). The notification server here one of the test's own; no errors, the real one never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const OFF = "毎月決めた日に、サイズ（ウエストなど）を測って体型の写真を撮るよう、お知らせします。";
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
// サイズと体型写真のお知らせ: its head, the switch, 日 and 時刻, the line under it, what's next and how far, the sheet's words;
// and, for the gap, 基礎代謝の計算's fields with メンテナンスカロリーの計算 straight under them
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const form = document.getElementById("dt11SizeForm"), f = document.getElementById("dt11SizeFoot"), next = vis(form.nextElementSibling);
  const ref = document.getElementById("bodyForm"), refNext = vis(ref.nextElementSibling);
  return { head: form.previousElementSibling?.textContent.trim(), on: document.getElementById("dt11SizeOn").checked, day: document.getElementById("dt11SizeDay").selectedOptions[0]?.textContent,
    at: document.getElementById("dt11SizeAt").value, foot: { hidden: f.hidden, shown: shown(f), text: f.textContent }, next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(form, next),
    ref: refNext ? `${refNext.tagName}:${refNext.textContent.trim()}` : null, refGap: gap(ref, refNext), sheet: document.getElementById("daySheet").innerText.replace(/\s+/g, "") };
});
async function device(b, data, here) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript((here) => { window.__pushServer = "https://push.example.test"; if (here) try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} }, here);
  await p.context().route("https://push.example.test/**", (r) => (here ? r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }) : r.fulfill({ status: 404, contentType: "application/json", body: "{}" })));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  // (this device's subscription put in once the page is up, as the app keeps it: a reload would look for the browser's own)
  if (here) await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#wtSettings"); await wait(p, 900); await p.locator("#dt11SizeForm").scrollIntoViewIfNeeded(); await wait(p, 300);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b, { weights: [{ id: DAY, date: DAY, kg: 62.0, createdAt: T(DAY, "07:30") }] }, true);

  // 1. off at first: お知らせ off, 毎月 1 日, 08:00, as before; no 「毎月決めた日に、…お知らせします。」 (2026-12-08), the line
  // hidden, 基礎代謝の計算 straight under (no gap left)
  let s = await look(p);
  ok(s.head === "サイズと体型写真のお知らせ" && !s.on && s.day === "毎月 1 日" && s.at === "08:00", "1. off: お知らせ, 毎月 1 日, 08:00, as before", s);
  ok(s.foot.hidden && !s.foot.shown && s.foot.text === "" && !s.sheet.includes(OFF.replace(/\s+/g, "")), "1. off: no 「毎月決めた日に、…お知らせします。」, the line hidden", s.foot);
  ok(s.next === "H3:基礎代謝の計算" && s.ref === "H3:メンテナンスカロリーの計算" && s.gap === s.refGap, "1. off: 基礎代謝の計算 straight under, no gap left", { next: s.next, gap: s.gap, ref: s.ref, refGap: s.refGap });

  // 2. on (this device getting them): kept; no 「毎月 1 日の 08:00 に、この端末に届きます。」, the line hidden; 基礎代謝の計算
  // straight under, as far as メンテナンスカロリーの計算 is under 基礎代謝の計算's fields
  await p.locator("#dt11SizeOn").click({ force: true }); await wait(p, 600);
  let set = await setting(p, "sizeRemind");
  s = await look(p);
  ok(set?.on === true && set.day === 1 && set.at === "08:00" && s.on, "2. on: kept (毎月 1 日, 08:00)", set);
  ok(s.foot.hidden && !s.foot.shown && s.foot.text === "" && !s.sheet.includes("毎月1日の08:00に") && !s.sheet.includes("この端末に届きます"), "2. no 「毎月 1 日の 08:00 に、この端末に届きます。」, the line hidden", s.foot);
  ok(s.next === "H3:基礎代謝の計算" && s.ref === "H3:メンテナンスカロリーの計算" && s.gap === s.refGap, "2. 基礎代謝の計算 straight under, no gap left", { next: s.next, gap: s.gap, ref: s.ref, refGap: s.refGap });

  // 3. 毎月 15 日 at 21:00: kept, still no words
  await p.selectOption("#dt11SizeDay", "15"); await wait(p, 400);
  await p.fill("#dt11SizeAt", "21:00"); await p.dispatchEvent("#dt11SizeAt", "change"); await wait(p, 500);
  set = await setting(p, "sizeRemind");
  s = await look(p);
  ok(set?.on === true && set.day === 15 && set.at === "21:00" && s.foot.hidden && s.foot.text === "" && !s.sheet.includes("毎月15日の21:00に"), "3. 毎月 15 日, 21:00: kept, still no words", { set, foot: s.foot });

  // 4. off again: kept; still no words (no 「毎月決めた日に、…お知らせします。」), the line hidden, no gap left
  await p.locator("#dt11SizeOn").click({ force: true }); await wait(p, 600);
  set = await setting(p, "sizeRemind");
  s = await look(p);
  ok(set?.on === false && set.day === 15 && s.foot.hidden && !s.foot.shown && s.foot.text === "" && !s.sheet.includes(OFF.replace(/\s+/g, "")) && s.next === "H3:基礎代謝の計算" && s.gap === s.refGap,
    "4. off again: kept, still no words, the line hidden, no gap left", { set, foot: s.foot, gap: s.gap, refGap: s.refGap });
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. on from before, the notifications not set up here: no words either (what to do taken out, 2026-12-19), the reminder kept as it was
  const REM = { id: "sizeRemind", on: true, day: 1, at: "08:00", updatedAt: T("2026-11-01", "09:00") };
  const q = await device(b, { settings: [REM] }, false);
  s = await look(q);
  ok(s.on && !s.foot.shown && s.foot.hidden && s.foot.text === "", "5. not set up here: no words either (what to do taken out, 2026-12-19), the line hidden", s.foot);
  ok(JSON.stringify(await setting(q, "sizeRemind")) === JSON.stringify(REM), "5. the reminder kept as it was", await setting(q, "sizeRemind"));
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
