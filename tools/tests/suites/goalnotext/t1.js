// 目標 (the user's call, 2026-12-04, asked twice: 「目標ページの新しい目標の「文字から目標を作る 「文字で送る」で送られた目標や、
// 1行に1マスの箇条書き（1行目が目標の名前。行の頭を空白で下げると、上の行のマスの中）から、マスの入った目標を作れます。 」機能を
// 削除して」): a new goal's sheet (＋) without 文字から目標を作る, neither its button, its box, ✅ のマスは達成にする, この文字で作る
// nor the words under it; a goal added as typed, as before. 「文字で送る（LINEなど）」 under a goal's chart: taken out since
// (the user's call, 2026-12-05, tools/REMOVED.md); まとめて書く in a chart still puts the words it sent before into the empty
// cells. 目標でできること's 新しい目標 without 文字から作る, 似た目標 and 立て方チェック kept, no 送る・書き出す (its 文字で送る,
// 表（CSV）, ファイルで送る and 複製 taken out since, 2026-12-05), まとめて書く kept. A goal made from words before kept as it was. 320 wide, no sideways scroll; no
// errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-04";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const rest = (n) => Array(n).fill(null);
// a goal made from words before: its cells, one inside done, one counted
const G1 = { id: "g1", title: "英検2級に合格する", criterion: "二次試験まで合格", deadline: "2027-01-25", depth: 2, done: false, createdAt: T("2026-11-14", 9),
  mandala: [{ t: "単語", c: [{ t: "でる順パス単", d: true, at: T("2026-11-14", 9) }, { t: "熟語", n: 50, u: "ページ", v: 10, vt: T("2026-11-14", 9) }, ...rest(6)] }, { t: "リスニング" }, { t: "面接" }, ...rest(5)] };
// a goal with an empty chart, for まとめて書く
const G2 = { id: "g2", title: "英検準1級に合格する", criterion: "一次試験に合格", deadline: "2027-06-30", depth: 2, done: false, createdAt: T("2026-11-20", 9), mandala: rest(8) };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
// the words 文字で送る（LINEなど） sent for G1 before it was taken out (2026-12-05)
const SENT = "【目標】英検2級に合格する\n達成基準：二次試験まで合格\n期限：2027年1月25日（月）・あと 52 日\n進み具合：17%\n\n⬜ 単語（1/2）\n　✅ でる順パス単\n　⬜ 熟語（10/50ページ）\n⬜ リスニング\n⬜ 面接";
// the new goal's sheet: anything of 文字から目標を作る, and the name's field and 追加 as before
const sheet = (p) => p.evaluate(() => {
  const v = document.getElementById("goalView"), vis = (x) => !!x && x.getClientRects().length > 0;
  return { ids: ["goalFromTextOpen", "goalFromText", "goalFromTextIn", "goalFromTextDone", "goalFromTextSay", "goalFromTextGo"].filter((id) => document.getElementById(id)),
    words: ["文字から目標", "この文字で作る", "✅ のマスは達成にする", "1行に1マスの箇条書き", "「文字で送る」で送られた目標"].filter((w) => v.innerText.includes(w)),
    form: vis(document.getElementById("goalTitle")) && vis(document.getElementById("goalSave")) };
});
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
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    // the phone's share sheet, kept to see that nothing is handed to it (文字で送る taken out, 2026-12-05)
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

  // 1. 新しい目標 (＋): no 文字から目標を作る, nothing of it; the name's field and 追加 there
  await p.click("#goalAdd"); await wait(p, 800);
  let s = await sheet(p);
  ok(!s.ids.length && !s.words.length, "1. ＋: no 文字から目標を作る, no box, no switch, no この文字で作る, not its words", s);
  ok(s.form, "1. ＋: the name's field and 追加 as before", s);

  // 2. a goal added as typed, as before: its chart opened, empty
  await p.fill("#goalTitle", "TOEIC 800点をとる"); await p.fill("#goalCriterion", "TOEIC 800点"); await p.fill("#goalDeadline", "2027-03-31"); await p.dispatchEvent("#goalDeadline", "change"); await wait(p, 200);
  await p.click("#goalSave"); await wait(p, 1200);
  let gs = await ls(p, "goals");
  const ng = gs.find((g) => g.title === "TOEIC 800点をとる");
  ok(gs.length === 3 && ng?.criterion === "TOEIC 800点" && ng.deadline === "2027-03-31" && !(ng.mandala || []).some(Boolean), "2. added as typed, its chart empty", ng);
  ok(await p.evaluate(() => document.getElementById("daySheet").open && !document.getElementById("mandalaView").hidden), "2. its chart opened");
  await closeSheet(p); await wait(p, 300);

  // 3. 文字で送る（LINEなど） under the goal's chart: taken out (2026-12-05): no button, nor the words under it; nothing sent
  await p.locator(".goal-open", { hasText: "英検2級に合格する" }).first().click(); await wait(p, 900);
  const gone = await p.evaluate(() => ({ btn: !!document.getElementById("mShare"), words: ["文字で送る（LINEなど）", "人に宣言したいときに"].filter((w) => document.getElementById("daySheet").innerText.includes(w)), shared: window.__shared.length }));
  ok(!gone.btn && !gone.words.length && !gone.shared, "3. 文字で送る（LINEなど）: taken out (2026-12-05), nothing sent", gone);
  await closeSheet(p); await wait(p, 300);

  // 4. まとめて書く kept: those words put into an empty chart's cells, a line a cell, those set in inside the one over them
  await p.locator(".goal-open", { hasText: "英検準1級に合格する" }).first().click(); await wait(p, 900);
  ok(await p.evaluate(() => !document.getElementById("mBulkRow").hidden && document.getElementById("mBulkOpen").textContent.trim() === "まとめて書く"), "4. まとめて書く: there");
  await p.click("#mBulkOpen"); await wait(p, 400);
  await p.fill("#mBulkText", SENT); await wait(p, 200);
  await p.click("#mBulkGo"); await wait(p, 900);
  const g2 = (await ls(p, "goals")).find((g) => g.id === "g2");
  const top = (g2?.mandala || []).map((c) => c?.t || null), in1 = (g2?.mandala?.[0]?.c || []).map((c) => c?.t || null).filter(Boolean);
  ok(J(top.slice(0, 3)) === J(["単語", "リスニング", "面接"]) && J(in1) === J(["でる順パス単", "熟語"]) && !top.slice(3).some(Boolean), "4. まとめて書く: the words 文字で送る sent before, into the cells", { top, in1 });
  await closeSheet(p); await wait(p, 300);

  // 5. 目標でできること: 新しい目標 without 文字から作る; 似た目標 and 立て方チェック kept; no 送る・書き出す (its 文字で送る,
  // 表（CSV）, ファイルで送る and 複製 taken out, 2026-12-05); まとめて書く kept
  await p.click("#goalSettings"); await wait(p, 600);
  await p.click("#goalHelpOpen"); await wait(p, 400);
  const help = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#goalHelpList .help-group")].map((s) => [s.querySelector("h4").textContent.trim(), [...s.querySelectorAll("dt")].map((d) => [d.textContent.trim(), d.nextElementSibling?.textContent.trim()])])));
  const rows = Object.values(help).flat();
  ok(J((help["新しい目標"] || []).map(([t]) => t)) === J(["似た目標", "立て方チェック"]) && !rows.some(([t, d]) => (t + d).includes("文字から")), "5. できること: 新しい目標 without 文字から作る, 似た目標・立て方チェック kept", help["新しい目標"]);
  ok(!rows.some(([t]) => t === "送る・書き出す") && rows.some(([t]) => t === "まとめて書く"), "5. できること: no 送る・書き出す (文字で送る, 表（CSV）, ファイルで送る and 複製 taken out, 2026-12-05), まとめて書く kept", rows.filter(([t]) => t === "送る・書き出す" || t === "まとめて書く"));
  await p.click("#goalHelpClose"); await wait(p, 200);
  await closeSheet(p);

  // 6. the goal made from words before: as it was
  gs = await ls(p, "goals");
  ok(J(gs.find((g) => g.id === "g1")) === J(G1), "6. the goal made from words before: as it was", gs.find((g) => g.id === "g1"));
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. 320 wide: the ＋ sheet without it, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#goalAdd"); await wait(q, 800);
  s = await sheet(q);
  ok(!s.ids.length && !s.words.length && s.form && (await side(q)) <= 0, "7. 320 wide: no 文字から目標を作る, no sideways scroll", { s, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "7. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
