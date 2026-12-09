// カレンダー (the user's call, 2026-12-03, asked twice): the words under the gear's ラベルごとの既定 taken out, the words
// alone — 「新しい予定でラベルを選ぶと、長さと場所が入ります。」「予定の名前に「言葉」が入っていると、そのラベルを自動で選びます
// （言葉は「、」で区切ります）。」. Not in the gear, no line under the labels' cards: 家計簿のバイト right under them, as far
// from them as a heading is from the card before it there; the lengths, places and words kept from before shown, a change
// kept with the calendar's settings; a new plan: a label picked by the words in its name, its length and place put in;
// カレンダーでできること's ラベルの既定: its words taken out at the user's call too (2026-12-03: 「全部やって」 to the
// offers), then its name, there alone after that (the user's call, 2026-12-03): not in the list, by its name nor by its
// old words, the rest of 予定を入れる there; the plan there as it was; no sideways scroll; no errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "green", createdAt: 2 }];
const EVENTS = [{ id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", labelId: "l1", createdAt: 1 }];
const GONE = /新しい予定でラベルを選ぶと、長さと場所が入ります|そのラベルを自動で選びます|言葉は「、」で区切ります/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const cal = async (p) => (await ls(p, "settings")).find((x) => x.id === "calendar") || {};
const wait = (p, ms) => p.waitForTimeout(ms);
const sheetText = (p) => p.evaluate(() => document.getElementById("daySheet").innerText);
const closeSheet = async (p) => { for (let i = 0; i < 6 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) await p.click("#discardYes"); else await p.keyboard.press("Escape"); await wait(p, 700); } };
const checked = (p, v) => p.evaluate((v) => !!document.querySelector(`#planLabels input[value="${v}"]`)?.checked, v);
// the gear's ラベルごとの既定: its cards, what shows right under them, the room there, and the room before a heading after a
// card there (授業の時間割's card before 新しい予定の通知アラーム)
const look = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), defs = document.getElementById("cal18Defs");
  const shown = (x) => !!x && x.getClientRects().length > 0;
  let next = defs?.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const h = [...sheet.querySelectorAll("h3.group-head")].find((x) => x.textContent === "新しい予定の通知アラーム"), before = h?.previousElementSibling;
  return { head: defs?.previousElementSibling?.textContent || null, shown: shown(defs),
    cards: defs ? [...defs.querySelectorAll(".cal18-def-name")].map((x) => x.textContent) : null,
    next: next ? next.textContent.slice(0, 40) : null, nextIsHead: !!next && next.matches("h3.group-head"), footAfter: !!defs?.nextElementSibling?.matches("p.group-foot"),
    gap: shown(defs) && next ? gapOf(defs, next) : null, ref: before && before.matches(".card") ? gapOf(before, h) : null,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  // ゼミ's 90分, 研究棟 and words chosen before; 遊び's nothing yet
  await seed(p, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", labelDefs18: { l1: { len: 90, place: "研究棟", words: "ゼミ、輪講" } }, updatedAt: T0 }] }, "calendar"); await wait(p, 900);

  // 1–5. the gear
  await p.click("#calSettings"); await wait(p, 900);
  let g = await look(p);
  ok(!GONE.test(await sheetText(p)), "1. the words under ラベルごとの既定: not in the gear", (await sheetText(p)).match(GONE)?.[0]);
  ok(g.head === "ラベルごとの既定" && g.shown && JSON.stringify(g.cards) === JSON.stringify(["ゼミ", "遊び"]) && !g.footAfter && g.nextIsHead && g.next === "家計簿のバイト",
    "2. no line under the labels' cards: 家計簿のバイト right under them", g);
  ok(Number.isFinite(g.gap) && Number.isFinite(g.ref) && Math.abs(g.gap - g.ref) <= 1, "3. the room above 家計簿のバイト as above a heading after a card there", { gap: g.gap, ref: g.ref });
  const v1 = { len: await p.inputValue("#cal18Len-l1"), place: await p.inputValue("#cal18Place-l1"), words: await p.inputValue("#cal18Words-l1") };
  ok(v1.len === "90" && v1.place === "研究棟" && v1.words === "ゼミ、輪講", "4. ゼミ's 1時間30分, 研究棟 and words kept from before", v1);
  ok(!g.wide, "5. no sideways scroll");
  await p.locator("#cal18Defs").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnolabeldefsfoot.png" });

  // 6. 遊び's set there: kept, the words not back
  await p.selectOption("#cal18Len-l2", "120"); await wait(p, 300);
  await p.fill("#cal18Place-l2", "公園"); await p.press("#cal18Place-l2", "Tab"); await wait(p, 300);
  await p.fill("#cal18Words-l2", "遊び、映画"); await p.press("#cal18Words-l2", "Tab"); await wait(p, 400);
  const d2 = ((await cal(p)).labelDefs18 || {}).l2;
  ok(d2 && d2.len === 120 && d2.place === "公園" && d2.words === "遊び、映画" && !GONE.test(await sheetText(p)), "6. 遊び's 2時間, 公園 and words: kept; still no words", d2);

  // 7. カレンダーでできること: ラベルの既定 not in it (its words taken out, 2026-12-03, then its name, the same day); the rest
  // of 予定を入れる there
  await p.evaluate(() => document.getElementById("cal18Help").scrollIntoView()); await wait(p, 200);
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const all = await p.evaluate(() => [...document.querySelectorAll("#cal18HelpList section")].map((s) => [s.querySelector("h4")?.textContent, [...s.querySelectorAll("dt")].map((dt) => dt.textContent)]));
  const put = (all.find(([h]) => h === "予定を入れる") || [])[1] || [];
  ok(!all.some(([, xs]) => xs.includes("ラベルの既定")) && put.length === 6 && put[put.length - 1] === "アイコン" && !put.includes("場所") /* (場所 last till it was taken out with 地図 and 経路, 2026-12-09) */, "7. カレンダーでできること: no ラベルの既定; the rest of 予定を入れる there", put); // (場所・電話・締め切り till the phone number was taken out, 2026-12-04; 場所・締め切り, and 支度 and 持ち物・準備 there, till they were taken out, 2026-12-07)
  await p.fill("#cal18HelpFind", "ラベルの既定"); await wait(p, 300);
  // (the words for nothing found say what was searched for: 「「ラベルの既定」に合うものはありません。」; the rest, without them)
  const help = await p.evaluate(() => { const l = document.getElementById("cal18HelpList"); return { text: (l?.innerText || "").replace(/\s+/g, ""), dts: [...(l?.querySelectorAll("dt") || [])].map((dt) => dt.textContent) }; });
  const restA = help.text.replace("「ラベルの既定」に合うものはありません", "");
  ok(!help.dts.length && help.text.includes("「ラベルの既定」に合うものはありません") && !restA.includes("ラベルの既定") && !help.text.includes("ラベルを選ぶと長さと場所が入ります") && !help.text.includes("名前の言葉でラベルを自動で選べます"), "7a. 「ラベルの既定」 searched for: nothing found", help);
  // the old words searched for: nothing found (they were in 検索's reach before, 2026-12-03)
  await p.fill("#cal18HelpFind", "自動で選べます"); await wait(p, 300);
  const found = await p.evaluate(() => [...document.querySelectorAll("#cal18HelpList dt")].filter((x) => x.getClientRects().length).map((x) => x.textContent));
  ok(!found.includes("ラベルの既定"), "7b. 「自動で選べます」 searched for: ラベルの既定 not found by its old words", found);
  await p.fill("#cal18HelpFind", ""); await wait(p, 300);
  await closeSheet(p);

  // 8–9. a new plan: a label picked by the words in its name, its length and place put in
  await p.click("#calAdd"); await wait(p, 700);
  const t0 = await p.inputValue("#planTime");
  await p.fill("#planTitle", "輪講の準備"); await wait(p, 300);
  const a = { l1: await checked(p, "l1"), place: await p.inputValue("#planPlace"), end: await p.inputValue("#planEndTime") };
  ok(t0 === "11:00" && a.l1 && a.place === "研究棟" && a.end === "12:30", "8. 輪講の準備: ゼミ picked by its words, 研究棟 and 90分 put in", { t0, ...a });
  await closeSheet(p);
  // (another phone with those settings: a form left unsaved here keeps what was put in it)
  const q = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  q.real = [];
  await q.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await q.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { q.real.push(r.request().url()); return r.abort(); });
  await seed(q, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", labelDefs18: (await cal(p)).labelDefs18, updatedAt: T0 }] }, "calendar"); await wait(q, 900);
  await q.click("#calAdd"); await wait(q, 700);
  await q.fill("#planTitle", "映画を見る"); await wait(q, 300);
  const c = { l2: await checked(q, "l2"), place: await q.inputValue("#planPlace"), end: await q.inputValue("#planEndTime") };
  ok(c.l2 && c.place === "公園" && c.end === "13:00", "9. 映画を見る: 遊び picked by its words, 公園 and 2時間 put in", c);
  ok(!q.errs.length && !q.real.length, "9b. no page errors there, the real notification server never asked", { errs: q.errs, real: q.real });

  // 10. the plan there, as it was (the new ones not added)
  const evs = await ls(p, "events");
  ok(evs.length === 1 && JSON.stringify(evs[0]) === JSON.stringify(EVENTS[0]), "10. the plan there kept as it was", evs.map((e) => e.title));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
