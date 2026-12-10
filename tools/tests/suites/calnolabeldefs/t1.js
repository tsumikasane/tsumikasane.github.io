// カレンダー (the user's call, 2026-12-10: 「カレンダーのラベルごとの規定機能を削除して」): the gear's ラベルごとの既定
// (カレンダー その18 ②③: under ラベルをまとめる, a card for each label with a length, a place and words; a new plan took the
// length and the place as the label was picked, and the label as its words were in the plan's name) taken out, the whole of
// it (tools/REMOVED.md). In the gear, with a label that had all three chosen: no heading, no cards, no boxes, none of its
// words; 家計簿のバイト right under the labels' card, as far from it as a heading after a card there. What was chosen kept
// with the calendar's settings as it was. A new plan: its words in the name pick no label; 遊び picked by hand puts in no
// length and no place; saved with 遊び, the plan there as it was. After a reload, and dark at 320 wide: the same, nothing
// going out sideways. No page errors; the real notification server never asked. (The plans, place and words are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-10";
const LABELS = [{ id: "l2", name: "遊び", color: "green", createdAt: 1 }];
const EVENTS = [{ id: "e1", title: "説明会", date: "2026-12-11", createdAt: 1 }];
const DEFS = { l2: { len: 120, place: "駅前の公民館", words: "カラオケ、ボウリング" } };
const CAL = { id: "calendar", labelDefs18: DEFS, updatedAt: T0 };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const cal = async (p) => (await ls(p, "settings")).find((x) => x.id === "calendar") || {};
const checked = (p, v) => p.evaluate((v) => !!document.querySelector(`#planLabels input[value="${v}"]`)?.checked, v);
async function device(b, o = {}) {
  const p = await phone(b, at("13:10", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [CAL] }, "calendar"); await wait(p, 900);
  return p;
}
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// the gear: anything of ラベルごとの既定 (its heading, cards, boxes, words), what shows right under the labels' card and the
// room there, the room before a heading after a card there (授業の時間割's card before 新しい予定の通知アラーム), sideways
const gear = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), card = document.getElementById("labelList")?.parentElement, sr = sheet.getBoundingClientRect();
  const shown = (x) => !!x && x.getClientRects().length > 0;
  let next = card?.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const h = [...sheet.querySelectorAll("h3.group-head")].find((x) => x.textContent === "新しい予定の通知アラーム"), before = h?.previousElementSibling;
  return { open: sheet.open && shown(card),
    there: [...sheet.querySelectorAll('#cal18Defs, .cal18-defs, .cal18-def, [id^="cal18Len-"], [id^="cal18Place-"], [id^="cal18Words-"]')].length,
    said: ["ラベルごとの既定", "駅前の公民館", "カラオケ、ボウリング"].filter((w) => sheet.innerText.includes(w)),
    label: [...card.querySelectorAll("input")].some((x) => x.value === "遊び") || card.innerText.includes("遊び"),
    next: next ? next.textContent.slice(0, 40) : null, nextIsHead: !!next && next.matches("h3.group-head"),
    gap: shown(card) && next ? gapOf(card, next) : null, ref: before && before.matches(".card") ? gapOf(before, h) : null,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth
      || [...sheet.querySelectorAll(".card")].filter(shown).some((x) => { const r = x.getBoundingClientRect(); return r.right > sr.right + 0.5 || r.left < sr.left - 0.5; }) };
});
const none = (g) => g.open && !g.there && !g.said.length && g.label;
const under = (g) => g.nextIsHead && g.next === "家計簿のバイト" && Number.isFinite(g.gap) && Number.isFinite(g.ref) && Math.abs(g.gap - g.ref) <= 1;

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–3. the gear
  await p.click("#calSettings"); await wait(p, 900);
  let g = await gear(p);
  ok(none(g), "1. the gear (遊び's chosen before): no ラベルごとの既定 (no heading, no cards, no boxes, no words), 遊び there", { there: g.there, said: g.said, label: g.label });
  ok(under(g), "2. 家計簿のバイト right under the labels' card, as far as a heading after a card there", { next: g.next, gap: g.gap, ref: g.ref });
  ok(!g.wide, "3. nothing going out sideways");
  await closeSheet(p);
  ok(J((await cal(p)).labelDefs18) === J(DEFS), "3b. what was chosen for 遊び: kept with the calendar's settings as it was", (await cal(p)).labelDefs18);

  // 4–6. a new plan: the words pick no label; 遊び by hand puts in no length or place; saved with 遊び
  await p.click("#calAdd"); await wait(p, 700);
  const e0 = await p.inputValue("#planEndTime"), pl0 = await p.inputValue("#planPlace");
  await p.fill("#planTitle", "カラオケ大会"); await wait(p, 300);
  const a = { none: await checked(p, ""), l2: await checked(p, "l2"), place: await p.inputValue("#planPlace"), end: (await p.inputValue("#planEndTime")) === e0 };
  ok(a.none && !a.l2 && pl0 === "" && a.place === "" && a.end, "4. カラオケ大会: no label picked by its words, no place or length put in", a);
  await p.evaluate(() => document.querySelector('#planLabels input[value="l2"]').click()); await wait(p, 300);
  const c = { l2: await checked(p, "l2"), place: await p.inputValue("#planPlace"), end: (await p.inputValue("#planEndTime")) === e0 };
  ok(c.l2 && c.place === "" && c.end, "5. 遊び picked by hand: no place, no length put in", c);
  await p.click("#planSave"); await wait(p, 900);
  await closeSheet(p);
  const evs = await ls(p, "events"), made = evs.find((e) => e.title === "カラオケ大会");
  ok(evs.length === 2 && made && made.labelId === "l2" && !made.place && J(evs.find((e) => e.id === "e1")) === J(EVENTS[0]),
    "6. saved with 遊び and no place; 説明会 as it was", evs.map((e) => [e.title, e.labelId || null, e.place || null]));
  ok(J((await cal(p)).labelDefs18) === J(DEFS), "6b. what was chosen for 遊び: still as it was", (await cal(p)).labelDefs18);

  // 7. after a reload: the same
  await p.reload(); await wait(p, 1200);
  await p.click("#calSettings"); await wait(p, 900);
  g = await gear(p);
  ok(none(g) && under(g) && !g.wide && J((await cal(p)).labelDefs18) === J(DEFS), "7. after a reload: no ラベルごとの既定, 家計簿のバイト under the labels' card, what was chosen kept", g);
  await closeSheet(p);

  // 8. dark, 320 wide: the same, nothing going out sideways
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#calSettings"); await wait(q, 900);
  const d = await gear(q);
  ok(none(d) && under(d) && !d.wide, "8. dark, 320 wide: no ラベルごとの既定; 家計簿のバイト under the labels' card; nothing going out sideways", d);
  await closeSheet(q);

  ok(!p.errs.length && !q.errs.length, "no page errors", [...p.errs, ...q.errs]);
  ok(!p.real.length && !q.real.length, "the real notification server never asked", [...p.real, ...q.real]);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
