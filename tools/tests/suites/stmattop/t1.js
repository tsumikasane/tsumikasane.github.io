// 勉強 (the user's call, 2026-12-13: 「「教材」を科目の上に移して」): the 教材 row first in the form, above 科目, then 時間,
// タイマー and メモ as they were; label and field on one line. Picking a 教材 still shows どこまで (under タイマー), still
// picks its 科目, still must be picked before 追加; the 科目 wheel still opens under its own row. (どこまで right under 教材
// since the user's call, 2026-12-19, 「151,152,153をお願い」: it was under タイマー) No 教材 at all: no row,
// 科目 first. After a reload the same; 320 wide and dark too (each label over its field there); no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const SUBJECTS = [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-10-01") }, { id: "ma", name: "数学", color: "green", order: 1, createdAt: T("2026-10-01") }];
const MATS = { id: "studyMats", list: [{ id: "bk", name: "単語帳", sub: "en", unit: "ページ" }, { id: "pb", name: "問題集", sub: "ma", total: 100, unit: "ページ" }], updatedAt: 1 };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p) => (await ls(p, "study")).filter((x) => x.date === today);
const form = (p) => p.evaluate(() => {
  const f = document.getElementById("studyForm"), shown = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
  const rows = [...f.querySelectorAll(":scope > .flabel")].filter(shown).map((l) => l.textContent.replace(/\s+/g, "").replace("任意", "").replace("（分）", ""));
  const r = (id) => { const e = document.getElementById(id); if (!shown(e)) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right) }; };
  return { rows, matL: r("stMatLabel"), mat: r("stMatField"), subL: r("stSubjectLabel"), pill: r("stSubjectPill"), pick: r("stSubjectPick"), min: r("stMin"),
    upto: r("stUptoField"), timer: r("stTimer"), note: r("stNote"), firstFocus: [...f.querySelectorAll("select,input,button")].find(shown)?.id,
    pillText: document.getElementById("stSubjectPill").textContent.replace(/\s+/g, ""), v: document.getElementById("stMat").value,
    status: (document.getElementById("status")?.innerText || "").replace(/\s+/g, ""), wide: document.documentElement.scrollWidth > innerWidth, fr: Math.round(f.getBoundingClientRect().right) };
});
const same = (a, b) => a && b && Math.abs((a.t + a.b) / 2 - (b.t + b.b) / 2) <= 12; // on one line
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, data, "study"); await wait(p, 1000);
  return p;
}
const add = async (p, min) => { await p.fill("#stMin", String(min)); await p.dispatchEvent("#stMin", "input"); await p.click("#studyForm button[type=submit]"); await wait(p, 800); };
const ORDER = ["教材", "科目", "時間", "タイマー", "メモ"];

(async () => {
  const b = await chromium.launch();
  let p = await device(b, { subjects: SUBJECTS, settings: [MATS] });
  // 1. 教材 first, above 科目; the rest as they were; label and field on one line
  let f = await form(p);
  ok(JSON.stringify(f.rows) === JSON.stringify(ORDER), "1. rows: 教材, 科目, 時間, タイマー, メモ", f.rows);
  ok(f.mat && f.pill && f.mat.b <= f.pill.t && f.matL.b <= f.subL.t, "1. 教材 above 科目 on the screen", f);
  ok(same(f.matL, f.mat) && same(f.subL, f.pill), "1. each label beside its field", f);
  ok(f.firstFocus === "stMat", "1. 教材 the first to reach (VoiceOver and the keyboard too)", f.firstFocus);
  // 2. 単語帳 picked: its 科目 picked (英語), どこまで right under 教材, above 科目 (2026-12-19: under タイマー till then)
  await p.selectOption("#stMat", "bk"); await p.dispatchEvent("#stMat", "change"); await wait(p, 400);
  f = await form(p);
  ok(f.pillText.includes("英語"), "2. 単語帳 picked: its 科目 英語 picked", f.pillText);
  ok(JSON.stringify(f.rows) === JSON.stringify(["教材", "どこまで", "科目", "時間", "タイマー", "メモ"]) && f.upto && f.mat.b <= f.upto.t && f.upto.b <= f.pill.t, "2. どこまで under 教材, above 科目", f);
  // 3. 追加: the record with 単語帳 and 英語
  await add(p, 25);
  let d = await day(p);
  ok(d.length === 1 && d[0].mat === "bk" && d[0].subjectId === "en" && d[0].minutes === 25, "3. put in with 単語帳 and 英語", d);
  // 4. still to be picked: 数学 picked from the wheel, 教材 back to 選んでください, 追加 stopped
  await p.click("#stSubjectPill"); await wait(p, 400);
  f = await form(p);
  ok(f.pick && f.pick.t >= f.pill.b - 2 && f.pick.b <= f.min.t + 2, "4. the 科目 wheel opens under its own row, above 時間", f);
  await p.locator('#stSubjectPick [role="option"]', { hasText: "数学" }).click(); await wait(p, 500);
  f = await form(p);
  ok(f.v === "", "4. 数学: 教材 back to 選んでください", f.v);
  await add(p, 30);
  f = await form(p);
  ok((await day(p)).length === 1 && f.status.includes("教材を選んでください"), "4. no 教材: stopped and said so", f.status);
  // 5. after a reload: the same order
  await p.reload(); await wait(p, 1200);
  f = await form(p);
  ok(JSON.stringify(f.rows) === JSON.stringify(ORDER) && f.mat.b <= f.pill.t, "5. after a reload: 教材 first", f.rows);
  ok(!p.errs.length && !p.real.length, "5. no errors, no real server", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. no 教材 at all: no row, 科目 first
  p = await device(b, { subjects: SUBJECTS });
  f = await form(p);
  ok(JSON.stringify(f.rows) === JSON.stringify(["科目", "時間", "タイマー", "メモ"]) && !f.mat, "6. no 教材: 科目 first", f.rows);
  await p.context().close();

  // 7. dark, 320 wide: the same, no sideways scroll
  p = await device(b, { subjects: SUBJECTS, settings: [MATS] }, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  f = await form(p);
  // (320 wide: each label over its field, as 科目's is)
  ok(JSON.stringify(f.rows) === JSON.stringify(ORDER) && f.mat.b <= f.subL.t && f.matL.b <= f.mat.t + 2 && f.subL.b <= f.pill.t + 2 && !f.wide && f.mat.r <= f.fr, "7. dark 320: 教材 first, its label over it as 科目's, no sideways scroll", f);
  ok(!p.errs.length && !p.real.length, "7. no errors, no real server", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
