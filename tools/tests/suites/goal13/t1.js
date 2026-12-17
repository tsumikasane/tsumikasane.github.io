// 目標 その13 ①〜⑩, through the hook build at 8833 (the insides) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8833/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { all, settings, todos, events } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const goal = async (p, id) => (await ls(p, "goals")).find((g) => g.id === id);
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id);
const status = (p) => p.evaluate(() => [document.getElementById("status").textContent, document.getElementById("sheetStatus").textContent].join("｜"));
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__g13[f](...a), { f, a });
const block = (p, name) => p.locator(".goal-open").filter({ has: p.locator(".title", { hasText: name }) }).first();
const open = async (p, name) => { await block(p, name).click(); await p.waitForTimeout(900); };
const done = async (p) => { await p.click("#sheetDone"); await p.waitForTimeout(500); };
const shown = (p, id) => p.evaluate((id) => { const x = document.getElementById(id); return !!x && !x.hidden && getComputedStyle(x).display !== "none"; }, id);
const tags = async (p) => (await W(p, "alarms", await p.evaluate(() => Date.now()))).map((a) => a.tag);
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
// what's kept, all of it (keep), put back as it was the way another tab of the app saving would (putBack: its storage
// listener takes the records up, the page left as it is): what these steps took back with 元に戻す, for the ones after
const keep = (p) => p.evaluate(() => JSON.stringify(Object.entries(localStorage)));
async function putBack(p, kept) {
  const q = await p.context().newPage();
  await q.goto(new URL("__blank__", p.url()).href); // (the same site, not the app)
  await q.evaluate((kept) => { const was = new Map(JSON.parse(kept)); for (const k of Object.keys(localStorage)) if (!was.has(k)) localStorage.removeItem(k); for (const [k, v] of was) if (localStorage.getItem(k) !== v) localStorage.setItem(k, v); }, kept);
  await q.close(); await p.waitForTimeout(600);
}
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-11-14T20:30:00+09:00"), { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, { goals: all(), settings, todos, events }, "goal"); await p.waitForTimeout(1000);

  // ⑦ あと少しの目標
  const near = await p.$$eval("#goalNear li", (xs) => xs.map((x) => x.innerText.replace(/\s+/g, " ").trim()));
  ok(near.length === 2 && near[0] === "朝ランを習慣に あと 1マス 5回目" && near[1] === "社会人になるまでに あと 3マス FP3級 体力 お金", "⑦ the goals a few cells from done, the fewest first", near);
  // ⑥ バッジ
  const badge = (k) => txt(p, `#goalBadges [data-badge="${k}"]`);
  ok((await txt(p, "#goalBadges .goal-head")) === "バッジ 7 / 12", "⑥ seven of twelve", await txt(p, "#goalBadges .goal-head"));
  // (the words under each name, the day and 「・NEW」, 「手に入れました」, how to get one not yet: taken out, the user's call 2026-12-17,
  // goalnoduemetricbadge; what VoiceOver reads kept, so the days are checked there)
  const sr = (k) => p.$eval(`#goalBadges [data-badge="${k}"] .sr-only`, (x) => x.textContent);
  ok((await sr("run3")) === "11/13・NEW（手に入れました）" && (await sr("early")) === "11/11・NEW（手に入れました）" && (await sr("c10")) === "10/30（手に入れました）" && (await sr("first")) === "2025/7/5（手に入れました）" && (await sr("ahead")) === "6/20（手に入れました）" && !(await p.$("#goalBadges .g13-when")),
    "⑥ each read on the day it was earned, the newest marked; no words under the names", [await sr("run3"), await sr("early"), await sr("c10"), await sr("first"), await sr("ahead")]);
  ok((await sr("c50")) === "マスを50こ達成する（まだです）" && (await badge("c50")).startsWith("50マス") && (await p.$$eval("#goalBadges .g13-badge.got", (x) => x.length)) === 7, "⑥ one still to earn read with how", await sr("c50"));
  const bi = await p.$$eval("#goalBadges .g13-badge", (xs) => xs.map((x) => { const h = x.querySelector(".g13-icon svg.lc use")?.getAttribute("href"); return { k: x.dataset.badge, icon: !!(h && document.querySelector("symbol" + h)), got: x.classList.contains("got"), color: getComputedStyle(x.querySelector(".g13-icon")).color }; }));
  const gotC = new Set(bi.filter((x) => x.got).map((x) => x.color)), notC = new Set(bi.filter((x) => !x.got).map((x) => x.color));
  ok(bi.length === 12 && bi.every((x) => x.icon) && gotC.size === 1 && notC.size === 1 && ![...gotC].some((c) => notC.has(c)) && !/\p{Extended_Pictographic}/u.test(await txt(p, "#goalBadges")), "⑥ each a Lucide icon from the sprite (lucide.dev, 2026-11-22), those earned in the goal's colour, no emoji", bi);
  // ⑩ 今週の報告を送る: taken out at the user's call (2026-11-21, tools/REMOVED.md)
  ok(!(await p.$("#goalReport")) && !(await txt(p, "#sec-goal")).includes("今週の報告"), "⑩ (taken out) no 今週の報告を送る");

  // ① まとめて選ぶ: 期限を延ばす for two (the message's 元に戻す: taken out at the user's call, 2026-12-02; put back, for what
  // follows)
  await p.click("#goalPickStart"); await p.waitForTimeout(300);
  await block(p, "朝ランを習慣に").click(); await block(p, "部屋を片づける").click(); await p.waitForTimeout(300);
  const kept1 = await keep(p);
  await p.selectOption('#goalPickBar select[aria-label="期限を延ばす"]', "1m"); await p.waitForTimeout(600);
  let g8 = await goal(p, "g8"), g3 = await goal(p, "g3");
  ok(g8.deadline === "2026-12-14" && g3.deadline === "2027-01-31" && g8.dlog?.[0]?.from === "2026-11-12" && g3.dlog?.[0]?.to === "2027-01-31" && (await status(p)).includes("2件の期限を1か月延ばしました"), "① both a month on (one past its 期限, from today), each kept", [g8.deadline, g3.deadline, g8.dlog, await status(p)]);
  ok(await noUndo(p), "① said, with no 元に戻す");
  await putBack(p, kept1);
  g8 = await goal(p, "g8"); g3 = await goal(p, "g3");
  ok(g8.deadline === "2026-11-12" && g3.deadline === "2026-12-31" && !g8.dlog && !g3.dlog, "① (put back as it was kept)", [g8.deadline, g3.deadline, g8.dlog]);

  // ⑤ お知らせを休む and ⑨ 時間を聞く: taken out (the user's call, 2026-11-20)
  // (目標 ⑤ 見直しのお知らせ: taken out at the user's call, 2026-12-09; its record, on in data.js, kept: no 見直し for it)
  ok(!(await tags(p)).some((t) => String(t).startsWith("goal-review")), "⑤ no 見直し (taken out), its record on as it was");
  await p.click("#goalSettings"); await p.waitForTimeout(600);
  ok(!(await p.$("#goalQuiet")) && !(await p.$("#goalAskTime")), "⑤ ⑨ (taken out) not in 設定");
  await done(p);
  ok(!(await p.$("#goalQuietLine")), "⑤ (taken out) nothing said over the page");
  // ③ a new goal's 期限 from the usual spans: taken out of its form at the user's call (2026-12-04, tools/REMOVED.md), none
  // of the six under its 期限 (a goal's own keep them: below)
  await p.click("#goalAdd"); await p.waitForTimeout(700);
  ok(!(await p.$("#goalDeadlinePicks")) && !(await p.evaluate(() => [...document.querySelectorAll("#goalForm button")].some((b) => ["1か月後", "3か月後", "半年後", "1年後", "年末", "年度末"].includes(b.textContent.trim())))), "③ (taken out) a new goal's form: no 期限 at a press");
  await p.click("#sheetCancel"); await p.waitForTimeout(500);

  // the goal past its 期限
  await open(p, "朝ランを習慣に");
  ok((await txt(p, "#mExtend")) === "期限を 2 日過ぎています。延ばすなら： 1週間（11/21） 1か月（12/14） 3か月（2/14）", "① offered for one past its 期限", await txt(p, "#mExtend"));
  await p.click('#mExtend [data-ext="1w"]'); await p.waitForTimeout(600);
  g8 = await goal(p, "g8");
  ok(g8.deadline === "2026-11-21" && g8.dlog?.length === 1 && (await p.inputValue("#mDeadline")) === "2026-11-21" && (await status(p)).includes("期限を1週間延ばして 11/21 にしました"), "① a week on from today", [g8.deadline, await status(p)]);
  // ② the change kept, with why
  ok((await txt(p, "#mDlog li")) === "11/14 11/12 → 11/21（9日のばす）", "② the change kept", await txt(p, "#mDlog"));
  await p.fill("#mDlogWhy", "かぜで休んだ"); await p.press("#mDlogWhy", "Enter"); await p.waitForTimeout(500);
  ok((await goal(p, "g8")).dlog[0].why === "かぜで休んだ" && (await txt(p, "#mDlog li")).endsWith("かぜで休んだ"), "② and why", (await goal(p, "g8")).dlog);
  // ③ in its own fields: 3か月後, kept by ② (the message's 元に戻す: taken out at the user's call, 2026-12-02; put back, for
  // what follows)
  const kept3 = await keep(p);
  await p.locator("#mDeadlinePicks .chip-btn", { hasText: "3か月後" }).click(); await p.waitForTimeout(600);
  g8 = await goal(p, "g8");
  ok(g8.deadline === "2027-02-14" && g8.dlog.length === 2 && g8.dlog[1].from === "2026-11-21" && (await status(p)).includes("期限を書き換えました"), "③ its 期限 at a press, kept by ②", [g8.deadline, g8.dlog]);
  ok(await noUndo(p), "③ said, with no 元に戻す");
  await putBack(p, kept3);
  g8 = await goal(p, "g8");
  ok(g8.deadline === "2026-11-21" && g8.dlog.length === 1 && (await p.inputValue("#mDeadline")) === "2026-11-21", "③ (put back as it was kept, its record too: the sheet takes it up)", [g8.deadline, g8.dlog]);
  // ⑧ 未来の自分への手紙: taken out at the user's call (2026-11-25, tools/REMOVED.md)
  ok(!(await p.$("#mLetter")) && !(await p.$("#mLetterText")) && !(await p.$("#mLetterHead")), "⑧ (taken out) no letter to write");
  // ⑨ 5回目 checked: nothing asked (時間を聞く was taken out, the user's call, 2026-11-20)
  await p.locator('.m-cell[data-k="4"] [data-role="check"]').click(); await p.waitForTimeout(700);
  ok((await goal(p, "g8")).done === true && !(await p.$("#mAskTime")), "⑨ (taken out) checked, nothing asked");
  // ⑧ achieved: no letter come (taken out)
  ok(!(await p.$("#mLetterRow")), "⑧ (taken out) none come once achieved");
  // ④ 印刷: the eight
  await p.evaluate(() => { window.print = () => { const x = document.getElementById("goalPrint"); window.__printed = [x?.querySelectorAll(".gp13-c").length, x?.innerText.replace(/\s+/g, " ").trim()]; }; });
  await p.click("#mPrint"); await p.waitForTimeout(300);
  let pr = await p.evaluate(() => window.__printed);
  ok(pr?.[0] === 9 && pr[1].startsWith("朝ランを習慣に達成基準：5回走る 期限：11月21日（土） 進み具合 100%") && pr[1].includes("✓5回目") && pr[1].endsWith("つみかさね 11月14日（土）に印刷"), "④ the eight on paper", pr);
  await done(p);
  // ⑧ on its block, under 達成: none (taken out)
  await p.click('#goalFilters button[data-filter="done"]'); await p.waitForTimeout(500);
  ok((await p.locator(".goal .g13-letter").count()) === 0, "⑧ (taken out) none on its block");
  await p.click('#goalFilters button[data-filter="active"]'); await p.waitForTimeout(500);

  // ④ 印刷: 全体 of TOEIC
  await open(p, "TOEIC");
  await p.click("#mPrint"); await p.waitForTimeout(300);
  pr = await p.evaluate(() => window.__printed);
  ok(pr?.[0] === 81 && pr[1].startsWith("TOEIC 800点達成基準：TOEIC 800点 期限：2027年1月31日（日） 進み具合 46%") && pr[1].includes("単語帳2周"), "④ 全体 on paper", pr && [pr[0], pr[1].slice(0, 80)]);
  ok(!(await shown(p, "mExtend")) && !(await shown(p, "mDlog")), "① ② none for one far from its 期限, never moved");
  await done(p);

  ok(!p.errs.length, "no errors", p.errs);
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  await b.close();
})();
