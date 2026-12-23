// つみあげる's お金 (the user's calls, 2026-12-23): 「今月の予算をこえています」 (from a payday's budget 「給料日までの予算をこえています」)
// under 今月の予算 and 「○月分の見込み」 under バイト taken out: the amounts alone (over the budget, signed −) with their 円,
// no line under them, no gap left (the tile lower than it was, its three as tall as each other). Kept: 「給料日（12/25）まであと
// 使える」 while there is some left to a payday, each column opening its part, バイト's page's own 「12月分（12/1〜12/31）の見込み」. 393 and 320
// wide, no sideways scroll. Made-up amounts. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify, DAY = "2026-12-10", TILE = '#homeTiles > .tile[data-tile="okane"]', T = (d) => Date.parse(`${d}T12:00:00+09:00`);
const JOB = { id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25, color: "blue" };
const data = (spent, pay) => ({
  settings: [{ id: "budget", monthly: 40000, ...(pay ? { start: "pay" } : {}) }, { id: "jobs", items: [JOB], updatedAt: T("2026-12-01") }],
  expenses: [{ id: "x1", date: "2026-12-02", kind: "out", category: "食費", amount: spent, createdAt: T("2026-12-02") }],
  shifts: ["2026-12-03", "2026-12-05", "2026-12-08"].map((d, i) => ({ id: "s" + i, jobId: "j1", date: d, start: "17:00", end: "21:00", createdAt: T("2026-12-01") })),
});
async function device(b, d, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, d, "home"); await p.waitForTimeout(1000);
  await toTile(p, "okane");
  return p;
}
const look = (p) => p.evaluate((TILE) => {
  const x = document.querySelector(TILE), cols = [...x.querySelectorAll(".mo-cols > .dt-col")], r = x.getBoundingClientRect();
  return { val: cols.map((c) => c.querySelector(".dt-val").textContent), sub: cols.map((c) => c.querySelector(".dt-sub")?.textContent ?? null), text: x.textContent,
    below: cols.map((c) => { const q = c.getBoundingClientRect(), last = c.lastElementChild.getBoundingClientRect(); return Math.round(q.bottom - parseFloat(getComputedStyle(c).paddingBottom) - last.bottom); }),
    even: Math.max(...cols.map((c) => c.getBoundingClientRect().height)) - Math.min(...cols.map((c) => c.getBoundingClientRect().height)),
    out: [...x.querySelectorAll("*")].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.right > r.right + 0.5; }).length, side: document.documentElement.scrollWidth - innerWidth };
}, TILE);
const GONE = /こえています|見込み/;
(async () => {
  const b = await chromium.launch();
  for (const w of [393, 320]) for (const [name, d] of [["over a month's budget", data(52400)], ["over a budget to 給料日", data(52400, true)]]) {
    const p = await device(b, d, w === 393 ? {} : { viewport: { width: 320, height: 700 } }), t = await look(p), n = `${w} wide, ${name}:`;
    ok(J(t.sub) === J([null, null, null]) && !GONE.test(t.text), `${n} no 「…予算をこえています」, no 「12月分の見込み」, no line under the three`, t);
    ok(J(t.val) === J(["−52,400円", "−12,400円", "12,000円"]), `${n} the amounts as before, signed`, t.val);
    ok(t.below.every((x) => x <= 1) && t.even <= 1 && !t.out && t.side <= 0, `${n} no gap under the amounts, the three as tall as each other, nothing sticking out, no sideways scroll`, [t.below, t.even, t.out, t.side]);
    ok(!p.errs.length && !p.real.length, `${n} no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  // some left to 給料日: its line as before; バイト opens its page, whose own 見込み is kept
  const p = await device(b, data(10000, true)), t = await look(p);
  ok(J(t.val) === J(["−10,000円", "30,000円", "12,000円"]) && J(t.sub) === J([null, "給料日（12/25）まであと使える", null]), "some left to 給料日: 「給料日（12/25）まであと使える」 kept", [t.val, t.sub]);
  await p.click(`${TILE} [data-col="job"]`); await p.waitForTimeout(1000);
  const s = await p.evaluate(() => ({ tab: document.documentElement.dataset.tab, part: document.querySelector('#moneyParts button[aria-pressed="true"]')?.dataset.part ?? null, text: document.getElementById("sec-money").innerText.replace(/\s+/g, "") }));
  ok(s.tab === "money" && s.part === "job" && /12月分（12\/1〜12\/31）の見込み12,000円/.test(s.text), "バイト opens its page, its own 「12月分（12/1〜12/31）の見込み」 kept", [s.tab, s.part, s.text.slice(0, 160)]);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
