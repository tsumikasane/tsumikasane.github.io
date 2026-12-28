// ToDo (the user's call, 2026-12-11: 「「予定から選ぶ リストを作る ラベルを作る サブタスクを追加 候補から選ぶ」の全てのボタンを
// 薄緑色のボタンに変更して」): in a new ToDo and in a ToDo's sheet, 予定から選ぶ, リストを作る and ラベルを作る (with none yet),
// ＋サブタスクを追加 and ≡ 候補から選ぶ light green capsules, as the other light green buttons (案B), apart from one another
// (green text links before). Each does as before: 予定から選ぶ opens the plans (one picked, 選びなおす a link as before;
// a capsule too since 2026-12-19, 「141,142もお願い」, はずす still a link),
// サブタスクを追加 adds a row, 候補から選ぶ opens the 候補. 320 wide and dark: the same, no sideways scroll (the calendar's
// ラベルを作る a link as it was: callabelup). No errors; the real notification server never asked
// (2026-12-28: 候補から選ぶ itself taken out, the user's call, IMG_2169, tools/REMOVED.md: the four others, and no 候補 button)
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-11", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({
  todos: [{ id: "a", text: "例のメモ", done: false, due: DAY, createdAt: T0 }],
  events: [{ id: "ev1", title: "例の予定", date: "2026-12-14", time: "10:00", endTime: "11:00", createdAt: T0 }],
});
const WORDS = ["予定から選ぶ", "リストを作る", "ラベルを作る", "サブタスクを追加"];
// the five in the form the boxes given (by, lists, labels, steps): each one's look against a light green button of the app's own
const look = (p, boxes) => p.evaluate(({ boxes, WORDS }) => {
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "例"; document.body.append(ref);
  const rs = getComputedStyle(ref), out = { side: document.documentElement.scrollWidth - innerWidth, btns: [] };
  WORDS.forEach((w, i) => {
    const box = document.getElementById(boxes[Math.min(i, 3)]), b = [...(box?.querySelectorAll("button") || [])].find((x) => x.textContent.trim() === w);
    if (!b) { out.btns.push({ w, none: true }); return; }
    const cs = getComputedStyle(b), r = b.getBoundingClientRect(), f = box.getBoundingClientRect();
    out.btns.push({ w, shown: !b.hidden && cs.display !== "none" && r.height > 0, tint: b.classList.contains("btn") && b.classList.contains("tint") && !b.classList.contains("link-btn"),
      same: cs.backgroundColor === rs.backgroundColor && cs.color === rs.color && cs.backgroundColor !== "rgba(0, 0, 0, 0)",
      h: Math.round(r.height), round: parseFloat(cs.borderTopLeftRadius) >= r.height / 2 - 1, inside: r.left >= f.left - 1 && r.right <= f.right + 1 && r.right <= innerWidth,
      narrow: r.width < f.width || r.width < 200, rect: [r.left, r.top, r.right, r.bottom] });
  });
  ref.remove();
  const rs2 = out.btns.filter((x) => x.rect).map((x) => x.rect);
  out.overlap = rs2.some((a, i) => rs2.some((b, j) => j > i && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]));
  return out;
}, { boxes, WORDS });
const good = (s) => s.side <= 0 && !s.overlap && s.btns.length === 4 && s.btns.every((x) => !x.none && x.shown && x.tint && x.same && x.h >= 40 && x.round && x.inside && x.narrow);
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 800);
  return p;
}
const NEW = ["todoByBox", "todoListPick", "todoLabels", "todoSteps"], SHEET = ["reByBox", "reLists", "reLabels", "reSteps"];
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await device(b); all.push(p);

  // 1. a new ToDo, no lists, labels nor steps yet: the five light green capsules
  await p.click("#td23Fab:visible, #todoAdd:visible"); await wait(p, 800);
  let s = await look(p, NEW);
  ok(good(s), "1. a new ToDo: 予定から選ぶ・リストを作る・ラベルを作る・サブタスクを追加 light green capsules, apart", s);

  // 2. each does as before
  const by = p.locator("#todoByBox button", { hasText: "予定から選ぶ" });
  await by.click(); await wait(p, 400);
  ok((await by.getAttribute("aria-expanded")) === "true" && (await p.locator("#todoByList .td5-by-opt", { hasText: "例の予定" }).count()) === 1, "2. 予定から選ぶ: the plans open");
  await p.locator("#todoByList .td5-by-opt", { hasText: "例の予定" }).click(); await wait(p, 400);
  const again = await p.evaluate(() => { const x = [...document.querySelectorAll("#todoByBox button")].find((y) => y.textContent.trim() === "選びなおす"); const off = [...document.querySelectorAll("#todoByBox button")].find((y) => y.textContent.trim() === "はずす"); return x ? { link: x.classList.contains("link-btn"), tint: x.classList.contains("btn") && x.classList.contains("tint"), offLink: !!off && off.classList.contains("link-btn") } : null; });
  ok((await p.inputValue("#todoDue")) === "2026-12-14" && !again?.link && again?.tint && again.offLink, "2. one picked: its day the 期限, 選びなおす a light green capsule now (2026-12-19), はずす a link", { due: await p.inputValue("#todoDue"), again });
  await p.locator("#todoByBox button", { hasText: "はずす" }).click(); await wait(p, 300);
  ok((await p.locator("#todoByBox button.btn.tint", { hasText: "予定から選ぶ" }).count()) === 1, "2. はずす: 予定から選ぶ light green again");
  await p.locator("#todoSteps button", { hasText: "サブタスクを追加" }).click(); await wait(p, 300);
  ok((await p.locator("#todoSteps .td-step-name").count()) === 1, "2. サブタスクを追加: a row added");
  ok(!(await p.locator("#todoSteps button", { hasText: "候補から選ぶ" }).count()) && !(await p.locator(".td8-ideas-btn, .td8-ideas").count()), "2. (taken out 2026-12-28) no 候補から選ぶ");
  s = await look(p, NEW);
  ok(s.side <= 0 && s.btns.filter((x) => /サブタスク/.test(x.w)).every((x) => x.tint && x.same), "2. with a row: still light green, no sideways scroll", s);
  await shut(p);

  // 3. a ToDo's sheet: the same five
  await p.click('#todoList [data-edit="a"]'); await wait(p, 800);
  s = await look(p, SHEET);
  ok(good(s), "3. a ToDo's sheet: the same five light green capsules", s);
  await shut(p);

  ok(p.errs.length === 0 && p.real.length === 0, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. 320 wide and dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 800 }, colorScheme: "dark" }); all.push(q);
  await q.click("#td23Fab:visible, #todoAdd:visible"); await wait(q, 800);
  s = await look(q, NEW);
  ok(good(s), "5. 320 dark, a new ToDo: the five light green capsules, no sideways scroll", s);
  await shut(q);
  await q.click('#todoList [data-edit="a"]'); await wait(q, 800);
  s = await look(q, SHEET);
  ok(good(s), "5. 320 dark, a ToDo's sheet: the same", s);
  ok(q.errs.length === 0 && q.real.length === 0, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });

  for (const x of all) await x.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
