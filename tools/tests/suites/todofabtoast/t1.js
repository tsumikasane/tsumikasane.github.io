// ToDo (the user's call, 2026-12-21, IMG_1495): the black message at the foot (「…を追加しました」) put the ＋ at the foot's right
// away while it showed. Now: a ToDo added with the ＋ at the foot, the message showing, the ＋ is still there, where it was,
// and it works (新しいToDo opens again); the message shows just above it, not over it, in the middle as before, in sight.
// The ＋'s switch off: the message where it always was (over the bar at the foot). 320 wide, dark: the same, nothing out
// sideways. The values are made up (例のToDo…). No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const shot = (p, name) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const today = "2026-12-21", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const wait = (p, ms) => p.waitForTimeout(ms);
const base = { createdAt: T("2026-12-01", "09:00"), updatedAt: T("2026-12-01", "09:00") };
const todos = Array.from({ length: 12 }, (_, i) => ({ id: "t" + i, text: "例のToDo " + (i + 1), ...base }));
async function guard(p) {
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
}
async function device(b, extra = {}, opts = {}) {
  const p = await phone(b, at("11:30", today), { deviceScaleFactor: 1, ...opts });
  await guard(p);
  await seed(p, { todos, ...extra }, "todo"); await wait(p, 1200);
  return p;
}
// the ＋ at the foot, the message, the bar at the foot
const look = (p) => p.evaluate(() => {
  const R = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; };
  const fab = document.getElementById("td23Fab"), st = document.getElementById("status");
  const bar = [...document.querySelectorAll(".pagebar")].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden");
  return { fab: !!fab && !fab.hidden && fab.getClientRects().length > 0 && getComputedStyle(fab).visibility !== "hidden", fr: R(fab),
    msg: !!st && st.classList.contains("show"), text: st?.textContent || "", sr: R(st), bar: R(bar), w: innerWidth, h: innerHeight,
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const sheetOpen = (p) => p.evaluate(() => !!document.querySelector("dialog[open]") && !!document.getElementById("todoText")?.getClientRects().length);
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
async function addWith(p, sel, name) {
  await p.click(sel); await wait(p, 700);
  await p.fill("#todoText", name); await p.dispatchEvent("#todoText", "input");
  await p.click("#todoSave"); await wait(p, 800);
  await p.click("#sheetCancel"); await wait(p, 500); // (the sheet stays for one more, as before: put away; the message comes out on the page)
}
const apart = (a, b) => !a || !b || a.b <= b.t || b.b <= a.t || a.r <= b.l || b.r <= a.l;
async function check(p, m, name) {
  const l0 = await look(p);
  ok(l0.fab && !l0.msg, `${m}: the ＋ at the foot, no message yet`, l0);
  await addWith(p, "#td23Fab", name);
  const l = await look(p);
  ok(l.msg && l.text.includes(name) && l.text.includes("追加しました"), `${m}: 「${name}」を追加しました showing`, { msg: l.msg, text: l.text });
  ok(l.fab, `${m}: the ＋ at the foot still there while the message shows`, l);
  ok(l.fab && Math.abs(l.fr.b - l0.fr.b) <= 1 && Math.abs(l.fr.r - l0.fr.r) <= 1, `${m}: the ＋ where it was`, { before: l0.fr, now: l.fr });
  ok(l.fab && l.sr && apart(l.sr, l.fr) && l.sr.b <= l.fr.t - 4, `${m}: the message just above the ＋, not over it`, { fab: l.fr, msg: l.sr });
  ok(l.sr && Math.abs((l.sr.l + l.sr.r) / 2 - l.w / 2) <= 2 && l.sr.l >= 8 && l.sr.r <= l.w - 8 && l.sr.t >= 0, `${m}: the message in the middle, in sight`, l.sr);
  ok(l.side <= 0, `${m}: nothing out sideways`, l.side);
  await shot(p, `todofabtoast-${m.replace(/\W+/g, "-")}`);
  // the ＋ pressed while the message shows: 新しいToDo opens
  await p.click("#td23Fab"); await wait(p, 700);
  ok(await sheetOpen(p), `${m}: the ＋ pressed with the message out: 新しいToDo open`);
  await p.click("#sheetCancel"); await wait(p, 700);
}

(async () => {
  const b = await chromium.launch();
  // 1. a phone, the ＋ at the foot on (as at first)
  let p = await device(b);
  await check(p, "1. phone", "例のToDoA");
  clean(p, "1");
  await p.context().close();

  // 2. the ＋ at the foot switched off (ToDo's settings): the message where it always was, over the bar at the foot
  p = await device(b, { td23Fab: false });
  await p.click("#todoAdd"); await wait(p, 700);
  await p.fill("#todoText", "例のToDoB"); await p.dispatchEvent("#todoText", "input");
  await p.click("#todoSave"); await wait(p, 800);
  await p.click("#sheetCancel"); await wait(p, 500);
  const l2 = await look(p);
  ok(!l2.fab && l2.msg && l2.text.includes("例のToDoB"), "2. its switch off: no ＋ at the foot, 「例のToDoB」を追加しました showing", l2);
  ok(l2.sr && l2.bar && Math.abs(l2.sr.b - (l2.bar.t - 12)) <= 3, "2. its switch off: the message where it always was, just over the bar at the foot", { msg: l2.sr, bar: l2.bar });
  clean(p, "2");
  await p.context().close();

  // 3. 320 wide, dark
  p = await device(b, {}, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await check(p, "3. 320 dark", "例のToDoC とても長い名前のToDoで二行になるくらい");
  clean(p, "3");
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
