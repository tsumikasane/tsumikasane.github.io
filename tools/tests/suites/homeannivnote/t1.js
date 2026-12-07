// つみあげる：設定の誕生日・記念日 (the user's call, 2026-12-07: 「つみあげるページの設定の「カレンダーの毎年の予定（誕生日・
// 記念日）を、日付の下に1週間前から出します。」の文言を削除して」, the words alone): the gear's sheet, 誕生日・記念日 and its
// switch with nothing under them (the words nowhere in the sheet, nor on the page). Kept, as before: カレンダー's plans each
// year under the date, from a week before (today's anniversary, a birthday in 3 days; one in 10 days not yet); the switch
// off, none under the date (kept so, the page opened again); on, back. 320 wide: the same, no sideways scroll. No errors;
// the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const GONE = "カレンダーの毎年の予定（誕生日・記念日）を、日付の下に1週間前から出します。";
// today 2026-11-09: an anniversary today, a birthday in 3 days, another in 10 days (not yet)
const EVENTS = [
  { id: "a1", date: "2020-11-09", title: "記念日", repeat: "yearly", fromYear: 2020, createdAt: T0 },
  { id: "b1", date: "2006-11-12", title: "誕生日", repeat: "yearly", fromYear: 2006, createdAt: T0 },
  { id: "b2", date: "1990-11-19", title: "もうひとつの誕生日", repeat: "yearly", fromYear: 1990, createdAt: T0 },
];
const WANT = ["🎉きょうは「記念日」（6周年）", "🎂あと3日（11/12）：「誕生日」（20歳）"];
async function device(b, o = {}) {
  const p = await phone(b, at("14:15"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "home"); await wait(p, 1000);
  return p;
}
const annivs = (p) => p.$$eval("#h5Head .h5-anniv", (l) => l.map((x) => x.textContent.replace(/\s+/g, "")));
// the gear's sheet: 誕生日・記念日's row and switch, what comes after them, the words anywhere (the page as it shows, and the
// sheet's words, those hidden too), sideways scroll
async function sheet(p) {
  return p.evaluate((GONE) => {
    const sw = document.getElementById("h5AnnivOn"), form = sw?.closest("form"), set = document.getElementById("h5Set"), n = form?.nextElementSibling;
    const said = document.body.innerText + "\n" + (document.getElementById("tilesGroup")?.textContent || "");
    return { row: form ? form.textContent.replace(/\s+/g, "") : null, on: sw ? sw.checked : null, last: !!set && !!form && set.lastElementChild === form,
      after: n ? n.tagName + ":" + n.textContent.slice(0, 40) : null, words: said.includes(GONE), side: document.documentElement.scrollWidth - innerWidth };
  }, GONE);
}
const bare = (s, on) => !!s && !!s.row && s.row.includes("誕生日・記念日") && s.on === on && s.last && s.after === null && !s.words;
(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: today's anniversary and the birthday in 3 days under the date (not the one in 10 days), as before
  const p = await device(b);
  let an = await annivs(p);
  ok(JSON.stringify(an) === JSON.stringify(WANT), "1. under the date: today's anniversary, the birthday in 3 days (not the one in 10 days), as before", an);

  // 2. the gear's sheet: 誕生日・記念日 and its switch (on), nothing under them; the words nowhere
  await p.locator("#homeSettings").click(); await wait(p, 600);
  let s = await sheet(p);
  ok(bare(s, true), "2. the sheet: 誕生日・記念日 and its switch (on), nothing under them (no 「カレンダーの毎年の予定（…）を、日付の下に1週間前から出します。」)", s);
  ok(!!s && s.side <= 0, "2. no sideways scroll", s && s.side);

  // 3. the switch off: none under the date; the page opened again, still off, none
  await p.click("#h5AnnivOn"); await wait(p, 300);
  await p.locator("#sheetDone").click(); await wait(p, 600);
  an = await annivs(p);
  ok(an.length === 0, "3. off: none under the date", an);
  await p.reload(); await wait(p, 1200);
  an = await annivs(p);
  await p.locator("#homeSettings").click(); await wait(p, 600);
  s = await sheet(p);
  ok(an.length === 0 && bare(s, false), "3. opened again: still off, none under the date; nothing under the switch", { an, s });

  // 4. the switch on: back under the date, as before
  await p.click("#h5AnnivOn"); await wait(p, 300);
  await p.locator("#sheetDone").click(); await wait(p, 600);
  an = await annivs(p);
  ok(JSON.stringify(an) === JSON.stringify(WANT), "4. on: back under the date", an);

  // 5. 320 wide: the same, no sideways scroll
  const r = await device(b, { viewport: { width: 320, height: 700 } });
  an = await annivs(r);
  await r.locator("#homeSettings").click(); await wait(r, 600);
  s = await sheet(r);
  ok(JSON.stringify(an) === JSON.stringify(WANT) && bare(s, true) && s.side <= 0, "5. 320 wide: under the date as before; the switch with nothing under it; no sideways scroll", { an, s });

  // 6. no errors; the real notification server never asked
  const all = [p, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "6. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
