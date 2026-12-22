// 下に引っぱって更新: a newer version of the app out (its page at the server changed since): the app loaded again by a pull,
// once, at the same page with the same day, month and part, and 「更新しました」 said there; the next pull stays. Not on a page
// the app doesn't open at (those under つみかさね), nor with something typed and not kept yet, nor for an older one, none told
// or a server that fails. 天気's page, a sheet: pulled in it, its mark inside it under its head; not by its head (that puts
// it away), not scrolled down, not another part of it. The mark in dark colours, on a narrow screen, still with less
// motion; a weather server that doesn't answer: let go of after 15 seconds
const { URL0, launch, DAY, add, device, drag, mark, tabNow, over, toast, goPage, reporter } = require("./lib");
const { goDay, dayOn } = require("../rtdaywheel/pick");
const { pickMoneyMonth, shownMoneyMonth } = require("../r17/moneymonth");
const R = reporter(), ok = R.ok;
const wait = (p, ms) => p.waitForTimeout(ms);
const AT = { x: 200, y: 260 }, LATER = "Sun, 02 Jan 2028 00:00:00 GMT", LATER2 = "Mon, 03 Jan 2028 00:00:00 GMT";
const press = (p, sel) => p.evaluate((sel) => document.querySelector(sel).click(), sel).then(() => wait(p, 600));
const top = (p) => p.evaluate(() => scrollTo(0, 0)).then(() => wait(p, 150));
// a device whose server tells when the page last changed: p.head = [status, last-modified]
async function phoneWith(b, hash, o) {
  const p = await device(b, hash, o);
  p.tell = [200, null]; p.asked = 0; p.loads = 0;
  p.on("load", () => { p.loads++; });
  const path = new URL(URL0).pathname;
  await p.context().route((u) => u.href.startsWith(URL0) && u.pathname === path, (r) => {
    if (r.request().method() !== "HEAD") return r.fallback();
    p.asked++;
    return r.fulfill({ status: p.tell[0], headers: p.tell[1] ? { "last-modified": p.tell[1] } : {}, body: "" });
  });
  return p;
}
// pulled; when the app is loaded again, the page waited for and what it says there
async function pull(p, load = true) {
  const n = p.loads, m = await drag(p, AT, 0, 130);
  if (!load) { const said = await over(p); await wait(p, 400); return { ready: m?.ready, loads: p.loads - n, said }; }
  for (let t = 0; t < 8000 && p.loads === n; t += 100) await wait(p, 100);
  await wait(p, 900);
  return { ready: m?.ready, loads: p.loads - n, said: await toast(p) };
}
const clean = (p, name) => ok(!p.errs.length && !p.real.length, `${name}: no errors; no real server asked`, { errs: p.errs, real: p.real });
const on = (p, bar) => p.evaluate((bar) => [...document.querySelectorAll(`#${bar} button`)].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent.trim()).join(), bar);
const month = (p) => p.evaluate(() => document.getElementById("calMonthName")?.textContent.trim());

// [the page, its address, its data-tab, what is changed on it, what is read of it before and after]
const PAGES = [
  ["つみあげる", "home", "home", (p) => press(p, '#homeParts button[data-part="done"]'), (p) => on(p, "homeParts")],
  ["カレンダー", "calendar", "calendar", (p) => press(p, "#calNext"), month],
  ["ToDo", "todo", "todo", (p) => press(p, '#todoParts button[data-part="done"]'), async (p) => (await on(p, "todoParts")) + (await p.evaluate(() => document.getElementById("sec-todo").innerText.includes("例のToDo9")))],
  ["目標", "goal", "goal", (p) => press(p, '#goalFilters button[data-filter="done"]'), async (p) => (await on(p, "goalFilters")) + (await p.evaluate(() => document.getElementById("sec-goal").innerText.includes("例の目標Z")))],
  ["つみかさね", "tsumi", "tsumi", async () => {}, async () => ""],
  ["日記", "journal", "journal", (p) => goDay(p, add(-1), "#sec-journal"), async (p) => (await dayOn(p, "#sec-journal")) + (await p.inputValue("#journalText"))],
  ["食事", "meal", "diet", (p) => goDay(p, add(-2), "#sec-diet"), async (p) => (await dayOn(p, "#sec-diet")) + (await p.evaluate(() => document.getElementById("mealList").innerText.includes("うどん")))],
  ["勉強", "study", "study", (p) => goDay(p, add(-2), "#sec-study"), (p) => dayOn(p, "#sec-study")],
  ["家計簿のまとめ", "money", "money", async (p) => { await press(p, '#moneyParts button[data-part="stats"]'); await pickMoneyMonth(p, "2026-10"); }, async (p) => (await on(p, "moneyParts")) + (await shownMoneyMonth(p))],
  ["ランレベル", "runlevel", "runlevel", async () => {}, async () => ""],
  ["カウントダウン", "countdown", "countdown", async () => {}, async () => ""],
];
async function newer(b, [name, hash, key, change, read]) {
  const p = await phoneWith(b, hash);
  const first = await read(p);
  await change(p); await top(p); await wait(p, 200);
  const was = await read(p);
  p.tell = [200, LATER];
  const x = await pull(p), now = await read(p), t = await tabNow(p);
  ok(x.ready && x.loads === 1 && x.said === "更新しました" && t === key && now === was && (hash === "tsumi" || !/^(home|calendar|todo|goal|journal|meal|study|money)$/.test(hash) || was !== first), `${name}: a newer version: loaded again once, the page as it was, 「更新しました」`, { x, t, first, was, now });
  if (hash === "home" || hash === "todo") {
    await top(p); const y = await pull(p, false);
    ok(y.ready && y.loads === 0 && y.said === "更新しました", `${name}: pulled once more: not loaded again for the same one`, y);
    p.tell = [200, LATER2];
    const z = await pull(p); ok(z.loads === 1, `${name}: one newer still: loaded again`, z);
  }
  clean(p, name); await p.context().close();
}

async function kept(b) {
  // the pages under つみかさね: brought up to date where they are
  let p = await phoneWith(b, "tsumi"); p.tell = [200, LATER];
  for (const [name, key] of [["同期", "sync"], ["最近削除した項目", "trash"], ["1日の記録", "recday"]]) {
    await p.evaluate(() => document.querySelector('[data-tab="tsumi"]').click()); await wait(p, 700);
    await goPage(p, key);
    const x = await pull(p, false);
    ok(x.ready && x.loads === 0 && x.said === "更新しました" && (await tabNow(p)) === key, `${name}: a newer version: not loaded again there`, { x, t: await tabNow(p) });
  }
  clean(p, "under つみかさね"); await p.context().close();
  // something typed and not kept yet; then sent off, or cleared: loaded
  p = await phoneWith(b, "money"); p.tell = [200, LATER];
  await p.click("#exMemo"); await p.keyboard.type("例のメモC"); await p.evaluate(() => document.activeElement.blur()); await top(p); await wait(p, 200);
  let x = await pull(p, false);
  ok(x.ready && x.loads === 0 && x.said === "更新しました" && (await p.inputValue("#exMemo")) === "例のメモC", "家計簿: a newer version, something typed: not loaded again, the words there", { x, memo: await p.inputValue("#exMemo") });
  await p.evaluate(() => { const f = document.getElementById("exMemo"); f.focus(); f.select(); }); await p.keyboard.press("Delete"); await p.evaluate(() => document.activeElement.blur()); await top(p); await wait(p, 200);
  x = await pull(p); ok(x.loads === 1, "家計簿: cleared again: loaded", x);
  clean(p, "家計簿"); await p.context().close();
  // nothing newer: an older one, one that doesn't say when, a server that fails
  p = await phoneWith(b, "todo");
  for (const [name, tell] of [["an older one", [200, "Thu, 01 Jan 2026 00:00:00 GMT"]], ["one that doesn't say when", [200, null]], ["a server that fails", [503, LATER]]]) {
    p.tell = tell; const n = p.asked; x = await pull(p, false);
    ok(x.ready && x.loads === 0 && x.said === "更新しました" && p.asked === n + 1, `ToDo: ${name}: not loaded again`, { x, asked: p.asked - n });
  }
  clean(p, "ToDo"); await p.context().close();
}

async function weather(b) {
  const p = await phoneWith(b, "tsumi");
  await p.click('.tile[data-tile="weather"]'); await wait(p, 1200);
  const sheet = () => p.evaluate(() => { const s = document.getElementById("daySheet"), h = document.getElementById("sheetHead").getBoundingClientRect(); return { open: s.open, title: document.getElementById("sheetTitle").textContent.trim(), y: Math.round(s.scrollTop), head: Math.round(h.bottom), x: Math.round(h.x + 40), mid: Math.round((h.top + h.bottom) / 2) }; });
  const s0 = await sheet();
  p.tell = [200, LATER];
  let wx = p.wx, n = await p.evaluate(() => window.__pulls), m = await drag(p, { x: 200, y: s0.head + 160 }, 0, 130);
  await wait(p, 250); const turning = await mark(p), said = await over(p);
  ok(s0.open && s0.title === "天気" && m.ready && m.in === "DIALOG" && turning.busy && turning.turn !== "none" && turning.y > s0.head - 4 && turning.y < s0.head + 60, "天気: pulled in its page: the mark in it, under its head", { s0, m, turning });
  ok(p.wx === wx + 1 && (await p.evaluate(() => window.__pulls)) > n && said === "更新しました" && (await sheet()).open && p.loads === 0, "天気: the weather asked for, synced, 「更新しました」, its page still open", { wx: [wx, p.wx], said, s: await sheet(), loads: p.loads });
  p.wxMode = "down"; await wait(p, 300);
  m = await drag(p, { x: 200, y: s0.head + 160 }, 0, 130); const bad = await over(p);
  ok(m.ready && bad === "天気を取得できませんでした", "天気: not to be had: said so", { m, bad });
  p.wxMode = "ok"; await wait(p, 6500);
  // scrolled down in it: it scrolls back
  await p.evaluate(() => { document.getElementById("daySheet").scrollTop = 500; }); await wait(p, 200);
  wx = p.wx; m = await drag(p, { x: 200, y: s0.head + 160 }, 0, 130); await wait(p, 900);
  const s1 = await sheet();
  ok((!m || m.op === 0) && p.wx === wx && s1.open && s1.y > 100 && s1.y < 500, "天気: scrolled down: it scrolls, no pull", { m, s1, wx: [wx, p.wx] });
  // by its head: it goes away, as before
  await p.evaluate(() => { document.getElementById("daySheet").scrollTop = 0; }); await wait(p, 200);
  m = await drag(p, { x: s0.x, y: s0.mid }, 0, 320, { steps: 12 }); await wait(p, 1200);
  const s2 = await sheet(), end = await mark(p);
  ok(!s2.open && p.wx === wx && (!end || end.op === 0), "天気: pulled by its head: put away, not refreshed", { m, s2, end, wx: [wx, p.wx] });
  // and the page under it pulled as before, its mark back on the page
  await top(p); m = await drag(p, AT, 0, 130); const back = await mark(p);
  ok(m.ready && m.in === "BODY" && !!back, "天気 put away: つみかさね pulled, the mark on the page again", { m, back });
  await wait(p, 3000);
  clean(p, "天気"); await p.context().close();
}

async function looks(b) {
  const seen = {};
  for (const [name, o] of [["light", {}], ["dark", { colorScheme: "dark" }], ["narrow", { viewport: { width: 320, height: 640 } }], ["less motion", { reducedMotion: "reduce" }]]) {
    const p = await device(b, "journal", o), w = o.viewport?.width || 393;
    const m = await drag(p, { x: w / 2, y: 240 }, 0, 130); await wait(p, 250);
    const t = await mark(p), side = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), hidden = await p.evaluate(() => document.getElementById("ptr").getAttribute("aria-hidden"));
    seen[name] = m;
    ok(m.ready && Math.abs(m.x - w / 2) <= 1 && m.y > 20 && m.y < 90 && t.busy && (name === "less motion" ? t.turn === "none" : t.turn !== "none") && side <= 0 && hidden === "true", `${name}: the mark in the middle at the top${name === "less motion" ? ", still" : ""}, no sideways scroll`, { m, t, side, hidden });
    ok((await over(p)) === "更新しました", `${name}: 「更新しました」`);
    clean(p, name); await p.context().close();
  }
  ok(seen.light.bg !== seen.dark.bg && seen.light.color !== seen.dark.color, "dark: its own colours", { light: seen.light, dark: seen.dark });
}

async function slow(b) {
  const p = await device(b, "tsumi");
  p.wxMode = "slow";
  const t0 = Date.now(), m = await drag(p, AT, 0, 130);
  await wait(p, 5000); const mid = await mark(p);
  // pulled again meanwhile: nothing more is asked for
  const wx = p.wx; await drag(p, AT, 0, 130); await wait(p, 300); const again = p.wx;
  const said = await over(p, 20000), took = Date.now() - t0;
  ok(m.ready && mid.busy && again === wx && took > 13000 && took < 19000 && said === "天気を取得できませんでした", "a weather server that doesn't answer: the mark turns 15 seconds at most", { m, mid, wx, again, took, said });
  clean(p, "slow"); await p.context().close();
}

(async () => {
  const b = await launch();
  const all = { slow, weather, looks, kept }, only = process.env.ONLY; // (one of them alone: ONLY=weather)
  const q = only ? [() => all[only](b)] : [...Object.values(all).map((f) => () => f(b)), ...PAGES.map((x) => () => newer(b, x))];
  await Promise.all([1, 2, 3].map(async () => { while (q.length) await q.shift()(); }));
  await b.close();
  console.log(R.fails ? `FAIL ${R.fails}` : "ALL OK"); process.exit(R.fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.stack); process.exit(1); });
