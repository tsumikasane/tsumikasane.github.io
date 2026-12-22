// つみあげる：完了 with none of today's there yet (the user's call, 2026-12-09: 「つみあげるページの「きょう完了したタイルは、まだ
// ありません。タイルを開いたり、記録を入れたりすると、ここに移ります。」の文言を削除して」, the words alone): nothing there, no
// card, the tiles' grid hidden so no room is left for it (nothing under the page's head; with no records at all, the same:
// 同期する・読み込む on つみかさね's page since 2026-12-09; ほかのページ under the head as far as under the tiles in まだ); the words nowhere. Kept, as before:
// まだ's tiles; a tile opened, in 完了 (the grid back). まだ with every tile done: nothing too, its words, 「きょうのタイルは、
// すべて完了しました。」, taken out at the user's call, 2026-12-18 (homenoallhid); 完了 every tile, as before. Every
// tile hidden: nothing in either part, its words, 「タイルをすべて隠しています。…」, taken out at the user's call, 2026-12-15
// (homenoallhid). Dark and 320 wide: the same,
// nothing out sideways. No errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-09", Y = "2026-12-08", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = "きょう完了したタイルは|タイルを開いたり、記録を入れたりすると|ここに移ります";
const ALLDONE = "きょうのタイルは、すべて完了しました。", ALLHID = "タイルをすべて隠しています";
const saidHid = (p) => p.evaluate((w) => document.body.innerText.includes(w), ALLHID);
// yesterday's 日記 and a ToDo due today: nothing of today's put in yet
const data = (extra = {}) => ({
  journal: [{ id: Y, date: Y, text: "きのうの日記", createdAt: T(Y, "21:00") }],
  todos: [{ id: "t1", text: "レポートを出す", done: false, due: DAY, createdAt: T(Y, "09:00") }],
  ...extra,
});
async function device(b, d = data(), o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, d, "home"); await wait(p, 1000);
  return p;
}
const part = async (p, w) => { await p.click(`#homeParts button[data-part="${w}"]`); await wait(p, 400); };
// the page as it shows: the part chosen, its tiles, the grid, the card in it, the words anywhere, what shows on the page in
// order, the room under the last of it, ほかのページ's distance from what is above it, anything out sideways
const look = (p) => p.evaluate((gone) => {
  const g = document.getElementById("homeTiles"), sec = document.getElementById("sec-home");
  const vis = [...sec.children].filter((x) => x.offsetParent !== null && x.getBoundingClientRect().height > 0);
  const name = (x) => x.id || x.className.split(" ")[0];
  const dock = document.getElementById("h2Dock"), dk = dock && vis.includes(dock) ? dock : null, prev = dk ? vis[vis.indexOf(dk) - 1] : null;
  return {
    part: document.querySelector('#homeParts [aria-pressed="true"]')?.dataset.part || null,
    tiles: [...g.querySelectorAll(":scope > .tile")].map((t) => t.dataset.tile),
    hidden: g.hidden, shows: g.offsetParent !== null, kids: g.children.length,
    card: g.querySelector(".tiles-none")?.textContent ?? null,
    words: new RegExp(gone).test(document.body.innerText), said: document.body.innerText.includes("きょうのタイルは、すべて完了しました。"),
    seen: vis.map(name),
    room: vis.length ? Math.round(sec.getBoundingClientRect().bottom - vis[vis.length - 1].getBoundingClientRect().bottom) : null,
    dockGap: dk && prev ? Math.round(dk.getBoundingClientRect().top - prev.getBoundingClientRect().bottom) : null,
    side: document.documentElement.scrollWidth - innerWidth,
  };
}, GONE);
// 完了 with none: nothing in it, no card, the grid hidden, the words nowhere, no room under what is last, nothing out sideways
const bare = (s, seen) => !!s && s.part === "done" && !s.tiles.length && s.hidden && !s.shows && s.kids === 0 && s.card === null && !s.words
  && J(s.seen) === J(seen) && s.room === 0 && s.side <= 0;
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
(async () => {
  const b = await chromium.launch();

  // ---- 1. 393 light, records but none of today's: まだ every tile; 完了 nothing at all, nothing under the page's head
  let p = await device(b);
  const todo = await look(p);
  ok(todo.part === "todo" && todo.tiles.length > 5 && todo.tiles.includes("todo") && todo.tiles.includes("journal") && todo.shows && !todo.hidden && todo.card === null && !todo.words,
    "1. まだ: every tile, as before", todo);
  await part(p, "done");
  const s1 = await look(p);
  ok(bare(s1, ["sec-head"]), "1. 完了 with none yet: no tile, no card (no 「きょう完了したタイルは、…」), the grid hidden, nothing under the page's head", s1);

  // ---- 2. a tile opened (日記's head, to 日記, and back; 目標's till it went to つみかさね's page, 2026-12-22, きょうのタイムライン's
  // till 2026-12-09): in 完了, the grid back, no card; not in まだ
  await part(p, "todo");
  await p.click('#homeTiles > .tile[data-tile="journal"] .tile-head'); await wait(p, 700);
  const cal = await p.evaluate(() => document.documentElement.dataset.tab);
  await p.click('.menu button[data-tab="home"]'); await wait(p, 2600);
  const t2 = await look(p);
  await part(p, "done");
  const d2 = await look(p);
  ok(cal === "journal" && !t2.tiles.includes("journal") && t2.tiles.length === todo.tiles.length - 1 && J(d2.tiles) === '["journal"]' && d2.shows && !d2.hidden && d2.card === null && !d2.words && d2.side <= 0,
    "2. a tile opened: in 完了, the grid back, no card (as before)", { cal, todo: t2.tiles, done: d2 });
  await part(p, "todo");
  clean(p, "1–2");
  await p.close();

  // ---- 3. no records at all: 完了 with nothing under the page's head (同期する・読み込む on つみかさね's page since the
  // user's call, 2026-12-09, tsumimoved)
  p = await device(b, {});
  await part(p, "done");
  const s3 = await look(p);
  ok(bare(s3, ["sec-head"]), "3. no records: 完了 with nothing under the page's head (同期する・読み込む on つみかさね's page)", s3);
  clean(p, "3");
  await p.close();

  // ---- 4. tiles hidden (日記, 勉強): ほかのページ under the head in 完了, as far as under the tiles in まだ
  p = await device(b, data({ settings: [{ id: "home", hidden: ["journal", "study"], updatedAt: T(DAY, "08:00") }] }));
  const t4 = await look(p);
  await part(p, "done");
  const s4 = await look(p);
  ok(t4.dockGap !== null && t4.dockGap > 0 && bare(s4, ["sec-head", "h2Dock"]) && s4.dockGap === t4.dockGap,
    "4. tiles hidden: 完了 with ほかのページ right under the head, as far as under the tiles in まだ", { todo: t4.dockGap, done: s4 });
  clean(p, "4");
  await p.close();

  // ---- 5. every tile done (opened here or on another device; ダイエット, which goes by its three all done, hidden): まだ says so
  // in its card, as before; 完了 every tile
  p = await device(b);
  const every = todo.tiles.filter((k) => k !== "diet");
  await p.evaluate(({ P, every, DAY }) => {
    const l = JSON.parse(localStorage.getItem(P + "settings") || "[]").filter((x) => x.id !== "home" && x.id !== "homeDone");
    l.push({ id: "home", hidden: ["diet"], updatedAt: Date.now() }, { id: "homeDone", day: DAY, keys: every, updatedAt: Date.now() });
    localStorage.setItem(P + "settings", JSON.stringify(l));
  }, { P, every, DAY });
  await p.reload(); await wait(p, 1000);
  const t5 = await look(p);
  await part(p, "done");
  const d5 = await look(p);
  ok(!t5.tiles.length && t5.card === null && t5.hidden && !t5.shows && t5.kids === 0 && !t5.said && t5.room === 0 && d5.tiles.length === every.length && d5.card === null && d5.shows,
    "5. every tile done: まだ nothing (no 「きょうのタイルは、すべて完了しました。」, the grid hidden, no room), 完了 every tile (as before)", { todo: t5, done: d5.tiles.length });

  // ---- 6. every tile hidden: nothing in either part (its words taken out, 2026-12-15)
  await p.evaluate(({ P, all }) => {
    const l = JSON.parse(localStorage.getItem(P + "settings") || "[]").filter((x) => x.id !== "home" && x.id !== "homeDone");
    l.push({ id: "home", hidden: all, updatedAt: Date.now() });
    localStorage.setItem(P + "settings", JSON.stringify(l));
  }, { P, all: todo.tiles });
  await p.reload(); await wait(p, 1000);
  const t6 = await look(p), t6w = await saidHid(p);
  await part(p, "done");
  const d6 = await look(p), d6w = await saidHid(p);
  ok(d6.part === "done" && t6.part === "todo" && [d6, t6].every((s) => !s.tiles.length && s.card === null && s.hidden && !s.shows && s.kids === 0 && !s.words) && !t6w && !d6w,
    "6. every tile hidden: nothing in either part, 「タイルをすべて隠しています。…」 nowhere (taken out, 2026-12-15)", { done: d6, todo: t6, t6w, d6w });
  clean(p, "5–6");
  await p.close();

  // ---- 7. dark: 完了 with none, the same
  p = await device(b, data(), { colorScheme: "dark" });
  await part(p, "done");
  const s7 = await look(p);
  ok(bare(s7, ["sec-head"]), "7. dark: 完了 with none, nothing there", s7);
  clean(p, "7");
  await p.close();

  // ---- 8. 320 wide: the same, nothing out sideways
  p = await device(b, data(), { viewport: { width: 320, height: 700 } });
  await part(p, "done");
  const s8 = await look(p);
  ok(bare(s8, ["sec-head"]), "8. 320 wide: 完了 with none, nothing there, nothing out sideways", s8);
  clean(p, "8");
  await p.close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
