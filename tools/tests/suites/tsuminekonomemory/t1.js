// つみかさね (the user's call, 2026-12-29: 「4、5、6をお願い」, 案6 of tools/HOLD.md): つみねこ's 「○か月前の「…」、おぼえてる？」, a
// block of 30 days ago or before it asked about, taken out. It says its words when the day's glad line on the page is
// pressed (はじめて100日目 here), one after another: all of them heard, none a memory, the others as they were (the day,
// today's count, the days in a row, how many to the next step, ゴロゴロ…). 320 wide, dark: the same, nothing out sideways.
// The values are made up (例のToDo1…). No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-29", day = (n) => new Date(Date.parse(`${today}T12:00:00+09:00`) - n * 864e5).toISOString().slice(0, 10), T = (d, h) => Date.parse(`${d}T${h}:00:00+09:00`);
// the 1st block 99 days ago (today the 100th), two more by it, then the last six days and today
const todos = [99, 98, 97, 6, 5, 4, 3, 2, 1, 1, 0, 0].map((n, i) => ({ id: "n" + i, text: "例のToDo" + (i + 1), done: true, doneAt: T(day(n), "0" + (6 + (i % 3))), createdAt: T(day(n), "05"), updatedAt: T(day(n), "09") }));
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { todos }, "tsumi"); await p.waitForTimeout(1500);
  return p;
}
// its words, pressed on till the first comes round again
async function hear(p) {
  const said = [];
  for (let i = 0; i < 12; i++) {
    await p.evaluate(() => document.getElementById("tsumiStartBtn").click()); await p.waitForTimeout(120);
    const w = await p.evaluate(() => { const s = document.getElementById("nekoSay"); return s.hidden ? "" : document.getElementById("nekoSaySr").textContent; });
    if (said.length && w === said[0]) return { said, round: true };
    said.push(w);
  }
  return { said, round: false };
}
(async () => {
  const b = await chromium.launch();
  for (const [n, name, o] of [[1, "the phone", {}], [2, "320 wide, dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" }]]) {
    const p = await device(b, o), { said, round } = await hear(p);
    ok(round && said.every(Boolean), `${n}. ${name}: all its words heard, round to the first`, said);
    ok(!said.some((w) => /おぼえてる|前の「/.test(w)), `${n}. ${name}: no 「○か月前の「…」、おぼえてる？」`, said);
    ok(said.length === 5 && said[0].includes("100日目！おめでとう！") && said[1].startsWith("きょうは 2 こ") && said[2].startsWith("7 日つづけて") && /^あと \d+ こで \d+ 段目/.test(said[3]) && said[4] === "ゴロゴロ…",
      `${n}. ${name}: the others as they were`, said);
    ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${n}. ${name}: nothing out sideways`);
    ok(!p.errs.length && !p.real.length, `${n}. ${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
