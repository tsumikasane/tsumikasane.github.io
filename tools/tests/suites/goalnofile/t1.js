// 目標 (the user's call, 2026-12-04, asked twice: 「目標ページの新しい目標の「ファイルから目標を読み込む 目標の下の「ファイルで
// 送る」で書き出したファイルから、マスやメモの入った目標を作れます。 」機能を削除して」): a new goal's sheet (＋) without
// ファイルから目標を読み込む, neither its button, its file input, its panel nor the words under it. 文字から目標を作る as before,
// a goal made from its lines. 「ファイルで送る」 under a goal's chart kept: the goal as a file, as before, the words under it no
// longer sending one to the reading in. 目標でできること's 新しい目標 as 文字から作る; 送る・書き出す still with ファイルで送る. A
// goal read in from a file before kept as it was, its cells, memo and 中間目標. 320 wide, no sideways scroll; no errors; the
// real notification server never asked
const { chromium } = require("playwright");
const fs = require("fs");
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
// the new goal's sheet: anything of the reading in, and 文字から目標を作る
const sheet = (p) => p.evaluate(() => {
  const v = document.getElementById("goalView"), vis = (x) => !!x && x.getClientRects().length > 0;
  return { ids: ["goalFileOpen", "goalFileIn", "goalFromFile", "goalFromFileSay", "goalFromFileDone", "goalFromFileGo"].filter((id) => document.getElementById(id)),
    input: !!v.querySelector('input[type="file"]'), words: ["ファイルから目標", "読み込", "書き出したファイル", "マスやメモの入った目標"].filter((w) => v.innerText.includes(w)),
    text: vis(document.getElementById("goalFromTextOpen")) && document.getElementById("goalFromTextOpen").textContent.trim() };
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

  // 1. 新しい目標 (＋): no ファイルから目標を読み込む, nothing of it; 文字から目標を作る there
  await p.click("#goalAdd"); await wait(p, 800);
  let s = await sheet(p);
  ok(!s.ids.length && !s.input && !s.words.length, "1. ＋: no ファイルから目標を読み込む, no file input, no panel, not its words", s);
  ok(s.text === "文字から目標を作る", "1. ＋: 文字から目標を作る kept", s.text);

  // 2. 文字から目標を作る as before: a goal made from its lines, its cells in, its chart opened
  await p.click("#goalFromTextOpen"); await wait(p, 300);
  await p.fill("#goalFromTextIn", "【目標】英検2級\n達成基準：二次試験に合格\n期限：2027年2月28日\n⬜ 単語\n　⬜ 単語帳1周\n⬜ 面接"); await wait(p, 300);
  const say = await p.textContent("#goalFromTextSay");
  ok(say.startsWith("「英検2級」・マス 3") && say.includes("期限 2/28") && !(await p.isDisabled("#goalFromTextGo")), "2. 文字から: what it makes, ready", say);
  await p.click("#goalFromTextGo"); await wait(p, 1200);
  let gs = await ls(p, "goals");
  const ng = gs.find((g) => g.title === "英検2級");
  ok(gs.length === 2 && ng?.criterion === "二次試験に合格" && ng.deadline === "2027-02-28" && ng.mandala?.[0]?.t === "単語" && ng.mandala[0].c?.[0]?.t === "単語帳1周" && ng.mandala[1]?.t === "面接", "2. 文字から: made, its cells in", ng);
  ok(await p.evaluate(() => document.getElementById("daySheet").open && !document.getElementById("mandalaView").hidden), "2. 文字から: its chart opened");
  await closeSheet(p); await wait(p, 300);

  // 3. ファイルで送る under the goal's chart kept: the goal as a file, as before; the words under it not about reading in
  await p.locator(".goal-open", { hasText: "TOEIC 800点" }).first().click(); await wait(p, 900);
  const foot = await p.evaluate(() => document.getElementById("mJson").closest(".card").nextElementSibling?.textContent.trim());
  ok(foot === "マスやメモ・中間目標などをそのまま1つのファイルにします（ToDo・予定・写真は入りません）。", "3. ファイルで送る: its words, without 「ファイルから目標を読み込む」", foot);
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 8000 }).catch(() => null), p.click("#mJson")]);
  const data = dl ? JSON.parse(fs.readFileSync(await dl.path(), "utf8")) : null;
  ok(dl?.suggestedFilename() === `tsumikasane-goal-${today}.json` && data?.app === "tsumikasane" && data.kind === "goal" && data.goal.title === "TOEIC 800点" && data.goal.memo === "公式問題集から"
    && data.goal.mandala[0].c[1].m === "毎朝10分" && data.goal.mandala[0].c[0].d === true && data.goal.ms?.[0]?.t === "模試で700点", "3. ファイルで送る: the goal as a file, as before", data && data.goal);
  ok((await p.evaluate(() => [document.getElementById("status").textContent, document.getElementById("sheetStatus").textContent].join("｜"))).includes(`「tsumikasane-goal-${today}.json」を書き出しました`), "3. ファイルで送る: said");
  await closeSheet(p); await wait(p, 300);

  // 4. 目標でできること: 新しい目標 as 文字から作る, no reading in anywhere; 送る・書き出す still with ファイルで送る
  await p.click("#goalSettings"); await wait(p, 600);
  await p.click("#goalHelpOpen"); await wait(p, 400);
  const help = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#goalHelpList .help-group")].map((s) => [s.querySelector("h4").textContent.trim(), [...s.querySelectorAll("dt")].map((d) => [d.textContent.trim(), d.nextElementSibling?.textContent.trim()])])));
  const rows = Object.values(help).flat();
  ok(J(help["新しい目標"]?.[0]) === J(["文字から作る", "箇条書きや「文字で送る」の文から作れます。"]) && !rows.some(([t, d]) => (t + d).includes("読み込")), "4. できること: 新しい目標 文字から作る, no reading in", help["新しい目標"]);
  ok(rows.some(([t, d]) => t === "送る・書き出す" && d.includes("ファイルで送る")), "4. できること: 送る・書き出す with ファイルで送る kept", rows.find(([t]) => t === "送る・書き出す"));
  await p.click("#goalHelpClose"); await wait(p, 200);
  await closeSheet(p);

  // 5. the goal read in from a file before: as it was
  gs = await ls(p, "goals");
  ok(J(gs.find((g) => g.id === "g1")) === J(G1), "5. the goal read in before: as it was", gs.find((g) => g.id === "g1"));
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide: the ＋ sheet without it, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#goalAdd"); await wait(q, 800);
  s = await sheet(q);
  ok(!s.ids.length && !s.input && !s.words.length && s.text === "文字から目標を作る" && (await side(q)) <= 0, "6. 320 wide: no ファイルから目標を読み込む, no sideways scroll", { s, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
