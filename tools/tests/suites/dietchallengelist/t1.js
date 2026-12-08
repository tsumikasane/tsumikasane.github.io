// からだ (the user's call, 2026-11-30): 30日チャレンジ's picks (毎日体重を測る … 毎日運動する) as a 箇条書き, one a line, never
// side by side, though there is room. 6 of them since 水分の目標 was taken out with 水分 (the user's call, 2026-12-08,
// tools/REMOVED.md). On a phone and on a wide screen: a list of 6, in that order, each with its 「・」, each below the one
// before and all starting at the same left; one pressed begins it (1 日目); no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const addDays = (d, n) => new Date(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8)) + n)).toISOString().slice(0, 10);
const W = [];
for (let i = 13; i >= 0; i--) { const d = addDays(DAY, -i); W.push({ id: d, date: d, kg: Math.round((66 - 0.05 * (13 - i)) * 100) / 100, createdAt: Date.parse(`${d}T07:00:00+09:00`) }); }
const WORDS = ["毎日体重を測る", "間食をしない", "21時以降に食べない", "目安のカロリー以内", "歩数の目標", "毎日運動する"];
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt10Ch"), list = box?.querySelector(".dt10-ch-picks");
  if (!list) return null;
  const items = [...list.children].map((li) => { const b = li.querySelector("button.dt10-ch-pick"), r = (b || li).getBoundingClientRect(); return { tag: li.tagName, word: b?.textContent ?? null, bullet: getComputedStyle(li, "::before").content, top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), h: Math.round(r.height) }; });
  return { tag: list.tagName, items, width: Math.round(list.getBoundingClientRect().width) };
});
const check = (n, c, where) => {
  ok(c && c.tag === "UL" && c.items.length === 6 && c.items.every((x) => x.tag === "LI") && JSON.stringify(c.items.map((x) => x.word)) === JSON.stringify(WORDS), `${n}. ${where}: a list of the 6, in order (no 水分の目標)`, c);
  ok(c && c.items.every((x) => x.bullet === '"・"'), `${n}. ${where}: each with its 「・」`, c?.items.map((x) => x.bullet));
  ok(c && c.items.every((x, i, a) => i === 0 || x.top >= a[i - 1].bottom - 1) && new Set(c.items.map((x) => x.left)).size === 1, `${n}. ${where}: one a line, not side by side (the list ${c?.width}px wide)`, c?.items);
  ok(c && c.items.every((x) => x.h >= 36), `${n}. ${where}: each tall enough to tap`, c?.items.map((x) => x.h));
};
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T20:00:00+09:00`), { deviceScaleFactor: 1 });
  await seed(p, { weights: W }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await p.waitForTimeout(1500);
  check(1, await look(p), "on a phone");
  await p.locator("#dt10Ch").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/dietchallengelist.png" });
  await p.setViewportSize({ width: 1280, height: 900 }); await p.waitForTimeout(600);
  check(2, await look(p), "on a wide screen");
  await p.locator("#dt10Ch").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/dietchallengelist-wide.png" });
  await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(600);
  await p.click('#dt10Ch .dt10-ch-pick:has-text("歩数の目標")'); await p.waitForTimeout(400);
  const ch = (await ls(p, "settings")).find((x) => x.id === "dietChallenge"), t = await p.evaluate(() => document.getElementById("dt10Ch")?.innerText.replace(/\s+/g, " ") || "");
  ok(ch?.kind === "steps" && ch?.start === DAY && /1 日目/.test(t) && /歩数の目標/.test(t), "3. 歩数の目標 pressed: begun (1 日目)", [ch, t.slice(0, 80)]);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
