// 目標 (the user's call, 2026-12-05: 「目標ページの「やる気 😣 🙁 😐 🙂 😆 毎日1回、押して記録できます。 やる気が出ないときは」
// 機能を削除して」): a goal's chart without its やる気 (the heading, the five faces, the words under them, the 14 days' bars and
// the word when it stayed low) nor やる気が出ないときは (its button and what it opened), for a goal going on, for one whose
// やる気 put in today is low and for one achieved; やらないこと followed by 分類, and no やる気 in the 目次. The やる気 put in
// before kept in each goal's record, and やる気と進み (その19 ⑧), which reads it, shown as it was. 目標でできること without
// やる気が出ないとき; やる気と進み kept. A cell's 長押し menu keeps 小さな一歩を決める, and 集中タイマーを始める under 時間・写真・重み.
// 320 wide, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-05";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const rest = (n) => Array(n).fill(null);
// a goal going on, its やる気 put in today low; one achieved, with its やる気 put in before; one going on with enough put in
// for やる気と進み (high on 11/20・21・22, with 2, 1 and 2 cells moved on; low on 11/23・24・25, with 0, 1 and 0)
const G1 = { id: "g1", title: "TOEIC 800点をとる", criterion: "TOEIC 800点", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-11-01", 9), why: "海外で働きたいから",
  mood: { "2026-12-03": 3, "2026-12-04": 1, "2026-12-05": 2 },
  mandala: [{ t: "単語", c: [{ t: "単語帳1周", d: true, at: T("2026-12-01", 9) }, { t: "公式の単語帳" }, ...rest(6)] }, { t: "模試" }, { t: "文法" }, ...rest(5)] };
const G2 = { id: "g2", title: "10km を走る", criterion: "10km を止まらずに", deadline: "2026-11-30", depth: 2, done: true, doneAt: T("2026-11-28", 18), createdAt: T("2026-10-01", 9),
  mood: { "2026-11-20": 4, "2026-11-25": 5 },
  mandala: [{ t: "5km", d: true, at: T("2026-10-20", 9) }, { t: "8km", d: true, at: T("2026-11-10", 9) }, { t: "10km", d: true, at: T("2026-11-28", 18) }, ...rest(5)] };
const G3 = { id: "g3", title: "簿記3級に合格する", criterion: "簿記3級に合格", deadline: "2027-02-28", depth: 2, done: false, createdAt: T("2026-10-05", 9),
  mood: { "2026-11-20": 5, "2026-11-21": 4, "2026-11-22": 4, "2026-11-23": 1, "2026-11-24": 2, "2026-11-25": 2 },
  mandala: [{ t: "仕訳", c: [{ t: "テキスト1章", d: true, at: T("2026-11-20", 9) }, { t: "テキスト2章", d: true, at: T("2026-11-20", 20) }, { t: "テキスト3章", d: true, at: T("2026-11-21", 9) },
    { t: "テキスト4章", d: true, at: T("2026-11-22", 9) }, { t: "テキスト5章", d: true, at: T("2026-11-22", 20) }, { t: "テキスト6章", d: true, at: T("2026-11-24", 20) }, { t: "テキスト7章" }, null] },
    { t: "過去問" }, { t: "模試" }, ...rest(5)] };
const ALL = [G1, G2, G3];
const LINK = "やる気が高い日（3日）は 1日 平均 1.7マス、低い日（3日）は 0.3マス進めています。 やる気が低い日も、小さな一歩や1マスだけ進めると、流れが切れにくくなります。";
const IDS = ["mMoodHead", "mMood", "mLowRow", "mLowOpen", "mLow", "mLowFocus"];
const GONE = ["毎日1回、押して記録できます", "やる気が出ないとき", "やる気が下がっています", "この7日の平均", "その前の7日", "無理をしないで、思い出してみましょう", "まずは小さく"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
// the chart's sheet: anything of the やる気 or of やる気が出ないとき; the heading after やらないこと; the 目次; やる気と進み
const look = (p) => p.evaluate(({ IDS, GONE }) => {
  const d = document.getElementById("daySheet"), vis = (x) => !!x && x.getClientRects().length > 0;
  const heads = [...document.querySelectorAll("#mRoot h3.group-head")].map((h) => h.textContent.trim());
  return { ids: IDS.filter((id) => document.getElementById(id)),
    parts: document.querySelectorAll(".mood-faces, .mood-face, .mood-bars, .mood-bar, .mood-read, .mood-low, .m-mood, .m-low-row, .m-low, [aria-label^='やる気'], [aria-label='きょうのやる気']").length,
    words: GONE.filter((w) => d.innerText.includes(w)), head: heads.includes("やる気"), next: heads[heads.indexOf("やらないこと") + 1] ?? null,
    toc: [...document.querySelectorAll("#mToc option")].map((o) => o.textContent.trim()).filter((t) => t.includes("やる気")),
    link: vis(document.getElementById("mMoodLink")) ? document.getElementById("mMoodLink").innerText.replace(/\s+/g, " ").trim() : null };
}, { IDS, GONE });
const none = (s) => !s.ids.length && !s.parts && !s.words.length && !s.head && !s.toc.length;
const menuOf = (p, k) => p.evaluate((k) => document.querySelector(`.m-cell[data-k="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k);
const menu = (p) => p.evaluate(() => (document.getElementById("mMenu").hidden ? [] : [...document.querySelectorAll("#mMenu button")].map((x) => x.textContent.trim())));
const side = (p) => p.evaluate(() => { const d = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, d.open ? d.scrollWidth - d.clientWidth : 0); });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const open = async (p, name) => { await p.locator(".goal-open", { hasText: name }).first().click(); await wait(p, 900); };
async function device(b, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: ALL }, "goal"); await wait(p, 600);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. a goal going on, its やる気 put in today low: no やる気 (nor its faces, words or bars), no やる気が出ないときは
  await open(p, "TOEIC 800点をとる");
  let s = await look(p);
  ok(none(s), "1. going on (today's やる気 low): no やる気, no faces, no 毎日1回、押して記録できます。, no やる気が出ないときは", s);
  ok(s.next === "分類" && s.link === null, "1. やらないこと, then 分類; やる気と進み not shown (too few days)", s);
  ok((await p.inputValue("#mWhy")) === G1.why, "1. なぜこの目標？ kept", await p.inputValue("#mWhy"));
  // a cell's 長押し menu: 小さな一歩を決める, and 集中タイマーを始める under 時間・写真・重み, kept
  await menuOf(p, 1); await wait(p, 400);
  const m1 = await menu(p);
  ok(m1.includes("小さな一歩を決める") && m1.includes("時間・写真・重み"), "1. 模試's 長押し menu: 小さな一歩を決める and 時間・写真・重み kept", m1);
  await p.locator("#mMenu button", { hasText: "時間・写真・重み" }).click(); await wait(p, 400);
  const m2 = await menu(p);
  ok(m2.includes("集中タイマーを始める"), "1. 時間・写真・重み: 集中タイマーを始める kept", m2);
  await closeSheet(p);

  // 2. an achieved goal (under 達成), with its やる気 put in before: nothing of it
  await p.click('#goalFilters [data-filter="done"]'); await wait(p, 400);
  await open(p, "10km を走る");
  s = await look(p);
  ok(none(s) && s.link === null, "2. achieved (やる気 put in before): no やる気, nothing of it", s);
  await closeSheet(p);
  await p.click('#goalFilters [data-filter="active"]'); await wait(p, 400);

  // 3. a goal with enough やる気 put in before: no やる気 to put in; やる気と進み shown as it was
  await open(p, "簿記3級に合格する");
  s = await look(p);
  ok(none(s) && s.next === "分類", "3. no やる気, no やる気が出ないときは; やらないこと, then 分類", s);
  ok(s.link === LINK, "3. やる気と進み kept, from the やる気 put in before", s.link);
  await closeSheet(p);

  // 4. 目標でできること: no やる気が出ないとき; やる気と進み kept
  await p.click("#goalSettings"); await wait(p, 600);
  await p.click("#goalHelpOpen"); await wait(p, 400);
  const rows = await p.evaluate(() => [...document.querySelectorAll("#goalHelpList dt")].map((d) => [d.textContent.trim(), d.nextElementSibling?.textContent.trim() || ""]));
  ok(rows.length > 0 && !rows.some(([t, d]) => (t + d).includes("やる気が出ない")), "4. できること: no やる気が出ないとき", rows.filter(([t, d]) => (t + d).includes("やる気")));
  ok(J(rows.find(([t]) => t === "やる気と進み")) === J(["やる気と進み", "やる気が高い日と低い日に、それぞれ何マス進めたかをくらべます。"]), "4. できること: やる気と進み kept", rows.find(([t]) => t === "やる気と進み"));
  await p.click("#goalHelpClose"); await wait(p, 200);
  await closeSheet(p);

  // 5. the goals as they were, their やる気 put in before kept in their records
  const gs = await ls(p, "goals");
  ok(gs.length === 3 && ALL.every((g) => J(gs.find((x) => x.id === g.id)) === J(g)), "5. the goals as they were, the やる気 put in before kept", gs.map((g) => [g.id, g.mood]));
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide: the goal going on, nothing of it, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await open(q, "TOEIC 800点をとる");
  s = await look(q);
  ok(none(s) && (await side(q)) <= 0, "6. 320 wide: no やる気, no やる気が出ないときは, no sideways scroll", { s, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
