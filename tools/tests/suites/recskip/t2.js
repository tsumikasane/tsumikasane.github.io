// きょうは記録しない, what goes by it (the user's call, 2027-01-01): きょうの記録 on つみかさね's page says 記録しない and doesn't
// count it; 毎日の記録のお知らせ of the day leaves it out, none with nothing else to come, the days after as they were;
// ルーティーン's and 運動's own of the day not sent; what is sent goes again when it changes (__pushSig). No block of
// つみかさね's for it. やっぱり記録する (on: false): all as before. On r19's hook build (8768: __alarmTimes)
process.env.URL0 = "http://localhost:8768/";
const { chromium } = require("playwright");
const { phone, seed, at } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 500) : "")); if (!c) fails++; };
const DAY = "2026-12-05", NEXT = "2026-12-06", T = (d, h = 9) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const base = (skips, y = {}) => ({
  settings: [{ id: "recRemind", on: true, kinds: ["journal", "weight", "meal"], times: ["21:00"], updatedAt: T("2026-11-01") }, { id: "rtRemind", on: true, at: "20:00", updatedAt: T("2026-11-01") }],
  routines: [{ id: "r1", name: "例の項目1", createdAt: T("2026-11-01") }],
  journal: [{ id: "2026-12-04", date: "2026-12-04", text: "例の日記A", createdAt: T("2026-12-04"), updatedAt: T("2026-12-04") }],
  bodyDays: [{ id: DAY, date: DAY, ...y, ...(skips ? { noRec: Object.fromEntries(skips.map((k) => [k, { on: true, why: "例の理由" }])) } : {}), createdAt: T(DAY), updatedAt: T(DAY) }],
});
const see = (p) => p.evaluate(() => {
  const a = window.__alarmTimes(Date.now()), li = [...document.querySelectorAll(".h3-checks li")];
  return { rec: a.filter((x) => /^(?:tsumi-remind|rec-remind):/.test(x.tag)).slice(0, 2).map((x) => [x.tag.slice(-10), x.body]), rt: a.filter((x) => x.title === "ルーティーン").slice(0, 1).map((x) => new Date(x.at + 9 * 36e5).toISOString().slice(0, 10)), sig: window.__pushSig(),
    list: li.map((x) => [x.dataset.k, x.className, x.querySelector(".h3-check-note, .h3-check-go")?.textContent]), of: li[0]?.closest(".tile, [data-tile], .h3-tile, li, div")?.textContent.slice(0, 60), page: document.getElementById("sec-tsumi")?.innerText.match(/\/ \d+/)?.[0] };
});
(async () => {
  const b = await chromium.launch(), got = {};
  await Promise.all([["none", null], ["one", ["journal"]], ["all", ["journal", "weight", "meal", "routine"]], ["had", ["weight"]]].map(async ([n, k]) => {
    const p = await phone(b, at("10:00", DAY)); p.setDefaultTimeout(8000);
    const d = base(k); if (n === "had") d.weights = [{ id: DAY, date: DAY, kg: 60, createdAt: T(DAY) }];
    await seed(p, d, "tsumi"); await p.waitForTimeout(900); got[n] = await see(p); got[n].errs = p.errs; await p.context().close();
  }));
  const { none, one, all, had } = got, of = (x, k) => x.list.find((l) => l[0] === k);
  ok(none.rec[0]?.[0] === DAY && none.rec[0][1] === "きょうは日記とからだと食事の記録がまだです" || /日記.*からだ.*食事/.test(none.rec[0]?.[1] || ""), "1 without it: all three said to come", none.rec);
  ok(none.rt[0] === DAY && of(none, "journal")?.[2] === "記録する" && none.page === "/ 3", "1 without it: ルーティーン's today, 記録する, of 3", none);
  ok(one.rec[0]?.[0] === DAY && !/日記/.test(one.rec[0][1]) && /からだ.*食事/.test(one.rec[0][1]) && /日記/.test(one.rec[1]?.[1] || ""), "2 日記 skipped: today's leaves it out, tomorrow's has it", one.rec);
  ok(of(one, "journal")?.[1] === "wait" && of(one, "journal")[2] === "記録しない" && of(one, "weight")?.[2] === "記録する" && one.page === "/ 2", "2 きょうの記録: 記録しない, of 2", one);
  ok(all.rec[0]?.[0] === NEXT && all.rt[0] === NEXT, "3 all skipped: none today, from tomorrow on", all);
  ok(new Set([none.sig, one.sig, all.sig].map((x) => JSON.stringify(x))).size === 3, "3 sent again as it changes");
  ok(of(had, "weight")?.[1] === "ok" && had.page === "/ 3", "4 recorded all the same: done, counted", had);
  ok([none, one, all, had].every((x) => !x.errs.length), "no errors", got);
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + e.message.split("\n")[0]); process.exit(1); });
