// 目標 (the user's call, 2026-12-09: 「この目標ページの設定の目標でできること（88）でできることの一覧を表示できる機能を削除
// して」): 目標's 設定 (its gear) without 「目標でできること（○）」, the list it opened (目標のページ・新しい目標・チャート・
// マスの長押し・目標の下・目標の設定, with what each can do), its できることを探す and 閉じる; nothing of できること left in the
// sheet. The sheet starts at its first heading, nothing above it, as high as 日記's 設定 starts at its first heading
// (見直しのお知らせ then; マスの期限のお知らせ since, 見直しのお知らせ taken out too, 2026-12-09: goalreviewnote). What is
// under it works as before (目標のページに出すもの, turned off and on again, kept on this device). カレンダーでできること kept:
// opened, looked for, in its own look (.help-list and .help-group, kept for it). Dark and 320 wide: no sideways scroll. The
// goals as they were; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, URL0, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const rest = (n) => Array(n).fill(null);
// a goal going on (a cell done, one counted, one with a memo); one achieved
const G1 = { id: "g1", title: "TOEIC 800点をとる", criterion: "TOEIC 800点", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-11-01", 9),
  mandala: [{ t: "単語", c: [{ t: "単語帳1周", d: true, at: T("2026-11-20", 9) }, { t: "公式の単語帳", m: "毎朝10分" }, ...rest(6)] },
    { t: "模試", n: 3, v: 1 }, { t: "文法" }, ...rest(5)] };
const G2 = { id: "g2", title: "10km を走る", criterion: "10km を止まらずに", deadline: "2026-11-30", depth: 2, done: true, doneAt: T("2026-11-28", 18), createdAt: T("2026-10-01", 9),
  mandala: [{ t: "5km", d: true, at: T("2026-10-20", 9) }, { t: "8km", d: true, at: T("2026-11-10", 9) }, { t: "10km", d: true, at: T("2026-11-28", 18) }, ...rest(5)] };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const side = (p) => p.evaluate(() => { const d = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, d.open ? d.scrollWidth - d.clientWidth : 0); });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// the open 設定: what shows first in its group, and how far under the sheet's head it starts; for 目標's, anything of できること
const look = (p, group) => p.evaluate((group) => {
  const g = document.getElementById(group), d = document.getElementById("daySheet"), body = d.querySelector(".sheet-body"), vis = (x) => !!x && x.getClientRects().length > 0;
  const first = [...g.children].find(vis);
  return { open: d.open && vis(g), first: first ? `${first.tagName.toLowerCase()}.${first.className}｜${first.textContent.trim()}` : null,
    above: first ? Math.round(first.getBoundingClientRect().top - g.getBoundingClientRect().top - parseFloat(getComputedStyle(first).marginTop)) : null,
    from: first ? Math.round(first.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop) : null,
    els: document.querySelectorAll("#goalHelp, #goalHelpOpen, #goalHelpFind, #goalHelpClose, #goalHelpList, .goal-help").length,
    words: ["目標でできること", "できることを探す", "できること"].filter((w) => g.textContent.includes(w) || d.innerText.includes(w)),
    color: first ? [getComputedStyle(first).color, getComputedStyle(d).backgroundColor] : null };
}, group);
async function device(b, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: [G1, G2] }, "goal"); await wait(p, 600);
  return p;
}
// another page, opened as the app opens at it (as seed does)
const go = async (p, hash) => { await p.goto(URL0 + "#" + hash); await p.reload(); await wait(p, 900); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 目標's 設定: no 目標でできること（○）, no list, no できることを探す, nothing of できること; マスの期限のお知らせ first, nothing above it
  await p.click("#goalSettings"); await wait(p, 700);
  const g = await look(p, "goalSetGroup");
  ok(g.open && !g.els && !g.words.length, "1. 目標's 設定: no 目標でできること, its list nor できることを探す, nothing of できること", g);
  ok(g.first === "h3.group-head｜マスの期限のお知らせ" && g.above === 0, "1. マスの期限のお知らせ first (見直しのお知らせ taken out too), nothing above it", g);
  ok(!(await p.evaluate(() => document.body.innerText.includes("目標でできること"))), "1. 目標でできること nowhere on the screen");

  // 2. what is under it, as before: 目標のページに出すもの turned off and on again, kept on this device; マスの期限のお知らせ's switch there
  const sw = await p.evaluate(() => [...document.querySelectorAll("#goalShowList input")].map((x) => x.getAttribute("aria-label")));
  ok(sw.length > 5 && sw[0] === "いまやるを目標のページに出す" && !!(await p.$("#goalDueOn")) && !(await p.$("#goalReviewOn")), "2. 目標のページに出すもの and マスの期限のお知らせ there (見直しのお知らせ not)", sw);
  await p.click('#goalShowList input[aria-label="いまやるを目標のページに出す"]'); await wait(p, 300);
  const off1 = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "goalShow") || "{}").off, P);
  await p.click('#goalShowList input[aria-label="いまやるを目標のページに出す"]'); await wait(p, 300);
  const off2 = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "goalShow") || "{}").off, P);
  ok(J(off1) === J(["now"]) && J(off2) === J([]), "2. 出すもの: いまやる off, then on again, kept", { off1, off2 });
  await closeSheet(p);

  // 3. as high as 日記's 設定, which starts at its first heading too
  await go(p, "journal");
  await p.click("#jnSettings"); await wait(p, 700);
  const jn = await look(p, "jnSetGroup");
  ok(jn.open && jn.first?.startsWith("h3.group-head｜") && jn.above === 0 && jn.from === g.from, "3. 目標's 設定 starts as high as 日記's", { goal: g.from, journal: jn });
  await closeSheet(p);

  // 4. カレンダーでできること kept: opened, looked for, in its own look (.help-list and .help-group kept for it)
  await go(p, "calendar");
  await p.click("#calSettings"); await wait(p, 800);
  await p.evaluate(() => document.getElementById("cal18Help").scrollIntoView()); await wait(p, 200);
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const cal = await p.evaluate(() => {
    const list = document.getElementById("cal18HelpList"), cs = (x) => x && getComputedStyle(x);
    const dl = list?.querySelector(".help-group dl"), dt = list?.querySelector(".help-group dt");
    return { list: cs(list)?.display, groups: list?.querySelectorAll(".help-group").length || 0, dl: cs(dl)?.display, dt: cs(dt)?.fontWeight, find: !!document.getElementById("cal18HelpFind") };
  });
  ok(cal.list === "grid" && cal.groups >= 4 && cal.dl === "grid" && cal.dt === "600" && cal.find, "4. カレンダーでできること kept, in its own look", cal);
  await p.fill("#cal18HelpFind", "ラベル"); await wait(p, 300);
  const found = await p.evaluate(() => [...document.querySelectorAll("#cal18HelpList dt")].map((x) => x.textContent));
  ok(found.length > 0 && found.length < 40, "4. カレンダーでできること: looked for", found);
  await closeSheet(p);

  // 5. the goals as they were; no errors; the real notification server never asked
  const gs = await ls(p, "goals");
  ok(gs.length === 2 && J(gs.find((x) => x.id === "g1")) === J(G1) && J(gs.find((x) => x.id === "g2")) === J(G2), "5. the goals: as they were", gs);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. dark and 320 wide: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await q.click("#goalSettings"); await wait(q, 700);
  const d = await look(q, "goalSetGroup");
  const dark = await q.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
  ok(dark && d.open && !d.els && !d.words.length && d.first === "h3.group-head｜マスの期限のお知らせ" && d.above === 0 && d.color[0] !== d.color[1], "6. dark, 320 wide: the same", d);
  ok((await side(q)) <= 0, "6. no sideways scroll", await side(q));
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
