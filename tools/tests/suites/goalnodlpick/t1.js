// 目標 (the user's call, 2026-12-04: 「目標ページの新しい目標について、期限の下にある「1か月後 3か月後 半年後 1年後 年末
// 年度末」のボタンを削除して」): a new goal's form (＋) without 期限の候補 under its 期限, none of the six, 期限 straight on to
// 分割. The 期限 put in its field as ever, the goal added with it. A goal's own 目標の内容 keeps them: the six, a press putting
// its day in and saving it. 目標でできること tells of them under 目標の下, no longer under 新しい目標. The goal from before as
// it was. 320 wide, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-04";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const SIX = ["1か月後", "3か月後", "半年後", "1年後", "年末", "年度末"];
const GOALS = [{ id: "g1", title: "英検2級に合格する", criterion: "合格する", deadline: "2027-02-28", depth: 2, done: false, createdAt: T("2026-11-01", 9), mandala: Array(8).fill(null) }];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
// the new goal's sheet as it shows: the box of the six, any of them as a button in sight, 期限's field, and what follows it
const form = (p) => p.evaluate((SIX) => {
  const vis = (x) => !!x && x.getClientRects().length > 0, d = document.getElementById("goalDeadline");
  let n = d.closest(".ffield").nextElementSibling;
  while (n && !vis(n)) n = n.nextElementSibling;
  return { box: !!document.getElementById("goalDeadlinePicks"), six: [...document.querySelectorAll("#daySheet button")].filter(vis).map((b) => b.textContent.trim()).filter((t) => SIX.includes(t)),
    field: vis(d), next: n?.id || n?.className || null };
}, SIX);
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
  await seed(p, { goals: GOALS }, "goal"); await wait(p, 600);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 新しい目標 (＋): none of the six under 期限; its field there, 分割 next
  await p.click("#goalAdd"); await wait(p, 800);
  let f = await form(p);
  ok(!f.box && !f.six.length && f.field && f.next === "goalSplitLabel", "1. ＋: no 1か月後・3か月後・半年後・1年後・年末・年度末 under 期限; 分割 next", f);
  // typed in its field (each pick's day here before), still none
  await p.fill("#goalDeadline", "2027-03-31"); await wait(p, 200);
  f = await form(p);
  ok(!f.box && !f.six.length, "1. ＋: a 期限 put in its field, still none", f);

  // 2. added with the 期限 put in its field
  await p.fill("#goalTitle", "TOEIC 800点"); await p.fill("#goalCriterion", "800点をとる"); await wait(p, 200);
  await p.click("#goalSave"); await wait(p, 1200);
  let gs = await ls(p, "goals"), ng = gs.find((g) => g.title === "TOEIC 800点");
  ok(gs.length === 2 && ng?.deadline === "2027-03-31" && ng.criterion === "800点をとる", "2. added: 期限 2027-03-31", ng);

  // 3. its own 目標の内容 keeps them: the six; 3か月後 pressed, its day in and saved
  const own = await p.evaluate(() => ({ six: [...document.querySelectorAll("#mDeadlinePicks .chip-btn")].map((b) => b.textContent.trim()), shown: document.getElementById("mDeadlinePicks")?.getClientRects().length > 0, dl: document.getElementById("mDeadline").value }));
  ok(J(own.six) === J(SIX) && own.shown && own.dl === "2027-03-31", "3. 目標の内容: the six kept under its 期限", own);
  await p.locator("#mDeadlinePicks .chip-btn", { hasText: "3か月後" }).click(); await wait(p, 700);
  ng = (await ls(p, "goals")).find((g) => g.title === "TOEIC 800点");
  ok(ng?.deadline === "2027-03-04" && (await p.inputValue("#mDeadline")) === "2027-03-04" && (await p.getAttribute('#mDeadlinePicks .chip-btn:has-text("3か月後")', "aria-pressed")) === "true", "3. 目標の内容: 3か月後 pressed, 2027-03-04 in and saved", ng?.deadline);
  await closeSheet(p); await wait(p, 300);

  // 4. 目標でできること: 期限の候補 under 目標の下 (after 目標の内容), not under 新しい目標
  await p.click("#goalSettings"); await wait(p, 600);
  await p.click("#goalHelpOpen"); await wait(p, 400);
  const help = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#goalHelpList .help-group")].map((s) => [s.querySelector("h4").textContent.trim(), [...s.querySelectorAll("dt")].map((d) => [d.textContent.trim(), d.nextElementSibling?.textContent.trim()])])));
  const names = (k) => (help[k] || []).map((x) => x[0]), under = names("目標の下");
  ok(help["新しい目標"] && !names("新しい目標").includes("期限の候補"), "4. できること: 新しい目標 without 期限の候補", names("新しい目標"));
  ok(under.indexOf("期限の候補") > 0 && under.indexOf("期限の候補") === under.indexOf("目標の内容") + 1 && help["目標の下"][under.indexOf("期限の候補")][1] === "期限の下のボタンで、1か月後・3か月後・半年後・1年後・年末・年度末を入れられます。", "4. できること: 期限の候補 under 目標の下, after 目標の内容", under);
  await p.click("#goalHelpClose"); await wait(p, 200);
  await closeSheet(p);

  // 5. the goal from before as it was; no errors; the real notification server never asked
  gs = await ls(p, "goals");
  ok(J(gs.find((g) => g.id === "g1")) === J(GOALS[0]), "5. the goal from before as it was");
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide: none of the six under 期限, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#goalAdd"); await wait(q, 800);
  f = await form(q);
  ok(!f.box && !f.six.length && f.field && f.next === "goalSplitLabel" && (await side(q)) <= 0, "6. 320 wide: none under 期限, no sideways scroll", { f, side: await side(q) });
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
