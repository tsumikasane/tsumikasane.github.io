// つみかさね's settings, 毎日の記録のお知らせ (the user's call, 2026-12-09): 「つみかさねページの設定の「決めた時刻に、毎日記録する
// もののうち、その日まだ記録していないものを1つの通知でお知らせします（「きょうは日記と食事の記録がまだです」のように）。
// お休みの日は届きません。」の文言を削除して」 (the words under 毎日記録するもの while お知らせ is off, the only place they were).
// Without them: nothing under 毎日記録するもの then, the line hidden, no room left (the list the last there); light, dark, 320
// wide; nothing out sideways. Kept: お知らせ, 時刻 and 毎日記録するもの with its switches; turned off from on, the setting
// saved off with its times and kinds as they were, no words either; on with none picked, no words either (its
// 「毎日記録するものを選んでください。」 taken out at the user's call, 2026-12-15). No errors; the real notification server never asked. The settings are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09";
const ALL = ["journal", "weight", "meal", "workout", "study", "routine", "money", "todo", "goal", "sleep"];
// (きょうやるToDo before, and 目標 after it, till 2026-12-22, the user's call)
const NAMES = "日記・からだ・食事・運動・勉強・ルーティーン・家計簿・ToDo・睡眠";
const setting = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "recRemind") || null, P);
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
// つみかさね's settings opened (its gear)
async function open(p, data) {
  await seed(p, data, "tsumi"); await wait(p, 1000);
  await p.click("#tsumiSettings"); await wait(p, 900);
}
// 毎日の記録のお知らせ as it shows: the words anywhere in the settings, the line under 毎日記録するもの (its words, shown or
// not), what follows the list, お知らせ, the times, the kinds
const look = (p) => p.evaluate(() => {
  const g = document.getElementById("tsumiGroup"), foot = document.getElementById("recRemindFoot"), list = document.getElementById("recRemindKinds");
  const text = g ? g.innerText : "";
  let next = list.nextElementSibling;
  while (next && !next.getClientRects().length) next = next.nextElementSibling;
  const times = [...document.querySelectorAll("#recRemindTimes input[type=time]")];
  return {
    shown: !!g && !!g.getClientRects().length,
    words: text.includes("その日まだ記録していないものを1つの通知でお知らせします") || text.includes("お休みの日は届きません") || text.includes("きょうは日記と食事の記録がまだです"),
    foot: foot.textContent, footShown: !!foot.getClientRects().length, pick: text.includes("選んでください"),
    after: next ? next.id || next.tagName : null,
    on: document.getElementById("recRemindOn").checked,
    times: times.map((x) => x.value), timesOff: times.every((x) => x.disabled),
    names: [...document.querySelectorAll("#recRemindKinds label")].map((x) => x.textContent).join("・"),
    kinds: [...document.querySelectorAll("#recRemindKinds input")].filter((x) => x.checked).map((x) => x.id.replace("recKind_", "")),
    wide: document.documentElement.scrollWidth > innerWidth,
  };
});
// off: no words, the line hidden and empty, nothing after the list but the next heading (if any); the rest there
const offOk = (s) => s.shown && !s.words && s.foot === "" && !s.footShown && (s.after === null || s.after === "H3") && !s.on
  && s.times.length >= 1 && s.timesOff && s.names === NAMES && !s.wide;
(async () => {
  const b = await chromium.launch();
  // ---- 1. light, nothing set (お知らせ off)
  let p = await device(b);
  await open(p, {});
  let s = await look(p);
  ok(offOk(s) && JSON.stringify(s.times) === '["21:00"]', "1. light, お知らせ off: no words under 毎日記録するもの, the line hidden; お知らせ, 時刻 and 毎日記録するもの there", s);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 2. on, then turned off: no words either; the setting off, its times and kinds as they were
  p = await device(b);
  await open(p, { settings: [{ id: "recRemind", on: true, times: ["07:30", "21:00"], kinds: ["journal", "meal"], known: ALL, updatedAt: 1 }] });
  s = await look(p);
  ok(s.on && JSON.stringify(s.times) === '["07:30","21:00"]' && !s.timesOff && s.kinds.join() === "journal,meal" && !s.words, "2. on: as set, no words on what it does", s);
  await p.click("#recRemindOn"); await wait(p, 500);
  s = await look(p);
  ok(offOk(s) && JSON.stringify(s.times) === '["07:30","21:00"]' && s.kinds.join() === "journal,meal", "2. turned off: no words, the line hidden; the times and kinds still there", s);
  const v = await setting(p);
  ok(!!v && v.on === false && JSON.stringify(v.times) === '["07:30","21:00"]' && JSON.stringify(v.kinds) === '["journal","meal"]', "2. the setting saved off, its times and kinds as they were", v);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 3. on with none picked: no words (its 「毎日記録するものを選んでください。」 taken out at the user's call, 2026-12-15)
  p = await device(b);
  await open(p, { settings: [{ id: "recRemind", on: true, times: ["21:00"], kinds: [], known: ALL, updatedAt: 1 }] });
  s = await look(p);
  ok(s.on && !s.kinds.length && s.foot === "" && !s.footShown && !s.words && !s.pick && (s.after === null || s.after === "H3") && !s.wide, "3. on, none picked: no 「毎日記録するものを選んでください。」, the line hidden, no room left", s);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 4. dark and 5. 320 wide, お知らせ off
  for (const [n, opts] of [["4. dark", { colorScheme: "dark" }], ["5. 320 wide", { viewport: { width: 320, height: 700 } }]]) {
    p = await device(b, opts);
    await open(p, {});
    s = await look(p);
    ok(offOk(s), `${n}, お知らせ off: no words, the line hidden; nothing out sideways`, s);
    ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
