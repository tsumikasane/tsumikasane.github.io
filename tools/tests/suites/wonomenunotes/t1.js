// 運動のメニューを編集 (the user's call, 2026-12-17: 案133, its メモ taken out, the feature and its showing, what was written
// kept): the sheet has no メモ heading, no notes' fields and no メモを追加; its headings the day's and 筋トレ alone, the day's
// part followed straight by はじめのメニューに戻す. The notes as made stay in settings' woMenu, through an edit of the day
// (its km saved) and the sheet closing. 320 wide and dark: nothing out sideways. No errors; the real notification server
// never asked. The menu and the notes are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const MON = "2026-12-14";
const REST = { theme: "", km: 0, run: "", moves: [] };
const NOTES = [["メモ", ["例のメモ"]], ["ジョグ", ["例の走り方"]]];
const MENU = { id: "woMenu", updatedAt: T("2026-12-01", "09:00"),
  days: [REST, { theme: "", km: 3, run: "", moves: [["脚", "スクワット", 2, "15回"]] }, REST, REST, REST, REST, REST], notes: NOTES };
const menuNow = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "woMenu") || null, P);
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${MON}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [MENU] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await wait(p, 1200);
  await p.click("#woMenu .wo-edit"); await wait(p, 900);
  return p;
}
// the sheet as it shows: its headings, what follows the day's part, the gap to it, メモ anywhere in it, anything out sideways
const look = (p) => p.evaluate(() => {
  const g = document.getElementById("woMenuGroup"), day = document.getElementById("woEditDay"), next = day?.nextElementSibling;
  const r = (x) => x.getBoundingClientRect();
  return { shown: !!g && !g.hidden && r(g).height > 0, heads: g ? [...g.querySelectorAll("h3")].map((h) => h.textContent) : null,
    notes: !!document.getElementById("woEditNotes"), add: !!document.getElementById("woNoteAdd"), noteRows: document.querySelectorAll(".wo-edit-note").length,
    next: next ? next.tagName + "." + next.className + (next.querySelector("#woMenuReset") ? "#reset" : "") : null,
    gap: next && day.lastElementChild ? Math.round(r(next).top - r(day.lastElementChild).bottom) : null,
    memo: g ? g.innerText.includes("メモ") : null, words: g ? ["例のメモ", "例の走り方", "メモを追加"].filter((w) => g.innerText.includes(w)) : null,
    out: g ? [...g.querySelectorAll("*")].filter((x) => { const b = r(x); return b.width > 0 && (b.right > innerWidth + 1 || b.left < -1); }).length : null,
    side: document.documentElement.scrollWidth - innerWidth };
});
const plain = (s) => s.shown && J(s.heads) === J(["月曜日", "筋トレ"]) && !s.notes && !s.add && s.noteRows === 0 && s.next === "UL.list card#reset" &&
  s.gap >= 8 && s.gap <= 40 && !s.memo && s.words.length === 0 && s.out === 0 && s.side <= 0;
(async () => {
  const b = await chromium.launch();
  const all = [];
  // 1. the sheet: no メモ (heading, fields, メモを追加), the day's part straight on to はじめのメニューに戻す
  const p = await device(b); all.push(p);
  let s = await look(p);
  ok(plain(s), "1. 運動のメニューを編集: no メモ in it (its heading, its fields, メモを追加), 月曜日 and 筋トレ, then はじめのメニューに戻す", s);
  ok(await p.isVisible("#woMenuReset"), "1. はじめのメニューに戻す kept");
  // 2. the day edited (its km): saved, the notes kept as made in settings
  await p.fill("#woEdKm", "5"); await wait(p, 900);
  let m = await menuNow(p);
  ok(!!m && m.days[1].km === 5 && J(m.notes) === J(NOTES), "2. the km put in saved (5), the notes kept in settings as made", m);
  // 3. the sheet closed and opened again: the notes still kept, still not shown
  await p.keyboard.press("Escape"); await wait(p, 800);
  m = await menuNow(p);
  ok(!!m && J(m.notes) === J(NOTES), "3. closed: the notes kept", m && m.notes);
  await p.click("#woMenu .wo-edit"); await wait(p, 900);
  s = await look(p);
  ok(plain(s), "3. opened again: no メモ in it", s);
  // 4. 320 wide and dark: the same, nothing out sideways
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(q);
  s = await look(q);
  ok(plain(s), "4. 320 wide and dark: no メモ, nothing out sideways", s);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
