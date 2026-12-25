// 目標 (the user's calls, 2026-12-25, IMG_1795–1809, tools/REMOVED.md): in a goal's sheet, taken out: この目標をやめる (with
// its 理由), the words under 分割の回数 (「減らしても、深いマスに書いたことは消えずに残り、また増やすと戻ります。」), 進めた日's
// words with nothing moved on yet (「この12週は、まだマスを進めていません。…」), よく進める曜日・時間帯 altogether, and the words
// under マスの期限 with none left to give one, 週のノルマ with none chosen, お金, 取り組んだ時間, 記録とつなぐ with none joined, 絵文字, 色, 始める日 with none ahead, 分類 and もし〜なら, and
// 「› で8つに分けられます。…」 under the chart. None of them for a goal with nothing done, one moved on, one achieved, one given up before. この目標を削除 right under 分割の回数,
// as far apart as the others; 分割 − keeps the deep cells, ＋ brings them back. 進めた日's plots kept, a day pressed says what
// it holds, and its words once there is something. One given up before stays so under 達成's やめた, its 再開する kept.
// 320 wide and dark: no sideways scroll; no errors; the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-25";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const G1 = { id: "g1", title: "例の目標A", criterion: "例の基準 10回", deadline: "2027-03-31", depth: 3, done: false, createdAt: T("2026-12-01", 9),
  mandala: [{ t: "例の要素", c: [{ t: "例のマス", c: [{ t: "例の深いマス" }] }, { t: "例のマス2" }] }, { t: "例の要素2" }] };
const G2 = { id: "g2", title: "例の目標B", criterion: "例の基準 5回", deadline: "2027-02-28", depth: 2, done: false, createdAt: T("2026-11-01", 9),
  mandala: [{ t: "例の要素", c: [{ t: "例のマス1", d: true, at: T("2026-12-14", 20) }, { t: "例のマス2", d: true, at: T("2026-12-15", 20) }, { t: "例のマス3", d: true, at: T("2026-12-21", 21) },
    { t: "例のマス4", d: true, at: T("2026-12-22", 20) }, { t: "例のマス5" }] }] };
const G3 = { id: "g3", title: "例の目標C", criterion: "例の基準 1回", deadline: "2026-11-30", depth: 2, done: true, doneAt: T("2026-11-28", 18), createdAt: T("2026-10-01", 9),
  mandala: [{ t: "例の要素", d: true, at: T("2026-11-28", 18) }] };
const G4 = { id: "g4", title: "例の目標D", criterion: "例の基準 3回", deadline: "2027-01-31", depth: 2, done: false, quit: { at: T("2026-12-10", 21), why: "例の理由" }, pausedAt: T("2026-12-10", 21), createdAt: T("2026-10-01", 9),
  mandala: [{ t: "例の要素" }] };
const GONE = /この目標をやめる|やめる理由|減らしても|また増やすと戻ります|まだマスを進めていません|その日が色づきます|よく進める|（3回から）|期限のないまだのマス|何マス達成するかを決めると|目標のために使ったお金|集中タイマーを始めたり|貯金などの記録とつなぐと|もう一度押すとはずせます|この色になります|まだ始めない目標は|分類ごとに絞り込めます|どうするかを先に決めておくと|› で8つに分けられます。長押し|×で閉じる、など/;
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const goal = (p, id) => p.evaluate(({ P, id }) => JSON.parse(localStorage.getItem(P + "goals") || "[]").find((g) => g.id === id), { P, id });
const look = (p) => p.evaluate((src) => {
  const d = document.getElementById("daySheet"), shown = (n) => !!n && n.getClientRects().length > 0;
  const heads = [...document.querySelectorAll("#mRoot h3.group-head")].filter(shown).map((h) => h.textContent.trim());
  const split = d.querySelector(".card.m-split"); let n = split?.nextElementSibling; while (n && !shown(n)) n = n.nextElementSibling;
  // the room over a heading, from what shows before it
  const over = (t) => { const h = [...document.querySelectorAll("#mRoot h3.group-head")].find((x) => shown(x) && x.textContent.trim() === t); if (!h) return null;
    let q = h.previousElementSibling || h.parentElement.previousElementSibling; while (q && !shown(q)) q = q.previousElementSibling;
    return { from: q.id || q.className, px: Math.round(h.getBoundingClientRect().top - q.getBoundingClientRect().bottom) }; };
  const words = (id) => { const x = document.getElementById(id); return shown(x) ? x.textContent : null; };
  const read = document.querySelector("#mMoves .mv-read"), box = document.getElementById("mMoves").getBoundingClientRect(), xs = document.querySelector("#mMoves .mv-xs").getBoundingClientRect();
  return { open: d.open, said: d.textContent.match(new RegExp(src))?.[0] ?? null, left: ["mQuitCard", "mQuitWhy", "mWhen"].filter((id) => document.getElementById(id)), heads,
    after: n?.querySelector(":scope > button")?.id ?? null, gap: n ? Math.round(n.getBoundingClientRect().top - split.getBoundingClientRect().bottom) : null, split: document.getElementById("mSplitValue").textContent,
    room: ["お金", "週のノルマ", "マスの期限", "要素のロードマップ", "進めた日", "記録とつなぐ", "数値の記録", "絵文字", "色", "始める日", "やらないこと"].map(over), link: words("mLinkFoot"), start: words("mStartFoot"), hint: words("mHint"), under: (() => { const g = document.getElementById("mGrid"); let q = g.nextElementSibling || g.parentElement.nextElementSibling; while (q && !shown(q)) q = q.nextElementSibling; return { id: q.id, px: Math.round(q.getBoundingClientRect().top - g.getBoundingClientRect().bottom) }; })(), quota: words("mQuotaFoot"), spread: words("mSpreadFoot"), off: document.querySelector("#mSpread button")?.disabled,
    read: shown(read) ? read.textContent : null, foot: Math.round(box.bottom - xs.bottom), days: document.querySelectorAll("#mMoves .mv-grass .mv-d").length, bars: document.querySelectorAll("#mMoves .mv-bar").length,
    aria: document.querySelector("#mMoves .mv-grass").getAttribute("aria-label"), quitInfo: shown(document.getElementById("mQuitInfo")) ? document.getElementById("mQuitInfo").innerText.replace(/\s+/g, " ") : null,
    side: Math.max(document.documentElement.scrollWidth - innerWidth, d.scrollWidth - d.clientWidth) };
}, GONE.source);
const open = async (p, name) => { await p.locator(".goal-open", { hasText: name }).first().click(); await wait(p, 900); };
const close = async (p) => { await p.click("#sheetDone"); await wait(p, 700); };
(async () => {
  const b = await chromium.launch();
  for (const [i, o] of [{}, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }].entries()) {
    const w = i ? "320, dark " : "";
    const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
    p.real = [];
    await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
    await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
    await seed(p, { goals: [G1, G2, G3, G4] }, "goal"); await wait(p, 800);

    // 1. nothing done yet: none of them
    await open(p, "例の目標A");
    let s = await look(p);
    ok(s.open && !s.said && !s.left.length && !s.heads.includes("よく進める曜日・時間帯"), `${w}1. nothing done yet: none of them`, s);
    ok(s.heads.includes("チャートの記録") && s.heads[s.heads.indexOf("チャートの記録") + 1] === "進めた日" && s.heads.includes("これまでの歩み") && s.heads.includes("分割の回数"), `${w}1. チャートの記録, then 進めた日; the others kept`, s.heads);
    ok(s.after === "mDelete" && s.gap >= 14 && s.gap <= 36, `${w}1. この目標を削除 right under 分割の回数, apart as cards are`, { after: s.after, gap: s.gap });
    ok(s.read === null && s.days === 84 && s.bars === 8 && s.foot >= 12 && s.foot <= 24 && s.aria === "この12週に進めた日" && s.side <= 0, `${w}1. 進めた日: its plots, nothing under them, no empty room; no sideways scroll`, s);
    ok(s.room[0]?.from === "mTimeGoal" && s.room[1]?.from === "mMoney" && s.room[2]?.from === "mQuotaRec" && s.room[5]?.from === "mEmo" && s.room[6]?.from === "mLink" && /goal-palette/.test(s.room[7]?.from) && s.room[8]?.from === "mNextFoot" && s.room[9]?.from === "mTag" && s.room[10]?.from === "mIfs" && s.room[4]?.from === "mSnaps" && [0, 1, 5, 6, 7, 8, 9, 10].every((k) => s.room[k].px === s.room[4].px), `${w}1. nothing under もし〜なら, 分類, 始める日 (none), 色, 絵文字, 記録とつなぐ (none), 取り組んだ時間, お金 nor 週のノルマ (none chosen): the headings as far down as the others`, s.room);
    ok(s.quota === null && /^きょうから目標の期限（.*）まで、だいたい \d+日に1マスずつ/.test(s.spread || "") && s.off === false, `${w}1. マスの期限, with cells left: its words kept`, { quota: s.quota, spread: s.spread });
    // under the chart: nothing said, まとめて書く next; in the list and at the last level, its words
    ok(s.hint === null && s.under.id === "mBulkRow" && s.under.px >= 2 && s.under.px <= 20, `${w}1. under the chart: まとめて書く next, no words between`, { hint: s.hint, under: s.under });
    await p.locator('#mView [data-view="list"]').click(); await wait(p, 400);
    let h = (await look(p)).hint;
    ok(h === "名前を押すと、そのマスを8マスで開きます。", `${w}1. リスト: its words kept`, h);
    await p.locator('#mView [data-view="cells"]').click(); await wait(p, 400);
    ok((await look(p)).hint === null, `${w}1. 8マス again: none`);
    // › still opens a cell's eight; held, its menu
    await p.locator('.m-cell[data-k="0"] [data-role="open"]').click(); await wait(p, 500);
    ok(await p.evaluate(() => document.getElementById("mTrail").textContent.length > 0 && !!document.querySelector('.m-cell[data-k="1"]').textContent.includes("例のマス2")), `${w}1. › opens the cell's eight as before`);
    await p.click("#sheetDone"); await wait(p, 700); await open(p, "例の目標A");
    // a 週のノルマ chosen: its words
    await p.selectOption("#mQuota", "3"); await wait(p, 400);
    s = await look(p);
    ok(/曜日から1週間で 3 マス。今週は 0 マス達成しています。/.test(s.quota || "") && (await goal(p, "g1")).quota === 3, `${w}1. 週のノルマ chosen: what it comes to`, s.quota);
    // 始める日 put in: its words, then gone with the day taken off
    await p.fill("#mStartDay", "2027-01-04"); await p.locator("#mStartDay").dispatchEvent("change"); await wait(p, 400);
    s = await look(p);
    ok(/^あと 10 日で始まります。/.test(s.start || "") && (await goal(p, "g1")).startOn === "2027-01-04", `${w}1. 始める日 put in: its words kept`, s.start);
    await p.fill("#mStartDay", ""); await p.locator("#mStartDay").dispatchEvent("change"); await wait(p, 400);
    s = await look(p);
    ok(s.start === null && !s.said && !(await goal(p, "g1")).startOn, `${w}1. the day taken off: nothing under it`, { start: s.start, said: s.said });
    // 記録とつなぐ, joined to 勉強: its words, then gone with つながない
    await p.selectOption("#mLinkKind", "study"); await wait(p, 400);
    s = await look(p);
    ok(s.link === "目標の数を入れると、記録から進み具合が出ます。", `${w}1. 記録とつなぐ, joined: its words kept`, s.link);
    await p.selectOption("#mLinkKind", { index: 0 }); await wait(p, 400);
    s = await look(p);
    ok(s.link === null && !s.said, `${w}1. つながない again: nothing under it`, { link: s.link, said: s.said });
    // a day pressed says what it holds
    await p.locator("#mMoves .mv-grass .mv-d.today").click(); await wait(p, 200);
    s = await look(p);
    ok(/^12月25日（金）：進めていません$/.test(s.read || ""), `${w}1. a day pressed: what it holds`, s.read);

    // 2. 分割: − keeps the deep cells, ＋ brings them back
    const was = J((await goal(p, "g1")).mandala);
    await p.click("#mSplitMinus"); await wait(p, 400);
    let g = await goal(p, "g1"), v = (await look(p)).split;
    ok(g.depth === 2 && J(g.mandala) === was && v !== s.split, `${w}2. 分割 −: the deep cells kept`, { depth: g.depth, v, was: s.split });
    await p.click("#mSplitPlus"); await wait(p, 400);
    g = await goal(p, "g1");
    ok(g.depth === 3 && J(g.mandala) === was && (await look(p)).split === s.split, `${w}2. ＋: back as it was`, g);
    await close(p);

    // 3. moved on four times: none of them; 進めた日's words kept
    await open(p, "例の目標B");
    s = await look(p);
    ok(!s.said && !s.left.length && s.after === "mDelete", `${w}3. moved on: none of them`, s);
    ok(/^この12週で 4 日、のべ 4 マス進めました。/.test(s.read || "") && s.aria === s.read && s.side <= 0, `${w}3. 進めた日's words kept`, s);
    // マスの期限: put in, none left to give one: the button off, nothing said under it
    await p.locator("#mSpread button").first().click(); await wait(p, 300);
    await p.locator("#mSpread button", { hasText: "この案で割り振る" }).click(); await wait(p, 600);
    s = await look(p);
    ok(!!(await goal(p, "g2")).mandala[0].c[4].due && s.off === true && s.spread === null && !s.said && s.room[3].from === "mSpread" && s.room[3].px === s.room[4].px, `${w}3. マスの期限, none left: nothing under it`, { spread: s.spread, off: s.off, said: s.said, room: s.room });
    await close(p);

    // 4. under 達成: one achieved, and the one given up before, its 再開する kept
    await p.click('#goalFilters [data-filter="done"]'); await wait(p, 400);
    await open(p, "例の目標C");
    s = await look(p);
    ok(!s.said && !s.left.length, `${w}4. achieved: none of them`, s);
    await close(p);
    const heads = await p.evaluate(() => [...document.querySelectorAll("#goalList .goal-head span:first-child")].map((x) => x.textContent));
    ok(J(heads) === J(["達成", "やめた"]), `${w}4. the one given up before: under やめた`, heads);
    await open(p, "例の目標D");
    s = await look(p);
    ok(!s.said && !s.left.length && /にやめた目標です。.*例の理由.*再開する/.test(s.quitInfo || "") && s.after === "mShelf", `${w}4. its sheet says so, with 再開する; none of them`, s);
    await p.locator("#mQuitInfo button", { hasText: "再開する" }).click(); await wait(p, 500);
    g = await goal(p, "g4");
    ok(!g.quit && !g.pausedAt && (await look(p)).quitInfo === null, `${w}4. 再開する: under way again`, g);
    ok(!(await look(p)).said, `${w}4. and still no この目標をやめる`);
    await close(p);
    ok(!p.errs.length && !p.real.length, `${w}no page errors; the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
