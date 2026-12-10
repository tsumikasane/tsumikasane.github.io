// カレンダー (the user's call, 2026-12-03, asked twice): the words under the gear's ラベルごとの既定 taken out, the words
// alone — 「新しい予定でラベルを選ぶと、長さと場所が入ります。」「予定の名前に「言葉」が入っていると、そのラベルを自動で選びます
// （言葉は「、」で区切ります）。」. Not in the gear, no line under the labels' cards: 家計簿のバイト right under them, as far
// from them as a heading is from the card before it there; the lengths, places and words kept from before shown, a change
// kept with the calendar's settings; a new plan: a label picked by the words in its name, its length and place put in;
// カレンダーでできること's ラベルの既定: its words taken out at the user's call too (2026-12-03: 「全部やって」 to the
// offers), then its name, there alone after that (the user's call, 2026-12-03): not in the list, by its name nor by its
// old words, the rest of 予定を入れる there; the plan there as it was; no sideways scroll; no errors; the real
// notification server never asked
// (カレンダーでできること: taken out at the user's call, 2026-12-09, tools/REMOVED.md, calnohelp: where this looked into it,
// it now finds none of it in the gear)
// (ラベルごとの既定 itself: taken out at the user's call, 2026-12-10, tools/REMOVED.md, calnolabeldefs: where this looked
// into it, it now finds no heading, no cards and none of its words in the gear, 家計簿のバイト right under ラベルをまとめる's
// card, as far from it as a heading after a card there; ゼミ's length, place and words kept from before left as they were;
// a new plan: no label picked by the words in its name, no length or place put in as ゼミ is picked by hand)
// (ラベルをまとめる: taken out at the user's call, 2026-12-10, tools/REMOVED.md, calnomerge: where this found 家計簿のバイト
// right under its card, it now finds 家計簿のバイト right under the labels' card, with no ラベルをまとめる there)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "green", createdAt: 2 }];
const EVENTS = [{ id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", labelId: "l1", createdAt: 1 }];
const DEFS = { l1: { len: 90, place: "研究棟", words: "ゼミ、輪講" } };
const GONE = /新しい予定でラベルを選ぶと、長さと場所が入ります|そのラベルを自動で選びます|言葉は「、」で区切ります/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const cal = async (p) => (await ls(p, "settings")).find((x) => x.id === "calendar") || {};
const wait = (p, ms) => p.waitForTimeout(ms);
const sheetText = (p) => p.evaluate(() => document.getElementById("daySheet").innerText);
const closeSheet = async (p) => { for (let i = 0; i < 6 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) await p.click("#discardYes"); else await p.keyboard.press("Escape"); await wait(p, 700); } };
const checked = (p, v) => p.evaluate((v) => !!document.querySelector(`#planLabels input[value="${v}"]`)?.checked, v);
// the gear's ラベルごとの既定: its cards, what shows right under them, the room there, and the room before a heading after a
// the gear: anything of ラベルごとの既定 (its heading, cards, boxes, words), what shows right under the labels' card (ラベルを
// まとめる's, till it was taken out, 2026-12-10) and the room there, and the room before a heading after a card there (授業の時間割's card before 新しい予定の通知アラーム)
const look = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), card = document.getElementById("labelList").parentElement;
  const shown = (x) => !!x && x.getClientRects().length > 0;
  let next = card?.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const h = [...sheet.querySelectorAll("h3.group-head")].find((x) => x.textContent === "新しい予定の通知アラーム"), before = h?.previousElementSibling;
  return { there: [...sheet.querySelectorAll('#cal18Defs, .cal18-defs, .cal18-def, [id^="cal18Len-"], [id^="cal18Place-"], [id^="cal18Words-"]')].length,
    said: /ラベルごとの既定/.test(sheet.innerText), merge: !!document.querySelector("#cal17Merge, .cal17-merge") || /ラベルをまとめる/.test(sheet.innerText),
    next: next ? next.textContent.slice(0, 40) : null, nextIsHead: !!next && next.matches("h3.group-head"),
    gap: shown(card) && next ? gapOf(card, next) : null, ref: before && before.matches(".card") ? gapOf(before, h) : null,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  // ゼミ's 90分, 研究棟 and words chosen before
  await seed(p, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", labelDefs18: DEFS, updatedAt: T0 }] }, "calendar"); await wait(p, 900);

  // 1–5. the gear
  await p.click("#calSettings"); await wait(p, 900);
  const g = await look(p);
  ok(!GONE.test(await sheetText(p)), "1. the words once under ラベルごとの既定: not in the gear", (await sheetText(p)).match(GONE)?.[0]);
  ok(!g.there && !g.said && !g.merge && g.nextIsHead && g.next === "家計簿のバイト",
    "2. no ラベルごとの既定 (no heading, no cards, no words): 家計簿のバイト right under the labels' card (ラベルをまとめる: taken out, 2026-12-10)", g);
  ok(Number.isFinite(g.gap) && Number.isFinite(g.ref) && Math.abs(g.gap - g.ref) <= 1, "3. the room above 家計簿のバイト as above a heading after a card there", { gap: g.gap, ref: g.ref });
  ok(JSON.stringify((await cal(p)).labelDefs18) === JSON.stringify(DEFS), "4. ゼミ's 1時間30分, 研究棟 and words kept from before, as they were", (await cal(p)).labelDefs18);
  ok(!g.wide, "5. no sideways scroll");
  await p.locator("#labelList").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnolabeldefsfoot.png" });

  // 6. カレンダーでできること: ラベルの既定 not in it (its words taken out, 2026-12-03, then its name, the same day); the rest
  // of 予定を入れる there
  ok(await p.evaluate(() => !document.getElementById("cal18Help") && !/できること/.test(document.getElementById("daySheet").innerText)), "6. カレンダーでできること: taken out (2026-12-09), ラベルの既定 nowhere, none of it in the gear");
  await closeSheet(p);

  // 7–8. a new plan: no label picked by the words in its name, no length or place put in as ゼミ is picked by hand
  await p.click("#calAdd"); await wait(p, 700);
  const e0 = await p.inputValue("#planEndTime"), pl0 = await p.inputValue("#planPlace");
  await p.fill("#planTitle", "輪講の準備"); await wait(p, 300);
  const a = { none: await checked(p, ""), l1: await checked(p, "l1"), place: await p.inputValue("#planPlace"), end: (await p.inputValue("#planEndTime")) === e0 };
  ok(a.none && !a.l1 && pl0 === "" && a.place === "" && a.end, "7. 輪講の準備: no label picked by its words, no place or length put in", a);
  await p.evaluate(() => document.querySelector('#planLabels input[value="l1"]').click()); await wait(p, 300);
  const c = { l1: await checked(p, "l1"), place: await p.inputValue("#planPlace"), end: (await p.inputValue("#planEndTime")) === e0 };
  ok(c.l1 && c.place === "" && c.end, "8. ゼミ picked by hand: no 研究棟, no 1時間30分 put in", c);
  await closeSheet(p);

  // 9. the plan there, as it was (the new one not added); what was kept for ラベルごとの既定 as it was
  const evs = await ls(p, "events");
  ok(evs.length === 1 && JSON.stringify(evs[0]) === JSON.stringify(EVENTS[0]) && JSON.stringify((await cal(p)).labelDefs18) === JSON.stringify(DEFS), "9. the plan there and ゼミ's kept as they were", evs.map((e) => e.title));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
