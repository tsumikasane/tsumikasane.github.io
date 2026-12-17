// カレンダー (the user's call, 2026-12-17, 保留中の修正案の46): a plan opened no longer says 「同じ名前の予定は、今年 ○回目です」
// over its form, and the card it was in goes with it (it held nothing else). The 3rd and 2nd of a name, the 3rd turn of a weekly
// repeat, a class: no such line, no card, no empty card. Saved as it is, the plans kept. Dark at 320 wide the same, nothing
// going out sideways. No page errors; the real notification server never asked. (The plans and labels are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-16";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l3", name: "授業", color: "green", createdAt: 2 }];
// 例の予定A: 12/2, 12/9, 12/16 (3 of the name); 例の予定B: every Wednesday from 12/2 (its 3rd on 12/16); 英語: every Wednesday (授業)
const EVENTS = [
  { id: "a0", title: "例の予定A", date: "2026-12-02", time: "13:00", endTime: "14:00", labelId: "l1", createdAt: T0 },
  { id: "a1", title: "例の予定A", date: "2026-12-09", time: "13:00", endTime: "14:00", labelId: "l1", createdAt: T0 + 1 },
  { id: "a2", title: "例の予定A", date: "2026-12-16", time: "13:00", endTime: "14:00", labelId: "l1", createdAt: T0 + 2 },
  { id: "r1", title: "例の予定B", date: "2026-12-02", time: "18:00", endTime: "19:00", repeat: "weekly", createdAt: T0 + 3 },
  { id: "k1", title: "英語", date: "2026-10-07", time: "09:00", endTime: "10:30", repeat: "weekly", repeatUntil: "2027-01-31", labelId: "l3", nthBase: 0, createdAt: T0 + 4 },
];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const openDay = async (p, md) => { await p.evaluate((md) => [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith(md)).click(), md); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 900); };
// the plan opened: its title, the line, the card, an empty card over the form, and anything going out sideways
const look = (p) => p.evaluate(() => {
  const s = document.getElementById("daySheet"), box = document.getElementById("edCards"), sr = s.getBoundingClientRect();
  const shown = (x) => !!x && x.getClientRects().length > 0;
  return { open: s.open, title: document.getElementById("sheetTitle")?.textContent.trim() ?? null,
    nth: !!document.querySelector(".cal5-nth"), card: !!document.querySelector(".cal4-plan"), said: /今年 ?\d+ ?回目|同じ名前の予定は/.test(s.innerText),
    empty: (box ? [...box.children].filter(shown) : []).filter((x) => x.matches(".card") && !x.innerText.trim()).length,
    wide: document.documentElement.scrollWidth > innerWidth || [...s.querySelectorAll("*")].filter(shown).some((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > sr.right + 0.5 || r.left < sr.left - 0.5); }) };
});
const gone = (l) => l.open && l.title === "予定を編集" && !l.nth && !l.card && !l.said && !l.empty;
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS }, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 12/16's 例の予定A (the 3rd of the name) opened: no 「同じ名前の予定は、今年 3回目です」, no card
  await openPlan(p, "12月16日", "例の予定A");
  const l1 = await look(p);
  ok(gone(l1), "1. 例の予定A (12/16, the 3rd) opened: no 「同じ名前の予定は、今年 ○回目です」, no card", l1);
  ok((await p.evaluate(() => [...document.querySelectorAll("#daySheet input")].some((x) => x.value === "例の予定A"))), "1. its form as it was (its name in it)");
  await closeSheet(p);

  // 2. 12/9's (the 2nd)
  await openPlan(p, "12月9日", "例の予定A");
  const l2 = await look(p);
  ok(gone(l2), "2. 例の予定A (12/9, the 2nd) opened: the same", l2);
  await closeSheet(p);

  // 3. 例の予定B's turn on 12/16 (its 3rd this year)
  await openPlan(p, "12月16日", "例の予定B");
  const l3 = await look(p);
  ok(gone(l3), "3. 例の予定B (12/16, the 3rd turn) opened: the same", l3);
  await closeSheet(p);

  // 4. a class (英語, many turns this year)
  await openPlan(p, "12月16日", "英語");
  const l4 = await look(p);
  ok(gone(l4), "4. 英語 (12/16) opened: the same", l4);
  await closeSheet(p);

  // 5. 例の予定A (12/16) saved as it is: the plans kept as they were
  await openPlan(p, "12月16日", "例の予定A");
  await p.click("#sheetSave"); await wait(p, 900);
  await closeSheet(p);
  const ev = await ls(p, "events"), a2 = ev.find((e) => e.id === "a2"), k1 = ev.find((e) => e.id === "k1");
  ok(ev.length === 5 && ev.filter((e) => e.title === "例の予定A").length === 3 && a2?.date === "2026-12-16" && a2?.time === "13:00" && a2?.labelId === "l1" && k1?.nthBase === 0,
    "5. saved as it is: the plans kept (3 of 例の予定A, the class's nthBase)", { n: ev.length, a2, k1 });
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. dark at 320 wide: the same, nothing going out sideways
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openPlan(q, "12月16日", "例の予定A");
  const l6 = await look(q);
  ok(gone(l6) && !l6.wide, "6. dark at 320 wide: the same, nothing going out sideways", l6);
  ok(!q.errs.length && !q.real.length, "6. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
