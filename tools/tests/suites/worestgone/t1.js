// 運動 (the user's call, 2026-12-04, asked twice: 「運動ページの設定の「休憩タイマー 休憩の時間 60秒 90秒 2分 3分 メニューの「＋1」を
// 押すと、この時間を数えます。終わると音と振動で知らせます（iPhoneは音だけで、マナーモードでは鳴りません）。」機能を削除して」,
// tools/REMOVED.md): 運動's gear has no 休憩タイマー, nor 休憩の時間 and its 60秒・90秒・2分・3分, nor its words; its other parts
// as they were. The menu's ＋1 puts in a set as before, and then nothing is counted: no bar, nothing said 3 minutes and more
// after, no beep nor buzz; its names say no 休憩 (its tip taken out at the user's call, 2026-12-10). The time picked before (settings woRest) kept as it was. Its sound
// stays the focus timer's: made ready as it starts, a beep and a buzz as 集中 ends and as 休憩 ends, its bar where it was and not
// moved by ＋1. No errors; the real notification server never asked. (On r19's hook build at 8768, for __focusStart)
process.env.URL0 = process.env.URL0 || "http://localhost:8768/";
const { chromium } = require("playwright");
const { URL0, P, at } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const today = "2026-12-04"; // (金曜: ヒップアダクション・チェストプレス・アブドミナルクランチ)
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const REST = { id: "woRest", sec: 60, updatedAt: T("2026-11-20", 9) }, GOAL = { id: "runGoal", km: 50, updatedAt: T("2026-11-20", 9) };
const LAST = { id: "w1", date: "2026-11-27", type: "筋トレ", exercise: "チェストプレス", kg: 30, reps: 20, sets: 3, createdAt: T("2026-11-27", 8) };
const DATA = { settings: [REST, GOAL], workouts: [LAST], weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }] };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const said = (p) => p.evaluate(() => ["status", "sheetStatus"].map((id) => document.getElementById(id)?.textContent || "").join(" | "));
const timers = (p) => p.evaluate(() => [...document.querySelectorAll('[role="timer"]:not(#h3Left)')].filter((x) => !x.hidden).map((x) => x.id));
const mine = (p) => ls(p, "workouts").then((ws) => ws.filter((x) => x.exercise === "チェストプレス" && x.date === today));
// the device's sound and buzz, a stand-in that counts: each sound made ready, each tone's pitch as it starts, each buzz
function fakeSound() {
  window.__snd = { made: 0, tones: [], buzz: [] };
  class Ctx {
    constructor() { window.__snd.made++; this.currentTime = 0; this.destination = {}; this.state = "running"; }
    resume() { return Promise.resolve(); }
    createOscillator() { const o = { frequency: { value: 0 }, connect() {}, start() { window.__snd.tones.push(o.frequency.value); }, stop() {} }; return o; }
    createGain() { return { gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} }; }
  }
  window.AudioContext = Ctx; window.webkitAudioContext = Ctx;
  Object.defineProperty(navigator, "vibrate", { configurable: true, value: (x) => { window.__snd.buzz.push(x); return true; } });
}
const snd = (p) => p.evaluate(() => JSON.parse(JSON.stringify(window.__snd)));
const LONG = J([200, 100, 200]); // (the buzz at a timer's end)
const tones = (a, b) => b.tones.slice(a.tones.length), buzz = (a, b) => b.buzz.slice(a.buzz.length).map((x) => J(x));
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, timezoneId: "Asia/Tokyo", locale: "ja-JP", deviceScaleFactor: 1 });
  await c.clock.install({ time: at("18:00", today) });
  await c.addInitScript(fakeSound);
  await c.addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  const real = [];
  await c.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await c.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { real.push(r.request().url()); return r.abort(); });
  const p = await c.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  await p.goto(URL0);
  await p.evaluate(({ P, DATA }) => { localStorage.clear(); for (const [k, v] of Object.entries(DATA)) localStorage.setItem(P + k, JSON.stringify(v)); localStorage.setItem(P + "dietPart", "workout"); }, { P, DATA });
  await p.goto(URL0 + "#diet"); await p.reload(); await p.clock.runFor(1500);
  ok(await p.isVisible("#part-workout"), "運動 shows");

  // 1. the gear (運動の設定): no 休憩タイマー, nor its time and words; its other parts as they were
  await p.click("#wtSettings"); await p.clock.runFor(800);
  const g = await p.evaluate(() => {
    const v = document.getElementById("woSetGroup");
    return { shown: !!v && !v.hidden, heads: [...(v?.querySelectorAll(".group-head") || [])].map((h) => h.textContent.trim()), text: (v?.textContent || "").replace(/\s+/g, " "),
      ids: ["restSec", "restForm"].filter((id) => document.getElementById(id)), opts: [...(v?.querySelectorAll("select option") || [])].map((o) => o.textContent.trim()) };
  });
  ok(g.shown && J(g.heads) === J(["始める日", "月の距離目標", "歩数", "ヘルスケアから自動で入れる（iPhone）", "週の目標", "運動のお知らせ"]), "1. the gear: its parts, 休憩タイマー not among them", g.heads);
  const gone = ["休憩タイマー", "休憩の時間", "メニューの「＋1」を押すと", "この時間を数えます", "音と振動で知らせます", "iPhoneは音だけで", "マナーモード"];
  ok(!g.ids.length && !gone.some((x) => g.text.includes(x)) && !g.opts.some((o) => /^(60秒|90秒|2分|3分)$/.test(o)), "1. no 休憩の時間, its 60秒・90秒・2分・3分, nor its words",
    { ids: g.ids, words: gone.filter((x) => g.text.includes(x)), opts: g.opts });
  ok((await p.inputValue("#runGoal")) === "50", "1. 月の距離目標 as kept (50 km)");
  await p.click("#sheetDone"); await p.clock.runFor(800);

  // 2. the menu: ＋1's names say no 休憩 (its tip under the rows taken out at the user's call, 2026-12-10: none)
  const m = await p.evaluate(() => ({ tip: document.querySelector("#woMenu .wo-menu-tip")?.textContent.trim(), names: [...document.querySelectorAll("#woMenu .wo-plus1")].map((x) => x.getAttribute("aria-label")) }));
  ok(m.tip == null, "2. the menu's tip: none (its words taken out, 2026-12-10)", m.tip);
  ok(m.names.length === 3 && m.names.every((n) => /^.+を1セット記録する（いま \d+ \/ \d+ セット）$/.test(n)), "2. ＋1's names: no 休憩", m.names);

  // 3. ＋1 (チェストプレス): a set put in (its last, 30 kg × 20), and nothing counted after it: no bar, nothing said 3 minutes
  // and more after (the longest it had, past the 60 秒 picked), no beep nor buzz, the sound not even made ready
  const bars = await p.evaluate(() => [...document.querySelectorAll(".rest-bar")].map((x) => x.id));
  ok(J(bars) === J(["focusBar"]) && !(await p.$("#restBar, #restLeft, #restMore, #restStop")), "3. no rest's bar (the focus timer's alone)", bars);
  const s0 = await snd(p);
  await p.click('#woMenu li:has-text("チェストプレス") .wo-plus1'); await p.clock.runFor(800);
  let w = await mine(p);
  ok(w.length === 1 && w[0].kg === 30 && w[0].reps === 20 && w[0].sets === 1 && w[0].live === true, "3. ＋1: one set, 30 kg × 20 (its last)", w);
  ok((await said(p)).includes("チェストプレス 1セット目を記録"), "3. said: 1セット目を記録", await said(p));
  ok(!(await timers(p)).length, "3. nothing counting", await timers(p));
  await p.clock.runFor(200e3);
  const s1 = await snd(p);
  ok(!(await timers(p)).length && !(await said(p)).includes("休憩おわり"), "3. 3分 and more after: nothing counted, nothing said", await said(p));
  ok(s1.made === s0.made && !tones(s0, s1).length && !buzz(s0, s1).includes(LONG), "3. no beep, no buzz (the sound not made ready)", { s0, s1 });
  await p.click('#woMenu li:has-text("チェストプレス") .wo-plus1'); await p.clock.runFor(800);
  w = await mine(p);
  ok(w.length === 1 && w[0].sets === 2 && (await said(p)).includes("チェストプレス 2セット目を記録") && !(await timers(p)).length, "3. the second: on the same entry, nothing counted", w);

  // 4. kept as they were: the time picked before (woRest, 60 秒), 月の距離目標, the last チェストプレス
  const st = await ls(p, "settings");
  ok(J(st.find((x) => x.id === "woRest")) === J(REST) && J(st.find((x) => x.id === "runGoal")) === J(GOAL), "4. the time picked before (woRest) and 月の距離目標 kept as they were", st.filter((x) => /woRest|runGoal/.test(x.id)));
  ok(J((await ls(p, "workouts")).find((x) => x.id === "w1")) === J(LAST), "4. the last チェストプレス kept as it was");

  // 5. the sound stays the focus timer's: made ready as it starts; its bar where it was, not moved by ＋1; a beep (880, twice)
  // and a buzz as 集中 ends and as 休憩 ends
  const pos = () => p.evaluate(() => {
    const x = document.getElementById("focusBar");
    return { shown: !x.hidden, bottom: x.style.bottom, want: `${(parseFloat(getComputedStyle(document.getElementById("status")).bottom) || 90) + 76}px`, text: x.textContent.replace(/\s+/g, " ").trim() };
  });
  const f0 = await snd(p);
  await p.evaluate(() => window.__focusStart(null, null, null)); await p.clock.runFor(800);
  const a = await pos(), f1 = await snd(p);
  ok(a.shown && /^集中\s*25:00/.test(a.text) && a.bottom === a.want, "5. the focus timer: its bar, where it was", a);
  ok(f1.made === f0.made + 1, "5. its sound made ready as it starts", { f0, f1 });
  await p.click('#woMenu li:has-text("チェストプレス") .wo-plus1'); await p.clock.runFor(800);
  const a2 = await pos();
  ok(a2.shown && a2.bottom === a.bottom && !(await p.$("#restBar")) && J(await timers(p)) === J(["focusBar"]), "5. ＋1 while it counts: its bar not moved, no other", { a, a2 });
  await p.clock.runFor(25 * 60e3);
  const f2 = await snd(p);
  ok(J(tones(f1, f2)) === J([880, 880]) && buzz(f1, f2).includes(LONG) && (await said(p)).includes("25分の集中、おつかれさまでした。5分休憩しましょう"), "5. 集中 over: a beep and a buzz, and said",
    { tones: tones(f1, f2), buzz: buzz(f1, f2), said: await said(p) });
  await p.clock.runFor(5 * 60e3);
  const f3 = await snd(p);
  ok(J(tones(f2, f3)) === J([880, 880]) && buzz(f2, f3).includes(LONG) && (await said(p)).includes("休憩おわり。次の集中をはじめましょう") && await p.isHidden("#focusBar"), "5. 休憩 over: a beep and a buzz, and said",
    { tones: tones(f2, f3), buzz: buzz(f2, f3), said: await said(p) });

  // 6. no errors; the real notification server never asked
  ok(!errs.length && !real.length, "6. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
