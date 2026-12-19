// 勉強 (the user's call, 2026-12-19: 「147,148,149,150をお願い」, the pending 修正案 150, tools/REMOVED.md): in 「勉強を記録」 (from
// つみかさね's きょうの記録) and 「勉強を編集」, 教材 one to be picked, as the page's own form (2026-12-13): 「教材」 with no 任意,
// 「選んでください」 first; 保存 with none picked put nothing in and said 「教材を選んでください。」, the menu in focus and the
// sheet left open (時間 kept); one picked, the record with it. With none to pick (no 教材 at all, or all of them done):
// 「なし」 or no row, put in without one, as before. Dark too; no page errors; the real notification server never asked.
// (The 科目, 教材 and records are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const SUBJECTS = [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-10-01") }, { id: "ma", name: "数学", color: "green", order: 1, createdAt: T("2026-10-01") }];
const BK = { id: "bk", name: "単語帳", sub: "en", unit: "ページ" }, PB = { id: "pb", name: "問題集", sub: "ma", total: 100, unit: "ページ" };
const MATS = (list) => ({ id: "studyMats", list, updatedAt: 1 });
const REMIND = { id: "recRemind", on: true, kinds: ["study"], times: ["21:00"], updatedAt: 1 };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
async function device(b, data, hash, o = {}) {
  const p = await phone(b, at("20:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, hash); await wait(p, 900);
  return p;
}
// 勉強を記録, from つみかさね's きょうの記録
async function openNew(p) {
  if (await p.evaluate(() => document.documentElement.dataset.tab !== "tsumi")) { await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 700); }
  await p.click('.h3-check-go[data-k="study"]'); await wait(p, 800);
}
const look = (p) => p.evaluate(() => {
  const sel = document.getElementById("reMat"), lab = document.querySelector('label[for="reMat"]');
  return { open: document.getElementById("daySheet").open, title: document.getElementById("sheetTitle")?.textContent || "", row: !!sel,
    label: lab ? lab.textContent.replace(/\s+/g, "") : null, opts: sel ? [...sel.options].map((o) => o.textContent) : [], v: sel ? sel.value : null,
    req: sel ? sel.getAttribute("aria-required") : null, focus: document.activeElement?.id || "", min: document.getElementById("reMin")?.value ?? null,
    status: (document.getElementById("sheetStatus")?.innerText || "").replace(/\s+/g, ""),
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const save = async (p) => { await p.click("#recSave"); await wait(p, 900); };
const blocked = (s) => s.open && s.status.includes("教材を選んでください。") && s.focus === "reMat";
(async () => {
  const b = await chromium.launch(), all = [];
  // 1. 勉強を記録: 教材 with no 任意, 選んでください first, required
  let p = await device(b, { subjects: SUBJECTS, settings: [MATS([BK, PB]), REMIND] }, "home"); all.push(p);
  await openNew(p);
  let s = await look(p);
  ok(s.open && s.title === "勉強を記録" && s.label === "教材" && JSON.stringify(s.opts) === JSON.stringify(["選んでください", "単語帳", "問題集"]) && s.v === "" && s.req === "true",
    "1. 勉強を記録: 「教材」 (no 任意), 選んでください first, required", s);
  // 2. 保存 with none picked: nothing put in, said so, the menu in focus, the sheet open, 時間 kept
  await p.fill("#reMin", "30"); await save(p);
  s = await look(p);
  ok(blocked(s) && s.title === "勉強を記録" && s.min === "30" && !(await ls(p, "study")).length, "2. none picked: nothing saved; 「教材を選んでください。」, the menu in focus, the sheet open, 30 kept", s);
  // 3. one picked: saved with it, the sheet closed
  await p.selectOption("#reMat", "bk"); await save(p);
  s = await look(p); let rec = await ls(p, "study");
  ok(!s.open && rec.length === 1 && rec[0].mat === "bk" && rec[0].minutes === 30 && rec[0].date === today, "3. 単語帳 picked: saved with it (30 分), the sheet closed", { s, rec });
  // 4. 勉強を編集, a record with no 教材: 選んでください, 保存 held; one picked, saved
  p = await device(b, { subjects: SUBJECTS, settings: [MATS([BK, PB])], study: [{ id: "s1", date: today, minutes: 20, subjectId: "ma", createdAt: T(today, "10:00") },
    { id: "s2", date: today, minutes: 15, subjectId: "en", mat: "bk", upto: 12, createdAt: T(today, "11:00") }] }, "study"); all.push(p);
  await p.click('[data-edit="s1"]'); await wait(p, 800);
  s = await look(p);
  ok(s.open && s.title === "勉強を編集" && s.label === "教材" && s.opts[0] === "選んでください" && s.v === "" && s.req === "true", "4. 勉強を編集 (no 教材 yet): 「教材」, 選んでください, required", s);
  await save(p);
  s = await look(p); rec = await ls(p, "study");
  ok(blocked(s) && s.title === "勉強を編集" && !rec.find((x) => x.id === "s1").mat, "4. 保存 with none picked: held, said so, the menu in focus; the record unchanged", { s, rec });
  await p.selectOption("#reMat", "pb"); await save(p);
  s = await look(p); rec = await ls(p, "study");
  ok(!s.open && rec.find((x) => x.id === "s1").mat === "pb" && rec.find((x) => x.id === "s1").minutes === 20, "4. 問題集 picked: saved with it, the sheet closed", { s, rec });
  // 5. a record with its 教材: picked as it opens, 保存 as before
  await p.click('[data-edit="s2"]'); await wait(p, 800);
  s = await look(p);
  ok(s.open && s.v === "bk", "5. 勉強を編集 (単語帳): 単語帳 picked as it opens", s);
  await p.fill("#reMin", "25"); await save(p);
  s = await look(p); rec = await ls(p, "study");
  ok(!s.open && rec.find((x) => x.id === "s2").mat === "bk" && rec.find((x) => x.id === "s2").minutes === 25, "5. 保存: saved (25 分, 単語帳 kept)", { s, rec });
  // 6. no 教材 at all: no row, put in as before
  p = await device(b, { subjects: SUBJECTS, settings: [REMIND] }, "home"); all.push(p);
  await openNew(p);
  s = await look(p);
  ok(s.open && !s.row, "6. no 教材 at all: no 教材 row", s);
  await p.fill("#reMin", "40"); await save(p);
  s = await look(p); rec = await ls(p, "study");
  ok(!s.open && rec.length === 1 && rec[0].minutes === 40 && !rec[0].mat, "6. saved without one", { s, rec });
  // 7. every 教材 done: なし, not required, put in without one
  p = await device(b, { subjects: SUBJECTS, settings: [MATS([PB]), REMIND], study: [{ id: "s0", date: "2026-12-10", minutes: 30, subjectId: "ma", mat: "pb", upto: 100, createdAt: T("2026-12-10") }] }, "home"); all.push(p);
  await openNew(p);
  s = await look(p);
  ok(s.open && JSON.stringify(s.opts) === JSON.stringify(["なし"]) && s.req === "false", "7. every 教材 done: なし, not required", s);
  await p.fill("#reMin", "20"); await save(p);
  s = await look(p); rec = (await ls(p, "study")).filter((x) => x.id !== "s0");
  ok(!s.open && rec.length === 1 && rec[0].minutes === 20 && !rec[0].mat, "7. saved without one", { s, rec });
  // 8. dark, 320 wide: the same held, nothing out sideways
  p = await device(b, { subjects: SUBJECTS, settings: [MATS([BK, PB]), REMIND] }, "home", { colorScheme: "dark", viewport: { width: 320, height: 700 } }); all.push(p);
  await openNew(p);
  await p.fill("#reMin", "30"); await save(p);
  s = await look(p);
  ok(blocked(s) && s.label === "教材" && !(await ls(p, "study")).length && s.side <= 0, "8. dark, 320 wide: held the same, nothing out sideways", s);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
