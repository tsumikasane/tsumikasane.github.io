// ToDo (the user's call, 2026-12-20: 「「きょう」を表示する機能を削除して」, IMG_1473): a ToDo done today said 「きょう」 small at
// the end of its row in 完了. Taken out: done today, the row has no day at its end; a repeat's 「○ 回」, its label, its check
// and × kept. Done yesterday 「きのう」 and before it the day (12/10（木）), said as they were till then: taken out too
// at the user's call, 2026-12-29 (「1、2、3をお願い」); one from before the day was kept says its 期限 as it did. In すべて the
// one still to do as it was. 320 wide, dark: the same, nothing out sideways. The values are
// made up (例のToDoA/B, 英語, 数学, 単語帳, the label ゼミ). No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const today = "2026-12-20", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const wait = (p, ms) => p.waitForTimeout(ms);
const base = { createdAt: T("2026-12-01", "09:00"), updatedAt: T("2026-12-01", "09:00") };
const todos = [
  { id: "a", text: "例のToDoA", done: true, doneAt: T(today, "09:10"), labelId: "tl1", ...base },
  { id: "b", text: "例のToDoB", done: true, doneAt: T("2026-12-19", "18:00"), ...base },
  { id: "c", text: "英語", done: true, doneAt: T("2026-12-10", "10:00"), ...base },
  // a repeat's two turns done, the second today, joined by next to the one now to do
  { id: "r1", text: "単語帳", done: true, doneAt: T("2026-12-13", "08:00"), repeat: "weekly", repeatDays: [0], due: "2026-12-13", next: "r2", ...base },
  { id: "r2", text: "単語帳", done: true, doneAt: T(today, "08:00"), repeat: "weekly", repeatDays: [0], due: today, next: "r3", ...base },
  { id: "r3", text: "単語帳", repeat: "weekly", repeatDays: [0], due: "2026-12-27", ...base },
  { id: "d", text: "数学", due: today, ...base },
  { id: "e", text: "例のToDoE", done: true, due: "2026-11-20", ...base }, // (done before the day was kept)
];
const todoLabels = [{ id: "tl1", name: "ゼミ", color: "blue", createdAt: base.createdAt }];
async function device(b, opts = {}) {
  const p = await phone(b, at("11:30", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { todos, todoLabels }, "todo"); await wait(p, 1200);
  return p;
}
// each row in the list: its name, the day at its end, its label, done or not, its check and ×
const rows = (p) => p.evaluate(() => [...document.querySelectorAll("#todoList > li")].filter((li) => li.querySelector(".check")).map((li) => ({
  name: li.querySelector(".body a, .body button, .body .name")?.textContent.trim() || li.querySelector(".body")?.textContent.trim().slice(0, 10),
  day: li.querySelector(".done-day")?.textContent.trim() ?? null, label: li.querySelector(".done-label-name")?.textContent.trim() || "",
  done: li.classList.contains("done"), check: !!li.querySelector(".check"), del: !!li.querySelector(".del, [aria-label^='削除'], button[aria-label*='削除']"),
  text: li.innerText.replace(/\s+/g, " ") })));
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const find = (rs, w) => rs.find((r) => r.text.includes(w));
function check(rs, m) {
  const a = find(rs, "例のToDoA"), bb = find(rs, "例のToDoB"), c = find(rs, "英語"), r = find(rs, "単語帳") && rs.find((x) => x.text.includes("単語帳") && x.done);
  ok(a && a.done && !a.text.includes("きょう") && a.day === null && a.label === "ゼミ" && a.check && a.del, `${m}: done today, no 「きょう」 at its end; its label, check and × kept`, a);
  ok(r && /^2\s回$/.test(r.day || "") && !r.text.includes("きょう"), `${m}: a repeat done today, 「2 回」 kept, no 「きょう」`, r);
  ok(bb && bb.done && bb.day === null && !bb.text.includes("きのう") && bb.check && bb.del, `${m}: done yesterday, no 「きのう」 at its end; its check and × kept`, bb);
  ok(c && c.done && c.day === null && !/\d\/\d/.test(c.text), `${m}: done 12/10, no day at its end`, c);
  const e = find(rs, "例のToDoE");
  ok(e && e.done && e.day === "期限 11/20（金）", `${m}: done before the day was kept, its 期限 as it was`, e);
  return { a, bb, c, r };
}
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  // 1. すべて: the one still to do, as it was (those done are under 完了 below, as before)
  let rs = await rows(p);
  const d = find(rs, "数学");
  ok(d && !d.done && !rs.some((x) => x.done), "1. すべて: one still to do, as it was; the done ones under 完了", rs.map((x) => x.text));
  await shot(p, "#todoList", "todonotoday-all");
  // 2. 完了 below
  await p.click('#todoParts button[data-part="done"]'); await wait(p, 500);
  rs = await rows(p);
  check(rs, "2. 完了");
  ok(!find(rs, "数学"), "2. 完了: the one still to do not in it", rs.map((x) => x.text));
  ok((await side(p)) <= 0, "2. nothing out sideways");
  await shot(p, "#todoList", "todonotoday-done");
  clean(p, "1–2");
  await p.context().close();

  // 3. 320 wide, dark
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await p.click('#todoParts button[data-part="done"]'); await wait(p, 500);
  rs = await rows(p);
  check(rs, "3. 320 dark 完了");
  ok((await side(p)) <= 0, "3. nothing out sideways");
  await shot(p, "#todoList", "todonotoday-dark");
  clean(p, "3");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
