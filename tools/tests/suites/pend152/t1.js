// 勉強 (the user's call, 2026-12-19: 「151,152,153をお願い」, the pending 修正案 152): 「勉強を編集」's 科目 on a wheel, as the
// page's form has it (it was a row of chips): a grey capsule (the 科目's dot and name; なし for none) that opens a wheel under
// its row, なし then the 科目 offered, the one picked at rest in the band; one clicked or turned to goes into the capsule, and
// 保存 puts it in (なし: none). 「勉強を記録」 (つみかさね's きょうの記録), made from the same rows, the same. A 教材 with a 科目
// of its own picked while none is: that 科目 picked. A change asks 変更を破棄 on キャンセル; put back, it asks nothing.
// Those put away (shelved) left out but for the record's own; no 科目 at all: no row. No chips left; dark and 320 wide:
// the wheel under its row, nothing out sideways; no errors; the real notification server never asked.
// (The 科目, 教材 and records are made up)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const SUBJECTS = [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-10-01") }, { id: "ma", name: "数学", color: "green", order: 1, createdAt: T("2026-10-01") },
  { id: "hi", name: "歴史", color: "orange", order: 2, createdAt: T("2026-10-01") }];
const SHELVED = { id: "old", name: "例の科目", color: "purple", order: 3, shelved: true, createdAt: T("2026-09-01") };
const MATS = { id: "studyMats", list: [{ id: "bk", name: "単語帳", sub: "en", unit: "ページ" }, { id: "pb", name: "問題集", sub: "ma", total: 100, unit: "問" }], updatedAt: 1 };
const REMIND = { id: "recRemind", on: true, kinds: ["study"], times: ["21:00"], updatedAt: 1 };
const RECS = [{ id: "s1", date: today, minutes: 45, subjectId: "ma", mat: "pb", upto: 50, createdAt: T(today, "10:00") },
  { id: "s2", date: today, minutes: 20, mat: "bk", createdAt: T(today, "11:00") },
  { id: "s3", date: today, minutes: 30, subjectId: "old", mat: "bk", createdAt: T(today, "12:00") }];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem("tsumikasane:" + k) || "[]"), k);
const rec = async (p, id) => (await ls(p, "study")).find((x) => x.id === id);
async function device(b, data, hash, o = {}) {
  const p = await phone(b, at("20:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, data, hash); await wait(p, 1000);
  return p;
}
const openEdit = async (p, id) => { await p.click(`[data-edit="${id}"]`); await wait(p, 800); };
async function openNew(p) {
  if (await p.evaluate(() => document.documentElement.dataset.tab !== "tsumi")) { await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 700); }
  await p.click('.h3-check-go[data-k="study"]'); await wait(p, 800);
}
// the sheet's 科目: its label, the capsule (words, read as, dot, open), the wheel (shown, options, the one at rest), chips left,
// where each sits
const look = (p) => p.evaluate(() => {
  const shown = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
  const r = (e) => { if (!shown(e)) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right) }; };
  const form = document.getElementById("recForm"), pill = document.getElementById("reSubjectPill"), pick = document.getElementById("reSubjectPick");
  const lab = document.getElementById("reSubjectLabel"), min = document.getElementById("reMin");
  const opts = pick ? [...pick.querySelectorAll('[role="option"]')] : [];
  const dot = pill?.querySelector(".st-sub-dot");
  return { open: document.getElementById("daySheet").open, title: document.getElementById("sheetTitle")?.textContent || "", label: lab?.textContent.trim() ?? null,
    pill: pill ? pill.textContent.replace(/\s+/g, "") : null, aria: pill?.getAttribute("aria-label") ?? null, expanded: pill?.getAttribute("aria-expanded") ?? null,
    dot: dot ? getComputedStyle(dot).backgroundColor : null, grey: pill ? getComputedStyle(pill).backgroundColor : null, ink: pill ? getComputedStyle(pill).color : null,
    wheel: shown(pick), opts: opts.map((o) => o.textContent.trim()), at: opts.find((o) => o.getAttribute("aria-selected") === "true")?.textContent.trim() ?? null,
    chips: form.querySelectorAll('input[type="radio"]').length, labR: r(lab), pillR: r(pill), pickR: r(pick), minR: r(min), formR: r(form),
    status: (document.getElementById("sheetStatus")?.innerText || "").replace(/\s+/g, ""),
    wide: document.documentElement.scrollWidth > document.documentElement.clientWidth };
});
const pill = async (p) => { await p.click("#reSubjectPill"); await wait(p, 500); };
const choose = async (p, name) => { await p.locator('#reSubjectPick [role="option"]', { hasText: name }).click(); await wait(p, 700); };
const save = async (p) => { await p.click("#recSave"); await wait(p, 900); };
const ALL4 = ["なし", "英語", "数学", "歴史"];

(async () => {
  const b = await chromium.launch(), all = [];
  let p = await device(b, { subjects: [...SUBJECTS, SHELVED], settings: [MATS], study: RECS }, "study"); all.push(p);
  // 1. 勉強を編集 (数学): the capsule with 数学 and its dot, closed; no chips
  await openEdit(p, "s1");
  let s = await look(p);
  ok(s.open && s.title === "勉強を編集" && s.label === "科目" && s.pill === "数学" && s.aria === "科目、数学" && s.expanded === "false" && s.dot && s.dot !== s.grey && !s.wheel && s.chips === 0,
    "1. 勉強を編集: the 科目 a capsule (数学, its dot), closed; no chips", s);
  ok(s.labR && s.pillR && Math.abs((s.labR.t + s.labR.b) / 2 - (s.pillR.t + s.pillR.b) / 2) <= 12 && s.grey !== s.ink, "1. the label beside the capsule; the capsule grey, its words in their own ink", s);
  // 2. opened: the wheel under its row, above 時間, なし then the 科目 (the one put away left out), 数学 at rest
  await pill(p);
  s = await look(p);
  ok(s.wheel && s.expanded === "true" && JSON.stringify(s.opts) === JSON.stringify(ALL4) && s.at === "数学", "2. opened: なし, 英語, 数学, 歴史 (the one put away left out), 数学 at rest", s);
  ok(s.pickR.t >= s.pillR.b - 2 && s.pickR.b <= s.minR.t + 2, "2. the wheel under its own row, above 時間", s);
  // 3. 歴史 clicked: into the capsule; 保存: the record's 科目 歴史 (the rest as it was)
  await choose(p, "歴史");
  s = await look(p);
  ok(s.pill === "歴史" && s.aria === "科目、歴史" && s.at === "歴史", "3. 歴史 clicked: in the capsule, at rest", s);
  await save(p);
  let x = await rec(p, "s1");
  ok(!(await look(p)).open && x.subjectId === "hi" && x.minutes === 45 && x.mat === "pb" && x.upto === 50, "3. 保存: 歴史 put in (45 分, 問題集, 50 kept)", x);
  // 4. なし: the capsule なし (no dot), 保存 takes the 科目 off
  await openEdit(p, "s1"); await pill(p); await choose(p, "なし");
  s = await look(p);
  ok(s.pill === "なし" && s.aria === "科目、なし" && !s.dot, "4. なし picked: the capsule なし, no dot", s);
  await save(p);
  x = await rec(p, "s1");
  ok(x.subjectId === undefined && x.mat === "pb", "4. 保存: no 科目 (問題集 kept)", x);
  // 5. turned with the keys: ↓ twice from なし, 数学 at rest and in the capsule
  await openEdit(p, "s1"); await pill(p);
  await p.focus("#reSubjectPick .wheel-col"); await p.keyboard.press("ArrowDown"); await p.keyboard.press("ArrowDown"); await wait(p, 600);
  s = await look(p);
  ok(s.pill === "数学" && s.at === "数学", "5. turned (↓ ↓ from なし): 数学 at rest, in the capsule", s);
  // 6. a change asks 変更を破棄 on キャンセル; put back to なし, it asks nothing
  await p.click("#sheetCancel"); await wait(p, 500);
  const asked = await p.evaluate(() => document.getElementById("discardAsk").open);
  ok(asked, "6. 数学 picked, キャンセル: 変更を破棄 asked", asked);
  await p.click("#discardNo"); await wait(p, 400);
  await choose(p, "なし");
  await p.click("#sheetCancel"); await wait(p, 600);
  const quiet = await p.evaluate(() => ({ asked: document.getElementById("discardAsk").open, open: document.getElementById("daySheet").open }));
  ok(!quiet.asked && !quiet.open, "6. put back to なし, キャンセル: nothing asked, closed", quiet);
  ok((await rec(p, "s1")).subjectId === undefined, "6. the record unchanged", await rec(p, "s1"));
  // 7. a record with none, 単語帳: なし; 教材 to 問題集 (数学's) with none picked: 数学 picked
  await openEdit(p, "s2");
  s = await look(p);
  ok(s.pill === "なし", "7. a record with no 科目: なし", s);
  await p.selectOption("#reMat", "pb"); await p.dispatchEvent("#reMat", "change"); await wait(p, 400);
  s = await look(p);
  ok(s.pill === "数学", "7. 問題集 picked (none was): its 数学 picked", s);
  await save(p);
  x = await rec(p, "s2");
  ok(x.subjectId === "ma" && x.mat === "pb", "7. 保存: 数学 and 問題集", x);
  // 8. one picked stays when a 教材 of another is picked
  await openEdit(p, "s2"); await p.selectOption("#reMat", "bk"); await p.dispatchEvent("#reMat", "change"); await wait(p, 400);
  s = await look(p);
  ok(s.pill === "数学", "8. 数学 picked, 単語帳 (英語's) picked: 数学 kept", s);
  await p.click("#sheetCancel"); await wait(p, 400); if (await p.evaluate(() => document.getElementById("discardAsk").open)) { await p.click("#discardYes"); await wait(p, 500); }
  // 9. a record with the one put away: it is offered too (last), at rest, as its own
  await openEdit(p, "s3"); await pill(p);
  s = await look(p);
  ok(s.pill === "例の科目" && JSON.stringify(s.opts) === JSON.stringify([...ALL4, "例の科目"]) && s.at === "例の科目", "9. a record of one put away: it offered too, at rest", s);
  await p.click("#sheetCancel"); await wait(p, 400);
  // 10. 勉強を記録 (つみかさね): the same capsule, なし first; 英語 turned to and put in
  p = await device(b, { subjects: SUBJECTS, settings: [MATS, REMIND] }, "home"); all.push(p);
  await openNew(p);
  s = await look(p);
  ok(s.open && s.title === "勉強を記録" && s.pill === "なし" && s.chips === 0 && !s.wheel, "10. 勉強を記録: the capsule (なし), no chips", s);
  await pill(p); await choose(p, "英語");
  s = await look(p);
  ok(s.wheel && JSON.stringify(s.opts) === JSON.stringify(ALL4) && s.pill === "英語", "10. opened: なし, 英語, 数学, 歴史; 英語 clicked into the capsule", s);
  await p.selectOption("#reMat", "bk"); await p.fill("#reMin", "30"); await save(p);
  let d = await ls(p, "study");
  ok(d.length === 1 && d[0].subjectId === "en" && d[0].mat === "bk" && d[0].minutes === 30 && d[0].date === today, "10. 保存: put in with 英語, 単語帳, 30 分", d);
  // 11. 勉強を記録 (another day's start): 問題集 with none picked: 数学 picked, put in so
  p = await device(b, { subjects: SUBJECTS, settings: [MATS, REMIND] }, "home"); all.push(p);
  await openNew(p);
  await p.selectOption("#reMat", "pb"); await p.dispatchEvent("#reMat", "change"); await wait(p, 400);
  s = await look(p);
  ok(s.pill === "数学", "11. 勉強を記録, 問題集 picked (none was): 数学", s);
  await p.fill("#reMin", "15"); await save(p);
  d = (await ls(p, "study")).filter((x) => x.minutes === 15);
  ok(d.length === 1 && d[0].subjectId === "ma" && d[0].mat === "pb", "11. 保存: 数学 and 問題集", d);
  // 12. no 科目 at all: no row
  p = await device(b, { settings: [MATS, REMIND] }, "home"); all.push(p);
  await openNew(p);
  s = await look(p);
  ok(s.open && s.label === null && s.pill === null && !s.chips, "12. no 科目 at all: no 科目 row", s);
  // 13. dark, 320 wide: the wheel under its row, inside the form, nothing out sideways
  p = await device(b, { subjects: SUBJECTS, settings: [MATS], study: RECS.slice(0, 2) }, "study", { colorScheme: "dark", viewport: { width: 320, height: 700 } }); all.push(p);
  await openEdit(p, "s1"); await pill(p);
  s = await look(p);
  ok(s.wheel && s.pill === "数学" && s.pickR.t >= s.pillR.b - 2 && s.pickR.b <= s.minR.t + 2 && s.pickR.l >= s.formR.l - 1 && s.pickR.r <= s.formR.r + 1 && !s.wide && s.grey !== s.ink,
    "13. dark, 320 wide: the wheel under its row, inside, nothing out sideways; the capsule's words readable", s);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
