// 勉強 (the user's call, 2026-12-13: 「「メモ」を改行できるようにして」): メモ a field that grows, 改行 a new line in it (not 追加);
// the record keeps its lines, the day's list shows them, and its edit sheet (a field on lines too) keeps them and takes more.
// ③ the memos of before, which the one-line field's datalist gave, as buttons under it while it is typed in: what is
// typed narrows them, one pressed is put in, the field kept; gone when the field is left. After a reload the lines kept;
// 320 wide and dark too; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const SUBJECTS = [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-10-01") }, { id: "ma", name: "数学", color: "green", order: 1, createdAt: T("2026-10-01") }];
const STUDY = [
  { id: "s1", date: "2026-12-10", minutes: 30, subjectId: "en", note: "単語帳の復習", createdAt: T("2026-12-10") },
  { id: "s2", date: "2026-12-11", minutes: 30, subjectId: "en", note: "単語帳の復習", createdAt: T("2026-12-11") },
  { id: "s3", date: "2026-12-12", minutes: 20, subjectId: "en", note: "長文を読む", createdAt: T("2026-12-12", "10:00") },
  { id: "s4", date: "2026-12-12", minutes: 15, subjectId: "ma", note: "計算ドリル", createdAt: T("2026-12-12", "11:00") },
];
const NOTE = "単語帳の復習\n長文を2つ";
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p) => (await ls(p, "study")).filter((x) => x.date === today);
const look = (p) => p.evaluate(() => {
  const ta = document.getElementById("stNote"), box = document.getElementById("stNoteHints"), f = document.getElementById("studyForm"), r = (e) => e.getBoundingClientRect();
  const shown = !box.hidden && box.getClientRects().length > 0;
  return { tag: ta.tagName, h: Math.round(r(ta).height), v: ta.value, focus: document.activeElement === ta, label: document.querySelector('label[for="stNote"]').textContent.replace(/\s+/g, ""),
    hints: shown ? [...box.querySelectorAll("button")].map((b) => b.textContent) : [], hintsIn: shown ? [...box.querySelectorAll("button")].every((b) => r(b).left >= r(f).left - 1 && r(b).right <= r(f).right + 1) : true,
    under: shown ? r(box).top >= r(ta).bottom - 1 : true, wide: document.documentElement.scrollWidth > innerWidth };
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
const rowNote = (p) => p.evaluate((today) => {
  const li = [...document.querySelectorAll("#studyList > li")].find((l) => l.querySelector(".st-note")), n = li?.querySelector(".st-note");
  if (!n) return null;
  const one = parseFloat(getComputedStyle(n).lineHeight) || 18;
  return { text: n.innerText, lines: Math.round(n.getBoundingClientRect().height / one) };
}, today);

(async () => {
  const b = await chromium.launch();
  let p = await device(b, { subjects: SUBJECTS, study: STUDY });
  // 1. メモ a field on lines, one line to begin with; nothing under it until it is typed in
  let f = await look(p);
  ok(f.tag === "TEXTAREA" && f.label === "メモ任意" && f.h <= 48 && !f.hints.length, "1. メモ: a field on lines, one line high, nothing under it", f);
  // 2. typed in: the memos of before under it, the most often first; narrowed by what is typed
  await p.click("#stNote"); await wait(p, 300);
  f = await look(p);
  ok(JSON.stringify(f.hints) === JSON.stringify(["単語帳の復習", "計算ドリル", "長文を読む"]) && f.under && f.hintsIn, "2. focused: the memos of before under it", f);
  await p.keyboard.type("長文"); await wait(p, 300);
  f = await look(p);
  ok(JSON.stringify(f.hints) === JSON.stringify(["長文を読む"]), "2. 長文 typed: 長文を読む alone", f.hints);
  // 3. one pressed: put in, the field kept, they go
  await p.locator("#stNoteHints button", { hasText: "長文を読む" }).click(); await wait(p, 300);
  f = await look(p);
  ok(f.v === "長文を読む" && f.focus && !f.hints.length, "3. pressed: 長文を読む put in, still typing", f);
  // 4. 改行: a new line, nothing added; the field grows
  await p.fill("#stNote", ""); await p.click("#stNote");
  await p.keyboard.type("単語帳の復習"); await p.keyboard.press("Enter"); await p.keyboard.type("長文を2つ"); await wait(p, 300);
  f = await look(p);
  ok(f.v === NOTE && (await day(p)).length === 0, "4. 改行: a new line in メモ, nothing added", f);
  ok(f.h >= 60, "4. the field grew to two lines", f.h);
  // 5. left: the buttons go
  await p.click("#stMin"); await wait(p, 500);
  f = await look(p);
  ok(!f.hints.length, "5. left: nothing under メモ", f.hints);
  // 6. 追加: the record with its lines; the list shows them on two lines; the field empty and one line again
  await p.fill("#stMin", "25"); await p.click("#studyForm button[type=submit]"); await wait(p, 800);
  let d = await day(p);
  ok(d.length === 1 && d[0].note === NOTE && d[0].minutes === 25, "6. put in with its lines", d);
  let rn = await rowNote(p);
  ok(rn && rn.text === NOTE && rn.lines >= 2, "6. the day's list: on two lines", rn);
  f = await look(p);
  ok(f.v === "" && f.h <= 48, "6. メモ empty, one line again", f);
  // 7. its edit sheet: the lines kept, 改行 takes another, saved with all three
  await p.click("#studyList button.row-link"); await wait(p, 700);
  const re = await p.evaluate(() => { const t = document.getElementById("reNote"); return { tag: t?.tagName, v: t?.value, h: Math.round(t?.getBoundingClientRect().height || 0) }; });
  ok(re.tag === "TEXTAREA" && re.v === NOTE && re.h >= 60, "7. edit sheet: メモ on its two lines", re);
  await p.click("#reNote"); await p.keyboard.press("ControlOrMeta+End"); await p.keyboard.press("Enter"); await p.keyboard.type("音読"); await wait(p, 200);
  ok(await p.evaluate(() => !!document.getElementById("reNote")?.isConnected), "7. 改行 in it: the sheet still open");
  await p.click("#recSave"); await wait(p, 800);
  d = await day(p);
  ok(d.length === 1 && d[0].note === NOTE + "\n音読", "7. saved with three lines", d);
  // 8. after a reload: the lines kept
  await p.reload(); await wait(p, 1200);
  rn = await rowNote(p);
  ok(rn && rn.text === NOTE + "\n音読" && rn.lines >= 3, "8. after a reload: three lines", rn);
  ok(!p.errs.length && !p.real.length, "8. no errors, no real server", { errs: p.errs, real: p.real });
  await p.context().close();

  // 9. dark, 320 wide: the buttons under メモ in the form, no sideways scroll
  p = await device(b, { subjects: SUBJECTS, study: STUDY }, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await p.click("#stNote"); await wait(p, 300);
  f = await look(p);
  ok(f.tag === "TEXTAREA" && f.hints.length === 3 && f.under && f.hintsIn && !f.wide, "9. dark 320: the memos of before under it, in the form, no sideways scroll", f);
  await p.keyboard.type("あ"); await p.keyboard.press("Enter"); await p.keyboard.type("い"); await wait(p, 300);
  f = await look(p);
  ok(f.v === "あ\nい" && !f.wide, "9. dark 320: 改行 too", f);
  ok(!p.errs.length && !p.real.length, "9. no errors, no real server", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
