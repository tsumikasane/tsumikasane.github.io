// カレンダー (the user's call, 2026-12-18: 「14、15をお願い」, the pending 修正案 14–15, tools/REMOVED.md):
// ⑭ the gear's 家計簿のバイト once linked: no 「ラベル「○○」の予定は、○○の勤務になります。」 at its top; つなぐのをやめる and
// 家計簿のバイトを開く as before. つなぐのをやめる: no 「つなぐのをやめました。勤務になった分は、家計簿にそのまま残ります」 said;
// the link gone, the shifts kept, the choice back. ⑮ 仮の予定's 候補から決める: under the all-day days, no 「この日の予定：○○」
// nor 「この日は、ほかの予定がありません」; the days, 開いている日 and この日に決める as before, one picked: the plan on that day, the
// others gone. Dark, 320 wide: the same, no sideways scroll; no errors; the real notification server never asked.
// (The labels, the job and the plans here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-18";
const LABELS = [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "例の予定E", date: "2026-12-19", ten: true, cands: [{ date: "2026-12-20" }, { date: "2026-12-21" }], createdAt: 1 },
  { id: "e2", title: "例の予定F", date: "2026-12-20", time: "13:00", endTime: "14:00", labelId: "l2", createdAt: 2 },
  { id: "e3", title: "例の予定D", date: "2026-12-22", time: "17:00", endTime: "21:00", labelId: "l1", createdAt: 3 },
];
const SAY = /の勤務になります|で始まる予定は|つなぐのをやめました|そのまま残ります/;
const NOTE = /この日の予定|ほかの予定がありません/;
const wait = (p, ms) => p.waitForTimeout(ms);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || {};
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const said = (p) => p.evaluate(() => window.__said.slice());
const wide = (p) => p.evaluate(() => { const s = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, s && s.open ? s.scrollWidth - s.clientWidth : 0); });
const box = (p) => p.evaluate(() => { const b = document.getElementById("cjBox"), shown = (x) => !!x && !x.hidden && x.getClientRects().length > 0;
  return { text: b ? b.innerText.replace(/\s+/g, "") : "", say: b ? b.querySelectorAll(".cj-say").length : -1, off: shown(document.getElementById("cjOff")), open: shown(document.getElementById("cjOpenJob")), by: !!document.getElementById("cjBy") }; });
const decide = (p) => p.evaluate(() => { const c = document.querySelector(".cal-decide");
  return { head: [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent.trim() === "仮の予定：候補から決める"), n: c ? c.querySelectorAll("li").length : 0,
    notes: c ? c.querySelectorAll(".cal15-cand").length : -1, subs: c ? [...c.querySelectorAll(".sub")].map((s) => s.textContent.trim()) : [], go: c ? c.querySelectorAll(".cal-decide-go").length : 0,
    rows: c ? [...c.querySelectorAll("li .text")].map((t) => t.textContent.trim()) : [], text: c ? c.innerText : "" }; });
async function device(b, o = {}) {
  const p = await phone(b, at("10:30", today), { deviceScaleFactor: 1, ...o });
  p.real = []; p.errs = p.errs || [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    window.__said = [];
    addEventListener("DOMContentLoaded", () => {
      for (const id of ["status", "sheetStatus"]) {
        const t = document.getElementById(id);
        if (t) new MutationObserver(() => { const w = t.textContent.trim(); if (w) window.__said.push(w); }).observe(t, { childList: true, characterData: true, subtree: true });
      }
    });
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", updatedAt: T0 }] }, "calendar"); await wait(p, 900);
  return p;
}
async function link(p) {
  await p.click("#calSettings"); await wait(p, 900);
  await p.fill("#cjNewName", "カフェ"); await p.fill("#cjNewWage", "1000"); await p.click("#cjNewMake"); await wait(p, 700);
  await p.selectOption("#cjBy", "label:l1"); await wait(p, 500);
  await p.click("#cjOn"); await wait(p, 1000);
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  // ⑭ linked: the box with no line at its top, its buttons as before
  await link(p);
  const job = ((await setting(p, "jobs")).items || []).find((j) => j.name === "カフェ");
  let l = (await setting(p, "calendar")).jobLink, shifts = await ls(p, "shifts");
  ok(!!job && l && l.by === "label" && l.label === "l1" && shifts.some((s) => s.date === "2026-12-22" && s.start === "17:00" && s.end === "21:00" && s.jobId === job.id),
    "⑭ 1. つなぐ as before: linked to 遊び, 例の予定D a shift of カフェ", { l, shifts });
  let g = await box(p);
  ok(!SAY.test(g.text) && g.say === 0 && g.off && g.open, "⑭ 2. the box: no 「ラベル「遊び」の予定は、カフェの勤務になります。」 (taken out); つなぐのをやめる, 家計簿のバイトを開く as before", g);
  ok(!(await wide(p)), "⑭ 3. no sideways scroll");
  await closeSheet(p);
  await p.click("#calSettings"); await wait(p, 900);
  g = await box(p);
  ok(!SAY.test(g.text) && g.say === 0 && g.off && g.open, "⑭ 4. the gear shut and opened again: the same", g);
  // ⑭ つなぐのをやめる: nothing said, the link gone, the shifts kept
  await p.evaluate(() => { window.__said.length = 0; });
  await p.click("#cjOff"); await wait(p, 1000);
  const s1 = await said(p);
  l = (await setting(p, "calendar")).jobLink; shifts = await ls(p, "shifts"); g = await box(p);
  ok(!s1.some((w) => SAY.test(w)), "⑭ 5. つなぐのをやめる: no 「つなぐのをやめました。勤務になった分は、家計簿にそのまま残ります」 said (taken out)", s1);
  ok(!l && shifts.some((s) => s.date === "2026-12-22" && s.jobId === job.id) && g.by && !g.off, "⑭ 6. つなぐのをやめる as before: the link gone, the shift kept, つなぐ's choice back", { l, shifts, g });
  await closeSheet(p);
  // ⑮ 仮の予定 例の予定E opened from 12/19: its days
  await openDay(p, "12月19日");
  await p.locator("#calDayList .row-btn", { hasText: "例の予定E" }).first().click(); await wait(p, 900);
  let d = await decide(p);
  ok(d.head && d.n === 3 && d.go === 3 && d.rows.every((r) => / 終日$/.test(r)), "⑮ 7. 仮の予定：候補から決める as before: the 3 days, all day, each この日に決める", d);
  ok(d.notes === 0 && !NOTE.test(d.text), "⑮ 8. under the days: no 「この日の予定：例の予定F」, no 「この日は、ほかの予定がありません」 (taken out)", { ...d, text: nos(d.text) });
  ok(JSON.stringify(d.subs) === '["開いている日"]', "⑮ 9. 開いている日 under the day opened, as before", d.subs);
  ok(!(await wide(p)), "⑮ 10. no sideways scroll");
  await p.locator('.cal-decide button[aria-label^="12月20日"]').first().click(); await wait(p, 900);
  const e1 = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(e1 && e1.date === "2026-12-20" && !e1.ten && !e1.cands, "⑮ 11. この日に決める as before: 例の予定E on 12/20, the other days gone", e1);
  await closeSheet(p);
  const evs = await ls(p, "events");
  ok(JSON.stringify(evs.find((e) => e.id === "e2")) === JSON.stringify(EVENTS[1]), "12. 例の予定F as it was", evs);
  ok(!p.errs.length && !p.real.length, "13. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  // dark, 320 wide
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await link(q);
  g = await box(q);
  ok(!SAY.test(g.text) && g.say === 0 && g.off && g.open && !(await wide(q)), "14. dark, 320 wide: the box with no line, its buttons; no sideways scroll", g);
  await closeSheet(q);
  await openDay(q, "12月19日");
  await q.locator("#calDayList .row-btn", { hasText: "例の予定E" }).first().click(); await wait(q, 900);
  d = await decide(q);
  ok(d.n === 3 && d.notes === 0 && !NOTE.test(d.text) && d.go === 3 && !(await wide(q)), "15. dark, 320 wide: the 3 days, nothing under them; no sideways scroll", { ...d, text: nos(d.text) });
  ok(!q.errs.length && !q.real.length, "16. dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
