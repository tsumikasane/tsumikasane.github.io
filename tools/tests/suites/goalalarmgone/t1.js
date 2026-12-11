// 目標 (the user's call, 2026-12-11: 「「期限の1週間前と前日の朝9時に、通知でお知らせします。この端末に届けるには、カレンダーの
// 設定（歯車）で「この端末で通知を受け取る」を押してください。」この文言を削除して」, the words alone, tools/REMOVED.md): the
// new goal's sheet (＋) without them, this device not getting the notifications yet; the line hidden, no room left under the
// form (nothing shown after it). Kept: the notifications themselves (a goal with a 期限 put in, its 「目標の期限まで、あと7日
// です」 at 9:00 sent to the notification server as before, this device getting them); the line hidden as before while they
// come here; why they can't come here (通知が許可されていません。…) still said alone, without the words; the calendar's
// 「この端末で通知を受け取る」 still there; the goal added as typed, 分割 and its − ＋. 320 wide and dark: the same, no
// sideways scroll; no errors; the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-11";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = /期限の1週間前|朝9時に|通知でお知らせします|カレンダーの設定（歯車）|「この端末で通知を受け取る」を押して/;
const G1 = { id: "g1", title: "例の目標", criterion: "例の基準 10回", deadline: "2027-06-30", depth: 2, done: false, createdAt: T("2026-11-20", 9), mandala: [] };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the new goal's sheet as it shows: the words anywhere on it, the line (shown, hidden, its words), what is shown after the
// form (nothing, as the line was the last), 分割 and its − ＋, the name's field and 追加
const sheet = (p) => p.evaluate((src) => {
  const v = document.getElementById("goalView"), vis = (x) => !!x && x.getClientRects().length > 0, foot = document.getElementById("goalAlarmFoot"), form = document.getElementById("goalForm");
  const after = []; for (let n = form.nextElementSibling; n; n = n.nextElementSibling) if (vis(n)) after.push(n.id || n.className);
  return { said: v.innerText.match(new RegExp(src))?.[0] ?? null, foot: { shown: vis(foot), hidden: foot.hidden, text: foot.textContent }, after,
    split: ["goalSplitLabel", "goalSplitMinus", "goalSplitPlus"].every((id) => vis(document.getElementById(id))) ? document.getElementById("goalSplitValue").textContent : null,
    form: vis(document.getElementById("goalTitle")) && vis(document.getElementById("goalSave")) };
}, GONE.source);
const side = (p) => p.evaluate(() => { const d = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, d.open ? d.scrollWidth - d.clientWidth : 0); });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// a phone; mode: "on" (this device getting the notifications, the test's own server), "off" (not yet), "denied" (not
// allowed); drawn so as a new plan's 通知アラーム opens, as goalnewwords does. Then 目標. What reaches the test's server kept
async function device(b, mode, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = []; p.sent = [];
  await p.context().addInitScript((perm) => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => perm }); } catch {} }, mode === "denied" ? "denied" : "granted");
  await p.context().route("https://push.example.test/**", (r) => { p.sent.push({ method: r.request().method(), url: r.request().url(), body: r.request().postData() || "" }); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: [G1] }, "calendar"); await wait(p, 900);
  if (mode === "on") await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#calAdd"); await wait(p, 700);
  await p.click("#planAlarmBtn"); await wait(p, 700);
  await closeSheet(p);
  await p.click('.menu button[data-tab="goal"]'); await wait(p, 800);
  return p;
}
(async () => {
  const b = await chromium.launch();

  // 1. not getting them here yet: ＋, no words, the line hidden, nothing shown after the form; 分割 2回 and its − ＋
  const p = await device(b, "off");
  await p.click("#goalAdd"); await wait(p, 800);
  let s = await sheet(p);
  ok(!s.said && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1. off: no 「期限の1週間前と前日の朝9時に、通知でお知らせします。この端末に届けるには、…」, the line hidden", s);
  ok(!s.after.length && s.split === "2回" && s.form, "1. no room left (nothing shown after the form); 分割 2回 and its − ＋, the name's field and 追加 there", s);
  // 追加 with a 期限: added as typed
  await p.fill("#goalTitle", "例の新しい目標"); await p.fill("#goalCriterion", "例の基準 5回");
  await p.fill("#goalDeadline", "2026-12-25"); await p.dispatchEvent("#goalDeadline", "change"); await wait(p, 300);
  s = await sheet(p);
  ok(!s.said && !s.foot.shown, "1. typed in: still none of it", s);
  await p.click("#goalSave"); await wait(p, 1200);
  let gs = await ls(p, "goals");
  const ng = gs.find((g) => g.title === "例の新しい目標");
  ok(gs.length === 2 && ng?.criterion === "例の基準 5回" && ng.deadline === "2026-12-25" && JSON.stringify(gs.find((g) => g.id === "g1")) === JSON.stringify(G1), "1. 追加: added as typed, the other goal as it was", ng);
  await closeSheet(p);
  // the calendar's settings: 「この端末で通知を受け取る」 still there
  await p.click('.menu button[data-tab="calendar"]'); await wait(p, 700);
  const btn = await p.evaluate(() => [...document.querySelectorAll("#alarmState button")].some((x) => x.textContent.includes("この端末で通知を受け取る")));
  ok(btn, "1. the calendar's 「この端末で通知を受け取る」 still there");
  ok(!p.errs.length && !p.real.length, "1. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 2. this device getting them: the line hidden as before; a goal with a 期限 put in, its 期限の通知 sent as before
  const q = await device(b, "on");
  await q.click("#goalAdd"); await wait(q, 800);
  s = await sheet(q);
  ok(!s.said && s.foot.hidden && !s.foot.shown && !s.after.length, "2. on: none of it, the line hidden as before", s);
  await q.fill("#goalTitle", "例の新しい目標"); await q.fill("#goalCriterion", "例の基準 5回");
  await q.fill("#goalDeadline", "2026-12-25"); await q.dispatchEvent("#goalDeadline", "change"); await wait(q, 300);
  q.sent.length = 0;
  await q.click("#goalSave"); await wait(q, 3500);
  const id = (await ls(q, "goals")).find((g) => g.title === "例の新しい目標")?.id;
  const alarms = q.sent.filter((x) => x.method === "PUT").flatMap((x) => { try { return JSON.parse(x.body).alarms || []; } catch { return []; } });
  const a7 = alarms.find((a) => a.tag === `goal:${id}:7`), a1 = alarms.find((a) => a.tag === `goal:${id}:1`);
  ok(!!id && a7 && a7.at === T("2026-12-18", 9) && a7.body === "目標の期限まで、あと7日です（12/25）" && a1 && a1.at === T("2026-12-24", 9) && a1.body === "目標の期限は、あしたです（12/25）",
    "2. its 期限の通知 sent as before: 12/18 9:00 「目標の期限まで、あと7日です（12/25）」, 12/24 9:00 「目標の期限は、あしたです（12/25）」", { id, a7, a1, n: alarms.length });
  ok(!q.errs.length && !q.real.length, "2. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  // 3. not allowed: why still said alone (通知が許可されていません。…), without the words
  const r = await device(b, "denied");
  await r.click("#goalAdd"); await wait(r, 800);
  s = await sheet(r);
  ok(!s.said && s.foot.shown && /^通知が許可されていません。/.test(s.foot.text) && !GONE.test(s.foot.text), "3. denied: 「通知が許可されていません。…」 alone, none of the words", s);
  ok(!r.errs.length && !r.real.length, "3. no page errors, the real notification server never asked", { errs: r.errs, real: r.real });

  // 4. 320 wide and dark, not getting them yet: the same, no sideways scroll
  const w = await device(b, "off", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await w.click("#goalAdd"); await wait(w, 800);
  s = await sheet(w);
  ok(!s.said && !s.foot.shown && !s.after.length && s.split === "2回" && (await side(w)) <= 0, "4. 320 wide, dark: none of it, no room left, no sideways scroll", { s, side: await side(w) });
  ok(!w.errs.length && !w.real.length, "4. no page errors, the real notification server never asked", { errs: w.errs, real: w.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
