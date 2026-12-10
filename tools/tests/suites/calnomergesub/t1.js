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
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show, .show[role=status]")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
// the gear's ラベルをまとめる: its heading, what is in its card, the room under まとめる, what shows right under the card and
// the room there, and the room before a heading after a card there (授業の時間割's card before 新しい予定の通知アラーム)
const look = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), card = document.getElementById("cal17Merge"), go = document.getElementById("cal17MergeGo");
  const shown = (x) => !!x && x.getClientRects().length > 0;
  let next = card?.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const h = [...sheet.querySelectorAll("h3.group-head")].find((x) => x.textContent === "新しい予定の通知アラーム"), before = h?.previousElementSibling;
  const cs = card ? getComputedStyle(card) : null;
  return { head: card?.previousElementSibling?.textContent || null, shown: shown(card), headShown: shown(card?.previousElementSibling),
    kids: card ? [...card.children].map((x) => x.tagName.toLowerCase() + (x.id ? "#" + x.id : "") + (x.className ? "." + String(x.className).split(" ").join(".") : "")) : null,
    from: [...(document.getElementById("cal17From")?.options || [])].map((o) => o.textContent), to: [...(document.getElementById("cal17To")?.options || [])].map((o) => o.textContent),
    under: shown(card) && go ? Math.round(card.getBoundingClientRect().bottom - parseFloat(cs.borderBottomWidth) - go.getBoundingClientRect().bottom) : null,
    pad: cs ? Math.round(parseFloat(cs.paddingBottom)) : null,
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
  await seed(p, { events: EVENTS, labels: LABELS }, "calendar"); await wait(p, 900);

  // 1–5. the gear
  await p.click("#calSettings"); await wait(p, 900);
  const g = await look(p);
  ok(!GONE.test(await sheetText(p)), "1. the words under まとめる: not in the gear", (await sheetText(p)).match(GONE)?.[0]);
  ok(g.head === "ラベルをまとめる" && g.shown && g.headShown && JSON.stringify(g.kids) === JSON.stringify(["div.cal17-merge-row", "button#cal17MergeGo.btn.sm"])
    && JSON.stringify(g.from) === JSON.stringify(["ゼミ（2件）", "遊び（1件）"]) && JSON.stringify(g.to) === JSON.stringify(["ゼミ", "遊び"]),
    "2. ラベルをまとめる: the two labels to choose and まとめる, nothing under it", g);
  ok(Number.isFinite(g.under) && Number.isFinite(g.pad) && Math.abs(g.under - g.pad) <= 1, "3. the room under まとめる: the card's padding alone", { under: g.under, pad: g.pad });
  ok(g.nextIsHead && g.next === "家計簿のバイト" && Number.isFinite(g.gap) && Number.isFinite(g.ref) && Math.abs(g.gap - g.ref) <= 1,
    "4. 家計簿のバイト right under the card (ラベルごとの既定: taken out, 2026-12-10), as far from it as a heading after a card there", { next: g.next, gap: g.gap, ref: g.ref });
  ok(!g.wide, "5. no sideways scroll");
  await p.locator("#cal17Merge").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnomergesub.png" });

  // 6. カレンダーでできること: ラベル not in it (its words taken out, 2026-12-03, then its name, the same day); the rest of
  // 設定・ほか there
  ok(await p.evaluate(() => !document.getElementById("cal18Help") && !/できること/.test(document.getElementById("daySheet").innerText)), "6. カレンダーでできること: taken out (2026-12-09), ラベル nowhere, none of it in the gear");

  // 7–9. ゼミ into 遊び: its two plans given 遊び, ゼミ taken away, 映画 as it was; the card gone with one label left
  await p.locator("#cal17Merge").scrollIntoViewIfNeeded();
  await p.selectOption("#cal17From", "l1"); await p.selectOption("#cal17To", "l2"); await wait(p, 300);
  ok(!GONE.test(await sheetText(p)), "7. the labels chosen: still no words");
  await p.click("#cal17MergeGo"); await wait(p, 900);
  const said = await toast(p);
  const evs = await ls(p, "events"), lbs = await ls(p, "labels");
  const by = Object.fromEntries(evs.map((e) => [e.id, e.labelId]));
  ok(said.includes("「ゼミ」の予定 2件を「遊び」にまとめました"), "8. まとめる: said so", said);
  ok(by.e1 === "l2" && by.e2 === "l2" && by.e3 === "l2" && evs.length === 3 && JSON.stringify(lbs.map((l) => l.id)) === JSON.stringify(["l2"])
    && JSON.stringify(evs.find((e) => e.id === "e3")) === JSON.stringify(EVENTS[2]),
    "9. ゼミ's plans given 遊び, ゼミ taken away, 映画 as it was", { by, labels: lbs.map((l) => l.id) });
  const g2 = await look(p);
  ok(!g2.shown && !g2.headShown && !GONE.test(await sheetText(p)), "10. one label left: ラベルをまとめる not shown, no words", g2);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
