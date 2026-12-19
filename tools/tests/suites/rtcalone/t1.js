// ルーティーン's 達成カレンダー (the user's call, 2026-12-13: 「「達成カレンダー」について、達成率を表示するのではなく、少なくとも
// 1個こなしたら達成ということにしてほしい」): a day with one item or more done is 達成, all of them the same (the darkest step,
// 達成 in it); a day with none says nothing; an お休みの日 with none says 休. No 〜33%・〜66%・67%〜・ぜんぶ, no m/k. The key one
// swatch, 達成. Today checked turns 達成, unchecked back. Pressed, that day. The month before the same. この1年 (its four steps)
// as before. The records as they were. 320 wide and dark readable. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-11-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-11-01") }, { id: "r3", name: "単語", order: 2, createdAt: T("2026-11-01") }];
const day = (d, done, extra = {}) => ({ id: d, date: d, done, at: Object.fromEntries(done.map((id) => [id, T(d, "07:10")])), updatedAt: T(d, "07:10"), ...extra });
const DAYS = [day("2026-11-20", ["r2"]), day("2026-11-21", ["r1", "r2", "r3"]), day("2026-12-01", ["r1"]), day("2026-12-02", ["r1", "r2"]), day("2026-12-03", ["r1", "r2", "r3"]),
  day("2026-12-04", []), day("2026-12-05", [], { rest: true }), day("2026-12-06", ["r3"], { rest: true })];
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}
// the card: each day's steps and words, what VoiceOver reads, the key, the colours of a day 達成
const look = (p) => p.evaluate(() => {
  const days = {}, aria = {};
  for (const c of document.querySelectorAll("#rtCal .rtc-d")) {
    const n = c.querySelector(".dn").textContent;
    days[n] = [...c.classList].filter((k) => /^lv|^rest$|^bare$/.test(k)).join("+") + ":" + (c.querySelector(".da")?.textContent || "");
    aria[n] = c.getAttribute("aria-label") || "";
  }
  const key = document.getElementById("rtCalKey"), got = document.querySelector("#rtCal .rtc-d.lv4");
  const rgb = (s) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number), lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  let contrast = 0;
  if (got) { const cs = getComputedStyle(got), a = lum(rgb(cs.backgroundColor)), b = lum(rgb(cs.color)); contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
  return { mo: document.querySelector("#rtCalNav .rt-cal-mo")?.textContent, days, aria, key: key.innerText.replace(/\s+/g, " ").trim(),
    swatches: [...key.querySelectorAll(".excal-step")].map((s) => [s.textContent.trim(), s.querySelector("i")?.className]),
    steps: document.querySelectorAll("#rtCal .rtc-d.lv1, #rtCal .rtc-d.lv2, #rtCal .rtc-d.lv3").length,
    rates: /〜33%|〜66%|67%〜|ぜんぶ|\d+\/\d+/.test(document.getElementById("rtCalCard").innerText),
    contrast: Math.round(contrast * 10) / 10, wide: document.documentElement.scrollWidth > innerWidth };
});
const pick = (l, ns) => ns.map((n) => l.days[n]).join(" ");

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await p.locator("#rtCalCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  // 1. December: one done (1日), two (2日), all three (3日) and an お休みの日 with one (6日) all 達成, the same; none (4日, today) nothing; お休み with none (5日) 休
  const l1 = await look(p);
  ok(l1.mo === "2026年12月" && pick(l1, ["1", "2", "3", "6"]) === "lv4:達成 lv4:達成 lv4:達成 lv4:達成", "1. 1日 (1 of 3), 2日 (2 of 3), 3日 (all) and 6日 (お休み, 1 done): 達成, all the same", pick(l1, ["1", "2", "3", "6"]));
  ok(l1.days["4"] === "lv0:" && l1.days["13"] === "lv0:" && l1.days["5"] === "lv0+rest:休" && l1.days["14"] === "bare:", "1. none done: nothing (4日, today); お休み with none: 休 (5日); days to come bare", [l1.days["4"], l1.days["13"], l1.days["5"], l1.days["14"]]);
  ok(!l1.steps && !l1.rates, "1. no lighter steps, no 〜33%・〜66%・67%〜・ぜんぶ, no m/k", { steps: l1.steps, rates: l1.rates });
  ok(l1.aria["1"].endsWith(" 達成") && l1.aria["3"].endsWith(" 達成") && l1.aria["4"].endsWith(" 未達成") && l1.aria["5"].includes("（お休み）"), "1. VoiceOver: 達成 / 未達成", [l1.aria["1"], l1.aria["3"], l1.aria["4"], l1.aria["5"]]);
  // 2. the key: one swatch, 達成, in the colour of the days 達成 (「お休み ○ 日」 under it: taken out at the user's call, 2026-12-19)
  ok(l1.key === "達成" && l1.swatches.length === 1 && l1.swatches[0][0] === "達成" && /lv4/.test(l1.swatches[0][1]), "2. the key: 達成 alone (no お休み ○ 日)", { key: l1.key, sw: l1.swatches });
  ok(l1.contrast >= 4.5, "2. a day 達成: its number readable (4.5:1 or more)", l1.contrast);
  // 3. today: one checked, 達成; unchecked, back to nothing
  await p.locator('#rtList li[data-rt="r2"] .check').click(); await wait(p, 400);
  const l3 = await look(p);
  ok(l3.days["13"] === "lv4:達成", "3. today, one checked: 達成", l3.days["13"]);
  await p.locator('#rtList li[data-rt="r2"] .check').click(); await wait(p, 400);
  const l3b = await look(p);
  ok(l3b.days["13"] === "lv0:", "3. unchecked: back to nothing", l3b.days["13"]);
  // 4. a day 達成 pressed: that day
  await p.locator('#rtCal .rtc-d:has(.dn:text-is("2"))').click(); await wait(p, 500);
  ok((await p.textContent("#rtHead")) === "12月2日（水）のルーティーン", "4. 2日 pressed: that day", await p.textContent("#rtHead"));
  // 5. the month before: 20日 (one of three) and 21日 (all) both 達成
  await p.locator("#rtCalCard").scrollIntoViewIfNeeded();
  await p.locator('#rtCalNav button[aria-label="前の月"]').click(); await wait(p, 400);
  const l5 = await look(p);
  ok(l5.mo === "2026年11月" && l5.days["20"] === "lv4:達成" && l5.days["21"] === "lv4:達成" && l5.days["19"] === "lv0:" && !l5.steps && !l5.rates && l5.key === "達成", "5. 11月: 20日 (1 of 3) and 21日 (all) 達成, 19日 nothing", { mo: l5.mo, d: [l5.days["19"], l5.days["20"], l5.days["21"]], key: l5.key });
  // 6. この1年 one colour too (the user's call, 2026-12-19, 「154,155をお願い」): 1日 (one of three) and 3日 (all) both lv4
  const y = await p.evaluate(() => { const c = (d) => document.querySelector(`#rt3YearWrap [data-d="${d}"]`)?.className || null; return { card: !!document.getElementById("rt3YearCard"), one: c("2026-12-01"), all: c("2026-12-03") }; });
  ok(!y.card || (/\blv4\b/.test(y.one || "") && /\blv4\b/.test(y.all || "")), "6. この1年 one colour too (1日 and 3日 lv4)", y);
  // 7. the records as they were (today's check put back)
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem("tsumikasane:routineDays") || "[]").filter((d) => d.date !== "2026-12-13").map((d) => [d.date, [...d.done].sort().join("+"), !!d.rest]).sort());
  ok(JSON.stringify(kept) === JSON.stringify(DAYS.map((d) => [d.date, [...d.done].sort().join("+"), !!d.rest]).sort()), "7. the records as they were", kept);
  ok(!p.errs.length && !p.real.length, "7. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 8. 320 wide, dark: the same, its numbers readable, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.locator("#rtCalCard").scrollIntoViewIfNeeded(); await wait(q, 300);
  const l8 = await look(q);
  ok(pick(l8, ["1", "2", "3", "6"]) === "lv4:達成 lv4:達成 lv4:達成 lv4:達成" && l8.days["4"] === "lv0:" && l8.key === "達成" && l8.contrast >= 4.5 && !l8.wide, "8. 320 wide, dark: the same, readable, no sideways scroll", { d: pick(l8, ["1", "2", "3", "6"]), key: l8.key, contrast: l8.contrast, wide: l8.wide });
  ok(!q.errs.length && !q.real.length, "8. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
