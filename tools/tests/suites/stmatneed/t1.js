// 勉強 (the user's call, 2026-12-13: 「教材 任意」 not 任意, a 教材 to be picked): 教材 with no 「任意」, 「選んでください」 first;
// 追加 with none picked put nothing in and said 「教材を選んでください。」 (時間 kept); one picked, the record with it, kept for the
// next. With no 教材 to pick (none at all, or none for the 科目 picked), put in without one, as before. どこまで and メモ still
// 任意. After a reload the same; 320 wide and dark too; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const SUBJECTS = [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-10-01") }, { id: "ma", name: "数学", color: "green", order: 1, createdAt: T("2026-10-01") },
  { id: "hi", name: "歴史", color: "orange", order: 2, createdAt: T("2026-10-01") }];
const MATS = { id: "studyMats", list: [{ id: "bk", name: "単語帳", sub: "en", unit: "ページ" }, { id: "pb", name: "問題集", sub: "ma", total: 100, unit: "ページ" }], updatedAt: 1 };
const wait = (p, ms) => p.waitForTimeout(ms);
const flat = (s) => (s ?? "").replace(/[\s　 ]+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p) => (await ls(p, "study")).filter((x) => x.date === today);
const form = (p) => p.evaluate(() => {
  const lab = document.getElementById("stMatLabel"), sel = document.getElementById("stMat"), shown = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
  return { label: lab.textContent.replace(/\s+/g, ""), shown: shown(lab) && shown(document.getElementById("stMatField")), opts: [...sel.options].map((o) => o.textContent),
    v: sel.value, req: sel.getAttribute("aria-required"), upto: document.getElementById("stUptoLabel").textContent.replace(/\s+/g, ""),
    memo: document.querySelector('label[for="stNote"]').textContent.replace(/\s+/g, ""), min: document.getElementById("stMin").value,
    status: (document.getElementById("status")?.innerText || "").replace(/\s+/g, ""), wide: document.documentElement.scrollWidth > innerWidth };
});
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
async function pickSubject(p, name) {
  if ((await p.getAttribute("#stSubjectPill", "aria-expanded")) !== "true") { await p.click("#stSubjectPill"); await wait(p, 400); }
  await p.locator('#stSubjectPick [role="option"]', { hasText: name }).click(); await wait(p, 500);
}
const add = async (p, min) => { await p.fill("#stMin", String(min)); await p.dispatchEvent("#stMin", "input"); await p.click("#studyForm button[type=submit]"); await wait(p, 800); };

(async () => {
  const b = await chromium.launch();
  let p = await device(b, { subjects: SUBJECTS, settings: [MATS] });
  // 1. 教材 with no 任意, 選んでください first, 単語帳 and 問題集 (no 科目 picked); どこまで and メモ still 任意
  let f = await form(p);
  ok(f.shown && f.label === "教材" && !f.label.includes("任意"), "1. 教材: no 任意", f);
  ok(JSON.stringify(f.opts) === JSON.stringify(["選んでください", "単語帳", "問題集"]) && f.v === "" && f.req === "true", "1. 選んでください first, then the 教材; required", f);
  ok(f.upto === "どこまで任意" && f.memo === "メモ任意", "1. どこまで and メモ still 任意", f);
  // 2. 追加 with no 教材: nothing put in, said so, 時間 kept
  await add(p, 30);
  f = await form(p);
  ok((await day(p)).length === 0, "2. no 教材: nothing put in", await day(p));
  ok(f.status.includes("教材を選んでください") && f.min === "30", "2. 「教材を選んでください。」, 30 left in 時間", f);
  // 3. 数学 picked: 選んでください and 問題集 alone; 追加 still stopped
  await pickSubject(p, "数学");
  f = await form(p);
  ok(JSON.stringify(f.opts) === JSON.stringify(["選んでください", "問題集"]) && f.req === "true", "3. 数学: 選んでください and 問題集", f);
  await add(p, 30);
  ok((await day(p)).length === 0, "3. 数学, no 教材: nothing put in", await day(p));
  // 4. 問題集 picked: put in with it, 数学; it kept for the next
  await p.selectOption("#stMat", "pb"); await p.dispatchEvent("#stMat", "change"); await wait(p, 300);
  await add(p, 30);
  let d = await day(p);
  ok(d.length === 1 && d[0].mat === "pb" && d[0].subjectId === "ma" && d[0].minutes === 30, "4. 問題集 picked: the record with it", d);
  f = await form(p);
  ok(f.v === "pb" && f.min === "", "4. 問題集 kept for the next, 時間 emptied", f);
  // 5. 歴史 (no 教材 of its own): なし alone, not required, put in without one
  await pickSubject(p, "歴史");
  f = await form(p);
  ok(JSON.stringify(f.opts) === JSON.stringify(["なし"]) && f.req === "false", "5. 歴史: なし alone, not required", f);
  await add(p, 20);
  d = await day(p);
  ok(d.length === 2 && d.some((x) => x.subjectId === "hi" && x.minutes === 20 && !x.mat), "5. 歴史: put in without a 教材", d);
  // 6. after a reload: the same rule
  await p.reload(); await wait(p, 1200);
  f = await form(p);
  ok(f.label === "教材" && f.opts[0] === "選んでください" && f.req === "true", "6. after a reload: 教材 to be picked", f);
  const mats = (await ls(p, "settings")).find((x) => x.id === "studyMats");
  ok(mats && JSON.stringify(mats.list) === JSON.stringify(MATS.list), "6. the 教材 kept as they were", mats);
  ok(!p.errs.length && !p.real.length, "6. no errors, no real server", { errs: p.errs, real: p.real });
  await p.context().close();

  // 7. no 教材 at all: no 教材 row, put in as before
  p = await device(b, { subjects: SUBJECTS });
  f = await form(p);
  ok(!f.shown, "7. no 教材 at all: no 教材 row", f);
  await add(p, 15);
  d = await day(p);
  ok(d.length === 1 && d[0].minutes === 15 && !d[0].mat, "7. put in without one", d);
  await p.context().close();

  // 8. dark, 320 wide: the same, no sideways scroll
  p = await device(b, { subjects: SUBJECTS, settings: [MATS] }, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  f = await form(p);
  ok(f.shown && f.label === "教材" && f.opts[0] === "選んでください" && !f.wide, "8. dark 320: 教材 to be picked, no sideways scroll", f);
  await add(p, 10);
  f = await form(p);
  ok((await day(p)).length === 0 && f.status.includes("教材を選んでください"), "8. dark 320: stopped and said so", f);
  ok(!p.errs.length && !p.real.length, "8. no errors, no real server", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
