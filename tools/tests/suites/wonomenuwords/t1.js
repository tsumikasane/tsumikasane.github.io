// 運動 (the user's call, 2026-12-10: 「名前を押すと、下の欄に入ります。＋1 で1セットずつ記録します。 1日の合計 ○ セット メモをとじる
// （メモの見出しと中身）週の合計：ラン ○ km・筋トレ ○ セット」の文言を削除して, the words only; the numbers as ○): the day's
// メニュー has nothing under its rows: no words on pressing a name and ＋1, no 1日の合計, no メモ (メモを見る・メモをとじる, its
// headings and lines), no 週の合計; the card its head and its rows, the last row at its bottom (no gap), a rest day its head alone.
// Kept: the rows (ラン, each move with 「○回 × ○セット」 and ＋1; the run's 走り方 under ラン, from the notes, taken out with its
// field at the user's call, 2026-12-10: its test is wonothemerun), a name pressed filling 運動を記録,
// ＋1 putting in a set, the notes as made (settings' woMenu; in 運動のメニューを編集 till its メモ was taken out, 2026-12-17). With no menu of one's own (the app's
// own), the same. 320 wide and dark: no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const MON = "2026-12-07", TUE = "2026-12-08"; // (a 月曜 with the menu's moves, a 火曜 to rest)
const REST = { theme: "", km: 0, run: "", moves: [] }; // (as 運動のメニューを編集 keeps a day, saveWoMenu)
const MENU = { id: "woMenu", updatedAt: T("2026-12-01", "09:00"),
  days: [REST, { theme: "", km: 3, run: "ジョグ", moves: [["脚", "スクワット", 2, "15回"], ["胸", "腕立て伏せ", 2, "10回"]] }, REST, REST, REST, REST, REST],
  notes: [["ジョグ", ["例の走り方"]], ["メモ", ["例のメモ"]]] };
const GONE = ["名前を押すと", "下の欄に入ります", "＋1 で1セットずつ記録します", "1日の合計", "メモを見る", "メモをとじる", "週の合計", "例のメモ"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const menuNow = async (p) => (await ls(p, "settings")).find((x) => x.id === "woMenu") || null;
// the day's メニュー: what is in it, its rows, whether the last row sits at its bottom, its height and its head's
const look = (p) => p.evaluate(() => {
  const c = document.getElementById("woMenu");
  if (!c) return null;
  const r = c.getBoundingClientRect(), lis = [...c.querySelectorAll("ul.list > li")], last = lis[lis.length - 1];
  return { kids: [...c.children].map((k) => k.tagName.toLowerCase() + "." + k.className), text: c.innerText.replace(/\s+/g, " ").trim(),
    rows: lis.map((li) => li.innerText.replace(/\s+/g, "")), extra: c.querySelectorAll(".wo-menu-tip, .wo-menu-sum, .wo-notes, details, summary, dl, p").length,
    gap: last ? Math.round(r.bottom - last.getBoundingClientRect().bottom) : null, h: Math.round(r.height), headH: Math.round(c.querySelector(".card-head").getBoundingClientRect().height),
    shown: r.height > 0, side: document.documentElement.scrollWidth - innerWidth };
});
const quiet = (g) => !!g && g.shown && J(g.kids) === J(["div.card-head", "ul.list"]) && g.extra === 0 && !GONE.some((w) => g.text.includes(w));
async function device(b, day, o = {}, data = { settings: [MENU] }) {
  const p = await phone(b, new Date(`${day}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const all = [];

  // 1. a 月曜 with a run and two moves: the card its head and its rows, nothing under them, the last row at its bottom
  const p = await device(b, MON); all.push(p);
  let g = await look(p);
  ok(quiet(g), "1. the メニュー: its head and its rows alone (no words, no 1日の合計, no メモ, no 週の合計)", g);
  ok(!!g && J(g.rows) === J(["ラン3km", "脚スクワット15回×2セット＋1", "胸腕立て伏せ10回×2セット＋1"]), "1. its rows: ラン (its 走り方 no more, 2026-12-10), each move with 「○回 × ○セット」 and ＋1", g?.rows);
  ok(!!g && Math.abs(g.gap) <= 1, "1. no gap: the last row at the card's bottom", g?.gap);
  ok(!!g && g.text.startsWith("月曜日のメニュー") && g.text.includes("編集"), "1. its head: 月曜日のメニュー and 編集", g?.text);

  // 2. a name pressed: 運動を記録 filled from the menu; ＋1: a set put in, its count on
  await p.locator('#woMenu li:has-text("スクワット") button.row-link').click(); await wait(p, 600);
  const f = await p.evaluate(() => ({ type: woType.value, ex: woExercise.value, sets: woSets.value, reps: woReps.value }));
  ok(f.type === "筋トレ" && f.ex === "スクワット" && f.sets === "2" && f.reps === "15", "2. a name pressed: the form below filled (スクワット, 2 セット, 15 回)", f);
  await p.locator('#woMenu li:has-text("腕立て伏せ") .wo-plus1').click(); await wait(p, 800);
  const plus = await p.locator('#woMenu li:has-text("腕立て伏せ") .wo-plus1').getAttribute("aria-label");
  ok(plus === "腕立て伏せを1セット記録する（いま 1 / 2 セット）", "2. ＋1: a set put in (いま 1 / 2)", plus);
  g = await look(p);
  ok(quiet(g) && Math.abs(g.gap) <= 1, "2. after it, still nothing under the rows, no gap", g);

  // 3. the notes as made: settings' woMenu unchanged, and in 運動のメニューを編集 as they were
  ok(J(await menuNow(p)) === J(MENU), "3. the menu (settings' woMenu) unchanged, its notes kept", await menuNow(p));
  await p.click("#woMenu .wo-edit"); await wait(p, 900);
  // (運動のメニューを編集's メモ taken out at the user's call, 2026-12-17: the notes kept in settings, above, shown nowhere)
  const ed = await p.evaluate(() => ({ shown: !document.getElementById("woMenuGroup")?.hidden, notes: !!document.getElementById("woEditNotes"),
    words: document.getElementById("woMenuGroup")?.innerText.includes("例のメモ") }));
  ok(ed.shown && !ed.notes && !ed.words, "3. 運動のメニューを編集: no メモ in it (taken out 2026-12-17), the notes kept in settings", ed);

  // 4. a 火曜 to rest: the card its head alone, no gap under it
  const q = await device(b, TUE); all.push(q);
  g = await look(q);
  ok(quiet(g) && g.rows.length === 0 && g.h === g.headH && g.text.startsWith("火曜日のメニュー"), "4. a rest day: 火曜日のメニュー and 編集 alone, nothing under it", g);

  // 5. no menu of one's own (the app's own): the same, nothing under the rows, no gap
  const r = await device(b, MON, {}, {}); all.push(r);
  g = await look(r);
  ok(quiet(g) && g.rows.length > 0 && Math.abs(g.gap) <= 1, "5. the app's own menu: its rows, nothing under them, no gap", g && { kids: g.kids, extra: g.extra, gap: g.gap, gone: GONE.filter((w) => g.text.includes(w)) });

  // 6. 320 wide and dark: the same, no sideways scroll
  const s = await device(b, MON, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  g = await look(s);
  ok(quiet(g) && g.rows.length === 3 && Math.abs(g.gap) <= 1 && g.side <= 0, "6. 320 wide and dark: its rows, nothing under them, no gap, no sideways scroll", g);

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
