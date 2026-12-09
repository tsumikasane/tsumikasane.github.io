// 目標 その18 ①〜⑩, through the hook build at 8897 (the insides) and as a user would
// (目標でできること, where this looked too, taken out at the user's call, 2026-12-09, tools/REMOVED.md: looked for as gone)
process.env.URL0 = process.env.URL0 || "http://localhost:8897/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { all, settings, todos, events, journal } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const goal = async (p, id) => (await ls(p, "goals")).find((g) => g.id === id);
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id);
const status = (p) => p.evaluate(() => [document.getElementById("status").textContent, document.getElementById("sheetStatus").textContent].join("｜"));
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__g18[f](...a), { f, a });
const block = (p, name) => p.locator(".goal-open").filter({ has: p.locator(".title", { hasText: name }) }).first();
const open = async (p, name) => { await block(p, name).click(); await p.waitForTimeout(900); };
const done = async (p) => { await p.click("#sheetDone"); await p.waitForTimeout(500); };
const shown = (p, id) => p.evaluate((id) => { const x = document.getElementById(id); return !!x && !x.hidden && getComputedStyle(x).display !== "none"; }, id);
const menuOf = (p, k) => p.evaluate((k) => document.querySelector(`.m-cell[data-k="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k);
const tops = (p) => p.$$eval(".m-cell[data-k] .m-top", (xs) => xs.map((x) => x.innerText.replace(/\s+/g, " ").trim()));
const order = (p) => p.evaluate(() => [...document.getElementById("goalFindBox").parentElement.children].map((x) => x.id).filter((id) => ["goalDayPace", "goalNow", "goalNext", "goalDue"].includes(id)));
const guard = async (p) => (await W(p, "alarms", await p.evaluate(() => Date.now()))).filter((a) => a.tag.startsWith("goal-guard:"));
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
  const p = await phone(b, new Date("2026-11-15T17:30:00+09:00"), { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, { goals: all(), settings, todos, events, journal }, "goal"); await p.waitForTimeout(1000);

  // ① カードをたたむ: 次の一歩, by its heading; kept on this device
  const head = p.locator("#goalNext > .goal-head");
  ok((await head.getAttribute("role")) === "button" && (await head.getAttribute("aria-expanded")) === "true", "① a card's heading, a button");
  await head.click(); await p.waitForTimeout(300);
  ok((await p.evaluate(() => document.getElementById("goalNext").classList.contains("g18-folded"))) && !(await p.isVisible("#goalNext ul")) && (await head.getAttribute("aria-expanded")) === "false"
    && JSON.stringify(await ls(p, "goalFold")) === '["goalNext"]', "① folded: its heading only");
  await p.reload(); await p.waitForTimeout(1200);
  ok(!(await p.isVisible("#goalNext ul")) && (await p.isVisible("#goalNext > .goal-head")), "① still folded, opened again");
  await p.focus("#goalNext > .goal-head"); await p.keyboard.press("Enter"); await p.waitForTimeout(300);
  ok((await p.isVisible("#goalNext ul")) && JSON.stringify(await ls(p, "goalFold")) === "[]" && (await p.evaluate(() => document.activeElement?.parentElement?.id)) === "goalNext", "① Enter on it: open again, still in focus");

  // ⑤ おくれ・すすみを日数で
  const paces = await p.$$eval(".goal", (xs) => xs.map((x) => [x.querySelector(".title")?.textContent, x.querySelector(".goal-pace")?.textContent || ""]));
  const room = paces.find((x) => x[0] === "部屋を片づける")?.[1], toeic = paces.find((x) => x[0] === "TOEIC 800点")?.[1];
  ok(/^少し遅れ気味（\d+日分おくれ）$/.test(room || "") && toeic === "順調", "⑤ days behind, on the block (none when on time)", paces);

  // ④ 連続を守るお知らせ: taken out at the user's call (2026-11-25, tools/REMOVED.md): not in 設定, none told
  await p.click("#goalSettings"); await p.waitForTimeout(600);
  let al = await guard(p);
  ok(!(await p.$("#goalGuardOn")) && al.length === 0, "④ (taken out) not in 設定, none told", al);
  // ② カードの並び順: 次の一歩 to the top, and back (予定のあとで was taken out, the user's call, 2026-11-20)
  ok(JSON.stringify(await order(p)) === '["goalDayPace","goalNow","goalNext","goalDue"]', "② as they were", await order(p));
  for (let i = 0; i < 3; i++) { await p.locator('#goalOrderList [data-mv="goalNext:-1"]').click(); await p.waitForTimeout(150); }
  ok(JSON.stringify(await order(p)) === '["goalNext","goalDayPace","goalNow","goalDue"]' && (await ls(p, "goalOrder"))[0] === "goalNext" && (await p.locator("#goalOrderList li").first().textContent()).startsWith("次の一歩")
    && (await p.evaluate(() => document.activeElement?.dataset?.mv)) === "goalNext:1", "② 次の一歩 moved up to the top", await order(p));
  await p.click("#goalOrderReset"); await p.waitForTimeout(300);
  ok(JSON.stringify(await order(p)) === '["goalDayPace","goalNow","goalNext","goalDue"]', "② はじめの順にもどす");
  await done(p);

  // ③ 集中モード: TOEIC put first
  await p.click("#goalFocusBtn"); await p.waitForTimeout(400);
  const titles = await p.$$eval("#goalList .title", (xs) => xs.map((x) => x.textContent));
  const nextGoals = await p.$$eval("#goalNext .sub", (xs) => xs.map((x) => x.textContent.split("・").pop()));
  ok(JSON.stringify(titles) === '["TOEIC 800点"]' && nextGoals.every((x) => x === "TOEIC 800点") && (await txt(p, "#goalFocusLine")) === "🎯 集中モード：重点目標（TOEIC 800点）だけを出しています やめる"
    && (await p.getAttribute("#goalFocusBtn", "aria-pressed")) === "true", "③ the goal put first only", [titles, nextGoals]);
  await p.click("#goalFocusLine .link-btn"); await p.waitForTimeout(400);
  ok((await p.$$eval("#goalList .title", (xs) => xs.length)) > 1 && !(await shown(p, "goalFocusLine")), "③ やめる: all again");
  // ⑥ 待ち: シャドーイング not among 次の一歩's (毎日15分 is)
  ok(!(await txt(p, "#goalNext")).includes("シャドーイング"), "⑥ a cell waiting: not among 次の一歩");

  // ⑧ 週ごとの時間, ⑤ in 進み具合 (TOEIC; 部屋を片づける)
  await open(p, "TOEIC 800点");
  ok((await txt(p, "#mTimeWeeks")) === "週ごとの時間（この8週） 9/27 10/4 10/11 10/18 10/25 11/1 11/8 11/15 計 2時間20分・1週間の平均 18分・今週 15分" && (await p.$$eval("#mTimeWeeks .g18-wk i", (xs) => xs.map((x) => x.style.height))).join() === "0%,0%,0%,0%,32%,0%,100%,16%", "⑧ the time week by week", await txt(p, "#mTimeWeeks"));
  // ⑦ チェックリスト in 模試2回目
  await p.click('.m-cell[data-k="2"] [data-role="open"]'); await p.waitForTimeout(500);
  ok((await tops(p))[1].startsWith("☑1/3"), "⑦ 1/3 over its words", await tops(p));
  await menuOf(p, 1); await p.waitForTimeout(300);
  await p.locator("#mMenu button", { hasText: /^メモを(見る・)?書く$/ }).click(); await p.waitForTimeout(400);
  ok((await txt(p, "#mNoteList .m-note-log-head")) === "チェックリスト（1/3）" && (await p.$$eval("#mNoteList .g18-list li", (xs) => xs.length)) === 3, "⑦ in its memo", await txt(p, "#mNoteList"));
  await p.fill("#mNoteListText", "見直しノートを作る"); await p.press("#mNoteListText", "Enter"); await p.waitForTimeout(500);
  let g1 = await goal(p, "g1");
  ok(g1.mandala[2].c[1].list.length === 4 && g1.mandala[2].c[1].list[3].t === "見直しノートを作る" && (await p.evaluate(() => document.activeElement?.id)) === "mNoteListText", "⑦ one more, the field ready for the next");
  const kept7 = await keep(p);
  await p.locator("#mNoteList .g18-list li", { hasText: "見直しノートを作る" }).locator(".link-btn").click(); await p.waitForTimeout(500);
  ok((await goal(p, "g1")).mandala[2].c[1].list.length === 3 && (await status(p)).includes("「見直しノートを作る」を消しました"), "⑦ one taken off");
  // (the message's 元に戻す: taken out at the user's call, 2026-12-02; the one taken off put back, for what follows)
  ok(await noUndo(p), "⑦ said, with no 元に戻す");
  await putBack(p, kept7);
  ok((await goal(p, "g1")).mandala[2].c[1].list.length === 4 && (await p.$$eval("#mNoteList .g18-list li", (xs) => xs.length)) === 4, "⑦ (put back as it was kept: in its memo again)");
  for (const t of ["採点する", "復習する", "見直しノートを作る"]) { await p.locator("#mNoteList .g18-list li", { hasText: t }).locator("input").click(); await p.waitForTimeout(400); }
  ok((await p.evaluate(() => document.activeElement?.closest?.("li")?.textContent)).includes("見直しノートを作る"), "⑦ the box ticked keeps the focus");
  g1 = await goal(p, "g1");
  ok(g1.mandala[2].c[1].list.every((x) => x.d) && (await txt(p, "#mNoteList .g18-list-all")) === "ぜんぶ済みました。 マスを達成にする" && (await tops(p))[1].startsWith("☑4/4"), "⑦ all ticked: the cell offered", await txt(p, "#mNoteList"));
  await p.click("#mNoteListDone"); await p.waitForTimeout(600);
  ok((await goal(p, "g1")).mandala[2].c[1].d === true, "⑦ the cell checked");
  await p.click("#mNoteClose"); await p.waitForTimeout(300);
  // ⑥ 待ち and ⑩: in リスニング, 毎日15分 then シャドーイング
  await p.click("#mSide .g17-side-next"); await p.waitForTimeout(500);
  ok(JSON.stringify(await W(p, "path")) === "[3]" && (await tops(p))[1].includes("待ち"), "⑥ 待ち over シャドーイング", await tops(p));
  await p.click('.m-cell[data-k="0"] [data-role="check"]'); await p.waitForTimeout(700);
  ok((await txt(p, "#mG18Say")) === "「毎日15分」が済んだので、「シャドーイング」に進めます。 閉じる" && !(await tops(p))[1].includes("待ち"), "⑥ done: シャドーイング let go, said", await txt(p, "#mG18Say"));
  // ⑩ 要素が終わったら (「🎉「リスニング」のマスが、ぜんぶ終わりました。ふりかえりを書いておきませんか？」 with ふりかえりを書く
  // and あとで): taken out at the user's call (2026-11-28, tools/REMOVED.md): the element done, nothing said of it (⑥'s word,
  // シャドーイング now done, gone as before); not in 目標でできること either (below; the list itself taken out since, 2026-12-09)
  await p.click('.m-cell[data-k="1"] [data-role="check"]'); await p.waitForTimeout(700);
  ok((await goal(p, "g1")).mandala[3].c.filter((c) => c?.t?.trim()).every((c) => c.d) && await p.isHidden("#mG18Say") && !(await p.$("#mG18Write"))
    && !/ぜんぶ終わりました|ふりかえりを書いておきませんか/.test(await p.evaluate(() => document.getElementById("mandalaView")?.innerText || "")), "⑩ the element done: nothing asked", await txt(p, "#mG18Say"));
  await done(p);
  ok((await guard(p)).length === 0, "④ (taken out) none, 部屋を片づける still not moved today");
  // ⑤ in 進み具合: 部屋を片づける (④ once it is moved on today: taken out)
  await open(p, "部屋を片づける");
  ok(/^少し遅れ気味（予定より \d+日分おくれています）。期限に間に合うには、/.test(await txt(p, "#mProgress .m-pace")), "⑤ in 進み具合", await txt(p, "#mProgress .m-pace"));
  await p.click('.m-cell[data-k="2"] [data-role="check"]'); await p.waitForTimeout(600);
  await done(p);
  al = await guard(p);
  ok(al.length === 0, "④ (taken out) none, moved on today or not", al);

  // ⑨ 目標の棚卸し: taken out at the user's call (2026-11-27, tools/REMOVED.md): no 「目標の棚卸し（進行中 ○）」 over the
  // list, no card, not in 目標でできること (the list itself taken out since, 2026-12-09); the row's 集中モード (and シンプル表示) kept,
  // at the row's start as before
  const row = await txt(p, "#goalG18Row");
  ok(!(await p.locator("#goalTanaStart, #goalTana").count()) && !(await p.evaluate(() => document.getElementById("sec-goal").innerText.includes("棚卸し"))), "⑨ no 目標の棚卸し on the page", row);
  // (シンプル表示 right after 集中モード on its line, or at the start of the next when the two don't fit; on a wide screen
  // both on one line, side by side at the start)
  const lay = () => p.evaluate(() => {
    const row = document.getElementById("goalG18Row"), r = row.getBoundingClientRect(), f = document.getElementById("goalFocusBtn")?.getBoundingClientRect(), s = document.getElementById("goalSimpleBtn")?.getBoundingClientRect();
    const same = f && s ? Math.abs(s.top - f.top) < 4 : null;
    return { row: !row.hidden, focus: f ? Math.round(f.left - r.left) : null, same, simple: s ? Math.round(same ? s.left - f.right : s.left - r.left) : null };
  });
  const okLay = (x) => x.row && x.focus === 0 && (x.simple === null || (x.same ? x.simple >= 0 && x.simple <= 12 : x.simple === 0));
  const l1 = await lay();
  ok(row.includes("集中モード") && okLay(l1), "⑨ the row's 集中モード kept, at its start (シンプル表示 next to it)", [row, l1]);
  await p.setViewportSize({ width: 760, height: 852 }); await p.waitForTimeout(300);
  const l2 = await lay();
  ok(okLay(l2) && (l2.simple === null || l2.same), "⑨ on a wide screen: side by side at the start", l2);
  await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(300);
  await p.click("#goalSettings"); await p.waitForTimeout(600);
  // ⑨ ⑩ in 目標でできること: the list itself taken out since (the user's call, 2026-12-09, tools/REMOVED.md)
  const helpLeft = await p.evaluate(() => ({ els: document.querySelectorAll("#goalHelp, #goalHelpOpen, #goalHelpFind, #goalHelpList").length, words: (document.getElementById("goalSetGroup")?.textContent || "").includes("できること") }));
  ok(!helpLeft.els && !helpLeft.words, "⑨ ⑩ 目標でできること, where they were looked for as gone: taken out too (2026-12-09)", helpLeft);
  await done(p);

  ok(!p.errs.length, "no errors", p.errs);
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  await b.close();
})();
