// 勉強 (the user's call, 2026-12-19: 「151,152,153をお願い」, the pending 修正案 151): the page's form with どこまで right under
// 教材 (it was under タイマー): 教材, どこまで, 科目, 時間, タイマー, メモ, then 追加. No どこまで till a 教材 is picked; picked,
// it shows under 教材 and above 科目 on the screen, the next to reach after 教材 (the keyboard and VoiceOver), and how far is
// put in with the record. After a reload the same; dark and 320 wide too, nothing out sideways; no errors; the real
// notification server never asked. (The 科目, 教材 and records are made up)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const SUBJECTS = [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-10-01") }, { id: "ma", name: "数学", color: "green", order: 1, createdAt: T("2026-10-01") },
  { id: "hi", name: "歴史", color: "orange", order: 2, createdAt: T("2026-10-01") }];
const MATS = { id: "studyMats", list: [{ id: "bk", name: "単語帳", sub: "en", total: 300, unit: "ページ" }, { id: "pb", name: "問題集", sub: "ma", total: 80, unit: "問" }], updatedAt: 1 };
const PAST = [{ id: "s0", date: "2026-12-15", minutes: 20, subjectId: "en", mat: "bk", upto: 30, createdAt: T("2026-12-15") }];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem("tsumikasane:" + k) || "[]"), k);
const form = (p) => p.evaluate(() => {
  const f = document.getElementById("studyForm"), shown = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
  const rows = [...f.querySelectorAll(":scope > .flabel")].filter(shown).map((l) => l.textContent.replace(/\s+/g, "").replace("任意", "").replace("（分）", ""));
  const r = (id) => { const e = document.getElementById(id); if (!shown(e)) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right) }; };
  const order = [...f.querySelectorAll("select,input,button,textarea")].filter((e) => shown(e) && e.type !== "hidden" && e.tabIndex >= 0).map((e) => e.id || e.type);
  return { rows, mat: r("stMatField"), uptoL: r("stUptoLabel"), upto: r("stUptoField"), pill: r("stSubjectPill"), min: r("stMin"), timer: r("stTimer"), note: r("stNote"),
    order, unit: document.getElementById("stUptoUnit")?.textContent || "", now: (document.getElementById("stUptoNow")?.textContent || "").replace(/\s+/g, ""),
    wide: document.documentElement.scrollWidth > document.documentElement.clientWidth, fr: Math.round(f.getBoundingClientRect().right) };
});
async function device(b, data, o = {}) {
  const p = await phone(b, at("20:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, data, "study"); await wait(p, 1000);
  return p;
}
// (the 教材 offered are those of the 科目 picked, or of none: so 数学 is picked first for 問題集; v null: the first offered)
const pick = async (p, v) => { if (v === null) v = await p.$eval("#stMat", (s) => [...s.options].map((o) => o.value).find(Boolean) || "");
  await p.selectOption("#stMat", v); await p.dispatchEvent("#stMat", "change"); await wait(p, 400); };
const UNDER = ["教材", "どこまで", "科目", "時間", "タイマー", "メモ"];
const under = (f) => f.mat && f.upto && f.pill && f.mat.b <= f.upto.t + 2 && f.upto.b <= f.pill.t + 2;

(async () => {
  const b = await chromium.launch(), all = [];
  let p = await device(b, { subjects: SUBJECTS, settings: [MATS], study: PAST }); all.push(p);
  // 1. no 教材 picked yet: no どこまで
  let f = await form(p);
  ok(JSON.stringify(f.rows) === JSON.stringify(["教材", "科目", "時間", "タイマー", "メモ"]) && !f.upto, "1. none picked: no どこまで (教材, 科目, 時間, タイマー, メモ)", f.rows);
  // 2. 単語帳 picked: どこまで right under 教材, above 科目; 時間, タイマー, メモ after; its unit and how far it is
  await pick(p, "bk");
  f = await form(p);
  ok(JSON.stringify(f.rows) === JSON.stringify(UNDER), "2. 単語帳 picked: 教材, どこまで, 科目, 時間, タイマー, メモ", f.rows);
  ok(under(f) && f.pill.b <= f.min.t + 2 && f.min.b <= f.timer.t + 2 && f.timer.b <= f.note.t + 2, "2. on the screen: どこまで under 教材, above 科目; タイマー right above メモ", f);
  ok(f.unit.includes("ページ") && f.now.includes("30") && f.now.includes("300"), "2. its unit (ページまで) and how far (いま 30 / 300) as before", { unit: f.unit, now: f.now });
  const i = f.order.indexOf("stMat");
  ok(i >= 0 && f.order[i + 1] === "stUpto", "2. after 教材, どこまで the next to reach (the keyboard, VoiceOver)", f.order);
  // 3. 追加 with how far: the record with 単語帳, 英語 and 45
  await p.fill("#stUpto", "45"); await p.fill("#stMin", "25"); await p.dispatchEvent("#stMin", "input");
  await p.click("#studyForm button[type=submit]"); await wait(p, 900);
  const d = (await ls(p, "study")).filter((x) => x.date === today);
  ok(d.length === 1 && d[0].mat === "bk" && d[0].upto === 45 && d[0].subjectId === "en" && d[0].minutes === 25, "3. 追加: put in with 単語帳, 45 ページ, 英語, 25 分", d);
  // 4. 数学 on the 科目's wheel, then 問題集: the same place, its own unit
  await p.click("#stSubjectPill"); await wait(p, 400);
  await p.locator('#stSubjectPick [role="option"]', { hasText: "数学" }).click(); await wait(p, 500);
  await p.click("#stSubjectPill"); await wait(p, 300);
  await pick(p, "pb");
  f = await form(p);
  ok(JSON.stringify(f.rows) === JSON.stringify(UNDER) && under(f) && f.unit.includes("問"), "4. 問題集: どこまで under 教材 (問まで)", { rows: f.rows, unit: f.unit });
  // 5. back to none: no どこまで again
  await pick(p, "");
  f = await form(p);
  ok(!f.upto && !f.rows.includes("どこまで"), "5. back to none: no どこまで", f.rows);
  // 6. after a reload, one picked: the same
  await p.reload(); await wait(p, 1200); await pick(p, null);
  f = await form(p);
  ok(JSON.stringify(f.rows) === JSON.stringify(UNDER) && under(f), "6. after a reload: どこまで under 教材", f.rows);
  // 7. dark, 320 wide: the same order, nothing out sideways
  p = await device(b, { subjects: SUBJECTS, settings: [MATS], study: PAST }, { colorScheme: "dark", viewport: { width: 320, height: 700 } }); all.push(p);
  await pick(p, "bk");
  f = await form(p);
  ok(JSON.stringify(f.rows) === JSON.stringify(UNDER) && under(f) && f.uptoL.t >= f.mat.b - 2 && !f.wide && f.upto.r <= f.fr + 1, "7. dark, 320 wide: どこまで (label and field) under 教材, above 科目; nothing out sideways", f);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
