// 目標 (the user's call, 2026-12-04, asked twice: 「目標ページの新しい目標の「ファイルから目標を読み込む 目標の下の「ファイルで
// 送る」で書き出したファイルから、マスやメモの入った目標を作れます。 」機能を削除して」): a new goal's sheet (＋) without
// ファイルから目標を読み込む, neither its button, its file input, its panel nor the words under it (文字から目標を作る, beside it,
// was taken out after it at the user's call, 2026-12-04: goalnotext has it). 「ファイルで送る」 under a goal's chart: taken
// out too since (the user's call, 2026-12-05: goalnojson has it); nothing of the reading in there. 目標でできること without
// the reading in; no 送る・書き出す since (its ファイルで送る and 複製 taken out, 2026-12-05). A goal read in from a file before kept as it was, its cells, memo and 中間目標.
// 320 wide, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-04";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const cell = (t, c) => ({ t, ...(c ? { c } : {}) });
// a goal read in from a file before: its cells (one done), a memo on a cell, a 中間目標 and a memo of its own
const G1 = { id: "g1", title: "TOEIC 800点", criterion: "TOEIC 800点", deadline: "2027-01-31", depth: 2, done: false, createdAt: T("2026-11-20", 9), memo: "公式問題集から",
  ms: [{ id: "m1", t: "模試で700点", d: "2026-12-20" }],
  mandala: [cell("単語", [{ t: "単語帳1周", d: true, at: T("2026-11-25", 9) }, { t: "公式の単語帳", m: "毎朝10分" }, null, null, null, null, null, null]), cell("文法"), cell("リスニング"), null, null, null, null, null] };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
// the new goal's sheet: anything of the reading in
const sheet = (p) => p.evaluate(() => {
  const v = document.getElementById("goalView");
  return { ids: ["goalFileOpen", "goalFileIn", "goalFromFile", "goalFromFileSay", "goalFromFileDone", "goalFromFileGo"].filter((id) => document.getElementById(id)),
    input: !!v.querySelector('input[type="file"]'), words: ["ファイルから目標", "読み込", "書き出したファイル", "マスやメモの入った目標"].filter((w) => v.innerText.includes(w)) };
});
const side = (p) => p.evaluate(() => { const d = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, d.open ? d.scrollWidth - d.clientWidth : 0); });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
async function device(b, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, acceptDownloads: true, ...o });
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

  // 1. 新しい目標 (＋): no ファイルから目標を読み込む, nothing of it
  await p.click("#goalAdd"); await wait(p, 800);
  let s = await sheet(p);
  ok(!s.ids.length && !s.input && !s.words.length, "1. ＋: no ファイルから目標を読み込む, no file input, no panel, not its words", s);
  await closeSheet(p); await wait(p, 300);

  // 3. the goal's chart: nothing of the reading in (ファイルで送る taken out too since, the user's call, 2026-12-05)
  await p.locator(".goal-open", { hasText: "TOEIC 800点" }).first().click(); await wait(p, 900);
  const words = await p.evaluate(() => ["ファイルから目標", "読み込", "ファイルで送る"].filter((w) => document.getElementById("daySheet").innerText.includes(w)));
  ok(!(await p.$("#mJson")) && !words.length, "3. the chart: nothing of the reading in (ファイルで送る taken out too, 2026-12-05)", words);
  await closeSheet(p); await wait(p, 300);

  // 4. 目標でできること: no reading in anywhere; no 送る・書き出す (its ファイルで送る and 複製 taken out, 2026-12-05)
  await p.click("#goalSettings"); await wait(p, 600);
  await p.click("#goalHelpOpen"); await wait(p, 400);
  const help = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#goalHelpList .help-group")].map((s) => [s.querySelector("h4").textContent.trim(), [...s.querySelectorAll("dt")].map((d) => [d.textContent.trim(), d.nextElementSibling?.textContent.trim()])])));
  const rows = Object.values(help).flat();
  ok(!rows.some(([t, d]) => (t + d).includes("読み込")), "4. できること: no reading in", help["新しい目標"]);
  ok(rows.length > 0 && !rows.some(([t]) => t === "送る・書き出す"), "4. できること: no 送る・書き出す (ファイルで送る and 複製 taken out, 2026-12-05)", rows.find(([t]) => t === "送る・書き出す"));
  await p.click("#goalHelpClose"); await wait(p, 200);
  await closeSheet(p);

  // 5. the goal read in from a file before: as it was
  const gs = await ls(p, "goals");
  ok(J(gs.find((g) => g.id === "g1")) === J(G1), "5. the goal read in before: as it was", gs.find((g) => g.id === "g1"));
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide: the ＋ sheet without it, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#goalAdd"); await wait(q, 800);
  s = await sheet(q);
  ok(!s.ids.length && !s.input && !s.words.length && (await side(q)) <= 0, "6. 320 wide: no ファイルから目標を読み込む, no sideways scroll", { s, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
