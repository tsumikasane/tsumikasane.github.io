// ルーティーンの設定 (the user's call, 2026-12-19: 「104,105,106をお願い」): three sets of words taken out (words alone):
// 104 連続を守る: no 「3日以上続いている項目が、決めた時刻になってもまだのとき、お知らせします。」 while off, no 「毎日 ○:○○ に、
// 続いている項目がまだなら、この端末に届きます。お休みの日は届きません。」 while on; the line hidden; its switch and 時刻 kept;
// 105 週のまとめ, on: no 「毎週○曜日の ○:○○ に、この端末に届きます。」, the line hidden; its switch and 時刻 kept;
// 106 チェックのふるえ: no 「チェックしたときに短くふるえます。ぜんぶできたときは、ちがうふるえ方です。」; its switch and
// 「この端末だけの設定です。」 kept. Where notifications can't come (not allowed), what to do still shows under both.
// After a reload, 320 wide and dark the same; no errors; the real notification server never asked
// 2026-12-19 (the user's call, 「116,117をお願い」): what to do when the notifications can't come here taken out too (tools/REMOVED.md):
// the line under it hidden then as well, no words
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-01") }];
// ストレッチ: 12/14〜12/18 (5 days running, not yet today); 読書 never
const DAYS = [];
for (let d = "2026-12-14"; d < today; d = add(d, 1)) DAYS.push({ id: d, date: d, done: ["r1"], at: { r1: T(d, "07:00") }, updatedAt: T(d, "07:00") });
const SETTINGS = [{ id: "rtWeekSum", on: true, at: "21:00", updatedAt: T("2026-12-01") }];
const wait = (p, ms) => p.waitForTimeout(ms);
// here: this device takes notifications (pushState "on"), or (deny) they are not allowed
async function device(b, o = {}, { deny = false, settings = SETTINGS } = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript((perm) => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => perm }); } catch {} }, deny ? "denied" : "granted");
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS, settings }, "routine"); await wait(p, 900);
  // (this device's subscription put in once the page is up, as the app keeps it: a reload would look for the browser's own)
  if (!deny) await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  return p;
}
const ls = (p, k) => p.evaluate(({ k, P }) => JSON.parse(localStorage.getItem(P + k) || "null"), { k, P });
const setting = async (p, id) => ((await ls(p, "settings")) || []).find((x) => x.id === id) || {};
const GONE = /3日以上続いている|続いている項目がまだなら|お休みの日は届きません|毎週.曜日の|この端末に届きます|チェックしたときに短くふるえ|ちがうふるえ方/;
// ルーティーンの設定, open
const look = (p) => p.evaluate(() => {
  const $ = (id) => document.getElementById(id), grp = $("rtGroup");
  const shown = (e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0;
  const foot = (id) => ({ hidden: $(id).hidden, shown: shown($(id)), text: $(id).textContent.trim() });
  const head = [...grp.querySelectorAll("h3.group-head")].find((h) => h.textContent.trim() === "チェックのふるえ");
  const bform = head?.nextElementSibling, bfoot = bform?.nextElementSibling;
  return { text: grp.innerText,
    guard: { sw: shown($("rt4GuardOn")), on: $("rt4GuardOn").checked, time: shown($("rt4GuardAt")), at: $("rt4GuardAt").value, atOff: $("rt4GuardAt").disabled,
      labels: [...$("rt4GuardForm").querySelectorAll("label")].map((l) => l.textContent.trim()).join(), foot: foot("rt4GuardFoot") },
    week: { sw: shown($("rt3WeekOn")), on: $("rt3WeekOn").checked, time: shown($("rt3WeekAt")), at: $("rt3WeekAt").value, foot: foot("rt3WeekFoot") },
    buzz: { head: shown(head), sw: shown($("rt6BuzzOn")) && !!bform?.contains($("rt6BuzzOn")), on: $("rt6BuzzOn").checked,
      label: bform?.querySelector("label")?.textContent.trim(), foot: shown(bfoot) && bfoot.classList.contains("group-foot") ? bfoot.textContent.trim() : null },
    empty: [...grp.children].filter((k) => shown(k) && k.getBoundingClientRect().height > 0 && !k.textContent.trim() && !k.querySelector("input,select,button,svg,img,li")).map((k) => k.tagName + "#" + k.id + "." + k.className),
    wide: document.documentElement.scrollWidth > innerWidth };
});
const hid = (f) => f.hidden && !f.shown && !f.text;
// the words gone, each line hidden; the switches and 時刻 kept; ふるえ's 「この端末だけの設定です。」 kept; nothing empty
const good = (g, { guard = false, at = "21:30", buzz = false } = {}) => !GONE.test(g.text)
  && g.guard.sw && g.guard.time && g.guard.on === guard && g.guard.at === at && g.guard.atOff === !guard && g.guard.labels === "連続を守る,時刻" && hid(g.guard.foot)
  && g.week.sw && g.week.time && g.week.on && g.week.at === "21:00" && hid(g.week.foot)
  && g.buzz.head && g.buzz.sw && g.buzz.on === buzz && g.buzz.label === "ふるえ" && g.buzz.foot === "この端末だけの設定です。"
  && !g.empty.length && !g.wide;
const gear = async (p, at = "#rt4GuardForm") => { await p.click("#rtSettings"); await wait(p, 500); await p.locator(at).scrollIntoViewIfNeeded(); await wait(p, 200); return look(p); };
const shut = async (p) => { await p.keyboard.press("Escape"); await wait(p, 400); };

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  ok(await p.evaluate(() => typeof navigator.vibrate === "function"), "0. this browser can buzz (so チェックのふるえ is there)");

  // 1. off (連続を守る), on (週のまとめ, this device taking them)
  const g1 = await gear(p);
  ok(!/3日以上続いている|決めた時刻になってもまだのとき/.test(g1.text) && hid(g1.guard.foot), "1. 104: 連続を守る off: no 「3日以上続いている項目が、決めた時刻になってもまだのとき、お知らせします。」, the line hidden", g1.guard);
  ok(!/毎週.曜日の|この端末に届きます/.test(g1.text) && hid(g1.week.foot), "1. 105: 週のまとめ on: no 「毎週土曜日の 21:00 に、この端末に届きます。」, the line hidden", g1.week);
  ok(!/チェックしたときに短くふるえ|ちがうふるえ方/.test(g1.text) && g1.buzz.foot === "この端末だけの設定です。", "1. 106: no 「チェックしたときに短くふるえます。ぜんぶできたときは、ちがうふるえ方です。」; 「この端末だけの設定です。」 kept", g1.buzz);
  ok(good(g1), "1. kept: 連続を守る (switch off, 時刻 21:30), 週のまとめ (switch on, 時刻 21:00), ふるえ (switch off); nothing empty, no sideways scroll", g1);

  // 2. 連続を守る turned on: kept with the account; no 「毎日 21:30 に、続いている項目がまだなら、…」, the line hidden
  await p.locator("#rt4GuardOn").click(); await wait(p, 600);
  const g2 = await look(p), s2 = await setting(p, "rtStreakGuard");
  ok(!/続いている項目がまだなら|お休みの日は届きません/.test(g2.text) && hid(g2.guard.foot), "2. 104: 連続を守る on: no 「毎日 21:30 に、続いている項目がまだなら、この端末に届きます。お休みの日は届きません。」, the line hidden", g2.guard);
  ok(good(g2, { guard: true }) && s2.on === true && s2.at === "21:30", "2. kept with the account (on, 21:30); 時刻 can be set", { g2, s2 });
  await p.locator("#rt4GuardAt").fill("22:15"); await p.locator("#rt4GuardAt").dispatchEvent("change"); await wait(p, 500);
  const g2b = await look(p), s2b = await setting(p, "rtStreakGuard");
  ok(good(g2b, { guard: true, at: "22:15" }) && s2b.on === true && s2b.at === "22:15", "2. 時刻 22:15: kept; still no words under it", { g2b, s2b });

  // 3. off again; 週のまとめ off and on again: kept, the lines stay hidden
  await p.locator("#rt4GuardOn").click(); await wait(p, 600);
  const g3 = await look(p), s3 = await setting(p, "rtStreakGuard");
  ok(good(g3, { at: "22:15" }) && s3.on === false, "3. 連続を守る off again: kept; the line stays hidden", { g3, s3 });
  await p.locator("#rt3WeekOn").click(); await wait(p, 600);
  const w3 = await setting(p, "rtWeekSum");
  await p.locator("#rt3WeekOn").click(); await wait(p, 600);
  const g3b = await look(p), w3b = await setting(p, "rtWeekSum");
  ok(w3.on === false && w3b.on === true && w3b.at === "21:00" && good(g3b, { at: "22:15" }), "3. 週のまとめ off and on again: kept; the line stays hidden", { w3, w3b, g3b });

  // 4. ふるえ on: kept on this device; its words still gone, 「この端末だけの設定です。」 kept
  await p.locator("#rt4GuardOn").click(); await wait(p, 500);
  await p.locator("#rt6BuzzOn").scrollIntoViewIfNeeded(); await p.locator("#rt6BuzzOn").click(); await wait(p, 400);
  const g4 = await look(p), bz = await p.evaluate((P) => localStorage.getItem(P + "rt6Buzz"), P);
  ok(bz === "1" && good(g4, { guard: true, at: "22:15", buzz: true }), "4. 106: ふるえ on, kept on this device; no words but 「この端末だけの設定です。」", { bz, g4 });
  await shut(p);
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. after a reload: the same (連続を守る on at 22:15, 週のまとめ on, ふるえ on)
  await p.reload(); await wait(p, 1000);
  // (the page looks for the browser's own subscription as it comes up; this device's put back, as in device())
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  const g5 = await gear(p);
  ok(good(g5, { guard: true, at: "22:15", buzz: true }), "5. after a reload: the same; no words under 連続を守る, 週のまとめ, ふるえ", g5);
  await shut(p);
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. notifications not allowed here: no words under 連続を守る and 週のまとめ either (what to do taken out, 2026-12-19), the lines hidden
  const d = await device(b, {}, { deny: true, settings: [...SETTINGS, { id: "rtStreakGuard", on: true, at: "21:30", updatedAt: T("2026-12-01") }] });
  const g6 = await gear(d);
  ok(!GONE.test(g6.text) && !g6.guard.foot.shown && g6.guard.foot.text === "" && !g6.week.foot.shown && g6.week.foot.text === ""
    && !g6.text.includes("通知が許可されていません。") && g6.buzz.foot === "この端末だけの設定です。" && !g6.empty.length, "6. not allowed: no words under either (what to do taken out, 2026-12-19), the lines hidden", g6);
  await shut(d);
  ok(!d.errs.length && !d.real.length, "6. no errors; the real notification server never asked", { errs: d.errs, real: d.real });
  await d.context().close();

  // 7. 320 wide, dark: the same
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const g7 = await gear(q);
  ok(good(g7), "7. 320 wide, dark: no words under 連続を守る, 週のまとめ, ふるえ; the switches and 時刻 kept; no sideways scroll", g7);
  await q.locator("#rt4GuardOn").click(); await wait(q, 600);
  const g7b = await look(q);
  ok(good(g7b, { guard: true }), "7. 連続を守る on: still no words under it", g7b);
  await shut(q);
  ok(!q.errs.length && !q.real.length, "7. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
