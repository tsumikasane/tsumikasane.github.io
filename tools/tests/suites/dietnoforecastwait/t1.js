// からだ (the user's call, 2026-11-30): the 見通し card's 「1週間以上のあいだに4回ほど記録すると、届く日の予想が出ます。」 taken
// out. A goal and two records (no pace yet): the 目標 row there, without it; the ペース in the numbers above 「—」 alone (its own
// 「1週間に4回ほど記録すると出ます」 taken out as well, at the user's call, 2026-12-08); 「期限を決める」 and 推定メンテナンスカロリー
// kept; with records enough, when it comes still said; the weights as they were; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const DAY = "2026-11-30";
const T = (d, h = 7) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const W = (i, kg) => { const d = addDays(DAY, -i); return { id: d, date: d, kg, createdAt: T(d) }; };
const line = (n, kg0, step) => Array.from({ length: n }, (_, k) => W(n - 1 - k, Math.round((kg0 + step * k) * 10) / 10));
const S = (id, v) => ({ id, ...v, updatedAt: T("2026-11-01") });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:30:00+09:00`), { deviceScaleFactor: 1 });
  const open = async (data) => { await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await p.waitForTimeout(1200); };
  const two = [W(3, 60), W(0, 59.5)];
  await open({ weights: two, settings: [S("weight", { target: 56 })] });
  let r = await txt(p, "#wtPlan");
  ok(/目標 56\.0 kg/.test(r) && !/届く日の予想が出ます|4回ほど記録すると/.test(r), "1. a goal, two records: the 目標 row there, without 「1週間以上のあいだに4回ほど記録すると、届く日の予想が出ます。」", r);
  ok(/期限を決める/.test(r) && /推定メンテナンスカロリー/.test(r), "2. 「期限を決める」 and 推定メンテナンスカロリー kept", r);
  const pace = await p.evaluate(() => { const c = [...document.querySelectorAll("#wtStats .stat")].find((x) => x.querySelector(".k")?.textContent.trim() === "ペース");
    return c ? { v: c.querySelector(".v")?.textContent.trim(), d: c.querySelector(".d")?.textContent.trim() ?? null } : null; });
  ok(pace && pace.v === "—" && pace.d === null, "3. the ペース: 「—」 alone (its own 「1週間に4回ほど記録すると出ます」 taken out at the user's call, 2026-12-08)", pace);
  await p.locator("#wtPlan").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/dietnoforecastwait.png" });
  ok(JSON.stringify(await ls(p, "weights")) === JSON.stringify(two), "4. the weights as they were");
  await open({ weights: line(20, 70, -0.1), settings: [S("weight", { target: 66 })] });
  r = await txt(p, "#wtPlan");
  ok(/目標 66\.0 kg/.test(r) && /今のペース（.+kg\/週）なら .+ごろに届きます。/.test(r), "5. records enough: when it comes still said", r);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
