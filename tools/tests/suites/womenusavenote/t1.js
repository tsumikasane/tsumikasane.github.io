// 運動のメニュー's edit (the user's call, 2026-12-22, IMG_1603, tools/REMOVED.md): the words at its foot, 「変えたところは、すぐに
// 保存されます。回数は「10回」「30秒」のように書くと、押したときに下の欄に入ります。」, taken out, the words only. はじめのメニューに戻す is the
// last thing in the sheet, whole on the screen at its end. Kept: a change is saved at once, and what was written as a move's
// 回数 (12回, 40秒) is in the form's field when the move is pressed in the menu. And (IMG_1604, the same day) はじめのメニューに戻す
// a light green capsule as wide as its words, as 種目を追加 above it and in line with it; pressed, it asks first as before:
// やめる keeps the menu, はじめに戻す drops what was changed. Nothing out sideways; no errors; the real notification server never
// asked. (The menu here is made up; the app's own is never read out)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const MON = "2026-12-14", REST = { theme: "", km: 0, run: "", moves: [] };
const MENU = { id: "woMenu", updatedAt: Date.parse("2026-12-01T09:00:00+09:00"), notes: [],
  days: [REST, { theme: "", km: 3, run: "", moves: [["脚", "例の種目A", 2, "15回"], ["腹筋", "例の種目B", 3, "20回"]] }, REST, REST, REST, REST, REST] };
const WORDS = /すぐに保存されます|のように書くと|下の欄に入ります/;
const menuNow = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "woMenu")?.days[1] || null, P);
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${MON}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [MENU], weights: [], workouts: [] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await wait(p, 1200);
  await p.click("#woMenu .wo-edit"); await wait(p, 900);
  return p;
}
async function run(b, tag, o) {
  const p = await device(b, o);
  // 1. the sheet to its end
  const s = await p.evaluate(async () => {
    const g = document.getElementById("woMenuGroup"), sc = [...document.querySelectorAll("dialog[open], dialog[open] *")].find((x) => x.contains(g) && x.scrollHeight > x.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(x).overflowY));
    if (sc) sc.scrollTop = 1e6;
    await new Promise((f) => setTimeout(f, 200));
    const r = document.getElementById("woMenuReset").getBoundingClientRect(), last = [...g.children].filter((x) => x.getClientRects().length).pop();
    return { text: g.innerText, last: !!last.querySelector("#woMenuReset"), top: r.top, bottom: r.bottom, H: innerHeight, side: document.documentElement.scrollWidth - innerWidth, foot: g.querySelectorAll(".group-foot").length };
  });
  ok(!WORDS.test(s.text) && s.foot === 0, `${tag} 1. the words gone from the sheet`, s.text.slice(-120));
  ok(s.last && s.top > 0 && s.bottom <= s.H && s.side <= 0, `${tag} 1. はじめのメニューに戻す the last, whole on the screen at the end`, s);
  const look = await p.evaluate(() => { const q = (id) => { const x = document.getElementById(id), b = x.getBoundingClientRect(), c = getComputedStyle(x); return { l: Math.round(b.left), w: Math.round(b.width), h: Math.round(b.height), s: [c.color, c.backgroundColor, c.fontSize, c.borderTopLeftRadius].join() }; };
    const x = document.getElementById("woMenuReset"), c = x.closest(".card").getBoundingClientRect(), b = x.getBoundingClientRect();
    return { reset: q("woMenuReset"), add: q("woMoveAdd"), over: Math.round(b.top - c.top), under: Math.round(c.bottom - b.bottom), card: Math.round(c.width), lines: x.getClientRects().length }; });
  ok(look.reset.s === look.add.s && look.reset.l === look.add.l && look.reset.h === look.add.h && look.reset.w < look.card - 60, `${tag} 1. a light green capsule as 種目を追加, in line with it`, look);
  ok(look.over === look.under && look.over >= 8, `${tag} 1. in the middle of its card`, look);
  // 2. a change is saved at once
  await p.fill("#woEdKm", "5"); await wait(p, 500);
  const reps = await p.evaluate(() => { const xs = [...document.querySelectorAll("#woEditDay input")].filter((x) => /^(15回|20回)$/.test(x.value)); return xs.map((x, i) => (x.id = "tstReps" + i)).length; });
  ok(reps === 2, `${tag} 2. the two moves' 回数 there`, reps);
  await p.fill("#tstReps0", "12回"); await wait(p, 300); await p.evaluate(() => document.getElementById("tstReps1") || [...document.querySelectorAll("#woEditDay input")].filter((x) => x.value === "20回").forEach((x) => { x.id = "tstReps1"; }));
  await p.fill("#tstReps1", "40秒"); await p.keyboard.press("Tab"); await wait(p, 500);
  const m = await menuNow(p);
  ok(!!m && m.km === 5 && m.moves[0][3] === "12回" && m.moves[1][3] === "40秒", `${tag} 2. a change saved at once, the sheet still open`, m);
  // 3. pressed in the menu: in the form
  await p.keyboard.press("Escape"); await wait(p, 900);
  for (const [name, n] of [["例の種目A", "12"], ["例の種目B", "40"]]) {
    const hit = await p.evaluate((name) => { const x = [...document.querySelectorAll("#woMenu button")].find((q) => q.textContent.includes(name)); x?.click(); return !!x; }, name);
    await wait(p, 600);
    const f = await p.evaluate(() => [...document.querySelectorAll("#workoutForm input, #workoutForm select")].filter((x) => x.value).map((x) => x.value));
    ok(hit && f.includes(n) && f.some((v) => v.includes(name)), `${tag} 3. ${name} pressed in the menu: its ${n} in the form`, [hit, f]);
  }
  // 4. はじめのメニューに戻す: asked first
  const press = async (words) => { await p.evaluate((words) => [...document.querySelectorAll("dialog[open] button, .ask button, [role=dialog] button")].find((x) => x.getClientRects().length && x.textContent.trim() === words)?.click(), words); await wait(p, 600); };
  await p.click("#woMenu .wo-edit"); await wait(p, 900);
  await p.click("#woMenuReset"); await wait(p, 500);
  ok(await p.evaluate(() => document.body.innerText.includes("はじめのメニューに戻しますか？")) && !!(await menuNow(p)), `${tag} 4. pressed: asked first`);
  await press("やめる");
  ok((await menuNow(p))?.km === 5, `${tag} 4. やめる: the menu as it was`);
  await p.click("#woMenuReset"); await wait(p, 500); await press("はじめに戻す");
  ok((await menuNow(p)) === null, `${tag} 4. はじめに戻す: what was changed is gone`);
  ok(!p.errs.length && !p.real.length, `${tag} no errors, the real server never asked`, [p.errs, p.real]);
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await Promise.all([run(b, "393", {}), run(b, "320, dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" })]);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
