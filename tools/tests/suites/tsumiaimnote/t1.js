// つみかさね (the user's call, 2026-12-01): under きょう・あしたのめあて in the gear, with no kind picked, 「あした積みたい種類を選ぶ
// と、その日のカードの下に、積めたかどうかが出ます。」 (and きょう's, the same words) taken out: not there, the foot hidden, no gap
// left. Kept: きょう・あした and the kinds; one picked, kept, 「あした（12月2日（水））のめあては 食事。その日のカードの下に、積めたか
// どうかが出ます。」 said; taken off, hidden again. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01", NEXT = "2026-12-02";
const T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = "積みたい種類を選ぶと";
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const seg = document.getElementById("ts8AimSeg"), card = seg?.closest(".card"), head = card?.previousElementSibling, f = document.getElementById("ts8AimFoot"), box = card?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of card?.parentElement?.children || []) {
    if (x === card || !shown(x) || !x.matches("form.add, ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(card?.nextElementSibling);
  return { head: head?.textContent || "", days: [...(seg?.querySelectorAll("button") || [])].map((b) => [b.textContent, b.getAttribute("aria-pressed")]), kinds: [...document.querySelectorAll("#ts8AimKinds button")].map((b) => b.textContent),
    foot: f ? { hidden: f.hidden, shown: shown(f), text: f.textContent } : null, text: box.innerText, next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(card, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  const meals = [{ id: "m0", date: DAY, slot: "朝食", text: "パン", createdAt: T(8) }];
  await seed(p, { meals }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  ok(s.head === "きょう・あしたのめあて" && JSON.stringify(s.days) === '[["きょう","false"],["あした","true"]]' && ["食事", "運動", "日記"].every((k) => s.kinds.includes(k)), "1a. きょう・あしたのめあて (あした at first) and the kinds still there", { head: s.head, days: s.days, kinds: s.kinds });
  ok(!s.text.includes(GONE) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. none picked: no 「あした積みたい種類を選ぶと、…積めたかどうかが出ます。」, the foot hidden", s.foot);
  ok(s.next === "H3:種類ごとの週の目標" && s.ref && s.gap === s.ref.gap, "1c. 種類ごとの週の目標 under it, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#ts8AimSeg").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumiaimnote.png" });
  // 2. きょう: the same, none there
  await p.locator("#ts8AimSeg button", { hasText: "きょう" }).click(); await p.waitForTimeout(300);
  s = await look(p);
  ok(s.days[0][1] === "true" && !s.text.includes(GONE) && s.foot?.hidden && s.foot.text === "", "2. きょう, none picked: no 「きょう積みたい種類を選ぶと、…」 either", s.foot);
  // 3. あした, 食事 picked: kept, what it is said
  await p.locator("#ts8AimSeg button", { hasText: "あした" }).click(); await p.waitForTimeout(300);
  await p.locator("#ts8AimKinds button", { hasText: "食事" }).first().click(); await p.waitForTimeout(400);
  const aims = (await ls(p, "settings")).find((x) => x.id === "tsumiAims");
  s = await look(p);
  ok(JSON.stringify(aims?.days?.[NEXT]) === '["meal"]' && s.foot && !s.foot.hidden && s.foot.text === "あした（12月2日（水））のめあては 食事。その日のカードの下に、積めたかどうかが出ます。", "3. あした, 食事 picked: kept, 「あした（12月2日（水））のめあては 食事。…」 said", { aims: aims?.days, foot: s.foot });
  // 4. taken off: hidden again
  await p.locator("#ts8AimKinds button", { hasText: "食事" }).first().click(); await p.waitForTimeout(400);
  s = await look(p);
  ok(s.foot?.hidden && s.foot.text === "" && !s.text.includes(GONE), "4. taken off: no words, hidden again", s.foot);
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
