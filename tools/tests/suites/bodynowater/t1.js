// からだ (the user's call, 2026-12-05: 「ダイエットのからだページの設定の「水分のお知らせ お知らせ はじまり おわり 間隔
// 1時間ごと2時間ごと3時間ごと 決めた時間のあいだ、何時間かごとに水分をとるようお知らせします。その日の水分が目標に届くと、
// その日はもう届きません。」という文言と機能を削除して」): からだ その3 ⑤, gone from the gear (its head, the switch, はじまり,
// おわり, 間隔 and the words under them, no gap left), and no 水分をとりましょう made nor sent to the notification server
// (the test's own), even with it set on before. Kept: what was set (settings bd3Water) as it was, the day's 水分 and its
// 目標, 寝る時刻のお知らせ (its fields, its alarms made and sent; the line under it, on, 「毎日 ○:○○ に、この端末に届きます。」,
// taken out at the user's call, 2026-12-08, tools/REMOVED.md, the line hidden). No errors; the real server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
// set on before: 水分 08:00〜20:00 every 2 hours, today's 500 ml short of the 2000 ml aim; 寝る時刻 at 23:30
const WATER = { id: "bd3Water", on: true, from: "08:00", to: "20:00", every: 2, updatedAt: T("2026-11-20", "09:00") };
const BED = { id: "bd3Bed", on: true, at: "23:30", updatedAt: T("2026-11-20", "09:00") };
const AIM = { id: "bd2Water", goal: 2000, updatedAt: T("2026-11-20", "09:00") };
const DATA = {
  settings: [WATER, BED, AIM],
  weights: [{ id: DAY, date: DAY, kg: 62.0, createdAt: T(DAY, "07:30") }],
  bodyDays: [{ id: DAY, date: DAY, water: 500, createdAt: T(DAY, "08:00"), updatedAt: T(DAY, "09:30") }],
};
const WORDS = ["水分のお知らせ", "決めた時間のあいだ、何時間かごとに水分をとるようお知らせします。", "その日の水分が目標に届くと、その日はもう届きません。", "時間ごと、この端末に届きます", "目標に届いた日は止まります"];
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
// the gear: its heads, 水分のお知らせ's own, the sheet's words; 寝る時刻のお知らせ, what's under its last piece (its line, or its
// fields while the line is hidden, as it is on since 2026-12-08) and how far; and, for
// the gap, サイズと体型写真のお知らせ's last piece (its line, or its fields while the line is hidden, as it is off since
// 2026-12-08) with 基礎代謝の計算 straight under it
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const sheet = document.getElementById("daySheet"), bf0 = document.getElementById("bd3BedFoot"), bf = shown(bf0) ? bf0 : document.getElementById("bd3BedForm"), bn = vis(bf.nextElementSibling);
  const sf0 = document.getElementById("dt11SizeFoot"), sf = shown(sf0) ? sf0 : document.getElementById("dt11SizeForm"), sn = vis(sf.nextElementSibling);
  return { heads: [...sheet.querySelectorAll("h3")].map((h) => h.textContent.trim()), seen: [...sheet.querySelectorAll("h3")].filter((h) => h.getClientRects().length).map((h) => h.textContent.trim()), own: ["bd3WaterForm", "bd3WaterOn", "bd3WaterFrom", "bd3WaterTo", "bd3WaterEvery", "bd3WaterFoot"].filter((id) => document.getElementById(id)),
    text: sheet.innerText.replace(/\s+/g, ""), bed: { on: document.getElementById("bd3BedOn").checked, at: document.getElementById("bd3BedAt").value, foot: bf0.textContent, shown: shown(bf0) },
    next: bn ? `${bn.tagName}:${bn.textContent.trim()}` : null, gap: gap(bf, bn), ref: sn ? `${sn.tagName}:${sn.textContent.trim()}` : null, refGap: gap(sf, sn) };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  // the notification server: the test's own (what is sent to it kept); the real one never reached
  p.real = []; const put = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  // (this device's subscription put in once the page is up, as the app keeps it: a reload would look for the browser's own)
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#wtSettings"); await wait(p, 900);
  // (寝る時刻のお知らせ in 睡眠's own settings since 2026-12-28: からだ's looked at for 水分 alone, then 睡眠's)
  const body = await look(p);
  await p.keyboard.press("Escape"); await wait(p, 600); await p.click('#dietParts button[data-part="sleep"]'); await wait(p, 500);
  await p.click("#wtSettings"); await wait(p, 900); await p.locator("#bd3BedForm").scrollIntoViewIfNeeded(); await wait(p, 300);

  // 1. the gear: no 水分のお知らせ (head, お知らせ, はじまり, おわり, 間隔, the words under them), set on before as it was; 寝る時刻の
  // お知らせ as before (its line hidden: 「毎日 ○:○○ に、この端末に届きます。」 taken out, 2026-12-08), サイズと体型写真の
  // お知らせ straight under its fields, as far as 基礎代謝の計算 is under サイズと体型写真のお知らせ's last piece
  let s = await look(p);
  ok(!body.heads.includes("水分のお知らせ") && !s.heads.includes("水分のお知らせ") && !s.own.length && !WORDS.some((w) => body.text.includes(w) || s.text.includes(w)), "1. no 水分のお知らせ (お知らせ, はじまり, おわり, 間隔, 「決めた時間のあいだ、…もう届きません。」)", { heads: s.heads, own: s.own, words: WORDS.filter((w) => s.text.includes(w)) });
  ok(s.heads.includes("寝る時刻のお知らせ") && s.bed.on && s.bed.at === "23:30" && !s.bed.shown && s.bed.foot === "" && !s.text.includes("この端末に届きます"), "1. 寝る時刻のお知らせ as before (on, 23:30), no 「毎日 23:30 に、この端末に届きます。」", s.bed);
  ok(body.seen.includes("サイズと体型写真のお知らせ") && !body.seen.includes("寝る時刻のお知らせ") && s.seen.includes("寝る時刻のお知らせ") && !s.seen.includes("サイズと体型写真のお知らせ") && s.next === null, "1. 寝る時刻のお知らせ the last of 睡眠's settings, none of it in からだ's; サイズと体型写真のお知らせ still there", { body: body.seen, sleep: s.seen, next: s.next });

  // 2. sent to the notification server (寝る時刻 off and on: the alarms go): no 水分をとりましょう; 寝る時刻's 7 nights there
  await p.locator("#bd3BedOn").click({ force: true }); await wait(p, 300); await p.locator("#bd3BedOn").click({ force: true });
  await wait(p, 3500);
  const last = put.filter((x) => x.path === "/d/dev1").pop(), sent = last ? JSON.parse(last.body).alarms || [] : null;
  const water = (sent || []).filter((a) => /^bd3-water:/.test(a.tag || "") || /水分をとりましょう/.test(a.title || "")), bed = (sent || []).filter((a) => /^bd3-bed:/.test(a.tag || ""));
  ok(!!sent && !water.length, "2. sent to the notification server: no 水分をとりましょう", sent ? water.slice(0, 3) : put.map((x) => x.path));
  ok(!!sent && bed.length === 7 && bed.every((a) => a.title === "そろそろ寝る時間です"), "2. 寝る時刻のお知らせ: its 7 nights sent, as before", sent ? bed.map((a) => a.tag) : null);

  // 3. kept: what was set (bd3Water) as it was, 寝る時刻 on at 23:30, the day's 水分 and its 目標
  const kept = await setting(p, "bd3Water"), bedSet = await setting(p, "bd3Bed"), aim = await setting(p, "bd2Water");
  const day = await p.evaluate(({ P, DAY }) => (JSON.parse(localStorage.getItem(P + "bodyDays") || "[]").find((x) => x.id === DAY) || null), { P, DAY });
  ok(JSON.stringify(kept) === JSON.stringify(WATER), "3. what was set for 水分のお知らせ (bd3Water) kept as it was", kept);
  ok(bedSet?.on === true && bedSet.at === "23:30" && aim?.goal === 2000 && day?.water === 500, "3. 寝る時刻 on at 23:30, the day's 水分 500 ml and its 目標 2000 ml kept", { bedSet, aim, water: day?.water });
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
