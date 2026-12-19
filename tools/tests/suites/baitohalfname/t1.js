// 家計簿 バイト: a job paid twice, its two blocks headed 「○月前半」「○月後半」 at the user's call, 2026-12-20 (「○月分・1回目
// （○/○〜○/○）の見込み」「○月分・2回目（…）の見込み」 till then; the figures written ○). The values here are made up: カフェ
// (時給 1,000円) paid twice, to the 10th and to the month's end; 例のバイト先B (時給 1,200円) paid once. 1. December, 393 light:
// three blocks in their order, カフェ 12月前半 5,000円 and 12月後半 4,000円, 例のバイト先B 12月分（12/1〜12/31）の見込み 3,600円
// as before; no 回目 anywhere; each heading on one line; the blocks' keys as before. 2. November: 11月前半・11月後半, the other
// 11月分（11/1〜11/30）の見込み. 3. カフェ alone, 320 dark: no name over the blocks, 12月前半・12月後半, nothing out sideways.
// No errors; the real notification server never asked
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
const { stepMoneyMonth } = require("../r17/moneymonth");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, jobId, date, start, end) => ({ id, date, start, end, rest: 0, jobId, createdAt: T0 });
const CAFE = { id: "j1", name: "カフェ", wage: 1000, cutoff: 10, payday: 25, cutoff2: 0, payday2: 10, color: "blue" };
const B = { id: "j2", name: "例のバイト先B", wage: 1200, cutoff: 0, payday: 25, color: "green" };
const data = (jobs) => ({
  shifts: [S("a", "j1", "2026-12-05", "17:00", "22:00"), S("c", "j1", "2026-12-15", "17:00", "21:00"), ...(jobs.length > 1 ? [S("d", "j2", "2026-12-08", "10:00", "13:00")] : [])],
  settings: [{ id: "jobs", items: jobs, updatedAt: T0 }], expenses: [],
});
async function device(b, d, o = {}) {
  const p = await phone(b, new Date("2026-12-20T07:30:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, d, "money"); await wait(p, 800);
  await p.click('#moneyParts button[data-part="job"]'); await wait(p, 700);
  return p;
}
const blocks = (p) => p.evaluate(() => [...document.querySelectorAll("#jobSum .job-block")].map((b) => {
  const h = b.querySelector(".job-period"), lh = h ? parseFloat(getComputedStyle(h).lineHeight) : 0;
  return { key: b.dataset.pay, name: b.querySelector(".job-name")?.textContent.trim() || "", head: h ? h.textContent : null,
    oneLine: !!h && h.getBoundingClientRect().height <= lh * 1.5, pay: b.querySelector(".job-pay")?.textContent.replace(/\s+/g, "") };
}));
const all = (p) => p.evaluate(() => document.getElementById("jobSum").innerText);
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  // 1. December, two jobs
  let p = await device(b, data([CAFE, B]));
  let k = await blocks(p);
  ok(k.length === 3 && k[0].name === "カフェ" && k[0].head === "12月前半" && k[1].name === "カフェ" && k[1].head === "12月後半",
    "1. カフェ, paid twice: 12月前半 and 12月後半", k);
  ok(k[2] && k[2].name === "例のバイト先B" && k[2].head === "12月分（12/1〜12/31）の見込み", "1. 例のバイト先B, paid once: 12月分（12/1〜12/31）の見込み as before", k[2]);
  ok(k.length === 3 && k[0].pay === "5,000円" && k[1].pay === "4,000円" && k[2].pay === "3,600円", "1. the amounts as before: 5,000 / 4,000 / 3,600", k.map((x) => x.pay));
  ok(k.length === 3 && k[0].key === "j1|2026-12" && k[1].key === "j1|2026-12|2" && k[2].key === "j2|2026-12", "1. the blocks' keys as before (収入に入れる and the rest)", k.map((x) => x.key));
  ok(k.every((x) => x.oneLine), "1. each heading on one line", k);
  const t1 = await all(p);
  ok(!/回目|月分・/.test(t1), "1. no 1回目・2回目, no 「○月分・」 anywhere in the months' pay", t1.slice(0, 300));
  await shot(p, "#jobSum", "baitohalfname");
  // 2. November
  await stepMoneyMonth(p, -1);
  k = await blocks(p);
  const n1 = k.filter((x) => x.name === "カフェ").map((x) => x.head), n2 = k.filter((x) => x.name === "例のバイト先B").map((x) => x.head);
  ok(JSON.stringify(n1) === JSON.stringify(["11月前半", "11月後半"]) && JSON.stringify(n2) === JSON.stringify(["11月分（11/1〜11/30）の見込み"]), "2. November: 11月前半・11月後半; 11月分（11/1〜11/30）の見込み", k);
  clean(p, "1-2");
  await p.context().close();

  // 3. カフェ alone, 320 wide, dark
  p = await device(b, data([CAFE]), { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  k = await blocks(p);
  const side = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(k.length === 2 && k.every((x) => x.name === "") && k[0].head === "12月前半" && k[1].head === "12月後半" && k.every((x) => x.oneLine) && side <= 0,
    "3. one job, 320 dark: no name over the blocks, 12月前半・12月後半 on one line, nothing out sideways", { k, side });
  await shot(p, "#jobSum", "baitohalfname-dark");
  clean(p, "3");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
