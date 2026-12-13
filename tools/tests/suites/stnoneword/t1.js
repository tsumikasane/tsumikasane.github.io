// 勉強: no record on the day, the words 「この日の勉強はまだ記録していません。」 taken out (the user's call, 2026-12-12) and put
// back (the user's call, 2026-12-13: 「…文言を復活させて」): the list's card with those words, as tall as it was, read by
// VoiceOver; a record put in, it in that card, and gone again, the words again; another day's record on its own day alone;
// 320 dark, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick"); // (勉強's 前日: taken out at the user's call, 2026-12-12; its day picked on the wheels)
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const STUDY = [{ id: "s1", date: "2026-12-10", minutes: 45, note: "単語", createdAt: at("2026-12-10T10:00:00").getTime() }];
async function open(b, o = {}) {
  const p = await phone(b, at("2026-12-12T19:42:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { study: STUDY }, "study"); await p.waitForTimeout(900);
  return p;
}
// the list's card: shown, how tall, what is written and read in it
const card = (p) => p.evaluate(() => {
  const l = document.getElementById("studyList"), r = l.getBoundingClientRect(), li = [...l.children];
  return { shown: r.height > 0 && getComputedStyle(l).display !== "none", h: Math.round(r.height), w: Math.round(r.width), bg: getComputedStyle(l).backgroundColor,
    text: l.innerText.replace(/\s+/g, " ").trim(), n: li.length, hidden: li.map((x) => x.getAttribute("aria-hidden")), none: li.some((x) => x.classList.contains("st-none")),
    words: document.getElementById("sec-study").innerText.includes("この日の勉強はまだ記録していません"), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
});
(async () => {
  const b = await chromium.launch();
  let p = await open(b);
  // 1. no record on the day: the card with its words back (one line), read as they are
  const W = "この日の勉強はまだ記録していません。";
  let c = await card(p);
  ok(c.shown && c.n === 1 && !c.none && c.text === W && c.words, "1. no record: the card with 「この日の勉強はまだ記録していません。」", c);
  ok(c.h === 44, "1. as tall as it was (44, a row's height)", c.h);
  ok(c.hidden[0] === null, "1. read by VoiceOver (not hidden)", c.hidden);
  ok(c.bg !== "rgba(0, 0, 0, 0)", "1. still a card (its own background)", c.bg);
  // 2. a record put in: it in the card, the empty row gone
  await p.fill("#stMin", "30"); await p.click('#studyForm button[type="submit"]'); await p.waitForTimeout(700);
  c = await card(p);
  ok(c.shown && c.n === 1 && !c.none && /30 分/.test(c.text) && c.hidden[0] === null, "2. a record put in: it in the card", c);
  // 3. taken away again: the empty card again
  const del = p.locator("#studyList li .del").first();
  for (let i = 0; i < 2 && (await del.count()); i++) { await del.click(); await p.waitForTimeout(500); }
  c = await card(p);
  ok(c.shown && c.n === 1 && !c.none && c.text === W && c.words, "3. taken away: the words again", c);
  // 4. the day with a record (12/10): its record alone
  await goDay(p, "2026-12-10", "#sec-study");
  c = await card(p);
  ok(c.n === 1 && !c.none && /45 分/.test(c.text) && /単語/.test(c.text), "4. 12/10: its record in the card", c);
  ok(p.errs.length === 0 && p.real.length === 0, "4. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 5. 320 dark: the card within the page, no sideways scroll, its words
  p = await open(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  c = await card(p);
  ok(c.shown && !c.none && c.text === W && c.w <= 320 && c.sw <= c.cw, "5. 320 dark: the card with its words, no sideways scroll", c);
  ok(p.errs.length === 0 && p.real.length === 0, "5. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
