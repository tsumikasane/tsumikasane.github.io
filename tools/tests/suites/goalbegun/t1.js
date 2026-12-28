// 目標 (the user's call, 2026-12-26: 「目標ページの目標を始めた日を設定できる機能」): 始めた日, over 期限 in 目標を追加 and in a goal's
// 目標の内容 (g.startOn, a day come already; 始める日 keeps the days to come). Its time is reckoned from it: 時間の経過, the pace,
// 期限の見通し, 推移, 進めた日, かかった日数. 目標を追加 takes a day to come
// too (2026-12-28). None set: as before. (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-26", SHOTS = process.env.SHOTS;
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const MANDALA = () => [{ t: "例の要素", c: [{ t: "例のマス1", d: true, at: T("2026-12-20", 20) }, { t: "例のマス2" }, { t: "例のマス3" }, { t: "例のマス4" }] }];
// made on 12/16, 100 days to its 期限, 10 of them gone
const A = { id: "a", title: "例の目標A", criterion: "例の基準 10回", deadline: "2027-03-26", depth: 2, done: false, createdAt: T("2026-12-16", 9), mandala: MANDALA() };
const B = { id: "b", title: "例の目標B", criterion: "例の基準 5回", deadline: "2027-03-26", depth: 2, done: false, createdAt: T("2026-12-16", 9), startOn: "2027-01-05", mandala: MANDALA() };
const C = { id: "c", title: "例の目標C", criterion: "例の基準 1回", deadline: "2026-12-20", depth: 2, done: true, doneByHand: true, doneAt: T("2026-12-20", 18), createdAt: T("2026-12-11", 9), mandala: MANDALA() };
const L1 = { id: "l1", title: "例の目標D", criterion: "例の基準 100時間", deadline: "2027-03-26", depth: 2, done: false, createdAt: T("2026-12-16", 9), link: { kind: "study", target: 100, since: "2026-12-16" }, mandala: MANDALA() };
const L2 = { ...L1, id: "l2", title: "例の目標E", link: { kind: "study", target: 100, since: "2026-12-01" } };
const wait = (p, ms) => p.waitForTimeout(ms);
const goalsOf = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "goals") || "[]"), P);
const goal = async (p, id) => (await goalsOf(p)).find((g) => g.id === id);
const open = async (p, name) => { await p.locator(".goal-open", { hasText: name }).first().click(); await wait(p, 800); };
const close = async (p) => { await p.click("#sheetDone"); await wait(p, 700); };
const put = async (p, sel, v) => { await p.fill(sel, v); await p.locator(sel).dispatchEvent("change"); await p.locator(sel).evaluate((x) => x.blur()); await wait(p, 450); };
// a goal's block and its line in 期限の見通し
const row = (p, name) => p.evaluate((name) => {
  const b = [...document.querySelectorAll(".goal-open")].find((x) => x.textContent.includes(name)), l = [...document.querySelectorAll("#goalLine .gl-row")].find((x) => x.textContent.includes(name));
  const root = b?.closest("li") || b;
  return { el: root?.querySelector(".goal-elapsed")?.textContent ?? null, pace: root?.querySelector(".goal-pace")?.textContent ?? null, line: l?.getAttribute("aria-label") ?? null };
}, name);
const look = (p) => p.evaluate(() => {
  const d = document.getElementById("daySheet"), shown = (n) => !!n && n.getClientRects().length > 0, f = document.getElementById("mBegun"), txt = (q) => { const x = document.querySelector(q); return shown(x) ? x.textContent.replace(/\s+/g, " ").trim() : null; };
  const labels = [...document.querySelectorAll("#mEdit > .flabel")].filter(shown).map((x) => x.textContent);
  const dl = document.getElementById("mDeadline").getBoundingClientRect(), bg = f && shown(f) ? f.getBoundingClientRect() : null;
  return { labels, day: bg ? f.value : null, max: f?.max, same: bg ? [Math.round(bg.left - dl.left), Math.round(bg.right - dl.right), Math.round(bg.height - dl.height)] : null, start: shown(document.getElementById("mStart")) ? document.getElementById("mStartDay").value : null,
    pace: txt("#mProgress .m-pace"), pre: document.querySelectorAll("#mMoves .mv-d.pre").length, trend: document.querySelector("#mTrend svg")?.getAttribute("aria-label") ?? null, xs: [...document.querySelectorAll("#mTrend .m-trend-x span")].map((x) => x.textContent),
    pts: (document.querySelector("#mTrend .tr-line")?.getAttribute("points") || "").split(" ").filter(Boolean).map((x) => x.split(",").map(Number)), rec: txt("#mRecord .m-record-stats > div"), since: document.getElementById("mLinkSince").value,
    said: [...document.querySelectorAll(".toast, #status, #sheetStatus")].filter((x) => x.classList.contains("show")).map((x) => x.textContent).join("|"),
    side: Math.max(document.documentElement.scrollWidth - innerWidth, d.scrollWidth - d.clientWidth) };
});
(async () => {
  const b = await chromium.launch();
  for (const [i, o] of [{}, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }].entries()) {
    const w = i ? "320, dark " : "", p = await phone(b, at("18:00", today), { deviceScaleFactor: SHOTS ? 2 : 1, ...o });
    p.setDefaultTimeout(8000);
    p.real = [];
    await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
    await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
    const shot = async (n) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${i ? "320" : "393"}.png` }); };
    await seed(p, { goals: [A, B, C, L1, L2] }, "goal"); await wait(p, 600);

    // 1. none set: as before
    let r = await row(p, "例の目標A");
    ok(r.el === "時間10%" && /12月16日から/.test(r.line || "") || /12\/16から/.test(r.line || "") && r.el === "時間10%", `${w}1. none set: 時間 10% of its days, its line from the day it was made`, r);
    await open(p, "例の目標A");
    let s = await look(p);
    ok(JSON.stringify(s.labels) === JSON.stringify(["達成基準", "始めた日", "期限", "メモ"]) && s.day === "2026-12-16" && s.max === today, `${w}1. 始めた日 over 期限, the day it was made in it`, s);
    ok(s.same && s.same.every((x) => Math.abs(x) <= 1) && s.side <= 0, `${w}1. as wide and high as 期限; no sideways scroll`, { same: s.same, side: s.side });
    const pre = s.pre;

    // 2. an earlier day: kept, and everything reckoned from it (190 days, 100 gone)
    await put(p, "#mBegun", "2026-09-17");
    s = await look(p);
    ok((await goal(p, "a")).startOn === "2026-09-17" && s.day === "2026-09-17" && /始めた日を 9月17日（木）にしました/.test(s.said), `${w}2. an earlier day: kept, and said`, { s, g: await goal(p, "a") });
    ok(s.pre < pre && s.pre === 0, `${w}2. 進めた日: no day of the 12 weeks before it began`, { was: pre, now: s.pre });
    ok(/9\/17から|9月17日から/.test(s.trend || "") && s.pts[0]?.[1] > s.pts[s.pts.length - 1]?.[1], `${w}2. 推移 begins that day`, { trend: s.trend, xs: s.xs });
    ok(/少し遅れ気味|遅れています/.test(s.pace || "") && /53日分|52日分/.test(s.pace || ""), `${w}2. the pace, from that day`, s.pace);
    ok(s.start === "" && s.side <= 0, `${w}2. 始める日 stays empty (it has begun)`, { start: s.start, side: s.side });
    await p.locator("#mBegun").scrollIntoViewIfNeeded(); await wait(p, 200); await shot("sheet");
    await close(p);
    r = await row(p, "例の目標A");
    ok(r.el === "時間53%" && /9\/17から|9月17日から/.test(r.line || ""), `${w}2. its block: 時間 53%; its line from that day`, r);
    await p.reload(); await wait(p, 900);
    ok((await row(p, "例の目標A")).el === "時間53%", `${w}2. opened again: kept`);

    // 3. a day to come doesn't go in; emptied, the day it was made again
    await open(p, "例の目標A");
    await put(p, "#mBegun", "2026-12-27");
    s = await look(p);
    ok(s.day === "2026-09-17" && (await goal(p, "a")).startOn === "2026-09-17", `${w}3. a day to come: back to the one there was`, s.day);
    await put(p, "#mBegun", "2023-01-10");
    s = await look(p);
    ok(s.pts.length > 2 && s.pts.every(([x, y]) => x >= 34 && x <= 310.1 && y >= 0 && y <= 150) && new Set(s.pts.map(([x]) => x)).size === s.pts.length && s.side <= 0, `${w}3. years before: 推移 stays in its frame, up to today`, { n: s.pts.length, end: s.pts.slice(-3), xs: s.xs });
    ok(/始めた日を 2023年1月10日/.test(s.said), `${w}3. the year said, when another`, s.said);
    await put(p, "#mBegun", "");
    s = await look(p);
    ok(s.day === "2026-12-16" && !("startOn" in (await goal(p, "a"))) && s.pre === pre && /目標を作った日に戻しました/.test(s.said), `${w}3. emptied: the day it was made again`, { s, g: await goal(p, "a") });
    await close(p);
    ok((await row(p, "例の目標A")).el === "時間10%", `${w}3. and 時間 10% again`);

    // 4. one not begun yet: 始める日 alone; a day gone put in there is its 始めた日
    await open(p, "例の目標B");
    s = await look(p);
    ok(s.day === null && !s.labels.includes("始めた日") && s.start === "2027-01-05", `${w}4. 始める日 ahead: no 始めた日`, s);
    await put(p, "#mStartDay", "2026-12-24");
    s = await look(p);
    ok(s.day === "2026-12-24" && s.start === "" && (await goal(p, "b")).startOn === "2026-12-24", `${w}4. a day gone in it: begun, 始めた日 shows it`, s);
    await put(p, "#mStartDay", "2027-01-08");
    s = await look(p);
    ok(s.day === null && s.start === "2027-01-08", `${w}4. and a day to come: not begun again`, s);
    await close(p);

    // 5. its records' 数え始め goes with it when it was the day it began, and not when it was another
    await open(p, "例の目標D"); await put(p, "#mBegun", "2026-11-16");
    s = await look(p);
    ok(s.since === "2026-11-16" && (await goal(p, "l1")).link.since === "2026-11-16" && (await goal(p, "l1")).link.target === 100, `${w}5. 数え始め, the same day before: goes with it`, s.since);
    await close(p); await open(p, "例の目標E"); await put(p, "#mBegun", "2026-11-16");
    ok((await goal(p, "l2")).link.since === "2026-12-01" && (await goal(p, "l2")).startOn === "2026-11-16", `${w}5. 数え始め, another day chosen: left`, await goal(p, "l2"));
    await close(p);

    // 6. one achieved: かかった日数 from it; not after the day it was achieved
    await p.click('#goalFilters [data-filter="done"]'); await wait(p, 400);
    await open(p, "例の目標C");
    s = await look(p);
    ok(s.day === "2026-12-11" && s.max === "2026-12-20" && /10日/.test(s.rec || ""), `${w}6. achieved: 10日 from the day it was made`, s);
    await put(p, "#mBegun", "2026-12-22");
    ok((await look(p)).day === "2026-12-11" && !(await goal(p, "c")).startOn, `${w}6. a day after it was achieved: not taken`);
    await put(p, "#mBegun", "2026-11-21");
    s = await look(p);
    ok(/30日/.test(s.rec || "") && /11\/21/.test(s.rec || ""), `${w}6. かかった日数: 30日 from 11/21`, s.rec);
    await close(p);
    const st = await p.evaluate(() => document.getElementById("goalStats").textContent.replace(/\s+/g, " "));
    ok(/30\s*日/.test(st), `${w}6. 達成's figures the same`, st);
    await p.click('#goalFilters [data-filter="active"]').catch(() => p.evaluate(() => document.querySelector("#goalFilters button").click())); await wait(p, 400);

    // 7. 目標を追加: today in it; left so, nothing kept
    const add = async (name, day) => {
      await p.click("#goalAdd"); await wait(p, 700);
      const f = await p.evaluate(() => ({ v: document.getElementById("goalBegun").value, max: document.getElementById("goalBegun").max, labels: [...document.querySelectorAll("#goalForm > .flabel")].map((x) => x.textContent), side: document.getElementById("daySheet").scrollWidth - document.getElementById("daySheet").clientWidth }));
      await p.fill("#goalTitle", name); await p.fill("#goalCriterion", "例の基準 3回"); await p.fill("#goalDeadline", "2027-03-26");
      if (day) await put(p, "#goalBegun", day);
      f.now = await p.inputValue("#goalBegun");
      if (day) await shot("new");
      await p.click("#goalSave"); await wait(p, 900);
      return f;
    };
    let f = await add("例の新しい目標1");
    ok(f.v === today && f.max === "" && JSON.stringify(f.labels) === JSON.stringify(["達成基準", "始めた日", "期限", "分割"]) && f.side <= 0, `${w}7. 目標を追加: 始めた日 over 期限, today in it`, f);
    let g = (await goalsOf(p)).find((x) => x.title === "例の新しい目標1");
    ok(g && !("startOn" in g) && g.depth === 2, `${w}7. left at today: nothing kept`, g);
    await close(p);
    f = await add("例の新しい目標2", "2026-11-26");
    g = (await goalsOf(p)).find((x) => x.title === "例の新しい目標2");
    ok(f.v === today && g?.startOn === "2026-11-26", `${w}7. an earlier day: kept with the goal`, { f, g });
    ok((await look(p)).day === "2026-11-26", `${w}7. and in its sheet`);
    await close(p);
    f = await add("例の新しい目標3", "2027-01-10");
    g = (await goalsOf(p)).find((x) => x.title === "例の新しい目標3");
    // (a day to come too, up to 期限: the user's call, 2026-12-28 「すべての記録機能に、任意の未来の日付を設定して」)
    ok(f.now === "2027-01-10" && g?.startOn === "2027-01-10", `${w}7. a day to come: kept as 始める日`, { f, g });
    await close(p);

    ok(!p.errs.length && !p.real.length, `${w}no page errors; the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
