// ルーティーン: 「きのうのチェック忘れはありませんか？」 (「○月○日（○）に、まだの項目です。やっていたら、チェックしてください。」,
// each item with やった, ぜんぶやった, とじる) taken out at the user's call (2027-01-02, tools/REMOVED.md). With yesterday's
// still to do, today's page begins with きょうのルーティーン under the date; its checks as before; a day gone by is checked
// from its own page, and the run of days counts it. Light, and 320 dark. The items are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 500) : "")); if (!c) fails++; };
const wait = (p, ms = 400) => p.waitForTimeout(ms);
const T = (d, hm = "07:00") => Date.parse(`${d}T${hm}:00+09:00`), today = "2026-12-19", Y = "2026-12-18";
const DATA = { routines: [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-01") }, { id: "r3", name: "単語", order: 2, createdAt: T("2026-12-01") }],
  routineDays: ["16", "17"].map((n) => ({ id: `2026-12-${n}`, date: `2026-12-${n}`, done: ["r1", "r2", "r3"], at: {}, updatedAt: T(`2026-12-${n}`) })).concat([{ id: Y, date: Y, done: ["r1"], at: {}, updatedAt: T(Y) }]) };
const done = (p, d) => p.evaluate(([P, d]) => ((JSON.parse(localStorage.getItem(P + "routineDays") || "[]").find((x) => x.id === d) || {}).done || []).slice().sort().join("+"), [P, d]);
// the page: its words, and the cards shown on it from the top (by their heading)
const look = (p) => p.evaluate(() => { const s = document.getElementById("sec-routine"), cards = [...s.querySelectorAll(".card")].filter((c) => c.getClientRects().length && !c.parentElement.closest(".card"));
  return { card: !!document.getElementById("rt3YdayCard"), ask: /チェック忘れ|まだの項目です|やっていたら/.test(s.innerText), btns: [...s.querySelectorAll("button")].filter((b) => b.getClientRects().length && /^(やった|ぜんぶやった|とじる)$/.test(b.textContent.trim())).length,
    first: cards[0]?.innerText.trim().split("\n")[0], gap: Math.round(cards[0]?.getBoundingClientRect().top - s.querySelector(".datenav").getBoundingClientRect().bottom), items: s.querySelectorAll("#rtList li[data-rt]").length, wide: document.documentElement.scrollWidth - innerWidth }; });
const gone = (g) => !g.card && !g.ask && g.btns === 0 && g.first === "きょうのルーティーン" && g.items === 3 && g.gap >= 0 && g.gap <= 32 && g.wide <= 0;
async function run(b, tag, o) {
  const p = await phone(b, at("09:00", today), { deviceScaleFactor: 1, ...o });
  p.setDefaultTimeout(8000); p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "routine"); await wait(p, 1000);
  let g = await look(p);
  ok(gone(g), `${tag} 1. two still to do yesterday: nothing asked, きょうのルーティーン first under the date`, g);
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}-${tag.slice(0, 3)}.png` });
  await p.locator('#rtList li[data-rt="r1"] .check').first().click(); await wait(p);
  ok((await done(p, today)) === "r1" && (await done(p, Y)) === "r1", `${tag} 2. today's checked as before, yesterday's left as it was`, [await done(p, today), await done(p, Y)]);
  await goDay(p, Y);
  for (const id of ["r2", "r3"]) { await p.locator(`#rtList li[data-rt="${id}"] .check`).first().click(); await wait(p); }
  ok((await done(p, Y)) === "r1+r2+r3" && (await done(p, today)) === "r1", `${tag} 3. yesterday's checked on its own page`, [await done(p, Y), await done(p, today)]);
  await p.reload(); await wait(p, 1000);
  g = await look(p);
  ok(gone(g) && (await done(p, Y)) === "r1+r2+r3", `${tag} 4. opened again: the same`, g);
  ok(!p.errs.length && !p.real.length, `${tag} no errors, the real server never asked`, [p.errs, p.real]);
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await Promise.all([["393", {}], ["320 dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" }]].map(([t, o]) => run(b, t, o).catch((e) => ok(false, `${t} stopped: ` + e.message.split("\n")[0]))));
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + e.message.split("\n")[0]); process.exit(1); });
