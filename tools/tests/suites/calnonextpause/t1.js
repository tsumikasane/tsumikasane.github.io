// カレンダー (the user's call, 2026-12-14: 「「この回は 1回目（全2回）次回 12/21（月）・7日後 お休みする期間 〜 お休みにする
// 夏休みのあいだなど、この期間の回だけを休みにします。予定は残ります。」を表示する機能を削除して」): a repeat opened (予定を
// 編集) no longer says which turn it is (この回は ○回目（全○回）) nor its 次回 (○/○（○）・○日後), and お休みする期間 (its two
// days, お休みにする and the words under them) is gone with what it did. Nothing left over them: no empty card, no gap. (Kept
// then, 前回 (a later turn opened) and a day's list's 「○回目（全○回）」 went too at the user's call, 2026-12-16: none.) A rest set before: its pauseFrom・pauseTo kept as they
// are, its turns shown as any. After a reload the same; dark at 320 wide nothing in the sheet going out sideways. No page
// errors; the real notification server never asked. (The plans and their times are made up)
const { chromium } = require("playwright");
const { P, URL0, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-14";
// 例の予定A: every Monday, 12/14 and 12/21 (2 turns); 例の予定B: every Tuesday from 12/1, resting 12/8〜12/15 (set before)
const EVENTS = [
  { id: "e1", title: "例の予定A", date: "2026-12-14", time: "13:00", endTime: "14:30", repeat: "weekly", repeatUntil: "2026-12-21", createdAt: T0 },
  { id: "e2", title: "例の予定B", date: "2026-12-01", time: "18:00", endTime: "19:00", repeat: "weekly", pauseFrom: "2026-12-08", pauseTo: "2026-12-15", createdAt: T0 + 1 },
];
const GONE = [/この回は \d+回目/, /回目（全\d+回）/, /次回/, /お休みする期間/, /お休みにする/, /お休みをやめる/, /夏休みのあいだなど/, /予定は残ります/, /の回はお休みです/];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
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
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
// the plan opened: what of the words taken out shows, its parts gone, 前回, the cards over the form (each with something in
// it), the first of them, and anything going out sideways
const look = (p, gone) => p.evaluate((gone) => {
  const s = document.getElementById("daySheet"), box = document.getElementById("edCards"), sr = s.getBoundingClientRect();
  const shown = (x) => !!x && x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [];
  const text = s.innerText;
  return { open: s.open, title: document.getElementById("sheetTitle")?.textContent.trim() ?? null,
    said: gone.map((g) => new RegExp(g)).filter((r) => r.test(text)).map(String),
    parts: [".cal3-nth", ".cal5-pause", "#cal5PauseFrom", "#cal5PauseTo", '[data-k="pause-save"]', '[data-k="pause-off"]'].filter((q) => document.querySelector(q)),
    last: document.querySelector(".cal4-lastnext")?.innerText.replace(/\s+/g, " ").trim() ?? null, text: (box?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 200),
    empty: kids.filter((x) => x.matches(".card") && !x.innerText.trim() && !x.querySelector("input, button, select, textarea")).length,
    first: kids[0] ? (kids[0].tagName.toLowerCase() + ":" + kids[0].textContent.trim().slice(0, 12)) : null,
    form: !!document.getElementById("evEdit") && shown(document.getElementById("evEdit")),
    wide: document.documentElement.scrollWidth > innerWidth || [...s.querySelectorAll("*")].filter(shown).some((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > sr.right + 0.5 || r.left < sr.left - 0.5); }) };
}, gone.map((r) => r.source));
const none = (l) => l.open && l.title === "予定を編集" && l.form && !l.said.length && !l.parts.length && !l.empty;

(async () => {
  const b = await chromium.launch();
  let p = await device(b);

  // 1. 12/14's 例の予定A (the first of 2) opened: none of it; nothing over the form but what was under them
  await openPlan(p, "12月14日", "例の予定A");
  const l1 = await look(p, GONE);
  ok(none(l1) && l1.last === null && l1.first?.startsWith("h3:この回のメモ"), "1. 例の予定A (1 of 2) opened: no この回は ○回目（全○回）, no 次回, no お休みする期間 (nor お休みにする, its words); no empty card; この回のメモ first", l1);
  ok(!l1.wide, "1. nothing going out sideways");
  await closeSheet(p);

  // 2. a day's list: 例の予定A, without 「1回目（全2回）」 (taken out at the user's call, 2026-12-16)
  await openDay(p, "12月14日");
  const d14 = await dayList(p);
  ok(d14.some((x) => x.includes("例の予定A")) && !d14.some((x) => /回目（全\d+回）/.test(x)), "2. the day's list: 例の予定A, no 1回目（全2回）", d14);
  await closeSheet(p);

  // 3. 12/21's (the second) opened: no 前回 (taken out 2026-12-16), no 次回 nor ○回目
  await openPlan(p, "12月21日", "例の予定A");
  const l3 = await look(p, GONE);
  ok(none(l3) && l3.last === null && !/前回/.test(l3.text), "3. 例の予定A (2 of 2) opened: no 前回, no 次回, no ○回目, no お休みする期間", l3);
  await closeSheet(p);

  // 4. 例の予定B, resting 12/8〜12/15 before: its turns there shown as any (12/8, 12/15), its pauseFrom・pauseTo kept as they are
  await openDay(p, "12月8日");
  const d8 = await dayList(p);
  await closeSheet(p);
  await openPlan(p, "12月15日", "例の予定B");
  const l4 = await look(p, GONE), e2 = (await ls(p, "events")).find((e) => e.id === "e2");
  ok(d8.some((x) => x.includes("例の予定B")) && l4.open, "4. 例の予定B's turns in its rest set before (12/8, 12/15) shown as any", d8);
  ok(none(l4) && e2?.pauseFrom === "2026-12-08" && e2?.pauseTo === "2026-12-15", "4. opened: no お休みする期間; its pauseFrom・pauseTo kept as they were", { l4, pause: [e2?.pauseFrom, e2?.pauseTo] });
  await closeSheet(p);

  // 5. after a reload: the same
  await p.goto(URL0 + "#calendar"); await p.reload(); await wait(p, 1000);
  await openPlan(p, "12月14日", "例の予定A");
  const l5 = await look(p, GONE);
  ok(none(l5) && l5.last === null && l5.first === l1.first, "5. after a reload: the same", l5);
  await closeSheet(p);
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. dark at 320 wide: the same, nothing going out sideways
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openPlan(q, "12月21日", "例の予定A");
  const l6 = await look(q, GONE);
  ok(none(l6) && l6.last === null && !/前回/.test(l6.text) && !l6.wide, "6. dark at 320 wide: the same (no 前回), nothing going out sideways", l6);
  ok(!q.errs.length && !q.real.length, "6. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
