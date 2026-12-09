// 目標 (the user's call, 2026-11-30): 「目標ページのご褒美ポイント機能を削除してほしい」. The page without ごほうびポイント
// (使えるのは ○pt, the rewards with 交換 and 削除, ごほうびを足す, 最近の交換, ポイントの内訳) though cells are done, a goal
// achieved and rewards kept; 目標のページに出すもの and 目標でできること without it; 期限の見通し and バッジ kept; what was kept
// (its rewards, its exchanges) as it was; its switch turned off before, nothing amiss, another's off still off; no errors
// (目標でできること, where this looked too, taken out at the user's call, 2026-12-09, tools/REMOVED.md: looked for as gone)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { all } = require("../goal7/data");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const shown = (p, id) => p.evaluate((id) => { const x = document.getElementById(id); return !!x && !x.hidden && getComputedStyle(x).display !== "none"; }, id);
const PTS = { id: "goalPoints", rewards: [{ id: "r1", name: "ケーキを食べる", cost: 10 }, { id: "r2", name: "新しいシューズ", cost: 50 }], log: [{ id: "l1", at: Date.parse("2026-11-20T12:00:00+09:00"), name: "ケーキを食べる", cost: 10 }], updatedAt: 1 };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-11-30T20:30:00+09:00"), { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, { goals: all(), settings: [PTS] }, "goal"); await p.waitForTimeout(1200);
  const goals = await ls(p, "goals");
  ok(goals.some((g) => g.done) && goals.length >= 3, "goals, one achieved, cells done");

  // 1. the page: no ごほうびポイント
  const page = await txt(p, "#sec-goal");
  ok(!(await p.$("#goalPoints, #goalPointsBreak, .gp-card, .gp-break-list")) && !/ごほうびポイント|使えるのは|最近の交換|ポイントの内訳/.test(page), "1. 目標のページ: no ごほうびポイント", page.slice(0, 80));
  // 2. the cards round it kept: 期限の見通し; バッジ's place
  ok(await shown(p, "goalLine") && !!(await p.$("#goalBadges")), "2. 期限の見通し there, バッジ's place kept");
  await p.screenshot({ path: out + "/goalnopoints-page.png", fullPage: true });

  // 3. 目標のページに出すもの: no ごほうびポイント; 期限の見通し and バッジ kept
  await p.click("#goalSettings"); await p.waitForTimeout(700);
  const sw = await p.evaluate(() => [...document.querySelectorAll("#goalShowList input")].map((x) => x.getAttribute("aria-label") || ""));
  ok(sw.length > 5 && !sw.some((x) => x.includes("ごほうびポイント")) && sw.some((x) => x.startsWith("期限の見通し")) && sw.some((x) => x.startsWith("バッジ")), "3. 出すもの: no ごほうびポイント", sw);
  // 4. 目標でできること: gone, nothing of it in 目標's 設定 (taken out at the user's call, 2026-12-09, tools/REMOVED.md).
  // Before, here: no ごほうびポイント
  const helpLeft = await p.evaluate(() => ({ els: document.querySelectorAll("#goalHelp, #goalHelpOpen, #goalHelpFind, #goalHelpList").length, words: (document.getElementById("goalSetGroup")?.textContent || "").includes("できること") }));
  ok(!helpLeft.els && !helpLeft.words, "4. 目標でできること: gone (taken out, 2026-12-09), nothing of it in 設定", helpLeft);
  await p.click("#sheetDone"); await p.waitForTimeout(600);

  // 5. what was kept: its rewards and its exchange, as they were
  ok(JSON.stringify((await ls(p, "settings")).find((x) => x.id === "goalPoints")) === JSON.stringify(PTS), "5. its rewards and exchanges kept as they were");

  // 6. turned off before on this device (with 期限の見通し): nothing amiss, 期限の見通し still off
  await p.evaluate(() => localStorage.setItem("tsumikasane:goalShow", JSON.stringify({ off: ["points", "line"] })));
  await p.reload(); await p.waitForTimeout(1200);
  ok(!(await shown(p, "goalLine")) && !(await p.$("#goalPoints")) && !(await txt(p, "#sec-goal")).includes("ごほうびポイント"), "6. off before: 期限の見通し still off, nothing of the points");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
