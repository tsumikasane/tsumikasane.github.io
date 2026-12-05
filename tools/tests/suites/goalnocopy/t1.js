// 目標 (the user's call, 2026-12-05, asked twice: 「目標ページの「この目標を複製 マスの中身ごと、チェックを外して新しい目標に
// します。」機能を削除して」): a goal's chart without この目標を複製 nor the words under it, for a goal going on (its cells
// checked, one counted, one with a memo and one crossed out, as the copy took them) and for one achieved; no goal added.
// この目標をやめる right under 分割の回数's words now (この目標を保留にする and ロック taken out too since, 2026-12-05). A cell's own copies kept: its 長押し menu's
// 「このマスを複製（中のマスごと）」 and 「ほかの目標へ複製」. 目標でできること without 送る・書き出す (複製 was all that was left
// in it); 入れ替える・複製 kept. The goals kept as they were. 320 wide, no sideways scroll; no errors; the real notification
// server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-05";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const rest = (n) => Array(n).fill(null);
// a goal going on: a cell done, one counted, one with a memo, one crossed out; one achieved
const G1 = { id: "g1", title: "TOEIC 800点をとる", criterion: "TOEIC 800点", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-11-01", 9), memo: "公式問題集から",
  mandala: [{ t: "単語", c: [{ t: "単語帳1周", d: true, at: T("2026-11-20", 9) }, { t: "公式の単語帳", m: "毎朝10分" }, { t: "アプリ", x: true }, ...rest(5)] },
    { t: "模試", n: 3, v: 1 }, { t: "文法" }, ...rest(5)] };
const G2 = { id: "g2", title: "10km を走る", criterion: "10km を止まらずに", deadline: "2026-11-30", depth: 2, done: true, doneAt: T("2026-11-28", 18), createdAt: T("2026-10-01", 9),
  mandala: [{ t: "5km", d: true, at: T("2026-10-20", 9) }, { t: "8km", d: true, at: T("2026-11-10", 9) }, { t: "10km", d: true, at: T("2026-11-28", 18) }, ...rest(5)] };
const GONE = ["この目標を複製", "チェックを外して新しい目標", "マスの中身ごと"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
// the chart's sheet: anything of この目標を複製, and what is kept
const look = (p, GONE) => p.evaluate((GONE) => {
  const d = document.getElementById("daySheet"), vis = (x) => !!x && x.getClientRects().length > 0, t = (id) => document.getElementById(id)?.textContent.trim();
  const foot = [...d.querySelectorAll("p.group-foot")].find((x) => x.textContent.startsWith("減らしても"));
  return { btn: !!document.getElementById("mCopy"), words: GONE.filter((w) => d.innerText.includes(w)),
    pause: !!document.getElementById("mPause"), lock: !!document.getElementById("mLock"),
    afterSplit: !!foot && (() => { let n = foot.nextElementSibling; while (n && !vis(n)) n = n.nextElementSibling; return n?.id === "mQuitCard"; })() };
}, GONE);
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
  await seed(p, { goals: [G1, G2] }, "goal"); await wait(p, 600);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. a goal going on: no この目標を複製, not its words; この目標をやめる right under 分割の回数's words (保留 and ロック taken out too since, 2026-12-05)
  await open(p, "TOEIC 800点をとる");
  let s = await look(p, GONE);
  ok(!s.btn && !s.words.length, "1. going on: no この目標を複製, not the words under it", s);
  ok(!s.pause && s.afterSplit, "1. この目標をやめる right under 分割の回数's words (保留 taken out too, 2026-12-05)", s);
  ok(!s.lock, "1. no ロック (taken out too, at the user's call, 2026-12-05)", s);

  // 2. a cell's 長押し menu: its own copies kept (このマスを複製, ほかの目標へ複製); nothing pressed
  await menuOf(p, 0); await wait(p, 400);
  const items = await menu(p);
  ok(items.includes("このマスを複製（中のマスごと）") && items.includes("ほかの目標へ複製"), "2. a cell's menu: このマスを複製 and ほかの目標へ複製 kept", items);
  await closeSheet(p);

  // 3. an achieved goal (under 達成): no この目標を複製 either
  await p.click('#goalFilters [data-filter="done"]'); await wait(p, 400);
  await open(p, "10km を走る");
  s = await look(p, GONE);
  ok(!s.btn && !s.words.length, "3. achieved: no この目標を複製, not its words", s);
  await closeSheet(p);
  await p.click('#goalFilters [data-filter="active"]'); await wait(p, 400);

  // 4. 目標でできること: no 送る・書き出す (複製 was all that was left in it), not 複製。; 入れ替える・複製 kept
  await p.click("#goalSettings"); await wait(p, 600);
  await p.click("#goalHelpOpen"); await wait(p, 400);
  const rows = await p.evaluate(() => [...document.querySelectorAll("#goalHelpList dt")].map((d) => [d.textContent.trim(), d.nextElementSibling?.textContent.trim() || ""]));
  ok(rows.length > 0 && !rows.some(([t, d]) => t === "送る・書き出す" || d === "複製。"), "4. できること: no 送る・書き出す", rows.filter(([t, d]) => t === "送る・書き出す" || d === "複製。"));
  ok(J(rows.find(([t]) => t === "入れ替える・複製")) === J(["入れ替える・複製", "ほかのマスと入れ替える、中のマスごと複製する、ほかの目標へ複製する。"]), "4. できること: 入れ替える・複製 kept", rows.find(([t]) => t === "入れ替える・複製"));
  await p.click("#goalHelpClose"); await wait(p, 200);
  await closeSheet(p);

  // 5. no goal added; the goals as they were
  const gs = await ls(p, "goals");
  ok(gs.length === 2 && J(gs.find((g) => g.id === "g1")) === J(G1) && J(gs.find((g) => g.id === "g2")) === J(G2), "5. no goal added, the goals: as they were", gs);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide: the chart without it, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await open(q, "TOEIC 800点をとる");
  s = await look(q, GONE);
  ok(!s.btn && !s.words.length && s.afterSplit && (await side(q)) <= 0, "6. 320 wide: no この目標を複製, no sideways scroll", { s, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
