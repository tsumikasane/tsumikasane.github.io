// ToDo (the user's call, 2026-12-11: 「「期限なしにする」を薄緑色のボタン形式に修正して」): 期限なしにする under 期限 of a new
// ToDo and of a ToDo's sheet a light green capsule, as the other light green buttons (案B), on a line of its own under
// きょう・あした (a green text link before); pressed, the 期限 emptied and it gone, as before. 320 wide and dark: the same,
// no sideways scroll. The ToDos kept; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-11", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({ todos: [
  { id: "a", text: "例のメモ", done: false, due: DAY, createdAt: T0 },
  { id: "b", text: "例の目標", done: false, due: "2026-12-15", createdAt: T0 + 1 },
] });
// 期限なしにする by the date given: shown, its look against a light green button of the app's own, and where it sits
const look = (p, sel) => p.evaluate((sel) => {
  const due = document.querySelector(sel), f = due?.closest(".ffield"), b = [...(f?.querySelectorAll("button") || [])].find((x) => x.textContent.trim() === "期限なしにする");
  if (!b) return { none: true };
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "例"; document.body.append(ref);
  const cs = getComputedStyle(b), rs = getComputedStyle(ref), r = b.getBoundingClientRect(), q = f.querySelector(".quick-days")?.getBoundingClientRect();
  const out = { due: due.value, shown: !b.hidden && cs.display !== "none", tint: b.classList.contains("btn") && b.classList.contains("tint") && !b.classList.contains("link-btn"),
    bg: cs.backgroundColor, refBg: rs.backgroundColor, ink: cs.color, refInk: rs.color, h: Math.round(r.height), radius: parseFloat(cs.borderTopLeftRadius),
    underDays: !!q && r.top >= q.bottom, left: !!q && Math.abs(r.left - q.left) <= 1, oneLine: r.height < 50, w: Math.round(r.width), fw: Math.round(f.getBoundingClientRect().width),
    side: document.documentElement.scrollWidth - innerWidth };
  ref.remove();
  return out;
}, sel);
const good = (s) => !s.none && s.shown && s.tint && s.bg === s.refBg && s.ink === s.refInk && s.bg !== "rgba(0, 0, 0, 0)" && s.h >= 40 && s.radius >= s.h / 2 - 1 && s.underDays && s.left && s.oneLine && s.w < s.fw && s.side <= 0;
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 800);
  return p;
}
const quick = async (p, scope, w) => { await p.locator(`${scope} button`, { hasText: w }).first().click(); await wait(p, 500); };
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await device(b); all.push(p);

  // 1. a new ToDo: no 期限, no button; あした pressed: a light green capsule under きょう・あした
  await p.click("#td23Fab:visible, #todoAdd:visible"); await wait(p, 800);
  let s = await look(p, "#todoDue");
  ok(s.due === "" && !s.shown, "1. a new ToDo with no 期限: 期限なしにする not shown", s);
  await quick(p, "#todoQuick", "あした");
  s = await look(p, "#todoDue");
  ok(s.due === "2026-12-12" && good(s), "1. あした: 期限なしにする a light green capsule as the others, on a line of its own under きょう・あした", s);
  // 2. pressed: the 期限 emptied and it gone, as before
  await p.click("#todoDueClear"); await wait(p, 500);
  s = await look(p, "#todoDue");
  ok(s.due === "" && !s.shown, "2. pressed: the 期限 emptied, the button gone", s);
  await shut(p);

  // 3. a ToDo's sheet: the same; pressed, its 期限 emptied in the form
  await p.click('#todoList [data-edit="b"]'); await wait(p, 800);
  s = await look(p, "#recForm input[type=date]");
  ok(s.due === "2026-12-15" && good(s), "3. a ToDo's sheet: 期限なしにする the same light green capsule", s);
  await p.locator("#recForm button", { hasText: "期限なしにする" }).first().click(); await wait(p, 500);
  s = await look(p, "#recForm input[type=date]");
  ok(s.due === "" && !s.shown, "3. pressed: its 期限 emptied, the button gone", s);
  await shut(p);
  ok(JSON.stringify((await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "todos") || "[]"), P)).map((t) => [t.id, t.due])) === JSON.stringify([["a", DAY], ["b", "2026-12-15"]]), "3. the ToDos kept (nothing saved)");

  // 4. 320 wide and dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(q);
  await q.click("#td23Fab:visible, #todoAdd:visible"); await wait(q, 800);
  await quick(q, "#todoQuick", "あした");
  s = await look(q, "#todoDue");
  ok(good(s), "4. 320 wide and dark: the same light green capsule, no sideways scroll", s);
  await shut(q);
  await q.click('#todoList [data-edit="a"]'); await wait(q, 800);
  s = await look(q, "#recForm input[type=date]");
  ok(s.due === DAY && good(s), "4. a ToDo's sheet, 320 wide and dark: the same", s);
  await shut(q);

  for (const x of all) {
    ok(!x.errs.length, "no page errors", x.errs);
    ok(!x.real.length, "the real notification server never asked", x.real);
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
