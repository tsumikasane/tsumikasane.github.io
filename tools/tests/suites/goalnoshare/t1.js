// 目標 (the user's call, 2026-12-05, asked twice: 「目標ページの「文字で送る（LINEなど） 目標・達成基準・期限と、マスを ✅ と ⬜
// で送れます。人に宣言したいときに。」の機能を削除して」): a goal's chart without 文字で送る（LINEなど） nor the words under it,
// for a goal going on and for one achieved; nothing handed to the share sheet. この目標をやめる right under 分割の回数's
// words (表（CSV）で書き出す, ファイルで送る, 宣言カードを画像で保存, この目標を複製 and この目標を保留にする, between them, taken out too since, at the
// user's call, 2026-12-05); ふりかえりを文字で送る kept. 目標でできること without 送る・書き出す (its 文字で送る, 表（CSV）,
// ファイルで送る and 複製 all taken out).
// The goals kept as they were. 320 wide, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-05";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const rest = (n) => Array(n).fill(null);
// a goal going on, with a ふりかえり; one achieved
const G1 = { id: "g1", title: "英検2級に合格する", criterion: "二次試験まで合格", deadline: "2027-01-25", depth: 2, done: false, createdAt: T("2026-11-14", 9),
  notes: [{ id: "n1", text: "単語は毎朝やる", at: T("2026-12-01", 21) }],
  mandala: [{ t: "単語", c: [{ t: "でる順パス単", d: true, at: T("2026-11-20", 9) }, { t: "熟語" }, ...rest(6)] }, { t: "リスニング" }, { t: "面接" }, ...rest(5)] };
const G2 = { id: "g2", title: "10km を走る", criterion: "10km を止まらずに", deadline: "2026-11-30", depth: 2, done: true, doneAt: T("2026-11-28", 18), createdAt: T("2026-10-01", 9),
  mandala: [{ t: "5km", d: true, at: T("2026-10-20", 9) }, { t: "8km", d: true, at: T("2026-11-10", 9) }, { t: "10km", d: true, at: T("2026-11-28", 18) }, ...rest(5)] };
const GONE = ["文字で送る（LINEなど）", "人に宣言したいときに", "マスを ✅ と ⬜ で送れます"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
// the chart's sheet: anything of 文字で送る（LINEなど）, and what is kept
const look = (p, GONE) => p.evaluate((GONE) => {
  const d = document.getElementById("daySheet"), vis = (x) => !!x && x.getClientRects().length > 0, t = (id) => document.getElementById(id)?.textContent.trim();
  const foot = [...d.querySelectorAll("p.group-foot")].find((x) => x.textContent.startsWith("減らしても"));
  return { btn: !!document.getElementById("mShare"), words: GONE.filter((w) => d.innerText.includes(w)), shared: window.__shared.length,
    copy: !!document.getElementById("mCopy"), pause: !!document.getElementById("mPause"),
    afterSplit: !!foot && (() => { let n = foot.nextElementSibling; while (n && !vis(n)) n = n.nextElementSibling; return n?.id === "mQuitCard"; })(),
    notes: vis(document.getElementById("mNotesSendBtn")) && t("mNotesSendBtn") };
}, GONE);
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
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    // the phone's share sheet, kept to see that nothing is handed to it
    window.__shared = [];
    Object.defineProperty(navigator, "share", { configurable: true, value: async (d) => { window.__shared.push(d); } });
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: [G1, G2] }, "goal"); await wait(p, 600);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. a goal going on: no 文字で送る（LINEなど）, not its words; この目標をやめる under 分割の回数's words (この目標を複製
  // and 保留 taken out too, 2026-12-05); ふりかえりを文字で送る kept
  await open(p, "英検2級に合格する");
  let s = await look(p, GONE);
  ok(!s.btn && !s.words.length, "1. going on: no 文字で送る（LINEなど）, not the words under it", s);
  ok(!s.copy && !s.pause && s.afterSplit, "1. この目標をやめる under 分割の回数's words (表（CSV）で書き出す, ファイルで送る, 宣言カード, 複製 and 保留 taken out too, 2026-12-05)", s);
  ok(s.notes === "ふりかえりを文字で送る（1件）", "1. ふりかえりを文字で送る kept", s);
  ok(!s.shared, "1. nothing handed to the share sheet", s);
  await closeSheet(p);

  // 2. an achieved goal (under 達成): no 文字で送る（LINEなど） either
  await p.click('#goalFilters [data-filter="done"]'); await wait(p, 400);
  await open(p, "10km を走る");
  s = await look(p, GONE);
  ok(!s.btn && !s.words.length && !s.shared, "2. achieved: no 文字で送る（LINEなど）, not its words", s);
  await closeSheet(p);
  await p.click('#goalFilters [data-filter="active"]'); await wait(p, 400);

  // 3. 目標でできること: no 送る・書き出す (its 文字で送る, 表（CSV）, ファイルで送る and 複製 all taken out, 2026-12-05;
  // ふりかえり's まとめて文字で送る kept)
  await p.click("#goalSettings"); await wait(p, 600);
  await p.click("#goalHelpOpen"); await wait(p, 400);
  const rows = await p.evaluate(() => [...document.querySelectorAll("#goalHelpList dt")].map((d) => [d.textContent.trim(), d.nextElementSibling?.textContent.trim() || ""]));
  const send = rows.find(([t]) => t === "送る・書き出す");
  ok(rows.length > 0 && !send, "3. できること: no 送る・書き出す (文字で送る, 表（CSV）, ファイルで送る and 複製 taken out, 2026-12-05)", send);
  ok(J(rows.filter(([t, d]) => (t + d).includes("文字で送る")).map(([t]) => t)) === J(["ふりかえり・見直し"]), "3. できること: 文字で送る only in ふりかえり's", rows.filter(([t, d]) => (t + d).includes("文字で送る")));
  await p.click("#goalHelpClose"); await wait(p, 200);
  await closeSheet(p);

  // 4. the goals: as they were
  const gs = await ls(p, "goals");
  ok(J(gs.find((g) => g.id === "g1")) === J(G1) && J(gs.find((g) => g.id === "g2")) === J(G2), "4. the goals: as they were", gs);
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. 320 wide: the chart without it, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await open(q, "英検2級に合格する");
  s = await look(q, GONE);
  ok(!s.btn && !s.words.length && !s.copy && s.afterSplit && (await side(q)) <= 0, "5. 320 wide: no 文字で送る（LINEなど）, no sideways scroll", { s, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
