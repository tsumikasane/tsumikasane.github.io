// ルーティーン (the user's call, 2026-12-12: 「ルーティーンのひとこと機能を削除して」): a day's ひとこと on an item, taken out
// with all it showed: the 「ひとこと」 button on a row done, the words under the row, 「ひとことを書く」 in a row's long press
// (or right-click), the box they were written in, 「最近のひとこと」 in 項目ごとの記録. No gap where the words were: a row done
// with words kept is as tall as one without. The words written before stay in the data (routineDays' notes), as items are
// checked and unchecked, and after a reload. 320 wide and dark the same; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [
  { id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-10-01") },
  { id: "r2", name: "読書", order: 1, createdAt: T("2026-10-01") },
  { id: "r3", name: "水を飲む", order: 2, createdAt: T("2026-10-01") },
];
const DAYS = [
  { id: "2026-12-01", date: "2026-12-01", done: ["r1", "r2"], at: { r1: T("2026-12-01", "07:10"), r2: T("2026-12-01", "22:00") }, notes: { r2: "p.40まで" }, updatedAt: T("2026-12-01", "22:00") },
  { id: "2026-12-02", date: "2026-12-02", done: ["r2"], at: { r2: T("2026-12-02", "22:00") }, notes: { r2: "p.60まで" }, updatedAt: T("2026-12-02", "22:00") },
  { id: today, date: today, done: ["r1", "r3"], at: { r1: T(today, "07:10"), r3: T(today, "07:20") }, notes: { r1: "肩が軽い" }, updatedAt: T(today, "07:20") },
];
const WORDS = ["肩が軽い", "p.40まで", "p.60まで"];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const notesOf = async (p) => Object.fromEntries((await ls(p, "routineDays")).map((x) => [x.id, x.notes || null]));
const kept = (n) => n[today]?.r1 === "肩が軽い" && n["2026-12-01"]?.r2 === "p.40まで" && n["2026-12-02"]?.r2 === "p.60まで";
const row = (p, id) => p.locator(`#rtList li[data-rt="${id}"]`);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}
// the page: ひとこと anywhere, the words written, the rows' heights (ストレッチ done with words, 水を飲む done without)
const look = (p, words) => p.evaluate((words) => {
  const sec = document.getElementById("sec-routine"), t = sec.innerText;
  const h = (id) => Math.round(document.querySelector(`#rtList li[data-rt="${id}"]`).getBoundingClientRect().height);
  return { hitokoto: t.includes("ひとこと"), words: words.filter((w) => t.includes(w)), el: !!sec.querySelector(".rt4-note, .rt4-note-add, .rt4-notes") || !!document.getElementById("rt4NoteAsk"),
    h1: h("r1"), h3: h("r3"), stats: document.querySelectorAll("#rtStats li.rt-stat").length,
    emptySub: [...sec.querySelectorAll("#rtList .rt-sub")].some((s) => !s.innerText.trim()), wide: document.documentElement.scrollWidth > innerWidth };
}, words);
const clean = (l) => !l.hitokoto && !l.words.length && !l.el && Math.abs(l.h1 - l.h3) <= 1 && !l.emptySub && l.stats === 3;
const menu = (p) => p.evaluate(() => [...document.querySelectorAll("#rt6MenuGroup .ask-btn")].map((b) => b.textContent).join(","));

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. the day's list: ストレッチ done with words kept: no 「ひとこと」 button, no words under it; none on the page
  const l1 = await look(p, WORDS);
  ok(!l1.hitokoto && !l1.words.length && !l1.el, "1. no ひとこと: no button, no words under a row, no 最近のひとこと in 項目ごとの記録", l1);
  // 2. no gap: ストレッチ (words kept) as tall as 水を飲む (none); no empty line
  ok(Math.abs(l1.h1 - l1.h3) <= 1 && !l1.emptySub, "2. no gap: the row with words kept as tall as one without", l1);
  // 3. the row's long press (right-click): no ひとことを書く; the rest there
  await row(p, "r1").locator(".check").click({ button: "right" }); await wait(p, 400);
  const m3 = await menu(p);
  ok(!m3.includes("ひとこと") && m3.includes("チェックを外す") && m3.includes("やった時刻を直す"), "3. the row's menu: no ひとことを書く", m3);
  await p.click("#rt6MenuNo"); await wait(p, 300);
  // 4. 項目ごとの記録 of 読書: no 最近のひとこと (p.40まで, p.60まで)
  const s4 = await p.locator("#rtStats li.rt-stat").nth(1).innerText();
  ok(s4.includes("読書") && !WORDS.some((w) => s4.includes(w)) && !s4.includes("ひとこと"), "4. 項目ごとの記録: no 最近のひとこと", s4);
  // 5. the words kept in the data as items are checked and unchecked
  ok(kept(await notesOf(p)), "5. the words written: kept in the data", await notesOf(p));
  await row(p, "r2").locator(".check").click(); await wait(p, 400);
  await row(p, "r1").locator(".check").click(); await wait(p, 400);
  const d5 = (await ls(p, "routineDays")).find((x) => x.id === today);
  ok(kept(await notesOf(p)) && d5.done.includes("r2") && !d5.done.includes("r1"), "5. 読書 checked, ストレッチ unchecked: the words still kept", d5);
  await row(p, "r1").locator(".check").click(); await wait(p, 400);
  ok(kept(await notesOf(p)) && clean(await look(p, WORDS)), "5. ストレッチ checked again: kept, still not shown", await look(p, WORDS));
  // 6. after a reload: the same
  await p.reload(); await wait(p, 900);
  const l6 = await look(p, WORDS);
  ok(clean(l6) && kept(await notesOf(p)), "6. after a reload: nothing shown, the words kept", l6);
  ok(!p.errs.length && !p.real.length, "6. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 7. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const l7 = await look(q, WORDS);
  ok(clean(l7) && !l7.wide && kept(await notesOf(q)), "7. 320 wide, dark: no ひとこと, no gap, no sideways scroll; kept", l7);
  ok(!q.errs.length && !q.real.length, "7. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
