// カレンダー (the user's call, 2026-12-03, asked twice): the words under the gear's ラベルをまとめる taken out, the words
// alone — 「はじめのラベルの予定が、まとめ先のラベルになります。はじめのラベルは消えます。」. Not in the gear, no line under
// まとめる: the card ends with it (the room under it as in the cards' padding); ラベルごとの既定 right under the card, as far
// from it as a heading is from the card before it there; merging: the first label's plans given the other, the first
// taken away, the other plans as they were; カレンダーでできること's ラベル: its words, 「色、表示・非表示、ラベルをまとめる、
// ラベルごとの既定。」, taken out at the user's call too (2026-12-03: 「全部やって」 to the offers), then its name, there
// alone after that (the user's call, 2026-12-03): not in the list, by its name nor by its old words, the rest of 設定・ほか
// there; no sideways scroll; no errors; the real notification server never asked
// (カレンダーでできること: taken out at the user's call, 2026-12-09, tools/REMOVED.md, calnohelp: where this looked into it,
// it now finds none of it in the gear)
// (ラベルごとの既定: taken out at the user's call, 2026-12-10, tools/REMOVED.md, calnolabeldefs: where this found it right
// under the card, it now finds 家計簿のバイト there)
// (ラベルをまとめる itself: taken out at the user's call, 2026-12-10, tools/REMOVED.md, calnomerge: where this looked into
// its card and merged with it, it now finds no heading, no card, no まとめる and none of the words in the gear, 家計簿のバイト
// right under the labels' card, as far from it as a heading after a card there; the labels and their plans as they were)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "green", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", labelId: "l1", createdAt: 1 },
  { id: "e2", title: "輪講", date: "2026-12-04", time: "13:00", endTime: "14:00", labelId: "l1", createdAt: 2 },
  { id: "e3", title: "映画", date: "2026-12-05", time: "18:00", endTime: "20:00", labelId: "l2", createdAt: 3 },
];
const GONE = /はじめのラベルの予定が|まとめ先のラベルになります|はじめのラベルは消えます/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const sheetText = (p) => p.evaluate(() => document.getElementById("daySheet").innerText);
// the gear: anything of ラベルをまとめる (its card, choices, まとめる, heading); the labels' card, what shows right under it and
// the room there, and the room before a heading after a card there (授業の時間割's card before 新しい予定の通知アラーム)
const look = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), card = document.getElementById("labelList").parentElement;
  const shown = (x) => !!x && x.getClientRects().length > 0;
  let next = card.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const h = [...sheet.querySelectorAll("h3.group-head")].find((x) => x.textContent === "新しい予定の通知アラーム"), before = h?.previousElementSibling;
  return { merge: document.querySelectorAll("#cal17Merge, .cal17-merge, #cal17From, #cal17To, #cal17MergeGo").length,
    head: [...sheet.querySelectorAll("h3.group-head")].some((x) => /まとめる/.test(x.textContent)),
    go: [...sheet.querySelectorAll("button")].some((x) => x.textContent.trim() === "まとめる"),
    next: next ? next.textContent.slice(0, 40) : null, nextIsHead: !!next && next.matches("h3.group-head"),
    gap: next ? gapOf(card, next) : null, ref: before && before.matches(".card") ? gapOf(before, h) : null,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS }, "calendar"); await wait(p, 900);

  // 1–4. the gear
  await p.click("#calSettings"); await wait(p, 900);
  const g = await look(p);
  ok(!GONE.test(await sheetText(p)), "1. the words once under まとめる: not in the gear", (await sheetText(p)).match(GONE)?.[0]);
  ok(!g.merge && !g.head && !g.go && !/ラベルをまとめる/.test(await sheetText(p)), "2. ラベルをまとめる itself taken out (2026-12-10): no heading, no card, no まとめる", g);
  ok(g.nextIsHead && g.next === "家計簿のバイト" && Number.isFinite(g.gap) && Number.isFinite(g.ref) && Math.abs(g.gap - g.ref) <= 1,
    "3. 家計簿のバイト right under the labels' card, as far from it as a heading after a card there", { next: g.next, gap: g.gap, ref: g.ref });
  ok(!g.wide, "4. no sideways scroll");
  await p.locator("#labelList").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnomergesub.png" });

  // 5. カレンダーでできること: ラベル not in it (its words taken out, 2026-12-03, then its name, the same day); the rest of
  // 設定・ほか there
  ok(await p.evaluate(() => !document.getElementById("cal18Help") && !/できること/.test(document.getElementById("daySheet").innerText)), "5. カレンダーでできること: taken out (2026-12-09), ラベル nowhere, none of it in the gear");

  // 6. nothing to merge with: the labels and their plans as they were
  ok(JSON.stringify(await ls(p, "labels")) === JSON.stringify(LABELS) && JSON.stringify(await ls(p, "events")) === JSON.stringify(EVENTS),
    "6. the labels and their plans as they were", { labels: (await ls(p, "labels")).map((l) => l.id), events: (await ls(p, "events")).map((e) => [e.id, e.labelId]) });
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
