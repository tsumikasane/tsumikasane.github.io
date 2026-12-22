// からだ's numbers (the user's call, 2026-12-08: 「写真のあたりのサブタイトルみたいな「きょうの記録」「この期間の記録が足りません」
// 「1週間に4回ほど記録すると出ます」の文言を削除して」, tools/REMOVED.md): under 最新, 体脂肪率, 除脂肪体重 and 体脂肪量 no day of
// the record (「きょうの記録」, and 「きのうの記録」 as well), under ○の変化 no 「この期間の記録が足りません」, under ペース no
// 「1週間に4回ほど記録すると出ます」: the value alone, no line under it, the tile ending under its value where its row's other
// one has none either (and each, one to a row at 320 wide): no room left. Kept: 最新's 「7日平均 ○ kg」, ○の変化's 「○/○ から
// ○ 回記録」, ペース's 「最近4週間の記録から」, 体脂肪率の目標's 「目標を決める」 (目標まで's 「目標 ○ kg」, and BMI's class and 標準体重:
// taken out at the user's call, 2026-12-23 (IMG_1626, IMG_1627): none of them; 目標まで's 「○/○ごろ」 kept),
// 続けて記録's 「きょう記録すると ○日」 (its 「いちばん長い ○日」, and 体脂肪率の目標まで's 「目標 ○%・変える」, taken out the same day
// (IMG_1629, IMG_1628): neither; the tile still pressed to change the goal); the values; the records and settings as they were. No sideways scroll at 320 wide; no
// errors, the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-08", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const rec = (d, o) => ({ id: d, date: d, ...o, createdAt: T(d, "07:30") });
const BODY = { id: "body", height: 170, age: 30, sex: "m", updatedAt: T("2026-11-01", "09:00") };
const ONE = { weights: [rec(DAY, { kg: 65, fat: 22 })], settings: [BODY] };
const KGS = [["2026-11-10", 66.4], ["2026-11-13", 66.2], ["2026-11-17", 66], ["2026-11-20", 65.9], ["2026-11-24", 65.7], ["2026-11-27", 65.6], ["2026-12-01", 65.4], ["2026-12-04", 65.1], ["2026-12-06", 64.8], ["2026-12-07", 64.6]];
const GOAL = { id: "weight", target: 60, updatedAt: T("2026-11-01", "09:00") };
const MANY = { weights: KGS.map(([d, kg]) => rec(d, d === "2026-12-07" ? { kg, fat: 21.5 } : { kg })), settings: [BODY, GOAL] };
// what was said: the two lines, and the day of the record (きょう・きのう, or a date as 「12/1（火）」)
const GONE = /この期間の記録が足りません|1週間に4回ほど記録すると出ます/;
const DAYOF = /(きょう|きのう|おととい)の記録|\d+\/\d+（.）/;
const BARE = ["最新", "1か月の変化", "ペース", "BMI", "体脂肪率", "除脂肪体重", "体脂肪量", "続けて記録"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const kept = (ws) => J(ws.map((r) => [r.id, r.kg, r.fat ?? null]));
// the numbers: each tile's name, value, the line under it (null: none) and how far the tile goes on under its value (less its
// own padding); their words; the page's words; how far the page sticks out
const look = (p) => p.evaluate(() => {
  const r = (e) => e.getBoundingClientRect();
  const t = (e) => e?.textContent.replace(/\s+/g, " ").trim(); // (a number and its unit kept together by a no-break space)
  return { tiles: [...document.querySelectorAll("#wtStats .stat")].map((c) => {
    const v = c.querySelector(".v"), d = c.querySelector(".d");
    return { k: t(c.querySelector(".k")), v: t(v), d: d ? t(d) : null,
      tail: Math.round((r(c).bottom - parseFloat(getComputedStyle(c).paddingBottom) - r(v).bottom) * 10) / 10 };
  }), stats: document.getElementById("wtStats").innerText, body: document.body.innerText, side: document.documentElement.scrollWidth - innerWidth };
});
const tile = (s, k) => s.tiles.find((t) => t.k === k) || {};
const flat = (s, ks) => ks.every((k) => Math.abs(tile(s, k).tail) < 0.6);
async function device(b, data) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: process.env.SHOTS ? 2 : 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  await p.evaluate(() => document.getElementById("wtStats").scrollIntoView({ block: "start" })); await wait(p, 300);
  return p;
}
(async () => {
  const b = await chromium.launch();

  // 1. one record today (65.0 kg, 22.0%): 最新, 1か月の変化 (—), ペース (—), 体脂肪率, 除脂肪体重 and 体脂肪量, the value alone,
  // no line under it: no 「きょうの記録」, 「この期間の記録が足りません」, 「1週間に4回ほど記録すると出ます」
  const p = await device(b, ONE);
  let s = await look(p);
  ok(J(BARE.map((k) => [tile(s, k).v, tile(s, k).d])) === J([["65.0 kg", null], ["—", null], ["—", null], ["22.5", null], ["22.0%", null], ["50.7 kg", null], ["14.3 kg", null], ["1日", null]]),
    "1. 最新, 1か月の変化, ペース, BMI, 体脂肪率, 除脂肪体重, 体脂肪量, 続けて記録: the value alone, no line under it", s.tiles);
  ok(!DAYOF.test(s.stats) && !GONE.test(s.body), "1. no 「きょうの記録」, 「この期間の記録が足りません」, 「1週間に4回ほど記録すると出ます」 anywhere", (s.stats.match(DAYOF) || s.body.match(GONE) || [])[0]);
  // the others' lines kept
  ok(!/普通体重・|標準体重|低体重|肥満/.test(s.stats) && tile(s, "体脂肪率の目標").d === "目標を決める" && !/いちばん長い/.test(s.stats), "1. no class nor 標準体重 under BMI, no 「いちばん長い ○日」; 体脂肪率の目標's 「目標を決める」 kept",
    ["BMI", "体脂肪率の目標", "続けて記録"].map((k) => tile(s, k).d));
  // no room left: 最新 and 1か月の変化 (a row), 除脂肪体重 and 体脂肪量 (a row) ending under their values
  ok(flat(s, ["最新", "1か月の変化", "除脂肪体重", "体脂肪量"]), "1. no room left: 最新 and 1か月の変化, 除脂肪体重 and 体脂肪量 end under their values", s.tiles.map((t) => `${t.k}:${t.tail}`));

  // 2. 320 wide (one to a row): each of them ending under its value; no sideways scroll
  await p.setViewportSize({ width: 320, height: 700 }); await wait(p, 500);
  s = await look(p);
  ok(flat(s, BARE) && BARE.every((k) => tile(s, k).d === null) && s.side <= 0, "2. 320 wide: they end under their values, no sideways scroll", { tails: s.tiles.map((t) => `${t.k}:${t.tail}`), side: s.side });
  ok(kept(await ls(p, "weights")) === kept(ONE.weights), "2. the record kept as it was", await ls(p, "weights"));
  ok(!p.errs.length && !p.real.length, "2. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 2b. one record and a goal, no pace yet (no 「○/○ごろ」): 目標まで's value alone, no 「目標 60.0 kg」, no line under it
  const g = await device(b, { weights: ONE.weights, settings: [BODY, GOAL, { id: "fat", target: 15, updatedAt: T("2026-11-01", "09:00") }] });
  s = await look(g);
  ok(tile(s, "目標まで").v === "あと 5.0 kg" && tile(s, "目標まで").d === null && !/目標 60\.0 kg/.test(s.stats), "2b. 目標まで: あと 5.0 kg alone, no 「目標 60.0 kg」", tile(s, "目標まで"));
  ok(tile(s, "体脂肪率の目標まで").v === "あと 7.0%" && tile(s, "体脂肪率の目標まで").d === null && !/目標 15\.0%|変える/.test(s.stats) && s.tiles.every((t) => t.d === null && Math.abs(t.tail) < 0.6), "2b. 体脂肪率の目標まで: あと 7.0% alone, no 「目標 15.0%・変える」; no line under any, no room left", s.tiles);
  await g.locator("#wtStats button.stat").click(); await wait(g, 700);
  ok(await g.evaluate(() => document.getElementById("daySheet").open && document.activeElement?.id === "fatTarget" && document.activeElement.value === "15.0"), "2b. the tile pressed: the settings at 目標体脂肪率, still");
  await g.click("#sheetDone"); await wait(g, 700);
  if (process.env.SHOTS) await g.screenshot({ path: `${process.env.SHOTS}/body-stats.png` });
  ok(!g.errs.length && !g.real.length, "2b. no page errors, the real notification server never asked", { errs: g.errs, real: g.real });

  // 3. records over the month, the latest yesterday (64.6 kg, 21.5% that day alone), a goal (60.0 kg): no 「きのうの記録」 under
  // 最新 (its 「7日平均 ○ kg」 alone), 体脂肪率, 除脂肪体重 and 体脂肪量 (the value alone); 1か月の変化's 「11/10 から 10 回記録」,
  // ペース's 「最近4週間の記録から」 kept; 目標まで: 「あと 4.6 kg」 and when it comes (「○/○ごろ」), no 「目標 60.0 kg」
  const q = await device(b, MANY);
  s = await look(q);
  ok(tile(s, "最新").v === "64.6 kg" && /^7日平均 \d+\.\d kg$/.test(tile(s, "最新").d || ""), "3. 最新: its 「7日平均 ○ kg」 alone (no 「きのうの記録」)", tile(s, "最新"));
  ok(J(["体脂肪率", "除脂肪体重", "体脂肪量"].map((k) => tile(s, k).d)) === J([null, null, null]) && tile(s, "体脂肪率").v === "21.5%", "3. 体脂肪率, 除脂肪体重, 体脂肪量: the value alone (no 「きのうの記録」)", s.tiles);
  ok(tile(s, "1か月の変化").d === "11/10 から 10 回記録" && tile(s, "ペース").d === "最近4週間の記録から" && tile(s, "目標まで").v === "あと 4.6 kg" && /^\d+\/\d+ごろ$/.test(tile(s, "目標まで").d || "") && !/目標 60\.0 kg|標準体重|普通体重・/.test(s.stats), "3. 「11/10 から 10 回記録」, 「最近4週間の記録から」, 目標まで's 「○/○ごろ」 kept, no 「目標 60.0 kg」",
    ["1か月の変化", "ペース", "目標まで"].map((k) => tile(s, k).d));
  ok(tile(s, "続けて記録").v === "2日" && tile(s, "続けて記録").d === "きょう記録すると 3日", "3. 続けて記録: 2日, 「きょう記録すると 3日」 kept, no 「いちばん長い」", tile(s, "続けて記録"));
  ok(!DAYOF.test(s.stats) && !GONE.test(s.body), "3. no day of the record, nor the two lines, anywhere", (s.stats.match(DAYOF) || s.body.match(GONE) || [])[0]);
  ok(kept(await ls(q, "weights")) === kept(MANY.weights) && J((await ls(q, "settings")).filter((x) => x.id === "body" || x.id === "weight").map((x) => [x.id, x.height ?? x.target])) === J([["body", 170], ["weight", 60]]),
    "3. the records and the settings kept as they were", { weights: await ls(q, "weights"), settings: await ls(q, "settings") });
  ok(!q.errs.length && !q.real.length, "3. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
