// バイト, four taken out at the user's call, 2026-12-19 (「66、67、68、69をお願い」):
// 66. 次のバイト's 「○:○○ に出ると間に合います（通勤 ○ 分）」 before the time to leave: gone. Kept: the job's 通勤 and
//     ○ 分前に着く as saved. (「もう家を出る時刻です（通勤 ○ 分・○ 分前に着く）」 and 家に着くのは ○ ごろ, kept then: taken out
//     with the job's 通勤 and 早めに着く at the user's call, 2026-12-19 (「80をお願い」, baitocommutegone).)
// 67. 次のバイト's line 「休憩 ○ 分・仮のシフト」: gone, no line left. Kept: the shift's rest and 仮 as saved, まだ仮のシフト
//     with 確定にする.
// 68. 給料の見込み's 「○分ごとに数えて：−○分・−○円（本当は1分ごとに払う決まりです）」: gone. Kept: the rounding in the amount,
//     端数の切り捨て（○分ごと） in 給料の内訳.
// 69. 給料の見込み's 「去年の○月分より +○ 回・+○時間・+○円」: gone. Kept: the year's ○/○までに入った給料：去年 … → 今年 ….
// After a reload too; dark and 320 wide; no errors; the real notification server never asked. (Made-up job, wage and shifts)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, start, end, o = {}) => ({ id, date, start, end, rest: 0, jobId: "j1", createdAt: T0, ...o });
const DATA = {
  shifts: [
    S("n1", "2026-12-20", "17:00", "22:00", { rest: 60, tentative: true }), // the next one: 休憩 60 分・仮
    S("d1", "2026-12-05", "17:05", "22:00"), // 15分ごと: from 17:15, −10 分
    S("d2", "2026-12-12", "17:00", "22:00"),
    S("t0", "2026-10-10", "17:00", "22:00"), // 10月分, paid 11/25 this year
    S("y0", "2025-10-11", "17:00", "22:00"), // 10月分, paid 11/25 last year
    S("y1", "2025-12-06", "17:00", "22:00"), // last year's 12月
  ],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, cutoff: 0, payday: 25, commute: 30, early: 10, round: 15, night: true, color: "blue" }], updatedAt: T0 }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
async function device(b, hm, day, o = {}) {
  const p = await phone(b, at(hm, day), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money"); await wait(p, 600);
  await p.click('#moneyParts button[data-part="job"]'); await wait(p, 700);
  return p;
}
// 次のバイト's card: its lines straight under it, and what it says
const card = (p) => p.evaluate(() => {
  const c = document.getElementById("bt3Next");
  return c && { shown: !c.hidden && !!c.getClientRects().length, text: c.innerText.replace(/\s+/g, " ").trim(),
    sub: [...c.querySelectorAll(":scope > p.sub")].map((e) => e.textContent.replace(/\s+/g, " ").trim()),
    go: [...c.querySelectorAll(".bt5-go")].map((e) => ({ text: e.textContent.replace(/\s+/g, " ").trim(), warn: e.classList.contains("warn") })),
    home: c.querySelector(".bt11-wx")?.textContent.replace(/\s+/g, " ").trim() || "",
    wide: document.scrollingElement.scrollWidth > window.innerWidth + 1 };
});
// 給料の見込み: the 12月 block
const est = (p) => p.evaluate(() => {
  const k = [...document.querySelectorAll("#jobSum .job-block")].find((x) => x.innerText.includes("12月分"));
  if (!k) return null;
  return { text: k.innerText.replace(/\s+/g, " ").trim(), pay: k.querySelector(".job-pay")?.innerText.replace(/\s+/g, "") || "",
    notes15: !!k.querySelector(".bt15-notes"), notes16: !!k.querySelector(".bt16-notes"),
    parts: [...k.querySelectorAll("details.bt9-parts li")].map((li) => li.textContent.replace(/\s+/g, " ").trim()) };
});
const gone = (s) => !/に出ると間に合います|休憩 \d+ 分|分ごとに数えて|1分ごとに払う|月分より/.test(s);

(async () => {
  const b = await chromium.launch();
  // ── 12/19 12:00, the next shift あした 17:00〜22:00 (休憩 60 分・仮; leave at 16:20 with 通勤 30 分 and 10 分前に着く)
  let p = await device(b, "12:00", "2026-12-19");
  let c = await card(p);
  ok(c && c.shown && c.text.startsWith("次のバイト") && c.text.includes("12/20") && c.text.includes("17:00〜22:00"), "0. 次のバイト kept: the day and time", c);
  // 66. no 「16:20 に出ると間に合います（通勤 30 分・10 分前に着く）」
  ok(!c.text.includes("に出ると間に合います") && !c.go.length, "66. no 「16:20 に出ると間に合います（通勤 30 分・10 分前に着く）」", c);
  // 67. no 「休憩 60 分・仮のシフト」, no line for it
  ok(!c.sub.length && !/休憩|仮のシフト/.test(c.text), "67. no 「休憩 60 分・仮のシフト」, no line", c);
  // (家に着くのは 22:30 ごろ: taken out with 通勤, 2026-12-19, baitocommutegone); kept: the 仮 in 給料の見込み with ぜんぶ確定にする (まだ仮のシフト's card: taken out at the user's call,
  // 2026-12-19, baitopassgone); the rest and 仮 as saved; the job's 通勤 and 10 分前
  ok(c.home === "" && !c.text.includes("家に着くのは"), "67. no 家に着くのは 22:30 ごろ (taken out with 通勤, 2026-12-19)", c.home);
  const tent = await txt(p, "#jobSum .bt6-tent");
  ok(!(await p.$("#bt16Tent")) && tent.includes("仮のシフト 1 回をふくみます") && tent.includes("ぜんぶ確定にする"), "67. kept: 仮のシフト 1 回 in 給料の見込み with ぜんぶ確定にする (まだ仮のシフト's card: taken out 2026-12-19)", tent);
  const n1 = (await ls(p, "shifts")).find((x) => x.id === "n1");
  ok(n1 && n1.rest === 60 && n1.tentative === true, "67. kept: the shift's 休憩 60 and 仮, as saved", n1);
  const j1 = (await ls(p, "settings")).find((x) => x.id === "jobs").items[0];
  ok(j1.commute === 30 && j1.early === 10 && j1.round === 15, "66. kept: the job's 通勤 30, 10 分前 (as saved; their fields: taken out 2026-12-19), 15分ごと", j1);
  // 68, 69. 給料の見込み: no 「15分ごとに数えて：…」, no 「去年の12月分より …」; the amount with its rounding, 端数の切り捨て in 内訳
  let e = await est(p);
  ok(e && /^[\d,]+円$/.test(e.pay), "68. kept: the 12月 block and its amount", e);
  ok(e && !e.notes15 && !/分ごとに数えて|1分ごとに払う/.test(e.text), "68. no 「15分ごとに数えて：−10 分・−○ 円（本当は1分ごとに払う決まりです）」", e && e.text);
  ok(e && e.parts.some((x) => /^端数の切り捨て（15分ごと）\s*−[\d,]+\s*円$/.test(x)), "68. kept: 端数の切り捨て（15分ごと） in 給料の内訳", e && e.parts);
  ok(e && !e.notes16 && !/月分より/.test(e.text), "69. no 「去年の12月分より +○ 回・+○時間・+○円」", e && e.text);
  const yr = await txt(p, "#jobYear .bt17-year");
  ok(/^12\/19までに入った給料： ?去年 [\d,]+ ?円 → 今年 [\d,]+ ?円/.test(yr), "69. kept: 12/19までに入った給料：去年 … → 今年 …", yr);
  ok(!p.errs.length && !p.real.length, "0. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  // after a reload: the same
  await p.reload(); await wait(p, 900);
  if (!(await p.isVisible("#bt3Next"))) { await p.click('#moneyParts button[data-part="job"]'); await wait(p, 700); }
  c = await card(p); e = await est(p);
  ok(c && c.shown && gone(c.text) && !c.sub.length && !c.go.length && c.home === "" && e && gone(e.text) && !e.notes15 && !e.notes16, "0. after a reload: the four still gone, the rest kept", { c, e });
  ok(!p.errs.length && !p.real.length, "0. after a reload: no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ── 12/20 16:30, past the time to leave (16:20), before the shift: 「もう家を出る時刻です（通勤 30 分・10 分前に着く）」 gone too
  //    (kept till 2026-12-19: taken out with 通勤, baitocommutegone)
  p = await device(b, "16:30", "2026-12-20");
  c = await card(p);
  ok(c && c.shown && c.text.startsWith("次のバイト") && !c.go.length && !c.text.includes("家を出る時刻"), "66. no もう家を出る時刻です（通勤 30 分・10 分前に着く）, past 16:20 (taken out with 通勤, 2026-12-19)", c);
  ok(!c.text.includes("に出ると間に合います") && !c.sub.length, "66, 67. 16:30: no 「…に出ると間に合います」, no 「休憩 60 分・仮のシフト」", c);
  ok(!p.errs.length && !p.real.length, "66. 16:30: no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ── 320 wide, dark: the same, no sideways scroll
  p = await device(b, "12:00", "2026-12-19", { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  c = await card(p); e = await est(p);
  ok(c && c.shown && gone(c.text) && !c.sub.length && !c.go.length && !c.wide && e && gone(e.text), "0. 320 wide, dark: the four gone, no sideways scroll", { c, e });
  ok(!p.errs.length && !p.real.length, "0. 320 wide, dark: no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
