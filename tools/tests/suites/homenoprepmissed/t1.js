// つみあげる's きょうの準備 (the morning's) and きのうの書き忘れ (the user's call, 2026-12-15: 「6に関して、6：「きょうの準備」
// （朝）、「きのうの書き忘れ」だけ削除して」), taken out with all they showed (きのうの書き忘れ's 「きょうは出さない」 with it).
// In the morning (07:30), a shift today and 日記 written on each of the six days before yesterday but not yesterday, on a
// device that had the two first in its saved order, one folded and one in 完了, its morning's hours set: no tile of either
// in まだ or 完了, none of their words, the other tiles one after another with no gap; the gear's list of tiles without them,
// タイルの出し方 済んだタイル・夜のタイル alone; タイルの見本's シンプル: ToDo alone (あしたの準備, always shown, aside); in the
// evening (20:30) あしたの準備 as before, the two hidden: no icon for them under the tiles; the records and the saved settings
// (the morning's hours, 「きょうは出さない」's day) kept as they were; 320 wide and dark: no sideways scroll; no errors; the
// real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { part, allTiles } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-15", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const ymd = (n) => { const d = new Date(Date.parse(`${DAY}T12:00:00+09:00`) + n * 864e5); return d.toISOString().slice(0, 10); };
const JOURNAL = [-2, -3, -4, -5, -6, -7].map((n) => ({ id: ymd(n), date: ymd(n), text: "例の日記", createdAt: T(ymd(n), "22:00") }));
const RECS = {
  journal: JOURNAL,
  shifts: [{ id: "s1", date: DAY, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T(ymd(-3), "12:00") }],
  todos: [{ id: "t1", text: "例のレポート", done: false, due: DAY, createdAt: T(ymd(-1), "09:00") }],
};
const JOBS = { id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 25 }], updatedAt: T(ymd(-3), "12:00") };
const HOME = { id: "home", order: ["prep", "missed", "todo", "journal", "study"], fold: ["prep"], amFrom: "06:00", amTo: "09:00", missedOff: "2026-12-01", updatedAt: T(ymd(-1), "21:00") };
const DONE = { id: "homeDone", day: DAY, keys: ["missed"], updatedAt: T(DAY, "07:00") };
const GONE = /きょうの準備|きのうの書き忘れ|書き忘れ|きょうは出さない|12月14日（月）の分|傘を持っていこう/;
const ALWAYS = ["tomorrow"];
const lsOf = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = (p, id) => p.evaluate(({ P, id }) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null, { P, id });
// the tiles showing: each one's key, its height, and the space over it from the one before (or the grid's top)
const look = (p) => p.evaluate(() => {
  const g = document.getElementById("homeTiles"), kids = [...g.children];
  return { keys: kids.map((t) => t.dataset.tile || null), empty: kids.filter((t) => !t.dataset.tile || !t.getBoundingClientRect().height).length,
    words: g.innerText, rows: [...new Set(kids.map((t) => Math.round(t.getBoundingClientRect().top)))].sort((a, b) => a - b),
    gap: parseFloat(getComputedStyle(g).rowGap) || 0, bottoms: kids.map((t) => Math.round(t.getBoundingClientRect().bottom)) };
});
// each row of tiles starts right under the one before (the grid's gap alone between them)
const tight = (s) => s.rows.every((top, i) => i === 0 || s.bottoms.some((b) => Math.abs(top - b - s.gap) <= 2));
async function device(b, hm, home = HOME, width = 393) {
  const p = await phone(b, at(hm, DAY), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { ...RECS, settings: [JOBS, home, DONE] }, "home"); await wait(p, 1200);
  return p;
}
const shut = async (p) => { await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await wait(p, 700); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b, "07:30");

  // 1. the morning: no きょうの準備 or きのうの書き忘れ in まだ or 完了, none of their words; the others there, one after another
  const all = await allTiles(p);
  ok(!all.includes("prep") && !all.includes("missed") && ["todo", "journal"].every((k) => all.includes(k)), "1. no きょうの準備 or きのうの書き忘れ in まだ or 完了 (a shift today, 日記 missing yesterday alone); ToDo, 日記 there", all);
  for (const w of ["todo", "done"]) {
    await part(p, w);
    const s = await look(p);
    ok(!GONE.test(s.words) && !s.empty && !s.keys.includes("prep") && !s.keys.includes("missed"), `1. ${w === "todo" ? "まだ" : "完了"}: none of their words (their names, 書き忘れ, きょうは出さない, yesterday's 「…の分」), no empty place`, { keys: s.keys, words: s.words.slice(0, 200) });
    ok(tight(s), `1. ${w === "todo" ? "まだ" : "完了"}: the tiles one after another, no gap`, s);
  }
  await part(p, "todo");
  const first = (await look(p)).keys[0];
  ok(!!first && first !== "prep" && first !== "missed", "1. the first tile: neither of them (first in the saved order before)", first);

  // 2. the records and the saved settings kept as they were (the morning's hours and 「きょうは出さない」's day among them)
  const kept = { journal: (await lsOf(p, "journal")).length, shifts: (await lsOf(p, "shifts")).length, todos: (await lsOf(p, "todos")).length };
  ok(J(kept) === J({ journal: 6, shifts: 1, todos: 1 }), "2. the records kept", kept);
  const home = await setting(p, "home");
  ok(!!home && J(home.order) === J(HOME.order) && J(home.fold) === J(HOME.fold) && home.amFrom === "06:00" && home.amTo === "09:00" && home.missedOff === "2026-12-01",
    "2. the saved settings kept as they were (their keys passed over; amFrom・amTo・missedOff unread, kept)", home);

  // 3. the gear: the list of tiles without them; タイルの出し方 済んだタイル・夜のタイル alone (no きょうの準備's hours)
  await p.click("#homeSettings"); await wait(p, 700);
  const g = await p.evaluate(() => {
    const form = document.querySelector("#h2Set form"), sh = document.getElementById("tilesGroup")?.closest(".sheet, dialog, section") || document.body;
    return { list: document.getElementById("tileList")?.innerText ?? "", rows: form ? [...form.querySelectorAll(".flabel")].map((x) => x.textContent.trim()).filter(Boolean) : null,
      inputs: [...document.querySelectorAll("#h2Set input")].map((x) => x.id), said: document.body.innerText };
  });
  ok(!!g.list && !/きょうの準備|きのうの書き忘れ/.test(g.list) && g.list.includes("ToDo") && g.list.includes("あしたの準備"), "3. the gear's list of tiles: no きょうの準備, no きのうの書き忘れ; あしたの準備 there", g.list.slice(0, 240));
  ok(J(g.rows) === J(["済んだタイル", "夜のタイル"]) && J(g.inputs) === J(["h2PmFrom"]), "3. タイルの出し方: 済んだタイル・夜のタイル alone (no きょうの準備's 〜から〜まで)", g);
  ok(!/きょうの準備|書き忘れ|きょうは出さない/.test(g.said), "3. none of their words anywhere in the sheet");

  // 4. タイルの見本's シンプル: ToDo alone (あしたの準備, always shown, aside)
  await p.click('#h5Set [data-set="simple"]'); await wait(p, 500);
  await shut(p);
  const simple = (await allTiles(p)).filter((k) => !ALWAYS.includes(k));
  ok(J(simple) === J(["todo"]), "4. シンプル: ToDo alone, neither of them", simple);
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();

  // 5. the evening (20:30), the two hidden: あしたの準備 as before; no icon for them under the tiles
  const q = await device(b, "20:30", { ...HOME, hidden: ["prep", "missed"] });
  const eve = await allTiles(q);
  const tm = await q.evaluate(() => document.querySelector('#homeTiles > .tile[data-tile="tomorrow"]')?.innerText.replace(/\s+/g, " ") || null);
  ok(eve.includes("tomorrow") && !eve.includes("prep") && !eve.includes("missed") && !!tm && tm.includes("あしたの準備"), "5. 20:30: あしたの準備 as before; neither of them", { eve, tm });
  const dock = await q.evaluate(() => { const d = document.getElementById("h2Dock"); return d ? { hidden: d.hidden, keys: [...d.querySelectorAll("[data-dock]")].map((x) => x.dataset.dock), words: d.innerText } : null; });
  ok(!dock || ((dock.hidden || !dock.keys.length) && !/きょうの準備|書き忘れ/.test(dock.words)), "5. hidden as they were: no icon for them under the tiles", dock);
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await q.close();

  // 6. 320 wide, dark: none of them, no sideways scroll
  const r = await device(b, "07:30", HOME, 320);
  await r.emulateMedia({ colorScheme: "dark" }); await wait(r, 300);
  const s6 = await look(r);
  ok(!GONE.test(s6.words) && !s6.keys.includes("prep") && !s6.keys.includes("missed") && tight(s6), "6. 320 dark: neither of them, the tiles with no gap", s6.keys);
  ok(await r.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "6. 320 dark: no sideways scroll");
  ok(!r.errs.length && !r.real.length, "6. no page errors, the real notification server never asked", { errs: r.errs, real: r.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
