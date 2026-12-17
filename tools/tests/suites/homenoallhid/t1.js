// つみあげる：every tile hidden (the user's call, 2026-12-15, the pending proposals' 2: 「やって」, the words alone): its words,
// 「タイルをすべて隠しています。右上の歯車から、出すタイルを選べます。」, nowhere; in まだ and in 完了 no tile, no card, the tiles'
// grid hidden so no room is left for it (ほかのページ right under the page's head, as far as under the tiles when some show).
// Kept, as before: the gear's list of tiles, a tile checked there back on つみあげる; the hidden setting as it was. まだ with every
// tile done: nothing either, its words, 「きょうのタイルは、すべて完了しました。」, taken out at the user's call, 2026-12-18 (the
// pending proposals' 1: 「1、2をお願い」). Dark and 320 wide: the same, nothing out sideways. No errors; the real
// notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-15", Y = "2026-12-14", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = "タイルをすべて隠しています|出すタイルを選べます", ALLDONE = "きょうのタイルは、すべて完了しました。";
const data = (extra = {}) => ({
  journal: [{ id: Y, date: Y, text: "例のメモ", createdAt: T(Y, "21:00") }],
  todos: [{ id: "t1", text: "例のレポート", done: false, due: DAY, createdAt: T(Y, "09:00") }],
  ...extra,
});
const pages = [];
async function device(b, d = data(), o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, d, "home"); await wait(p, 1000);
  pages.push(p);
  return p;
}
const part = async (p, w) => { await p.click(`#homeParts button[data-part="${w}"]`); await wait(p, 400); };
// the page as it shows: the part chosen, its tiles, the grid, the card in it, the words anywhere, what shows in order,
// ほかのページ's distance from what is above it, anything out sideways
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
    words: new RegExp(gone).test(document.body.innerText),
    seen: vis.map(name),
    dockGap: dk && prev ? Math.round(dk.getBoundingClientRect().top - prev.getBoundingClientRect().bottom) : null,
    side: document.documentElement.scrollWidth - innerWidth,
  };
}, GONE);
// nothing: no tile, no card, the grid hidden, the words nowhere, ほかのページ right under the head, nothing out sideways
const bare = (s, w) => !!s && s.part === w && !s.tiles.length && s.hidden && !s.shows && s.kids === 0 && s.card === null && !s.words
  && J(s.seen) === J(["sec-head", "h2Dock"]) && s.side <= 0;
const setHome = (p, v) => p.evaluate(({ P, v }) => {
  const l = JSON.parse(localStorage.getItem(P + "settings") || "[]").filter((x) => x.id !== "home" && x.id !== "homeDone");
  l.push(...v.map((x) => ({ ...x, updatedAt: Date.now() })));
  localStorage.setItem(P + "settings", JSON.stringify(l));
}, { P, v });
const homeSet = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "home") || {}, P);
const gear = async (p) => { await p.click("#homeSettings"); await wait(p, 700); await p.locator("#tileList").scrollIntoViewIfNeeded(); await wait(p, 300); };
const shut = async (p) => { await p.locator("#sheetDone").click(); await wait(p, 600); };

(async () => {
  const b = await chromium.launch();

  // ---- 1. two tiles hidden: ほかのページ's distance under まだ's tiles (to measure against)
  let p = await device(b);
  const every = (await look(p)).tiles;
  await setHome(p, [{ id: "home", hidden: ["journal", "study"] }]);
  await p.reload(); await wait(p, 1000);
  const ref = await look(p);
  ok(every.length > 5 && ref.tiles.length > 3 && ref.dockGap > 0 && !ref.words, "1. some tiles hidden: まだ's tiles, ほかのページ under them", { every, ref });

  // ---- 2. every tile hidden, まだ: nothing, ほかのページ right under the head, as far as under the tiles
  const all = [...every];
  await setHome(p, [{ id: "home", hidden: all }]);
  await p.reload(); await wait(p, 1000);
  const t2 = await look(p);
  ok(bare(t2, "todo") && t2.dockGap === ref.dockGap, "2. every tile hidden, まだ: no tile, no card, no 「タイルをすべて隠しています。…」, no room left", { t2, ref: ref.dockGap });

  // ---- 3. 完了: the same
  await part(p, "done");
  const d3 = await look(p);
  ok(bare(d3, "done") && d3.dockGap === ref.dockGap, "3. every tile hidden, 完了: the same", d3);

  // ---- 4. kept: the hidden setting as it was
  const h4 = await homeSet(p);
  ok(J([...(h4.hidden || [])].sort()) === J([...all].sort()), "4. the hidden setting kept as it was", h4.hidden);

  // ---- 5. kept: the gear's list, every row unchecked; ToDo checked there, back on つみあげる (the grid back)
  await part(p, "todo");
  await gear(p);
  const rows = await p.$$eval("#tileList > li", (l) => l.map((x) => [x.dataset.key, x.querySelector(".tile-pick")?.getAttribute("aria-checked")]));
  const listed = rows.filter(([k]) => all.includes(k));
  ok(listed.length === all.length && listed.every(([, c]) => c === "false"), "5. the gear's list: every tile there, unchecked", rows);
  await p.locator('#tileList li[data-key="todo"] .tile-pick').click(); await wait(p, 400);
  await shut(p);
  const t5 = await look(p);
  ok(J(t5.tiles) === J(["todo"]) && !t5.hidden && t5.shows && t5.card === null && !t5.words, "5. ToDo checked: on つみあげる again, the grid back", t5);
  await p.close();

  // ---- 6. まだ with every tile done: nothing, as with every tile hidden (its words taken out, 2026-12-18)
  p = await device(b);
  const done = every.filter((k) => k !== "diet");
  await setHome(p, [{ id: "home", hidden: ["diet"] }, { id: "homeDone", day: DAY, keys: done }]);
  await p.reload(); await wait(p, 1000);
  const t6 = await look(p);
  const said6 = await p.evaluate((w) => document.body.innerText.includes(w), ALLDONE);
  ok(bare(t6, "todo") && !said6, "6. every tile done: まだ no tile, no card, no 「きょうのタイルは、すべて完了しました。」, the grid hidden, ほかのページ under the head", { t6, said6 });
  await p.close();

  // ---- 7. dark, and 8. 320 wide: every tile hidden, nothing, nothing out sideways
  for (const [n, o] of [["7. dark", { colorScheme: "dark" }], ["8. 320 wide", { viewport: { width: 320, height: 700 } }]]) {
    p = await device(b, data({ settings: [{ id: "home", hidden: all, updatedAt: T(DAY, "08:00") }] }), o);
    const a = await look(p);
    await part(p, "done");
    const c = await look(p);
    ok(bare(a, "todo") && bare(c, "done"), `${n}: every tile hidden, nothing in either part, nothing out sideways`, { a, c });
    await p.close();
  }

  // ---- 9. no errors; the real notification server never asked
  const errs = pages.flatMap((z) => z.errs), real = pages.flatMap((z) => z.real);
  ok(!errs.length && !real.length, "9. no page errors; the real notification server never asked", { errs, real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0); })().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
