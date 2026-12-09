// カレンダー (the user's call, 2026-12-09: 「カレンダーの予定の編集の「‹ 前の予定 … 次の予定 › …」機能を削除して」): the plan
// opened's 前の予定・次の予定 (カレンダー その15 ⑥: under its form, 「‹ 前の予定」 and 「次の予定 ›」, each with that plan's name,
// day and time, the one pressed opened in its place) taken out, the whole of it (tools/REMOVED.md). A plan with plans before
// and after it, one with another the same day, the first and the last: none of it (no card, neither 「前の予定」 nor
// 「次の予定」, no other plan's name); この予定を削除's card right under the form, as far from it as the sheet's cards are apart.
// Kept: 場所, メモ, この予定を削除, 保存 (a change saved as typed, the other plans as they were); after a reload the same. Dark
// at 320 wide: the same, nothing going out sideways. No page errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-09";
const EVENTS = [
  { id: "e1", title: "歯医者", date: "2026-12-07", createdAt: 1 },
  { id: "e2", title: "研究発表", date: "2026-12-09", createdAt: 2 },
  { id: "e3", title: "打ち合わせ", date: "2026-12-09", createdAt: 3 },
  { id: "e4", title: "説明会", date: "2026-12-11", createdAt: 4 },
];
const NAMES = [...EVENTS.map((e) => e.title), "研究発表 2"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
async function device(b, o = {}) {
  const p = await phone(b, at("13:10", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
// the plan opened: anything of 前の予定・次の予定 (its card and buttons, the words, another plan's name), what comes right
// under the form and how far, the sheet's own gap between its cards, 場所・メモ・削除・保存, a sideways scroll
const look = (p) => p.evaluate((names) => {
  const $ = (id) => document.getElementById(id), shown = (x) => !!x && x.getClientRects().length > 0;
  const s = $("daySheet"), v = $("editView"), f = $("evEdit"), del = $("edDelete"), sr = s.getBoundingClientRect(), body = s.innerText;
  const kids = [...v.children].filter(shown), i = kids.indexOf(f), nx = i >= 0 ? kids[i + 1] || null : null, me = $("edTitle").value;
  return {
    open: s.open && shown(f), title: $("sheetTitle").textContent.trim(), me,
    gone: document.querySelectorAll('#cal15Nav, .cal15-nav, [data-k="nav-prev"], [data-k="nav-next"]').length,
    words: ["前の予定", "次の予定"].filter((w) => body.includes(w)),
    others: names.filter((n) => !me.includes(n) && body.includes(n)),
    next: nx ? (nx.contains(del) ? "delete" : nx.id || nx.className) : null,
    px: nx ? Math.round(nx.getBoundingClientRect().top - f.getBoundingClientRect().bottom) : null,
    gap: Math.round(parseFloat(getComputedStyle(v).rowGap)),
    kept: ["edPlace", "edMemoBtn", "edDelete", "sheetSave"].filter((id) => shown($(id))),
    del: del ? del.textContent.trim() : null,
    wide: document.documentElement.scrollWidth > innerWidth || s.scrollWidth > s.clientWidth
      || kids.some((x) => { const r = x.getBoundingClientRect(); return r.right > sr.right + 0.5 || r.left < sr.left - 0.5; }),
  };
}, NAMES);
const none = (g) => g.open && g.title === "予定を編集" && g.gone === 0 && !g.words.length && !g.others.length;
const under = (g) => g.next === "delete" && g.gap > 0 && g.px === g.gap;
const kept = (g) => g.kept.length === 4 && g.del === "この予定を削除" && !g.wide;
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–3. 研究発表 (歯医者 before it, 打ち合わせ the same day, 説明会 after it)
  await openPlan(p, "12月9日", "研究発表");
  let g = await look(p);
  ok(none(g) && g.me === "研究発表", "1. 研究発表 (plans before and after it, another the same day): no 前の予定・次の予定, no other plan's name", g);
  ok(under(g), "2. この予定を削除's card right under the form, as far from it as the sheet's cards are apart", g);
  ok(kept(g), "3. kept: 場所, メモ, この予定を削除, 保存; nothing going out sideways", g);

  // 4. a change saved: as typed; the other plans as they were
  await p.fill("#edTitle", "研究発表 2"); await p.click("#sheetSave"); await wait(p, 900);
  const evs = await ls(p, "events"), now = (id) => evs.find((e) => e.id === id), was = (id) => EVENTS.find((e) => e.id === id);
  ok(evs.length === 4 && now("e2")?.title === "研究発表 2" && now("e2")?.date === today
    && ["e1", "e3", "e4"].every((id) => now(id)?.title === was(id).title && now(id)?.date === was(id).date),
    "4. 保存: 研究発表's name changed as typed; the other plans as they were", evs.map((e) => [e.id, e.title, e.date]));
  await closeSheet(p);

  // 5–7. the same day's other plan, the first and the last
  for (const [n, md, t] of [[5, "12月9日", "打ち合わせ"], [6, "12月7日", "歯医者"], [7, "12月11日", "説明会"]]) {
    await openPlan(p, md, t);
    g = await look(p);
    ok(none(g) && g.me === t && under(g) && kept(g), `${n}. ${t}: no 前の予定・次の予定, no other plan's name; この予定を削除 right under the form`, g);
    await closeSheet(p);
  }

  // 8. after a reload: the same
  await p.reload(); await wait(p, 1500);
  await openPlan(p, "12月9日", "研究発表 2");
  g = await look(p);
  ok(none(g) && g.me === "研究発表 2" && under(g) && kept(g), "8. after a reload: the same", g);
  await closeSheet(p);

  // 9. dark, 320 wide: the same, nothing going out sideways
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openPlan(q, "12月9日", "研究発表");
  g = await look(q);
  ok(none(g) && under(g) && kept(g), "9. dark, 320 wide: no 前の予定・次の予定; この予定を削除 right under the form; nothing going out sideways", g);

  ok(!p.errs.length && !q.errs.length && !p.real.length && !q.real.length, "10. no page errors; the real notification server never asked", { errs: [...p.errs, ...q.errs], real: [...p.real, ...q.real] });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + (e && e.stack || e)); process.exit(1); });
