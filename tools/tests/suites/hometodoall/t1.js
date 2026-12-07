// つみあげる：ToDoのタイル (the user's call, 2026-12-07: 「つみあげるページのTodoの「きょうまで　まだありません」を削除して、
// 0件と表示されている数字をきょうのToDoを表示するのではなく、全てのTodoの数を表示して」): its number every ToDo to do, as
// ToDo's ぜんぶ counts them (those due later, with no 期限 and 返事待ち among them; not the done ones, nor one whose 開始日 is
// to come), 「件」 with no きょうまで after it; 期限切れ under it and the first three, as before; one checked off on the tile,
// one less. With no ToDo at all, 0 件 alone (no まだありません); all done, すべて完了, as before. このタイルについて: すべての
// ToDoの数. 320 wide: the same, no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-07", GONE = ["きょうまで", "まだありません"];
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const td = (id, text, o = {}) => ({ id, text, done: false, due: "", createdAt: T("2026-12-01", 9), ...o });
// 期限切れ, きょう, この先, 期限なし, 来年, 返事待ち: the six to do; one done, one whose 開始日 is to come: not among them
const TODOS = [td("a", "レポートを出す", { due: "2026-12-05" }), td("b", "歯医者の予約", { due: DAY }), td("c", "本を返す", { due: "2026-12-20" }),
  td("d", "部屋の掃除"), td("e", "年賀状を書く", { due: "2027-01-15" }), td("f", "先生にメール", { wait: { since: "2026-12-06", who: "先生の返事", days: 3 } }),
  td("g", "買い物", { due: "2026-12-06", done: true, doneAt: T("2026-12-06", 18) }), td("h", "旅行の準備", { due: "2026-12-24", start: "2026-12-10" })];
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "home"); await wait(p, 1000);
  return p;
}
// the ToDo tile: what is in it (its parts), its name, its number and unit, the line under them, its rows; the words gone
// anywhere in it; sideways scroll
async function todoTile(p) {
  await toTile(p, "todo");
  return p.evaluate((GONE) => {
    const x = document.querySelector('#homeTiles > .tile[data-tile="todo"]');
    if (!x) return null;
    const big = x.querySelector(":scope > .big");
    return { kids: [...x.children].map((c) => c.classList[0]), name: x.querySelector(".tile-head .lbl")?.textContent || null,
      big: big ? big.firstChild?.textContent || "" : null, unit: big?.querySelector("small")?.textContent ?? null,
      sub: x.querySelector(":scope > .sub")?.textContent.replace(/\s+/g, " ").trim() ?? null, rows: [...x.querySelectorAll("[data-td]")].map((r) => r.dataset.td),
      said: GONE.filter((w) => x.textContent.includes(w)), side: document.documentElement.scrollWidth - innerWidth };
  }, GONE);
}
// ToDo's page: its ぜんぶ tab's count
const allTab = (p) => p.evaluate(() => document.querySelector("#todoTabs .td-tab:not([data-list]):not(.add) .td-tab-n")?.textContent ?? null);
const tab = (p) => p.evaluate(() => document.documentElement.dataset.tab);
const stored = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "todos") || "[]").find((t) => t.id === id) || {}).done ?? null, { P, id });

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide: the six to do, 「6 件」, no きょうまで; 期限切れ 1 under it; the first three
  const p = await device(b, { todos: TODOS });
  let t = await todoTile(p);
  ok(!!t && t.name === "ToDo" && t.big === "6" && t.unit === "件" && t.sub === "期限切れ 1" && t.rows.length === 3 && !t.said.length && t.side <= 0,
    "1. 6 件 (every ToDo to do), no きょうまで; 期限切れ 1 under it; three rows", t);

  // 2. its head: ToDo's page, its ぜんぶ the same number
  await p.click('#homeTiles > .tile[data-tile="todo"] .tile-head'); await wait(p, 900);
  const n = await allTab(p), on = await tab(p);
  ok(on === "todo" && n === "6", "2. ToDo's page: ぜんぶ 6, as the tile", { on, n });

  // 3. the first row checked off on the tile: one less
  await p.click('.menu button[data-tab="home"]'); await wait(p, 800);
  t = await todoTile(p);
  const first = t?.rows[0];
  await p.click(`#homeTiles > .tile[data-tile="todo"] [data-td="${first}"]`); await wait(p, 2900);
  t = await todoTile(p);
  ok(!!first && (await stored(p, first)) === true && !!t && t.big === "5" && t.unit === "件", "3. one checked off on the tile: 5 件", { first, t });

  // 4. no ToDo at all: 0 件 alone, nothing under it (no まだありません), no きょうまで
  const q = await device(b, {});
  t = await todoTile(q);
  ok(!!t && t.big === "0" && t.unit === "件" && t.sub === null && !t.rows.length && !t.said.length, "4. no ToDo: 0 件 alone (no まだありません, no きょうまで)", t);

  // 5. all done: 0 件, すべて完了 under it, as before
  const r = await device(b, { todos: [TODOS[6]] });
  t = await todoTile(r);
  ok(!!t && t.big === "0" && t.unit === "件" && t.sub === "すべて完了" && !t.said.length, "5. all done: 0 件, すべて完了 kept", t);

  // 6. its menu's このタイルについて: すべてのToDoの数
  await toTile(p, "todo");
  await p.evaluate(() => document.querySelector('#homeTiles > .tile[data-tile="todo"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await wait(p, 400);
  await p.locator("#h2TileGroup button", { hasText: "このタイルについて" }).click(); await wait(p, 500);
  const about = await p.evaluate(() => ({ open: !!document.getElementById("h6Guide")?.open, head: document.getElementById("h6GuideHead")?.textContent, body: document.getElementById("h6GuideBody")?.textContent }));
  ok(about.open && about.head === "ToDo" && about.body.includes("すべてのToDoの数と、上から3つ。その場で完了にできる") && !about.body.includes("きょうまで"),
    "6. このタイルについて: すべてのToDoの数と、上から3つ… (no きょうまで)", about);
  await p.keyboard.press("Escape"); await wait(p, 300);

  // 7. 320 wide: the same, no sideways scroll
  const s = await device(b, { todos: TODOS }, { viewport: { width: 320, height: 700 } });
  t = await todoTile(s);
  ok(!!t && t.big === "6" && t.unit === "件" && t.sub === "期限切れ 1" && !t.said.length && t.side <= 0, "7. 320 wide: 6 件, 期限切れ 1; no sideways scroll", t);

  // 8. no errors; the real notification server never asked
  const all = [p, q, r, s];
  ok(all.every((x) => !x.errs.length && !x.real.length), "8. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
