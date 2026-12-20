// ToDo (the user's call, 2026-12-20: 「右上にある＋ボタンを削除して」, IMG_1477): the ＋ at the top right of ToDo, in the page's
// head and in the top bar as the page is scrolled down. Taken out wherever the ＋ at the foot's right is out (a phone, that
// ＋'s switch on, as it is at first): no ＋ at the top right, scrolled or not; the ＋ at the foot opens 新しいToDo and one is
// added with it; the key N opens it as well. Where the ＋ at the foot isn't (its switch off, or a computer), the ＋ at the
// top right is as it was, the one way to a new ToDo. 320 wide, dark: the same, nothing out sideways. The values are made
// up (例のToDoA/B, 英語, 数学). No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const shot = (p, name, clip) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png`, clip }).catch(() => {}) : null; // (pictures outside the repo alone)
const today = "2026-12-20", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const wait = (p, ms) => p.waitForTimeout(ms);
const base = { createdAt: T("2026-12-01", "09:00"), updatedAt: T("2026-12-01", "09:00") };
// enough to scroll the page down
const todos = Array.from({ length: 24 }, (_, i) => ({ id: "t" + i, text: ["英語", "数学", "例のToDoB"][i % 3] + " " + (i + 1), ...base }));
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
async function computer(b) {
  const c = await b.newContext({ viewport: { width: 1200, height: 900 }, timezoneId: "Asia/Tokyo", locale: "ja-JP" });
  await c.clock.setFixedTime(at("11:30", today));
  const p = await c.newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message));
  await guard(p);
  await seed(p, { todos }, "todo"); await wait(p, 1200);
  return p;
}
// the ＋ at the top right (the page's head, the top bar), the ＋ at the foot, and what is at the head's right
const look = (p) => p.evaluate(() => {
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden" && Number(getComputedStyle(e).opacity) > 0;
  const fab = document.getElementById("td23Fab"), r = fab && fab.getBoundingClientRect();
  const row = document.querySelector("#sec-todo .title-row");
  return { add: vis(document.getElementById("todoAdd")), nav: vis(document.getElementById("navAdd")), fab: vis(fab) && !fab.hidden,
    fabIn: !!r && r.right <= innerWidth && r.bottom <= innerHeight && r.left >= innerWidth / 2,
    headBtns: row ? [...row.querySelectorAll("button")].filter(vis).length : -1, scrolled: document.querySelector(".navbar")?.classList.contains("scrolled") };
});
const sheetOpen = (p) => p.evaluate(() => !!document.querySelector("dialog[open]") && !!document.getElementById("todoText")?.getClientRects().length);
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const scrollDown = async (p) => { await p.evaluate(() => scrollTo(0, 900)); await wait(p, 600); };
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
async function addWith(p, sel, name, m) {
  await p.click(sel); await wait(p, 700);
  ok(await sheetOpen(p), `${m}: 新しいToDo open`);
  await p.fill("#todoText", name); await p.dispatchEvent("#todoText", "input");
  await p.click("#todoSave"); await wait(p, 800);
  await p.click("#sheetCancel"); await wait(p, 700); // (the sheet stays for one more, as before: put away)
  const kept = await p.evaluate(({ n, P }) => (JSON.parse(localStorage.getItem(P + "todos") || "[]")).some((t) => t.text === n), { n: name, P: "tsumikasane:" });
  const has = await p.evaluate((n) => [...document.querySelectorAll("#todoList > li")].some((li) => li.innerText.includes(n)), name);
  ok(!(await sheetOpen(p)) && kept && has, `${m}: 「${name}」 added, in the list`, { kept, has });
}

(async () => {
  const b = await chromium.launch();
  // 1. a phone, the ＋ at the foot on (as at first): no ＋ at the top right
  let p = await device(b);
  let l = await look(p);
  ok(!l.add && l.headBtns === 0, "1. phone: no ＋ at the top right of the page's head", l);
  ok(l.fab && l.fabIn, "1. phone: the ＋ at the foot's right, in sight", l);
  await shot(p, "todonoaddtop-phone", { x: 0, y: 0, width: 393, height: 260 });
  await scrollDown(p);
  l = await look(p);
  ok(l.scrolled && !l.nav && !l.add, "1. scrolled down: no ＋ in the top bar either", l);
  await shot(p, "todonoaddtop-phone-scrolled", { x: 0, y: 0, width: 393, height: 160 });
  await p.evaluate(() => scrollTo(0, 0)); await wait(p, 500);
  // 2. the ＋ at the foot opens 新しいToDo; one added with it
  await addWith(p, "#td23Fab", "例のToDoA", "2. the ＋ at the foot");
  await p.waitForSelector("#td23Fab", { state: "visible", timeout: 10000 }).catch(() => {}); // (out of the way while 「…を追加しました」 shows, as before)
  l = await look(p);
  ok(!l.add && l.fab, "2. after: still no ＋ at the top right, the ＋ at the foot back", l);
  // 3. the key N (a keyboard on the phone) opens it all the same
  await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press("n"); await wait(p, 700);
  ok(await sheetOpen(p), "3. key N: 新しいToDo open");
  await p.keyboard.press("Escape"); await wait(p, 600);
  clean(p, "1–3");
  await p.context().close();

  // 4. the ＋ at the foot switched off (ToDo's settings): the ＋ at the top right as it was, and a ToDo added with it
  p = await device(b, { td23Fab: false });
  l = await look(p);
  ok(l.add && !l.fab && l.headBtns === 1, "4. its switch off: the ＋ at the top right as it was, none at the foot", l);
  await addWith(p, "#todoAdd", "例のToDoB 99", "4. the ＋ at the top right");
  await scrollDown(p);
  l = await look(p);
  ok(l.scrolled && l.nav, "4. scrolled down: the ＋ in the top bar as it was", l);
  clean(p, "4");
  await p.context().close();

  // 5. a computer (no ＋ at the foot): the ＋ at the top right as it was; the key N
  p = await computer(b);
  l = await look(p);
  ok(l.add && !l.fab, "5. computer: the ＋ at the top right as it was", l);
  await addWith(p, "#todoAdd", "例のToDoA", "5. the ＋ at the top right");
  await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press("n"); await wait(p, 700);
  ok(await sheetOpen(p), "5. key N: 新しいToDo open");
  await p.keyboard.press("Escape"); await wait(p, 600);
  clean(p, "5");
  await p.context().close();

  // 6. 320 wide, dark
  p = await device(b, {}, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  l = await look(p);
  ok(!l.add && l.headBtns === 0 && l.fab && l.fabIn, "6. 320 dark: no ＋ at the top right, the ＋ at the foot in sight", l);
  ok((await side(p)) <= 0, "6. nothing out sideways");
  await shot(p, "todonoaddtop-dark", { x: 0, y: 0, width: 320, height: 640 });
  await addWith(p, "#td23Fab", "例のToDoA", "6. the ＋ at the foot");
  clean(p, "6");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
