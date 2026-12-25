// 目標 (the user's call, 2026-12-05, asked twice: 「目標ページの「この目標を保留にする 保留にした目標は一覧の「保留」にまとまり、
// 期限切れにもなりません。 期間を決めて保留： 1週間 2週間 1か月」機能を削除して」): a goal's chart without この目標を保留にする,
// the words under it nor 期間を決めて保留 (1週間・2週間・1か月), for a goal going on and for one achieved; この目標を削除 right
// under 分割の回数. The list without its 「保留」 section: the goals put on hold before (one for a while, its day to come
// back kept) listed under 進行中 as any other, nothing of 保留 on their blocks, their charts open to changes, their records kept
// as they were (pausedAt, pauseFor, resumeOn), and not taken back by themselves when that day comes. Nothing of 保留 elsewhere:
// まとめて選ぶ's bar, しばらく進めていない目標, a goal past its 期限's card, 目標でできること (its 期間を決めて保留 gone, the two
// rows that said 保留 without it), つみあげる's 目標 tile. やめた (その4 ⑦, the same record) kept, for those given up before: under 達成's やめた,
// 再開する. 320 wide, no sideways scroll; no errors; the real notification server never asked
// (目標でできること, where this looked too, taken out at the user's call, 2026-12-09, tools/REMOVED.md: looked for as gone)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-05";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const rest = (n) => Array(n).fill(null);
// a goal going on; one achieved; one put on hold before; one put on hold for a while before (back on 12/12, by itself
// before); one given up; one past its 期限
const G1 = { id: "g1", title: "TOEIC 800点をとる", criterion: "TOEIC 800点", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-11-01", 9),
  mandala: [{ t: "単語", c: [{ t: "単語帳1周", d: true, at: T("2026-12-01", 9) }, { t: "公式の単語帳" }, ...rest(6)] }, { t: "模試" }, { t: "文法" }, ...rest(5)] };
const G2 = { id: "g2", title: "10km を走る", criterion: "10km を止まらずに", deadline: "2026-11-30", depth: 2, done: true, doneAt: T("2026-11-28", 18), createdAt: T("2026-10-01", 9),
  mandala: [{ t: "5km", d: true, at: T("2026-10-20", 9) }, { t: "8km", d: true, at: T("2026-11-10", 9) }, { t: "10km", d: true, at: T("2026-11-28", 18) }, ...rest(5)] };
const G3 = { id: "g3", title: "簿記3級に合格する", criterion: "簿記3級に合格", deadline: "2027-02-28", depth: 2, done: false, pausedAt: T("2026-11-10", 21), createdAt: T("2026-10-05", 9),
  mandala: [{ t: "仕訳", c: [{ t: "テキスト1章", d: true, at: T("2026-10-20", 9) }, ...rest(7)] }, { t: "過去問" }, { t: "模試" }, ...rest(5)] };
const G4 = { id: "g4", title: "ギターで1曲弾く", criterion: "1曲通して弾く", deadline: "2027-01-31", depth: 2, done: false, pausedAt: T("2026-11-28", 20), pauseFor: T("2026-11-28", 20), resumeOn: "2026-12-12", createdAt: T("2026-11-01", 9),
  mandala: [{ t: "コード", c: [{ t: "C・G・Am", d: true, at: T("2026-11-20", 21) }, ...rest(7)] }, { t: "練習曲" }, ...rest(6)] };
const G5 = { id: "g5", title: "英検2級に合格する", criterion: "二次試験まで合格", deadline: "2027-01-25", depth: 2, done: false, quit: { at: T("2026-11-25", 21), why: "ほかの目標にしぼるため" }, pausedAt: T("2026-11-25", 21), createdAt: T("2026-10-01", 9),
  mandala: [{ t: "単語" }, { t: "面接" }, ...rest(6)] };
const G6 = { id: "g6", title: "部屋を片づける", criterion: "床に物を置かない", deadline: "2026-11-30", depth: 2, done: false, createdAt: T("2026-11-01", 9),
  mandala: [{ t: "机", d: true, at: T("2026-11-29", 10) }, { t: "本棚" }, ...rest(6)] };
const ALL = [G1, G2, G3, G4, G5, G6];
const NAMES = ALL.map((g) => g.title);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const goal = async (p, id) => (await ls(p, "goals")).find((g) => g.id === id);
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const status = (p) => p.evaluate(() => [document.getElementById("status").textContent, document.getElementById("sheetStatus").textContent].join("｜"));
// the list as shown: each goal's section, by its name; the section names; the blocks' words and marks
const list = (p, NAMES) => p.evaluate((NAMES) => {
  const out = { sec: {}, heads: [], blocks: {} };
  let sec = null;
  for (const n of document.getElementById("goalList").children) {
    if (n.classList.contains("goal-head")) { sec = n.querySelector("span")?.textContent; out.heads.push(sec); continue; }
    if (!n.classList.contains("goal")) continue;
    const name = NAMES.find((w) => n.querySelector(".title")?.textContent.includes(w));
    if (!name) continue;
    out.sec[name] = sec;
    out.blocks[name] = { words: n.innerText.replace(/\s+/g, " "), paused: n.classList.contains("paused"), resume: !!n.querySelector(".g16-resume") };
  }
  out.page = document.getElementById("sec-goal").innerText.includes("保留");
  return out;
}, NAMES);
// the chart's sheet: anything of 保留, what comes under 分割の回数's words, この目標をやめる, the words under 期限
const look = (p) => p.evaluate(() => {
  const d = document.getElementById("daySheet"), vis = (x) => !!x && x.getClientRects().length > 0;
  const foot = d.querySelector(".card.m-split"); // (its words and この目標をやめる: taken out at the user's call, 2026-12-25, tools/REMOVED.md)
  let n = foot?.nextElementSibling; while (n && !vis(n)) n = n.nextElementSibling;
  return { ids: ["mPause", "mPauseFoot", "mPauseFor"].filter((id) => document.getElementById(id)), hold: /保留|に再開/.test(d.innerText),
    foot: !!foot, after: n?.querySelector(":scope > #mDelete") ? "mDelete" : n?.id || null, quit: !!document.getElementById("mQuitCard") || d.innerText.includes("この目標をやめる"),
    note: document.getElementById("mDeadlineNote")?.textContent.trim() ?? null, quitInfo: vis(document.getElementById("mQuitInfo")),
    readOnly: [...document.querySelectorAll("#mandalaView .m-cell textarea")].filter((t) => t.readOnly).length };
});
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

  // 1. the list: no 「保留」 section; the two put on hold before under 進行中, nothing of 保留 on their blocks; the one given up
  // not there (under 達成's やめた); nothing of 保留 on the page
  let l = await list(p, NAMES);
  ok(!l.heads.includes("保留") && !l.page, "1. the list: no 「保留」 section, nothing of 保留 on the page", l.heads);
  ok(l.sec["簿記3級に合格する"] === "進行中" && l.sec["ギターで1曲弾く"] === "進行中" && l.sec["TOEIC 800点をとる"] === "進行中" && l.sec["部屋を片づける"] === "期限切れ" && !("英検2級に合格する" in l.sec), "1. those put on hold before: under 進行中, as any other", l.sec);
  const b3 = l.blocks["簿記3級に合格する"], b4 = l.blocks["ギターで1曲弾く"];
  ok(!/保留|に再開/.test(b3.words + b4.words) && !b3.paused && !b4.paused && !b3.resume && !b4.resume, "1. their blocks: nothing of 保留, no 「…に再開」", [b3, b4]);

  // 2. しばらく進めていない目標: the two put on hold before (left standing still), no 保留 beside them
  const st = await txt(p, "#goalStale");
  ok(/^しばらく進めていない目標 2 件 簿記3級に合格する .*ギターで1曲弾く/.test(st) && !st.includes("保留") && !(await p.$("#goalStale .g14-pause")), "2. しばらく進めていない目標: no 保留 beside them", st);

  // 3. まとめて選ぶ: no 保留にする nor 保留をやめる on the bar
  await p.click("#goalPickStart"); await wait(p, 400);
  await p.locator(".goal-open", { hasText: "簿記3級に合格する" }).first().click(); await wait(p, 300);
  await p.locator(".goal-open", { hasText: "TOEIC 800点をとる" }).first().click(); await wait(p, 300);
  const bar = await p.$$eval("#goalPickBar .gpk-acts > *", (x) => x.map((b) => b.textContent.trim()));
  ok((await txt(p, "#goalPickBar .gpk-head strong")) === "2件を選んでいます" && bar.length > 0 && !bar.some((t) => t.includes("保留")), "3. まとめて選ぶ: no 保留 on the bar", bar);
  await p.click("#goalPickEnd"); await wait(p, 300);

  // 4. a goal going on: no この目標を保留にする, not the words under it, no 期間を決めて保留; この目標を削除 right under 分割の回数
  await open(p, "TOEIC 800点をとる");
  let s = await look(p);
  ok(!s.ids.length && !s.hold, "4. going on: no この目標を保留にする, not its words, no 期間を決めて保留", s);
  ok(s.foot && s.after === "mDelete" && !s.quit, "4. この目標を削除 right under 分割の回数", s);
  await closeSheet(p);

  // 5. the one put on hold before: nothing of 保留 over its chart, its 期限 said as any other's; a check takes
  await open(p, "簿記3級に合格する");
  s = await look(p);
  ok(!s.ids.length && !s.hold && !s.quitInfo && !s.quit && !s.readOnly && !!s.note && !s.note.includes("保留"), "5. put on hold before: nothing of 保留, open to changes", s);
  await p.click('.m-cell[data-k="1"] [data-role="check"]', { force: true }); await wait(p, 500);
  let g = await goal(p, "g3");
  ok(g.mandala[1].d === true && !!g.mandala[1].at && g.pausedAt === G3.pausedAt, "5. a check takes (過去問 達成); the day it was put on hold kept in its record", g);
  await closeSheet(p);

  // 6. the one on hold for a while before: nothing of 期間を決めて保留 nor of the day it was to come back
  await open(p, "ギターで1曲弾く");
  s = await look(p);
  ok(!s.ids.length && !s.hold && !s.quit, "6. on hold for a while before: nothing of it over its chart", s);
  await closeSheet(p);

  // 7. a goal past its 期限: its card without 保留にする
  await open(p, "部屋を片づける");
  const od = await p.evaluate(() => ({ shown: !document.getElementById("mOverdue").hidden, chips: [...document.querySelectorAll("#mOverdue .chip-btn")].map((b) => b.textContent.trim()) }));
  ok(od.shown && J(od.chips) === J(["1週間延ばす", "1か月延ばす", "日付を決める", "達成基準を見直す", "達成にする"]), "7. past its 期限: no 保留にする on its card", od);
  await closeSheet(p);

  // 8. an achieved goal (under 達成): nothing of 保留 either
  await p.click('#goalFilters [data-filter="done"]'); await wait(p, 400);
  await open(p, "10km を走る");
  s = await look(p);
  ok(!s.ids.length && !s.hold, "8. achieved: nothing of 保留", s);
  await closeSheet(p);
  await p.click('#goalFilters [data-filter="active"]'); await wait(p, 400);

  // 9. 目標でできること: gone, nothing of it in 目標's 設定 (taken out at the user's call, 2026-12-09, tools/REMOVED.md).
  // Before, here: no 期間を決めて保留, nothing of 保留; the two rows that said 保留, without it
  await p.click("#goalSettings"); await wait(p, 600);
  const helpLeft = await p.evaluate(() => ({ els: document.querySelectorAll("#goalHelp, #goalHelpOpen, #goalHelpFind, #goalHelpList").length, words: (document.getElementById("goalSetGroup")?.textContent || "").includes("できること") }));
  ok(!helpLeft.els && !helpLeft.words, "9. 目標でできること: gone (taken out, 2026-12-09), nothing of it in 設定", helpLeft);
  await closeSheet(p);

  // 10. やめた kept: one given up (with why), under 達成's やめた with the one given up before, 再開する
  // (この目標をやめる taken out at the user's call, 2026-12-25: given up in the record, as one before was)
  await p.evaluate((P) => {
    const gs = JSON.parse(localStorage.getItem(P + "goals")), g = gs.find((x) => x.id === "g1"), at = Date.now();
    Object.assign(g, { quit: { at, why: "ほかの目標を先にするため" }, pausedAt: at }); localStorage.setItem(P + "goals", JSON.stringify(gs));
  }, P);
  await p.reload(); await wait(p, 1500);
  await p.click('#goalFilters [data-filter="done"]'); await wait(p, 400);
  await open(p, "TOEIC 800点をとる");
  s = await look(p);
  ok(s.quitInfo && (await txt(p, "#mQuitInfo")).includes("にやめた目標です") && !s.hold && !s.quit, "10. its sheet says so", await txt(p, "#mQuitInfo"));
  await closeSheet(p);
  await p.click('#goalFilters [data-filter="active"]'); await wait(p, 400);
  l = await list(p, NAMES);
  ok(!("TOEIC 800点をとる" in l.sec), "10. no longer among those going on", l.sec);
  await p.click('#goalFilters [data-filter="done"]'); await wait(p, 400);
  l = await list(p, NAMES);
  ok(l.sec["TOEIC 800点をとる"] === "やめた" && l.sec["英検2級に合格する"] === "やめた" && l.sec["10km を走る"] === "達成" && l.blocks["TOEIC 800点をとる"].words.includes("にやめた") && !l.page, "10. under 達成's やめた, with the one given up before", l.sec);
  await open(p, "TOEIC 800点をとる");
  await p.locator("#mQuitInfo .chip-btn", { hasText: "再開する" }).click(); await wait(p, 600);
  g = await goal(p, "g1");
  ok(!g.quit && !g.pausedAt, "10. 再開する: under way again", g);
  await closeSheet(p);
  await p.click('#goalFilters [data-filter="active"]'); await wait(p, 400);
  l = await list(p, NAMES);
  ok(l.sec["TOEIC 800点をとる"] === "進行中", "10. back under 進行中", l.sec);

  // 11. the records: those put on hold before as they were (but the check put in), the rest as they were
  let gs = await ls(p, "goals");
  g = gs.find((x) => x.id === "g3");
  ok(g.pausedAt === G3.pausedAt && J(g.mandala[0]) === J(G3.mandala[0]) && g.mandala[1].d === true && g.title === G3.title && g.deadline === G3.deadline, "11. put on hold before: its record kept (the check in)", g);
  ok(J(gs.find((x) => x.id === "g4")) === J(G4) && J(gs.find((x) => x.id === "g2")) === J(G2) && J(gs.find((x) => x.id === "g5")) === J(G5) && J(gs.find((x) => x.id === "g6")) === J(G6), "11. on hold for a while before (pauseFor, resumeOn), achieved, given up, past its 期限: as they were", gs);
  ok(!p.errs.length && !p.real.length, "11. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 12. the day the one on hold for a while was to come back: nothing happens by itself, nothing said
  await p.clock.setFixedTime(new Date("2026-12-12T10:00:00+09:00"));
  await p.reload(); await wait(p, 1500);
  ok(J(await goal(p, "g4")) === J(G4) && !(await status(p)).includes("再開"), "12. 12/12: not taken back by itself, nothing said; its record as it was", [await goal(p, "g4"), await status(p)]);
  l = await list(p, NAMES);
  ok(l.sec["ギターで1曲弾く"] === "進行中" && !l.page, "12. under 進行中 still", l.sec);

  // 13. 目標's tile (on つみかさね's page since 2026-12-22) with only the one put on hold before: its 期限, never 保留中
  await seed(p, { goals: [G3] }, "home"); await wait(p, 800);
  await toTile(p, "goal");
  const tile = await txt(p, '.tile[data-tile="goal"]');
  ok(!!tile && tile.includes("簿記3級に合格する") && !tile.includes("保留"), "13. the tile: the one put on hold before, never 保留中", tile);
  ok(!p.errs.length && !p.real.length, "13. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 14. 320 wide: the one put on hold before, nothing of 保留, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  l = await list(q, NAMES);
  ok(!l.heads.includes("保留") && !l.page && (await side(q)) <= 0, "14. 320 wide: the list without 保留, no sideways scroll", { heads: l.heads, side: await side(q) });
  await open(q, "簿記3級に合格する");
  s = await look(q);
  ok(!s.ids.length && !s.hold && s.after === "mDelete" && (await side(q)) <= 0, "14. 320 wide: its chart without 保留, no sideways scroll", { s, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "14. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
