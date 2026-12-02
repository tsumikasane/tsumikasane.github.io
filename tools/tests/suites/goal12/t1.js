// 目標 その12 ①〜⑩, through the hook build at 8832 (the insides) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8832/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { all, settings, todos, events } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const goal = async (p, id) => (await ls(p, "goals")).find((g) => g.id === id);
const status = (p) => p.evaluate(() => [document.getElementById("status").textContent, document.getElementById("sheetStatus").textContent].join("｜"));
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__g12[f](...a), { f, a });
const block = (p, name) => p.locator(".goal-open").filter({ has: p.locator(".title", { hasText: name }) }).first(); // (by its name: a block can say another goal's too)
const open = async (p, name) => { await block(p, name).click(); await p.waitForTimeout(900); };
const done = async (p) => { await p.click("#sheetDone"); await p.waitForTimeout(500); };
const shown = (p, id) => p.evaluate((id) => { const x = document.getElementById(id); return !!x && !x.hidden && getComputedStyle(x).display !== "none"; }, id);
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
const menuOf = (p, k) => p.evaluate((k) => document.querySelector(`.m-cell[data-k="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k);
const titles = (g) => g.mandala.map((c) => c?.t || null);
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

  // ③ 時間の経過, on the blocks: TOEIC from 9/1 to 1/31, 74 of 152 days; none on one not yet begun (12/1) or achieved
  const el = (name) => p.evaluate((name) => [...document.querySelectorAll(".goal")].find((x) => x.querySelector(".title")?.textContent.includes(name))?.querySelector(".goal-elapsed")?.textContent ?? null, name);
  ok((await el("TOEIC")) === "時間49%" && (await el("部屋を片づける")) === "時間35%" && (await el("ハーフマラソン")) === null, "③ the time gone by, on the blocks", [await el("TOEIC"), await el("部屋を片づける"), await el("ハーフマラソン")]);
  // ⑧ ポイントの内訳: taken out with ごほうびポイント at the user's call (2026-11-30, tools/REMOVED.md)
  ok(!(await p.$("#goalPointsBreak, #goalPoints, .gp-break-list")), "⑧ (taken out) no ポイントの内訳");

  // ④ まとめて選ぶ: 保留にする for two (the message's 元に戻す: taken out at the user's call, 2026-12-02; put back, for what follows)
  await p.click("#goalPickStart"); await p.waitForTimeout(400);
  ok((await txt(p, "#goalPickBar .gpk-head strong")) === "目標を押して選んでください", "④ picking");
  await block(p, "TOEIC").click(); await p.waitForTimeout(300);
  await block(p, "部屋を片づける").click(); await p.waitForTimeout(300);
  ok(!(await sheetOpen(p)) && (await txt(p, "#goalPickBar .gpk-head strong")) === "2件を選んでいます" && (await p.$$eval(".goal.picked", (x) => x.length)) === 2, "④ a press picks it, no chart opens", await txt(p, "#goalPickBar"));
  await block(p, "部屋を片づける").click(); await p.waitForTimeout(300);
  await block(p, "部屋を片づける").click(); await p.waitForTimeout(300);
  ok((await txt(p, "#goalPickBar .gpk-head strong")) === "2件を選んでいます", "④ pressed again: let go, and picked again");
  const kept4 = await keep(p);
  await p.locator("#goalPickBar .chip-btn", { hasText: "保留にする" }).click(); await p.waitForTimeout(600);
  let g1 = await goal(p, "g1"), g3 = await goal(p, "g3");
  ok(g1.pausedAt > 0 && g3.pausedAt > 0 && (await status(p)).includes("2件を保留にしました") && !(await p.$("#goalPickEnd")), "④ both on hold, picking over", await status(p));
  ok(await noUndo(p), "④ said, with no 元に戻す");
  await putBack(p, kept4);
  g1 = await goal(p, "g1"); g3 = await goal(p, "g3");
  ok(!g1.pausedAt && !g3.pausedAt && !(await p.$(".goal.paused")), "④ (put back as it was kept: under way on the page)");
  // 分類 for one
  await p.click("#goalPickStart"); await p.waitForTimeout(300);
  await block(p, "社会人になるまでに").click(); await p.waitForTimeout(300);
  await p.selectOption("#goalPickBar .gpk-tag", "study"); await p.waitForTimeout(600);
  ok((await goal(p, "g2")).tag === "study" && (await status(p)).includes("1件の分類を「学び」にしました"), "④ 分類 at once", await status(p));
  // 削除 for one (no 元に戻す)
  await p.click("#goalPickStart"); await p.waitForTimeout(300);
  await block(p, "ハーフマラソン").click(); await p.waitForTimeout(300);
  await p.locator("#goalPickBar .chip-btn", { hasText: "削除" }).click(); await p.waitForTimeout(600);
  ok(!(await goal(p, "g7")) && !!(await goal(p, "g3")) && (await status(p)).includes("目標を削除しました"), "④ 削除", await status(p));
  ok(await noUndo(p), "④ 削除 said, with no 元に戻す");
  // おわる
  await p.click("#goalPickStart"); await p.waitForTimeout(300);
  await p.click("#goalPickEnd"); await p.waitForTimeout(300);
  ok(!(await p.$("#goalList.picking")) && !!(await p.$("#goalPickStart")), "④ おわる");

  // ⑩ 達成したマスをうすく: taken out at the user's call (2026-11-21): no switch; one turned on before, on this device, read by nothing
  await p.click("#goalSettings"); await p.waitForTimeout(600);
  ok(!(await p.$("#goalDim")) && !(await txt(p, "#goalSetGroup")).includes("うすく表示"), "⑩ (taken out) no switch in 設定");
  await p.evaluate(() => localStorage.setItem("tsumikasane:goalDimDone", "on"));
  await done(p);

  await open(p, "TOEIC");
  const op = (k) => p.evaluate((k) => Number(getComputedStyle(document.querySelector(`.m-cell[data-k="${k}"]`)).opacity), k);
  ok(!(await p.evaluate(() => document.getElementById("mGrid").classList.contains("dimdone"))) && (await op(1)) === 1 && (await op(0)) === 1, "⑩ (taken out) 文法 (done) not faded", [await op(1), await op(0)]);
  // ⑥ the bars of the cells with cells inside
  const bars = await p.evaluate(() => [0, 1, 2, 3, 4, 5].map((k) => document.querySelector(`.m-cell[data-k="${k}"] .m-pbar i`)?.style.width ?? null));
  ok(bars[1] === "100%" && bars[0] && bars[0] !== "0%" && bars[2] && bars[3] && bars[4] === null && bars[5] === null, "⑥ bars on 単語・文法・模試・リスニング only", bars);
  // ⑨ the memo's link
  await p.evaluate(() => { window.__opened = []; window.open = (u) => { window.__opened.push(u); return null; }; });
  await p.click('.m-cell[data-k="4"] .m-url-btn'); await p.waitForTimeout(300);
  ok(JSON.stringify(await p.evaluate(() => window.__opened)) === '["https://example.com/toeic"]' && (await W(p, "path")).length === 0 && !(await p.evaluate(() => document.activeElement?.tagName === "TEXTAREA")), "⑨ opened at once, the cell not written in", await p.evaluate(() => window.__opened));
  ok(!(await p.$('.m-cell[data-k="0"] .m-url-btn')), "⑨ none without a link");
  // ⑤ 並べ直す: まだのマスを前に (no 元に戻す; put back, for what follows)
  await p.click("#mSortOpen"); await p.waitForTimeout(300);
  const kept5 = await keep(p);
  await p.click('#mSortRow [data-sort="todo"]'); await p.waitForTimeout(600);
  g1 = await goal(p, "g1");
  ok(JSON.stringify(titles(g1)) === JSON.stringify(["単語", "模試", "リスニング", "長文", "文法", "語彙アプリ", null, null]) && (await status(p)).includes("要素を並べ直しました（まだのマスを前に）"), "⑤ those still to do first", [titles(g1), await status(p)]);
  ok(g1.mandala[4].c?.length === 8 && g1.mandala[4].c[2].t === "苦手まとめ" && g1.mandala[3].m === "教材はここ https://example.com/toeic を見る", "⑤ each with what is inside it", g1.mandala[4]);
  ok(await noUndo(p), "⑤ said, with no 元に戻す");
  await putBack(p, kept5);
  g1 = await goal(p, "g1");
  ok(JSON.stringify(titles(g1)) === JSON.stringify(["単語", "文法", "模試", "リスニング", "長文", "語彙アプリ", null, null]) && (await p.inputValue('.m-cell[data-k="2"] textarea')) === "模試", "⑤ (put back as it was kept: the chart takes it up)", titles(g1));
  // ⑦ ほかの目標へ複製: 模試 into 部屋を片づける
  await menuOf(p, 2); await p.waitForTimeout(300);
  await p.locator("#mMenu button", { hasText: "ほかの目標へ複製" }).click(); await p.waitForTimeout(300);
  const items = await p.$$eval("#mMenu button", (xs) => xs.map((x) => x.textContent));
  ok((await txt(p, "#mMenu .m-menu-head")) === "「模試」をどの目標に？" && items.includes("部屋を片づける") && !items.some((x) => x.includes("TOEIC") || x.includes("簿記")), "⑦ the other goals under way", items);
  await p.locator("#mMenu button", { hasText: "部屋を片づける" }).click(); await p.waitForTimeout(600);
  g3 = await goal(p, "g3");
  ok(g3.mandala[3]?.t === "模試" && g3.mandala[3].c?.[0]?.t === "模試1回目" && !g3.mandala[3].c[0].d && !g3.mandala[3].c[1].due && (await status(p)).includes("「模試」を「部屋を片づける」に複製しました（中のマスごと）"), "⑦ copied, unchecked, with what is inside", g3.mandala[3]);
  ok(await noUndo(p), "⑦ said, with no 元に戻す"); // (the message's 元に戻す: taken out at the user's call, 2026-12-02)

  // ③ in the progress under the chart
  ok((await txt(p, "#mProgress .m-prow.elapsed")) === "時間 49%" && (await txt(p, "#mProgress .m-elapsed-say")).startsWith("期限までの日数のうち 49% が過ぎて、マスは "), "③ in its progress", await txt(p, "#mProgress"));
  // ② 期限をまとめて動かす: 毎日30語 (11/12) and 模試2回目 (11/9), past
  ok((await shown(p, "mShift")) && (await txt(p, "#mShift")).startsWith("期限が過ぎたマス 2つ を"), "② the cells past their 期限", await txt(p, "#mShift"));
  const kept2 = await keep(p);
  await p.locator("#mShift .chip-btn", { hasText: "あしたに" }).click(); await p.waitForTimeout(600);
  g1 = await goal(p, "g1");
  ok(g1.mandala[0].c[2].due === "2026-11-15" && g1.mandala[2].c[1].due === "2026-11-15" && (await status(p)).includes("期限が過ぎた 2マスの期限を 11/15 にしました"), "② both to tomorrow", [g1.mandala[0].c[2], g1.mandala[2].c[1]]);
  ok(!(await txt(p, "#mShift")).includes("期限が過ぎた"), "② none past now");
  ok(await noUndo(p), "② said, with no 元に戻す"); // (the message's 元に戻す: taken out at the user's call, 2026-12-02; put back, for what follows)
  await putBack(p, kept2);
  g1 = await goal(p, "g1");
  ok(g1.mandala[0].c[2].due === "2026-11-12" && g1.mandala[2].c[1].due === "2026-11-09" && (await txt(p, "#mShift")).startsWith("期限が過ぎたマス 2つ を"), "② (put back as it was kept: past again)", await txt(p, "#mShift"));
  await p.locator("#mShift .chip-btn", { hasText: "1週間うしろへ" }).click(); await p.waitForTimeout(600);
  g1 = await goal(p, "g1");
  ok(g1.mandala[0].c[2].due === "2026-11-19" && g1.mandala[2].c[1].due === "2026-11-16" && (await status(p)).includes("2マスの期限を1週間うしろへずらしました"), "② all a week on", await status(p));

  // ① ふりかえりを書きなおす
  await p.locator("#mReflectList li .link-btn", { hasText: "書きなおす" }).click(); await p.waitForTimeout(300);
  ok((await p.inputValue("#mNoteEditText")) === "単語を毎日続けられた" && (await p.evaluate(() => document.activeElement?.id)) === "mNoteEditText", "① written over in its place");
  await p.fill("#mNoteEditText", "単語を毎日続けられた。次は文法も");
  await W(p, "render"); await p.waitForTimeout(300);
  ok((await p.inputValue("#mNoteEditText")) === "単語を毎日続けられた。次は文法も" && (await p.evaluate(() => document.activeElement?.id)) === "mNoteEditText", "① drawn again meanwhile: left as it is");
  const kept1 = await keep(p);
  await p.click("#mNoteEditSave"); await p.waitForTimeout(600);
  g1 = await goal(p, "g1");
  ok(g1.notes[0].text === "単語を毎日続けられた。次は文法も" && g1.notes[0].editedAt > 0 && g1.notes[0].at === 1794312000000 && (await txt(p, "#mReflectList li")).includes("（11/14 書きなおし）"), "① saved, its day kept", [g1.notes[0], await txt(p, "#mReflectList li")]);
  ok(await noUndo(p), "① said, with no 元に戻す"); // (the message's 元に戻す: taken out at the user's call, 2026-12-02; put back, for what follows)
  await putBack(p, kept1);
  g1 = await goal(p, "g1");
  ok(g1.notes[0].text === "単語を毎日続けられた" && !g1.notes[0].editedAt, "① (put back as it was kept)", g1.notes[0]);
  await p.locator("#mReflectList li .link-btn", { hasText: "書きなおす" }).click(); await p.waitForTimeout(300);
  await p.click("#mNoteEditCancel"); await p.waitForTimeout(300);
  ok(!(await p.$("#mNoteEditText")) && (await goal(p, "g1")).notes[0].text === "単語を毎日続けられた", "① やめる");
  await done(p);

  ok(!p.errs.length, "no errors", p.errs);
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  await b.close();
})();
