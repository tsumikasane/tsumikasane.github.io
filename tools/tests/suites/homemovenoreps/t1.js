// つみあげる (the user's call, 2026-12-07: 「（ランの走り方）/ ○回×○セット / ○回×○セット / ○分×○セット の回数や強度を表示する
// 機能を削除して」, the feature itself; the numbers as ○; the rows in ダイエット's 運動 since the user's call, 2026-12-22): きょうの運動's rows, each a check, its 部位 and its name and no more:
// nothing on the right (no run's 走り方, no 「○回 × ○セット」, no .mv-sub), every row one line, a long name cut with …
// (320 wide too). Kept: the count (0 / 5), a row pressed opening 運動を記録 filled from the menu (回数 and セット, 秒 for a
// move in 秒, the run's km), a record moving the count on and checking its row; the menu as made (settings' woMenu)
// unchanged; on 運動's page the day's メニュー with 「○回 × ○セット」, as before (the run's 走り方 under ラン: taken out with
// its field at the user's call, 2026-12-10; its test is wonothemerun). No sideways scroll;
// no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-07", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`); // (a 月曜: getDay() 1)
const LONG = "ブルガリアンスクワット（左右それぞれ）";
const REST = { theme: "", km: 0, run: "", moves: [] }; // (as 運動のメニューを編集 keeps a day, saveWoMenu)
const MENU = { id: "woMenu", updatedAt: T("2026-12-01", "09:00"),
  days: [REST, { theme: "", km: 3, run: "ジョグ", moves: [["脚", "スクワット", 2, "15回"], ["胸", "腕立て伏せ", 2, "10回"], ["体幹", "サイドプランク", 2, "30秒"], ["補助", LONG, 1, "12回"]] },
    REST, REST, REST, REST, REST],
  notes: [["ジョグ", ["おしゃべりできる速さで"]], ["メモ", ["例のメモ"]]] };
const DATA = { settings: [MENU] };
const ROWS = [["", "ラン 3 km"], ["脚", "スクワット"], ["胸", "腕立て伏せ"], ["体幹", "サイドプランク"], ["補助", LONG]];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const menuNow = async (p) => (await ls(p, "settings")).find((x) => x.id === "woMenu") || null;
// ダイエット's 運動 (きょうの運動's tile till 2026-12-22): its count, each row's 部位 and name, what else is in it, whether the name is its last, its height
const look = (p) => p.evaluate(() => {
  const t = document.querySelector('.tile[data-tile="diet"] .dt-wo');
  if (!t) return null;
  const rows = [...t.querySelectorAll(".mv-row")].map((b) => {
    const name = b.querySelector(".mv-name");
    return { part: b.querySelector(".chip")?.textContent.trim() ?? "", name: name?.textContent.trim() ?? null, text: b.innerText.replace(/\s+/g, ""),
      last: b.lastElementChild === name, h: Math.round(b.getBoundingClientRect().height), cut: name ? name.scrollWidth > name.clientWidth + 1 : null,
      done: !!b.closest("li.done") };
  });
  return { text: t.innerText.replace(/\s+/g, ""), subs: t.querySelectorAll(".mv-sub").length, rows, side: document.documentElement.scrollWidth - innerWidth };
});
const said = (s) => /ジョグ|おしゃべり|セット|\d+回|\d+秒|\d+分/.test(s.text);
const oneLine = (s) => s.rows.every((r) => Math.abs(r.h - s.rows[1].h) <= 1);
const sheet = (p) => p.evaluate(() => ({ title: sheetTitle.textContent, type: reType.value, ex: reExercise.value, reps: reReps.value, per: rePer.value, sets: reSets.value, km: reDist.value, focus: document.activeElement?.id }));
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "home"); await wait(p, 1200);
  return p;
}
async function press(p, key) { await p.locator(`.mv-row[data-mv="${key}"]`).scrollIntoViewIfNeeded(); await p.locator(`.mv-row[data-mv="${key}"]`).click(); await wait(p, 600); }
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: the tile's rows a check, the 部位 and the name, the name the last; nothing on the right; one line each
  const p = await device(b);
  let s = await look(p);
  ok(!!s && J(s.rows.map((r) => [r.part, r.name])) === J(ROWS) && s.text.startsWith("運動0/5"), "1. ダイエット's 運動: 0 / 5, the rows' 部位 and names as the menu has them", s && { text: s.text, rows: s.rows.map((r) => [r.part, r.name]) });
  ok(s && s.subs === 0 && !said(s) && s.rows.every((r) => r.last && r.text === r.part + r.name.replace(/\s+/g, "")), "1. nothing on the right of a row: no 走り方, no 「○回 × ○セット」 (no .mv-sub)", s && { subs: s.subs, text: s.text });
  ok(s && oneLine(s) && s.side <= 0, "1. every row one line; no sideways scroll", s && { h: s.rows.map((r) => r.h), side: s.side });

  // 2. a row pressed: 運動を記録 filled from the menu, as before (スクワット: 15 × 2, 重さ to type); recorded: 1 / 5, its row
  // checked, still nothing on the right
  await press(p, "m0");
  let sh = await sheet(p);
  ok(sh.title === "運動を記録" && sh.type === "筋トレ" && sh.ex === "スクワット" && sh.reps === "15" && sh.sets === "2" && sh.focus === "reWeight", "2. スクワット pressed: 筋トレ 15 回 × 2 セット in, 重さ to type", sh);
  await p.keyboard.type("20"); await p.locator("#recSave").click(); await wait(p, 900);
  const w = await ls(p, "workouts");
  ok(w.length === 1 && w[0].exercise === "スクワット" && w[0].kg === 20 && w[0].reps === 15 && w[0].sets === 2 && w[0].date === DAY, "2. recorded: スクワット 20 kg × 15 回 × 2 セット", w);
  s = await look(p);
  ok(s && s.text.startsWith("運動1/5") && s.rows[1].done && !s.rows[0].done && s.subs === 0 && !said(s), "2. 1 / 5, スクワット's row checked; still nothing on the right", s && { text: s.text, done: s.rows.map((r) => r.done) });

  // 3. サイドプランク (in 秒): 30 秒 × 2, セット to look at; the run: 3 km, 時間 to type
  await press(p, "m2");
  sh = await sheet(p);
  ok(sh.ex === "サイドプランク" && sh.reps === "30" && sh.per === "sec" && sh.sets === "2" && sh.focus === "reSets", "3. サイドプランク pressed: 30 秒 × 2 セット in", sh);
  await p.locator("#sheetCancel").click(); await wait(p, 600);
  await press(p, "run");
  sh = await sheet(p);
  ok(sh.type === "ランニング" && sh.km === "3" && sh.focus === "reMin", "3. the run pressed: ランニング 3 km in, 時間 to type", sh);
  await p.locator("#sheetCancel").click(); await wait(p, 600);

  // 4. the menu as made, unchanged (its 走り方, 回数 and セット kept)
  ok(J(await menuNow(p)) === J(MENU), "4. the menu (settings' woMenu) unchanged: its 走り方, 回数 and セット kept", await menuNow(p));

  // 5. 運動's page: the day's メニュー with each move's 「○回 × ○セット」, as before; the run's 走り方 no more (2026-12-10)
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.goto(p.url().replace(/#.*$/, "") + "#diet"); await p.reload(); await wait(p, 1200);
  const wm = await p.evaluate(() => document.getElementById("woMenu")?.innerText.replace(/\s+/g, "") ?? null);
  ok(!!wm && ["月曜日のメニュー", "3km", "スクワット15回×2セット", "腕立て伏せ10回×2セット", "サイドプランク30秒×2セット", "12回×1セット"].every((x) => wm.includes(x)) && !/ジョグ|おしゃべり/.test(wm), "5. 運動's メニュー: 「○回 × ○セット」, as before; no 走り方 (2026-12-10)", wm);

  // 6. 320 wide: the same rows, nothing on the right; the long name cut with … on one line; no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  s = await look(q);
  ok(!!s && J(s.rows.map((r) => [r.part, r.name])) === J(ROWS) && s.subs === 0 && !said(s) && s.rows.every((r) => r.last), "6. 320 wide: the rows' 部位 and names, nothing on the right", s && { rows: s.rows.map((r) => [r.part, r.name]), subs: s.subs, text: s.text });
  ok(s && oneLine(s) && s.rows[4].cut && s.side <= 0, "6. 320 wide: every row one line, the long name cut with …; no sideways scroll", s && { h: s.rows.map((r) => r.h), cut: s.rows.map((r) => r.cut), side: s.side });

  // 7. no errors; the real notification server never asked
  ok(!p.errs.length && !q.errs.length && !p.real.length && !q.real.length, "7. no page errors, the real notification server never asked", { errs: [...p.errs, ...q.errs], real: [...p.real, ...q.real] });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
