// 「…を記録しました」 at the bottom (the user's call, 2026-12-19: 「125の残りをお願い」, tools/REMOVED.md): taken out wherever
// something is recorded — here 目標's 数値, つみかさね's ＋ (家計簿 and 食事, the same as きょうの記録's 「記録する」) and 勉強's
// 「きのうと同じにする」. Each is still recorded; 「目標の値に届きました！」 still said when the 数値 reaches its 目標. No errors; the
// real notification server never asked. All made up.
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-19", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const N8 = (a) => [...a, ...Array(8 - a.length).fill(null)];
const GOAL = { id: "g1", title: "例の目標", criterion: "例の目標", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-11-01"),
  metric: { name: "例の数値", unit: "回", target: 20, log: [{ id: "l1", day: "2026-12-08", v: 6, at: T("2026-12-08", "20:00") }] },
  mandala: N8([{ t: "例の要素", c: N8([{ t: "例のマス" }]) }]) };
// everything said at the bottom, kept as it comes (the message goes after a while)
const said = (p) => p.evaluate(() => window.__said.join(" / "));
const clearSaid = (p) => p.evaluate(() => { window.__said.length = 0; });
const sheetShut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { if (await p.isVisible("#sheetDone")) await p.click("#sheetDone"); else await p.keyboard.press("Escape"); await wait(p, 700); } };
async function device(b, data, hash) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width: 393, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    window.__said = [];
    document.addEventListener("DOMContentLoaded", () => {
      const look = () => { for (const id of ["status", "sheetStatus"]) { const t = document.getElementById(id)?.textContent.trim(); if (t && window.__said[window.__said.length - 1] !== t) window.__said.push(t); } };
      new MutationObserver(look).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, hash); await wait(p, 1000);
  await clearSaid(p);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // 1. 目標's 数値: 12 recorded, nothing said; then 21, past the 目標 of 20: 「目標の値に届きました！」 alone
  let p = await device(b, { goals: [GOAL] }, "goal");
  await p.locator(".goal-open", { hasText: "例の目標" }).first().click(); await wait(p, 1000);
  await p.fill("#mMetric .m-metric-add input.m-cnt-in", "12"); await p.click("#mMetric .m-metric-add button[type=submit]"); await wait(p, 1200);
  let log = (await ls(p, "goals")).find((x) => x.id === "g1")?.metric?.log || [];
  let s = await said(p);
  ok(log.length === 2 && log.some((x) => x.v === 12), "1. 数値 12: recorded", log);
  ok(!s.includes("記録しました"), "1. 数値 12: no 「…を記録しました」", s);
  await clearSaid(p);
  await p.fill("#mMetric .m-metric-add input.m-cnt-in", "21"); await p.click("#mMetric .m-metric-add button[type=submit]"); await wait(p, 1200);
  log = (await ls(p, "goals")).find((x) => x.id === "g1")?.metric?.log || [];
  s = await said(p);
  ok(log.length === 3 && log.some((x) => x.v === 21), "1. 数値 21: recorded", log);
  ok(s.includes("目標の値に届きました！") && !s.includes("記録しました"), "1. 数値 21: 「目標の値に届きました！」 kept, no 「…を記録しました」", s);
  await sheetShut(p);
  ok(!p.errs.length && !p.real.length, "1. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 2. つみかさね's ＋: 家計簿に記録 (明細) and 食事を記録, each recorded, nothing said
  p = await device(b, {}, "tsumi");
  await p.click("#tsumiAdd"); await wait(p, 600);
  await p.locator("#tsumiAddGroup button", { hasText: "家計簿に記録" }).click(); await wait(p, 900);
  await p.fill("#reAmount", "500"); await p.fill("#reMemo", "例のごはん");
  await p.click("#recSave"); await wait(p, 1200);
  const ex = await ls(p, "expenses");
  s = await said(p);
  ok(ex.length === 1 && ex[0].amount === 500 && ex[0].date === DAY, "2. 家計簿に記録: recorded", ex);
  ok(!s.includes("記録しました"), "2. 家計簿に記録: no 「明細を記録しました」", s);
  await sheetShut(p); await clearSaid(p);
  await p.click("#tsumiAdd"); await wait(p, 600);
  await p.locator("#tsumiAddGroup button", { hasText: "食事を記録" }).click(); await wait(p, 900);
  await p.fill("#reText", "おにぎり");
  await p.click("#recSave"); await wait(p, 1200);
  const ml = await ls(p, "meals");
  s = await said(p);
  ok(ml.length === 1 && ml[0].text === "おにぎり" && ml[0].date === DAY, "2. 食事を記録: recorded", ml);
  ok(!s.includes("記録しました"), "2. 食事を記録: no 「食事を記録しました」", s);
  await sheetShut(p);
  ok(!p.errs.length && !p.real.length, "2. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 3. 勉強's 「きのうと同じにする」: copied, nothing said
  p = await device(b, {
    subjects: [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-08-01") }],
    study: [{ id: "s1", date: "2026-12-18", minutes: 30, subjectId: "en", createdAt: T("2026-12-18", "20:00") }],
  }, "study");
  const offer = await p.isVisible("#st2Copy button");
  ok(offer, "3. 「…と同じにする」 offered", await p.evaluate(() => document.getElementById("st2Copy")?.textContent));
  if (offer) { await p.click("#st2Copy button"); await wait(p, 1200); }
  const st = (await ls(p, "study")).filter((x) => x.date === DAY);
  s = await said(p);
  ok(st.length === 1 && st[0].minutes === 30 && st[0].subjectId === "en", "3. copied to きょう", st);
  ok(!s.includes("記録しました"), "3. no 「…と同じ ○ 件を記録しました」", s);
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `${fails} FAIL` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
