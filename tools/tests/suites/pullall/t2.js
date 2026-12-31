// 下に引っぱって更新: what must not set it off. A finger that goes up, sideways, not far enough, or back up before it lets
// go; a page not at its top; a sheet or a menu open over the page; a field being typed in; two fingers, a page pinched
// larger; and a finger moving something of its own: a ToDo, a goal or a plan in 週 lifted by a hold, つみかさね's stairs
// held, a wheel. Nothing shown (but the mark as far as a finger draws it, gone as it lets go), nothing synced nor asked
// for, nothing said; the thing meant done as before. And a pull that starts on a tile opens neither it nor its menu
const { launch, DAY, T, add, DATA, device, touch, drag, mark, toast, tabNow, over, goPage, reporter } = require("./lib");
const R = reporter(), ok = R.ok;
const wait = (p, ms) => p.waitForTimeout(ms);
const mid = (p, sel) => p.locator(sel).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; });
const top = (p) => p.evaluate(() => Math.round(scrollY));
const dialogs = (p) => p.evaluate(() => [...document.querySelectorAll("dialog[open]")].map((d) => d.id));
// act: the finger's way, the mark at its end returned (null: none ever made). own: records changed by it, so synced by itself
async function quiet(p, name, act, { own = false, seen = false, more } = {}) {
  const n = () => p.evaluate(() => window.__pulls), was = await n(), wx = p.wx;
  const m = await act();
  await wait(p, 900);
  const now = await n(), end = await mark(p), said = await toast(p), x = more ? await more() : true;
  ok((seen ? !!m && m.op > 0 && !m.ready && !m.busy : !m || m.op === 0) && (!end || (end.op === 0 && !end.busy)) && (own || now === was) && p.wx === wx && !/更新/.test(said) && x === true, name, { m, end, pulls: [was, now], wx: [wx, p.wx], said, x });
}
const clean = (p, name) => ok(!p.errs.length && !p.real.length, `${name}: no errors; no real server asked`, { errs: p.errs, real: p.real });

async function home(b) {
  const p = await device(b, "home"), at = { x: 200, y: 260 };
  await quiet(p, "つみあげる: not far enough: the mark part of the way, gone as it lets go", () => drag(p, at, 0, 60), { seen: true });
  await quiet(p, "つみあげる: far enough, then back up before letting go", async () => {
    const far = await drag(p, at, 0, 140, { up: false });
    for (let k = 1; k <= 7; k++) { await touch(p, "touchMove", [{ x: 200, y: 400 - k * 15 }]); await wait(p, 16); }
    const m = await mark(p); await touch(p, "touchEnd", []);
    return far.ready && !m.ready && !m.busy ? { op: 0 } : { op: 1, far, m }; // (the mark back part of the way, or gone as the page goes along)
  });
  await quiet(p, "つみあげる: up", () => drag(p, { x: 200, y: 600 }, 0, -160));
  await p.evaluate(() => scrollTo(0, 240)); await wait(p, 200);
  await quiet(p, "つみあげる: down from further down the page: it scrolls back up", () => drag(p, at, 0, 130), { more: async () => { const y = await top(p); return (y > 60 && y < 200) || { y }; } });
  await p.evaluate(() => scrollTo(0, 0)); await wait(p, 200);
  await quiet(p, "つみあげる: two fingers", async () => {
    await touch(p, "touchStart", [{ x: 120, y: 260 }, { x: 260, y: 260 }]);
    for (let k = 1; k <= 8; k++) { await touch(p, "touchMove", [{ x: 120, y: 260 + k * 16 }, { x: 260, y: 260 + k * 16 }]); await wait(p, 16); }
    const m = await mark(p); await touch(p, "touchEnd", []); return m;
  });
  await quiet(p, "つみあげる: a second finger put down on the way", async () => {
    await drag(p, at, 0, 60, { up: false });
    await touch(p, "touchStart", [{ x: 200, y: 320 }, { x: 300, y: 400 }]);
    for (let k = 1; k <= 6; k++) { await touch(p, "touchMove", [{ x: 200, y: 320 + k * 16 }, { x: 300, y: 400 + k * 16 }]); await wait(p, 16); }
    const m = await mark(p); await touch(p, "touchEnd", []); return m;
  });
  const on = await p.evaluate(() => { // (a tile on the first screen, away from anything in it with a press of its own)
    for (const t of document.querySelectorAll("#homeTiles > .tile")) {
      const r = t.getBoundingClientRect();
      for (let y = r.y + 14; y < Math.min(r.bottom - 6, 560); y += 8) for (const x of [r.x + 24, r.x + r.width / 2]) { const e = document.elementFromPoint(x, y); if (e?.closest(".tile") === t && !e.closest("input, textarea, select, a[href]")) return { x: Math.round(x), y: Math.round(y) }; }
    }
    return null;
  });
  ok(!!on && (await top(p)) === 0, "つみあげる: a tile on the first screen", on);
  await quiet(p, "つみあげる: a tile held: its menu, the page behind it not pulled", () => drag(p, on, 0, 130, { hold: 650 }), { more: async () => { const d = await dialogs(p); return d.length === 1 || { d }; } });
  await p.keyboard.press("Escape"); await wait(p, 400);
  ok(!(await dialogs(p)).length, "つみあげる: the menu closed", await dialogs(p));
  // from a tile, at once: refreshed, neither its page nor its menu opened
  const m = await drag(p, on, 0, 130), said = await over(p);
  ok(m.ready && said === "更新しました" && (await tabNow(p)) === "home" && !(await dialogs(p)).length, "つみあげる: pulled from on a tile: refreshed, the tile not opened", { m, said, tab: await tabNow(p), d: await dialogs(p) });
  // the page pinched larger (the finger moves about in it)
  await wait(p, 6500); // (the words of the one before gone)
  await p.cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 1.6 }); await wait(p, 300);
  const scale = await p.evaluate(() => visualViewport.scale);
  await quiet(p, "つみあげる: the page pinched larger", () => drag(p, at, 0, 130), { more: async () => scale > 1.5 || { scale } });
  clean(p, "つみあげる"); await p.context().close();
}

async function calendar(b) {
  const p = await device(b, "calendar", { data: { ...DATA, events: [{ id: "eB", title: "例の予定A", date: DAY, time: "09:00", endTime: "11:00", createdAt: T(add(-5), "11:00") }] } });
  const month = () => p.evaluate(() => document.getElementById("calTitle")?.textContent.trim() || document.querySelector("#sec-calendar h3, #calMonthBtn")?.textContent.trim());
  const m0 = await month();
  await quiet(p, "カレンダー: a month sideways: the next one, no pull", () => drag(p, { x: 320, y: 330 }, -190, 12), { more: async () => { const m1 = await month(); return m1 !== m0 || { m0, m1 }; } });
  await quiet(p, "カレンダー: and back", () => drag(p, { x: 80, y: 330 }, 190, 12), { more: async () => { const m1 = await month(); return m1 === m0 || { m0, m1 }; } });
  // a day's sheet over the month: pulled in it, and on the page behind
  await p.click('#calGrid .cal-day[aria-label^="11月16日"]'); await wait(p, 700);
  const open = await dialogs(p);
  await quiet(p, "カレンダー: a day's sheet open: pulled in it", () => drag(p, { x: 200, y: 640 }, 0, 130), { more: async () => (open.includes("daySheet") && (await dialogs(p)).includes("daySheet")) || { open, now: await dialogs(p) } });
  for (let i = 0; i < 3 && (await dialogs(p)).length; i++) { await p.keyboard.press("Escape"); await wait(p, 600); }
  // 週: a plan held is lifted and goes with the finger; a finger that moves at once pulls the page from on it
  await p.click('#calViews button[data-view="week"]'); await wait(p, 700);
  await p.evaluate(() => scrollTo(0, 0)); await wait(p, 200);
  const sel = '#tgBody .tg-ev[data-ev^="eB"]', time = () => p.evaluate((P) => { const e = JSON.parse(localStorage.getItem(P + "events"))[0]; return `${e.time}-${e.endTime}`; }, "tsumikasane:");
  const c = await mid(p, sel), y0 = await top(p), t0 = await time();
  await quiet(p, "カレンダー（週）: a plan lifted by a hold and moved: no pull", () => drag(p, c, 0, 90, { hold: 650, steps: 10 }), { own: true, more: async () => (c.y > 60 && c.y < 700 && y0 === 0 && (await time()) !== t0) || { c, y0, t0, now: await time() } });
  await wait(p, 600);
  const c2 = await mid(p, sel), t1 = await time();
  const m = await drag(p, c2, 0, 130), said = await over(p);
  ok(m.ready && /更新しました/.test(said) && (await time()) === t1 && !(await dialogs(p)).length, "カレンダー（週）: pulled from on a plan at once: refreshed, the plan as it was", { m, said, t1, now: await time(), d: await dialogs(p) });
  clean(p, "カレンダー"); await p.context().close();
}

async function lists(b) {
  // ToDo: a row lifted by a hold and moved
  let p = await device(b, "todo");
  const order = () => p.evaluate(() => [...document.querySelectorAll("#todoList [data-check]")].map((c) => c.dataset.check).join(" "));
  const row = (id) => p.locator(`#todoList [data-check="${id}"]`).evaluate((c) => { const r = c.closest("li").getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; });
  const o0 = await order(), p0 = await p.evaluate(() => window.__pulls);
  await quiet(p, "ToDo: a row lifted by a hold and moved: no pull, the rows in their new order", async () => drag(p, await row("t3"), 0, 90, { hold: 650, steps: 10 }), { own: true, more: async () => { const o1 = await order(); return ((await top(p)) === 0 && o1 !== o0) || { o0, o1 }; } });
  // (the row moved is synced by itself a second and a half later: that is waited for, not to be counted in what follows, 2026-12-31)
  await p.waitForFunction((n) => window.__pulls > n, p0, { timeout: 6000 }).catch(() => {});
  await p.click("#todoMore"); await wait(p, 500);
  await quiet(p, "ToDo: a menu open: no pull", () => drag(p, { x: 200, y: 300 }, 0, 130), { more: async () => (await dialogs(p)).length === 1 || { d: await dialogs(p) } });
  await p.keyboard.press("Escape"); await wait(p, 400);
  await p.click("#todoSettings"); await wait(p, 700);
  await quiet(p, "ToDo: its settings open: no pull in them", () => drag(p, { x: 200, y: 420 }, 0, 130), { more: async () => (await dialogs(p)).includes("daySheet") || { d: await dialogs(p) } });
  for (let i = 0; i < 3 && (await dialogs(p)).length; i++) { await p.keyboard.press("Escape"); await wait(p, 600); }
  // the search field being typed in
  await p.tap("#todoSearch"); await wait(p, 300);
  await quiet(p, "ToDo: a field in focus: no pull", () => drag(p, { x: 200, y: 330 }, 0, 130), { more: async () => (await p.evaluate(() => document.activeElement.id)) === "todoSearch" || "focus lost" });
  clean(p, "ToDo"); await p.context().close();
  // 目標: a goal lifted by a hold
  p = await device(b, "goal", { viewport: { width: 393, height: 1200 }, data: { ...DATA, goals: [1, 2, 3, 4].map((i) => ({ id: "g" + i, title: "例の目標" + i, criterion: "例の目標" + i, deadline: "2027-03-31", depth: 1, done: false, createdAt: T("2026-10-01", "09:0" + i) })) } });
  await p.evaluate(() => scrollTo(0, 0));
  const goalsOf = () => p.evaluate(() => [...document.querySelectorAll("#goalList .goal-open[data-goal]")].map((c) => c.dataset.goal).join(" "));
  const g0 = await goalsOf(), first = await mid(p, "#goalList .goal-open[data-goal]");
  if (first.y < 1080) await quiet(p, "目標: a goal lifted by a hold and moved: no pull", () => drag(p, first, 150, 90, { hold: 650, steps: 10 }), { own: true, more: async () => { const g1 = await goalsOf(); return g1 !== g0 || { g0, g1 }; } });
  else ok(false, "目標: the first goal on the first screen", first);
  clean(p, "目標"); await p.context().close();
}

async function others(b) {
  // つみかさね: the stairs held and moved about; moved at once, the page pulled from on them
  let p = await device(b, "tsumi", { data: { ...DATA, todos: Array.from({ length: 420 }, (_, i) => ({ id: "d" + i, text: "例のToDo" + i, done: true, doneAt: T(add(-1 - (i % 60)), "12:00") + i * 1000, createdAt: T(add(-70), "09:00") })) } });
  await p.evaluate(() => scrollTo(0, 0)); await wait(p, 300);
  const st = await p.evaluate(() => { const r = document.getElementById("tsumiCanvas").getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; });
  let held = false;
  await quiet(p, "つみかさね: the stairs held and moved about: no pull", async () => {
    await touch(p, "touchStart", [st]); await wait(p, 550);
    held = await p.evaluate(() => document.getElementById("tsumiCanvas").classList.contains("grab"));
    for (let k = 1; k <= 8; k++) { await touch(p, "touchMove", [{ x: st.x, y: st.y + k * 16 }]); await wait(p, 16); }
    const m = await mark(p); await touch(p, "touchEnd", []); return m;
  }, { more: async () => held || "not held" });
  const m = await drag(p, st, 0, 130), said = await over(p);
  ok(m.ready && said === "更新しました", "つみかさね: pulled from on the stairs at once: refreshed", { st, m, said });
  clean(p, "つみかさね"); await p.context().close();
  // 勉強: 科目's wheel turned; the page pulled from beside it
  p = await device(b, "study", { data: { ...DATA, subjects: ["英語", "数学", "国語", "理科", "社会", "音楽"].map((name, i) => ({ id: "s" + (i + 1), name, color: "blue", createdAt: i + 1 })) } });
  await p.evaluate(() => document.getElementById("stSubjectPill").click()); await wait(p, 600);
  await p.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); }); await wait(p, 200);
  const col = () => p.evaluate(() => { const c = document.querySelector("#stSubjectPick .wheel-col"), r = c.getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), at: Math.round(c.scrollTop) }; });
  const w = await col();
  await quiet(p, "勉強: 科目's wheel, already at its first: no pull", () => drag(p, { x: w.x, y: w.y - 40 }, 0, 130), { more: async () => (w.y < 760 && (await top(p)) === 0) || { w } });
  await drag(p, { x: w.x, y: w.y + 30 }, 0, -90); await wait(p, 700);
  const w1 = await col();
  await quiet(p, "勉強: 科目's wheel turned back down: it turns, no pull", () => drag(p, { x: w.x, y: w.y - 40 }, 0, 100), { own: true, more: async () => { const w2 = await col(); return (w1.at > w.at && w2.at < w1.at) || { w, w1, w2 }; } });
  clean(p, "勉強"); await p.context().close();
  // 日記: being written
  p = await device(b, "journal");
  await p.tap("#journalText"); await p.keyboard.type("例のことば"); await wait(p, 200);
  await quiet(p, "日記: being written: no pull", () => drag(p, { x: 200, y: 200 }, 0, 130), { own: true, more: async () => (await p.evaluate(() => document.activeElement.id === "journalText" && document.activeElement.value)) === "例のことば" || "not being written" });
  clean(p, "日記"); await p.context().close();
}

(async () => {
  const b = await launch();
  await Promise.all([home(b), calendar(b).then(() => lists(b)), others(b)]);
  await b.close();
  console.log(R.fails ? `FAIL ${R.fails}` : "ALL OK"); process.exit(R.fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.stack); process.exit(1); });
