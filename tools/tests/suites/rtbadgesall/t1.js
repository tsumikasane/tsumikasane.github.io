// ルーティーン (the user's call, 2026-12-13: 「19個達成項目があるみたいだけど5個しか表示されてないのはなぜ？もしシークレットとか
// なら全部表示して」): the バッジ card shows all 19, in their order (連続 7, ぜんぶ 4, チェック 4, やめて 3 with no やめる習慣 too,
// パーフェクトな月), not only those got and the next of each kind as before. Those got in their kind's colour, the rest grey
// with あと ○日; the count (1 / 19) as before. After a reload the same; 320 wide and dark: inside the card, no sideways
// scroll; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
// ストレッチ alone, done 12/11 and 12/12 (2 in a row, all done 2 days, 2 checks), not yet today; no やめる習慣
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-11") }];
const DAYS = ["2026-12-11", "2026-12-12"].map((d) => ({ id: d, date: d, done: ["r1"], at: { r1: T(d, "07:10") }, updatedAt: T(d, "07:10") }));
const ALL = ["-3日連続あと1日", "-7日連続あと5日", "-14日連続あと12日", "-30日連続あと28日", "-66日連続あと64日", "-100日連続あと98日", "-365日連続あと363日",
  "+はじめてのぜんぶもらった", "-ぜんぶ10日あと8日", "-ぜんぶ30日あと28日", "-ぜんぶ100日あと98日",
  "-チェック10回あと8回", "-チェック100回あと98回", "-チェック500回あと498回", "-チェック1000回あと998回",
  "-やめて7日あと7日", "-やめて30日あと30日", "-やめて100日あと100日", "-パーフェクトな月ひと月ぜんぶ"];
const KINDS = ["best", "best", "best", "best", "best", "best", "best", "alls", "alls", "alls", "alls", "total", "total", "total", "total", "quit", "quit", "quit", "months"];
const ICON = { best: "flame", alls: "star", total: "square-check-big", quit: "shield", months: "trophy" };
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  await p.locator("#rt7BadgesCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  return p;
}
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("rt7BadgesCard"), probe = document.createElement("span"); card.append(probe);
  const tok = (v) => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
  const want = { best: tok("--c-meal"), alls: tok("--c-money"), months: tok("--c-money"), total: tok("--accent"), quit: tok("--c-todo") }, muted = tok("--muted"); probe.remove();
  const cb = card.getBoundingClientRect();
  return { sum: document.getElementById("rt7BadgesSum").textContent.replace(/\s+/g, ""), shown: !card.hidden, wide: document.documentElement.scrollWidth > innerWidth,
    tiles: [...document.querySelectorAll("#rt7Badges li")].map((li) => {
      const e = li.querySelector(".e"), on = !li.classList.contains("off"), kind = [...e.classList].find((c) => c.startsWith("k-"))?.slice(2), r = li.getBoundingClientRect();
      return { text: (on ? "+" : "-") + li.innerText.replace(/\s+/g, ""), kind, use: e.querySelector("svg.lc use")?.getAttribute("href"), colorOk: getComputedStyle(e).color === (on ? want[kind] : muted),
        inside: r.left >= cb.left && r.right <= cb.right && r.bottom <= cb.bottom, label: li.getAttribute("aria-label") };
    }) };
});
const check = (l, tag) => {
  ok(l.shown && l.tiles.length === 19 && l.sum === "1/19", `${tag}: all 19 shown; 1 / 19`, { n: l.tiles.length, sum: l.sum });
  ok(JSON.stringify(l.tiles.map((t) => t.text)) === JSON.stringify(ALL), `${tag}: in their order: 連続 7, ぜんぶ 4, チェック 4, やめて 3 (no やめる習慣), パーフェクトな月; もらった・あと ○日`, l.tiles.map((t) => t.text));
  ok(JSON.stringify(l.tiles.map((t) => t.kind)) === JSON.stringify(KINDS) && l.tiles.every((t) => t.use === `#lc-${ICON[t.kind]}` && t.colorOk), `${tag}: each kind its icon; はじめてのぜんぶ in colour, the rest grey`, l.tiles.map((t) => [t.kind, t.use, t.colorOk]));
  ok(l.tiles.every((t) => t.inside) && !l.wide, `${tag}: inside the card, no sideways scroll`, l.tiles.map((t) => t.inside));
};

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  const l1 = await look(p);
  check(l1, "1. light");
  ok(l1.tiles[7].label === "はじめてのぜんぶ：もらった" && l1.tiles[15].label === "やめて7日：まだ（あと 7日）", "1. what VoiceOver reads", [l1.tiles[7].label, l1.tiles[15].label]);
  await p.reload(); await wait(p, 900); await p.locator("#rt7BadgesCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  check(await look(p), "2. after a reload");
  ok(!p.errs.length && !p.real.length, "2. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  check(await look(q), "3. 320 wide, dark");
  ok(!q.errs.length && !q.real.length, "3. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
