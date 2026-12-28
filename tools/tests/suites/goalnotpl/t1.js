// 目標 (the user's call, 2026-12-04: 「目標ページの新しい目標の「ひな形から始める（押すと8つの要素と行動が入ります）資格試験
// ダイエット貯金語学就活筋トレ」機能を削除して」): a new goal's form (＋) without ひな形から始める, neither its words nor the six,
// the name's field first. A goal added as typed, its chart empty, joined to nothing. The 雛形's words kept for the cells'
// 候補: a TOEIC goal's empty cell offered 語学's 要素, pressed in; inside リスニング, its 行動. A goal made from one before as
// it was, its cells and its 記録 (運動の時間) kept. 目標でできること's 新しい目標 without ひな形から作る, the others kept (文字から作る and
// ファイルから読み込む were taken out after it, 2026-12-04).
// 320 wide, no sideways scroll; no errors; the real notification server never asked
// (目標でできること, where this looked too, taken out at the user's call, 2026-12-09, tools/REMOVED.md: looked for as gone)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-04";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const SIX = ["資格試験", "ダイエット", "貯金", "語学", "就活", "筋トレ"];
// a goal made from 筋トレ's 雛形 before: its eight and three under each, joined to 運動の時間
const ELS = [["胸", ["ベンチプレス", "ダンベルプレス", "腕立て伏せ"]], ["背中", ["懸垂", "ラットプルダウン", "デッドリフト"]], ["脚", ["スクワット", "レッグプレス", "ランジ"]],
  ["肩・腕", ["ショルダープレス", "サイドレイズ", "アームカール"]], ["体幹", ["プランク", "腹筋ローラー", "レッグレイズ"]],
  ["食事", ["体重×2gのたんぱく質", "トレーニング後に食べる", "間食にプロテイン"]], ["休養", ["7時間寝る", "同じ部位は2日あける", "ストレッチする"]],
  ["記録", ["重さと回数を記録する", "週ごとに重さを上げる", "フォームを動画で見る"]]];
const G1 = { id: "g1", title: "ベンチプレス100kgを上げる", criterion: "ベンチプレス 100kg", deadline: "2027-06-30", depth: 2, done: false, createdAt: T("2026-11-20", 9),
  mandala: ELS.map(([t, a]) => ({ t, c: [...a.map((x) => ({ t: x })), null, null, null, null, null] })), link: { kind: "workout", since: "2026-11-20" } };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
// the new goal's sheet as it shows: the 雛形's box, its words, any of the six as a button, and what comes first
const form = (p) => p.evaluate((SIX) => {
  const vis = (x) => !!x && x.getClientRects().length > 0, v = document.getElementById("goalView");
  const first = [...v.children].find(vis), inForm = first?.id === "goalForm" ? [...first.children].find(vis) : null;
  return { box: !!document.getElementById("goalTpl"), words: v.innerText.includes("ひな形") || v.innerText.includes("要素と行動が入ります"),
    six: [...document.querySelectorAll("#daySheet button")].filter(vis).map((b) => b.textContent.trim()).filter((t) => SIX.includes(t)),
    first: first?.id || first?.className || null, top: inForm?.id || null, title: document.getElementById("goalTitle").value, crit: document.getElementById("goalCriterion").value };
}, SIX);
const sug = (p) => p.evaluate(() => (document.getElementById("mSuggest").hidden ? [] : [...document.querySelectorAll("#mSuggest button")].map((x) => x.textContent.trim())));
const side = (p) => p.evaluate(() => { const d = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, d.open ? d.scrollWidth - d.clientWidth : 0); });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
async function device(b, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: [G1] }, "goal"); await wait(p, 600);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 新しい目標 (＋): no ひな形から始める, none of the six; which form of goal first (マンダラチャート or シンプル, the user's
  // call, 2026-12-28), then the name's field, it and 達成基準 empty
  await p.click("#goalAdd"); await wait(p, 800);
  let f = await form(p);
  ok(!f.box && !f.words && !f.six.length, "1. ＋: no ひな形から始める, none of 資格試験・ダイエット・貯金・語学・就活・筋トレ", f);
  ok(f.first === "goalForm" && f.top === "goalKind" && f.title === "" && f.crit === "", "1. ＋: マンダラチャート・シンプル first (the user's call, 2026-12-28), the name's field and 達成基準 empty", f);

  // 2. added as typed: its chart empty, joined to nothing
  await p.fill("#goalTitle", "TOEIC 800点をとる"); await p.fill("#goalCriterion", "TOEIC 800点"); await p.fill("#goalDeadline", "2027-03-31"); await p.dispatchEvent("#goalDeadline", "change"); await wait(p, 200);
  await p.click("#goalSave"); await wait(p, 1200);
  let gs = await ls(p, "goals"), ng = gs.find((g) => g.title === "TOEIC 800点をとる");
  ok(gs.length === 2 && ng?.criterion === "TOEIC 800点" && ng.deadline === "2027-03-31" && ng.depth === 2 && !(ng.mandala || []).some(Boolean) && !ng.link, "2. added as typed: its chart empty, joined to nothing", ng);
  ok(await p.evaluate(() => document.getElementById("daySheet").open && !document.getElementById("mandalaView").hidden && ![...document.querySelectorAll("#mGrid .m-cell .m-text")].some((x) => x.textContent.trim())), "2. its chart opened, its cells empty");

  // 3. the 雛形's words kept for the cells' 候補: TOEIC → 語学's 要素, pressed in
  await p.locator('.m-cell[data-k="0"]').click(); await wait(p, 400);
  let s = await sug(p);
  ok(["単語", "文法", "リスニング", "リーディング", "スピーキング", "ライティング"].every((w) => s.includes(w)), "3. an empty cell: 語学's 要素 offered", s);
  await p.locator("#mSuggest button", { hasText: "リスニング" }).click(); await wait(p, 600);
  ng = (await ls(p, "goals")).find((g) => g.title === "TOEIC 800点をとる");
  ok(ng?.mandala?.[0]?.t === "リスニング", "3. リスニング pressed: written in", ng?.mandala);
  await p.click("#sheetTitle"); await wait(p, 500);
  // inside リスニング: its 行動 (from the 雛形 alone)
  await p.click('.m-cell[data-k="0"] [data-role="open"]'); await wait(p, 600);
  await p.locator('.m-cell[data-k="0"]').click(); await wait(p, 400);
  s = await sug(p);
  ok(["毎日15分聞く", "シャドーイングする", "スクリプトで確かめる"].every((w) => s.includes(w)), "3. inside リスニング: its 行動 offered", s);
  await p.locator("#mSuggest button", { hasText: "シャドーイングする" }).click(); await wait(p, 600);
  ng = (await ls(p, "goals")).find((g) => g.title === "TOEIC 800点をとる");
  ok(ng?.mandala?.[0]?.c?.[0]?.t === "シャドーイングする", "3. シャドーイングする pressed: written in", ng?.mandala?.[0]);
  await p.click("#sheetTitle"); await wait(p, 400);
  await closeSheet(p); await wait(p, 300);

  // 4. the goal made from a 雛形 before as it was: its cells, its 記録 (運動の時間) from its 数え始め
  gs = await ls(p, "goals");
  ok(J(gs.find((g) => g.id === "g1")) === J(G1), "4. the goal from a 雛形 before: as it was");
  await p.locator(".goal-open", { hasText: "ベンチプレス100kg" }).first().click(); await wait(p, 900);
  const own = await p.evaluate(() => ({ cells: [...document.querySelectorAll("#mGrid .m-cell .m-text")].map((x) => x.textContent.trim()).filter(Boolean),
    kind: document.getElementById("mLinkKind").value, since: document.getElementById("mLinkSince").value }));
  ok(J(own.cells) === J(ELS.map((x) => x[0])) && own.kind === "workout" && own.since === "2026-11-20", "4. opened: its eight, 記録 運動の時間 from 11/20", own);
  const g1 = (await ls(p, "goals")).find((g) => g.id === "g1");
  ok(J(g1.mandala) === J(G1.mandala) && J(g1.link) === J(G1.link), "4. opened: its cells and 記録 kept", g1);
  await closeSheet(p); await wait(p, 300);

  // 5. 目標でできること: gone, nothing of it in 目標's 設定 (taken out at the user's call, 2026-12-09, tools/REMOVED.md).
  // Before, here: 新しい目標 without ひな形から作る, the others kept (文字から作る and ファイルから読み込む taken out after
  // it, 2026-12-04); 候補で埋める kept under チャート
  await p.click("#goalSettings"); await wait(p, 600);
  const helpLeft = await p.evaluate(() => ({ els: document.querySelectorAll("#goalHelp, #goalHelpOpen, #goalHelpFind, #goalHelpList").length, words: (document.getElementById("goalSetGroup")?.textContent || "").includes("できること") }));
  ok(!helpLeft.els && !helpLeft.words, "5. 目標でできること: gone (taken out, 2026-12-09), nothing of it in 設定", helpLeft);
  await closeSheet(p);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide: no ひな形から始める, which form of goal first, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#goalAdd"); await wait(q, 800);
  f = await form(q);
  ok(!f.box && !f.words && !f.six.length && f.first === "goalForm" && f.top === "goalKind" && (await side(q)) <= 0, "6. 320 wide: no ひな形から始める, マンダラチャート・シンプル first, no sideways scroll", { f, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
