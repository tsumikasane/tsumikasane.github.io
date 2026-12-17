// カレンダー (the user's call, 2026-12-16, 保留中の修正案の44・45): a plan opened no longer says 前回 (「前回 ○/○（○）・○日前」,
// the last plan of the same name), and a repeat with an end no longer says its turn (「・○回目（全○回）」) in a day's list nor in
// 予定を探す. Kept: 「同じ名前の予定は、今年 ○回目です」 (till the user's call of 2026-12-17: calnoyearnth), the repeat's name (毎週), 「・祝日休み」, and the data (nthBase).
// A plan alone of its name: no card over the form at all. Dark at 320 wide, nothing going out sideways. No page errors; the
// real notification server never asked. (The plans and labels are made up)
const { chromium } = require("playwright");
const { P, URL0, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-16";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l3", name: "授業", color: "green", createdAt: 2 }];
// 英語: every Wednesday 10/7〜1/31 (授業); 例の予定B: every Wednesday 12/2〜1/27, 祝日休み; 例の予定A: 12/9 and 12/16 (2 of the name)
const EVENTS = [
  { id: "k1", title: "英語", date: "2026-10-07", time: "09:00", endTime: "10:30", repeat: "weekly", repeatUntil: "2027-01-31", labelId: "l3", nthBase: 0, createdAt: T0 },
  { id: "r1", title: "例の予定B", date: "2026-12-02", time: "18:00", endTime: "19:00", repeat: "weekly", repeatUntil: "2027-01-27", noHol: true, createdAt: T0 + 1 },
  { id: "a0", title: "例の予定A", date: "2026-12-09", time: "13:00", endTime: "14:00", labelId: "l1", createdAt: T0 + 2 },
  { id: "a1", title: "例の予定A", date: "2026-12-16", time: "13:00", endTime: "14:00", labelId: "l1", createdAt: T0 + 3 },
];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const openDay = async (p, md) => { await p.evaluate((md) => [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith(md)).click(), md); await wait(p, 800); };
const dayList = (p) => p.evaluate(() => [...document.querySelectorAll("#calDayList .row-btn")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 900); };
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS }, "calendar"); await wait(p, 900);
  return p;
}
// the plan opened: the cards over the form, 前回 / ○回目（全○回） in them, the yearly line, and anything going out sideways
const look = (p) => p.evaluate(() => {
  const s = document.getElementById("daySheet"), box = document.getElementById("edCards"), sr = s.getBoundingClientRect();
  const shown = (x) => !!x && x.getClientRects().length > 0, text = (box?.innerText || "").replace(/\s+/g, " ").trim();
  return { open: s.open, title: document.getElementById("sheetTitle")?.textContent.trim() ?? null, text: text.slice(0, 200),
    last: !!document.querySelector(".cal4-lastnext"), card: !!document.querySelector(".cal4-plan"),
    nth: document.querySelector(".cal5-nth")?.textContent.trim() ?? null, said: /前回|次回|回目（全\d+回）/.test(s.innerText),
    empty: (box ? [...box.children].filter(shown) : []).filter((x) => x.matches(".card") && !x.innerText.trim()).length,
    wide: document.documentElement.scrollWidth > innerWidth || [...s.querySelectorAll("*")].filter(shown).some((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > sr.right + 0.5 || r.left < sr.left - 0.5); }) };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 12/16's list: 英語 says 授業・毎週 without 「・○回目（全○回）」; 例の予定B keeps 祝日休み, no ○回目
  await openDay(p, "12月16日");
  const d = await dayList(p), eng = d.find((x) => x.includes("英語")) || "", bb = d.find((x) => x.includes("例の予定B")) || "";
  ok(/毎週/.test(eng) && !/回目/.test(eng), "1. the day's list: 英語 毎週, no ○回目（全○回）", d);
  ok(/祝日休み/.test(bb) && !/回目/.test(bb), "1. 例の予定B keeps 祝日休み, no ○回目（全○回）", d);
  await closeSheet(p);

  // 2. 予定を探す: no ○回目（全○回） either
  await p.click("#calFind"); await wait(p, 600);
  await p.fill("#findText", "英語"); await wait(p, 400);
  const f1 = await txt(p, "#findList");
  await p.fill("#findText", "例の予定B"); await wait(p, 400);
  const f2 = await txt(p, "#findList");
  ok(f1.includes("英語") && f2.includes("例の予定B") && !/回目（全\d+回）/.test(f1 + f2), "2. 予定を探す: 英語, 例の予定B found, no ○回目（全○回）", { f1, f2 });
  await closeSheet(p);

  // 3. 12/16's 例の予定A (the second of the name) opened: no 前回 (「同じ名前の予定は、今年 2回目です」 kept here till the
  // user's call of 2026-12-17 took it out with its card: calnoyearnth)
  await openPlan(p, "12月16日", "例の予定A");
  const l3 = await look(p);
  ok(l3.open && l3.title === "予定を編集" && !l3.last && !l3.said && !l3.empty, "3. 例の予定A (12/16) opened: no 前回 ○/○・○日前", l3);
  ok(l3.nth === null && !l3.card, "3. 同じ名前の予定は、今年 ○回目です and its card gone (2026-12-17)", l3);
  await closeSheet(p);

  // 4. 12/9's (the first of the name): no card over the form at all
  await openPlan(p, "12月9日", "例の予定A");
  const l4 = await look(p);
  ok(l4.open && !l4.card && !l4.last && !l4.said && !l4.empty, "4. 例の予定A (12/9) opened: no card, no 前回・次回", l4);
  await closeSheet(p);

  // 5. a turn of 英語 opened: no 前回, no ○回目（全○回）
  await openPlan(p, "12月16日", "英語");
  const l5 = await look(p);
  ok(l5.open && !l5.last && !l5.said && !l5.empty, "5. 英語 (12/16) opened: no 前回, no ○回目（全○回）", l5);
  await closeSheet(p);

  // 6. the plans kept as they were (nthBase, noHol, repeatUntil)
  const ev = await ls(p, "events"), k1 = ev.find((e) => e.id === "k1"), r1 = ev.find((e) => e.id === "r1");
  ok(ev.length === 4 && k1?.nthBase === 0 && k1?.repeatUntil === "2027-01-31" && r1?.noHol === true, "6. the plans kept (nthBase, repeatUntil, noHol)", { k1, r1 });
  ok(!p.errs.length && !p.real.length, "6. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 7. dark at 320 wide: the same, nothing going out sideways
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openDay(q, "12月16日");
  const d7 = await dayList(q);
  await closeSheet(q);
  await openPlan(q, "12月16日", "例の予定A");
  const l7 = await look(q);
  ok(!d7.some((x) => /回目（全/.test(x)) && !l7.last && !l7.said && l7.nth === null && !l7.card && !l7.wide, "7. dark at 320 wide: the same, nothing going out sideways", { d7, l7 });
  ok(!q.errs.length && !q.real.length, "7. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
