// カレンダー (the user's call, 2026-12-10: 「「ラベルをまとめる を に まとめる」機能を削除して」): the gear's ラベルをまとめる
// taken out, all of it — its heading, the two labels to choose (を, に) and まとめる. Not in the gear, with two labels or
// one: no heading, no card, no choices, no まとめる, none of its words; 家計簿のバイト right under the labels' card, as far
// from it as a heading after a card there. The labels (their list, ラベルを追加) and the plans as they were, the gear
// opened and shut; dark, 320 wide: the same, no sideways scroll; no errors; the real notification server never asked.
// (The plans here are made up; labels ゼミ and 遊び only)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "green", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "ゼミ", date: today, time: "13:10", endTime: "14:40", labelId: "l1", createdAt: 1 },
  { id: "e2", title: "輪講", date: "2026-12-11", time: "14:00", endTime: "15:00", labelId: "l1", createdAt: 2 },
  { id: "e3", title: "映画", date: "2026-12-12", time: "18:00", endTime: "20:00", labelId: "l2", createdAt: 3 },
];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); }
};
// the gear: anything of ラベルをまとめる (its card, choices, まとめる, heading, words); the labels' card, what shows right under
// it and the room there, and the room before a heading after a card there (新しい予定の通知アラーム)
const look = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), card = document.getElementById("labelList").parentElement;
  const shown = (x) => !!x && x.getClientRects().length > 0;
  let next = card.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const h = [...sheet.querySelectorAll("h3.group-head")].find((x) => x.textContent === "新しい予定の通知アラーム"), before = h?.previousElementSibling;
  return { there: document.querySelectorAll("#cal17Merge, .cal17-merge, .cal17-merge-row, #cal17From, #cal17To, #cal17MergeGo").length,
    head: [...sheet.querySelectorAll("h3.group-head")].some((x) => /まとめる/.test(x.textContent)),
    go: [...sheet.querySelectorAll("button")].some((x) => x.textContent.trim() === "まとめる"),
    said: (sheet.innerText.match(/ラベルをまとめる|まとめるラベル|まとめ先のラベル|にまとめました/) || [null])[0],
    labelsHead: card.previousElementSibling?.textContent || null, rows: [...card.querySelectorAll("#labelList input[type=text]")].filter(shown).map((x) => x.value), add: shown(document.getElementById("labelAdd")),
    next: next ? next.textContent.slice(0, 40) : null, nextIsHead: !!next && next.matches("h3.group-head"),
    gap: next ? gapOf(card, next) : null, ref: before && before.matches(".card") ? gapOf(before, h) : null,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
async function device(b, o = {}, labels = LABELS) {
  const p = await phone(b, at("13:10", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels }, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–4. two labels: none of ラベルをまとめる in the gear; 家計簿のバイト right under the labels
  await p.click("#calSettings"); await wait(p, 900);
  let g = await look(p);
  ok(!g.there && !g.head && !g.go && g.said === null, "1. two labels: no ラベルをまとめる (no heading, no card, no choices, no まとめる, no words)", g);
  ok(g.labelsHead === "ラベル" && same(g.rows, ["ゼミ", "遊び"]) && g.add, "2. the labels as they were: their list (ゼミ, 遊び) and ラベルを追加", g);
  ok(g.nextIsHead && g.next === "家計簿のバイト" && Number.isFinite(g.gap) && Number.isFinite(g.ref) && Math.abs(g.gap - g.ref) <= 1,
    "3. 家計簿のバイト right under the labels' card, as far from it as a heading after a card there", { next: g.next, gap: g.gap, ref: g.ref });
  ok(!g.wide, "4. no sideways scroll");
  await closeSheet(p);

  // 5. the labels and the plans as they were
  ok(same(await ls(p, "labels"), LABELS) && same(await ls(p, "events"), EVENTS), "5. the labels and their plans as they were", { labels: await ls(p, "labels"), events: await ls(p, "events") });

  // 6. the gear opened again: the same
  await p.click("#calSettings"); await wait(p, 900);
  g = await look(p);
  ok(!g.there && !g.go && g.said === null && g.next === "家計簿のバイト", "6. the gear opened again: still none of it", g);
  await closeSheet(p);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. one label: none of it either
  const o = await device(b, {}, LABELS.slice(1));
  await o.click("#calSettings"); await wait(o, 900);
  g = await look(o);
  ok(!g.there && !g.go && g.said === null && same(g.rows, ["遊び"]) && g.next === "家計簿のバイト", "7. one label: none of it, 家計簿のバイト right under the labels", g);
  ok(!o.errs.length && !o.real.length, "one label: no page errors, the real notification server never asked", { errs: o.errs, real: o.real });

  // 8. dark, 320 wide: the same; no sideways scroll
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await q.click("#calSettings"); await wait(q, 900);
  g = await look(q);
  ok(!g.there && !g.go && g.said === null && same(g.rows, ["ゼミ", "遊び"]) && g.next === "家計簿のバイト" && Math.abs(g.gap - g.ref) <= 1 && !g.wide,
    "8. dark, 320 wide: none of it, 家計簿のバイト right under the labels; no sideways scroll", g);
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
