// ルーティーン (the user's call, 2026-12-12: 「ルーティーンの達成項目にLucideアイコンを使用して」): the バッジ's marks, Lucide's icons in
// place of the emoji: flame (連続), star (ぜんぶ), square-check-big (チェック), shield (やめて), trophy (パーフェクトな月); each kind its
// colour, those not got yet grey; no emoji left; 28px, in the middle; the names and もらった・あと ○日 as they were.
// Dark: the dark colours. After a reload, 320 wide the same; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
// ストレッチ every day 11/30〜12/12 (13 in a row, all done 13 days, 13 checks); 夜ふかし given up from 12/1 (12 days kept)
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-11-30") }, { id: "q1", name: "夜ふかし", quit: "2026-12-01", createdAt: T("2026-12-01") }];
const DAYS = []; for (let d = "2026-11-30"; d <= today; d = add(d, 1)) DAYS.push({ id: d, date: d, done: ["r1"], at: { r1: T(d, "07:10") }, updatedAt: T(d, "07:10") });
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
const ICON = { best: "flame", alls: "star", total: "square-check-big", quit: "shield", months: "trophy" };
const TEXT = "+3日連続もらった|+7日連続もらった|-14日連続あと1日|-30日連続あと17日|-66日連続あと53日|-100日連続あと87日|-365日連続あと352日|+はじめてのぜんぶもらった|+ぜんぶ10日もらった|-ぜんぶ30日あと17日|-ぜんぶ100日あと87日|+チェック10回もらった|-チェック100回あと87回|-チェック500回あと487回|-チェック1000回あと987回|+やめて7日もらった|-やめて30日あと18日|-やめて100日あと88日|-パーフェクトな月ひと月ぜんぶ"; // (all 19 since 2026-12-13)
const KINDS = "best,best,best,best,best,best,best,alls,alls,alls,alls,total,total,total,total,quit,quit,quit,months";
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("rt7BadgesCard"), probe = document.createElement("span"); card.append(probe);
  const tok = (v) => { probe.style.color = `var(${v})`; return getComputedStyle(probe).color; };
  const want = { best: tok("--c-meal"), alls: tok("--c-money"), months: tok("--c-money"), total: tok("--accent"), quit: tok("--c-todo") }, muted = tok("--muted"); probe.remove();
  return { sum: document.getElementById("rt7BadgesSum").textContent.replace(/\s+/g, ""), emoji: /\p{Extended_Pictographic}/u.test(card.innerText),
    shield: !!document.querySelector('symbol#lc-shield path'), wide: document.documentElement.scrollWidth > innerWidth,
    tiles: [...document.querySelectorAll("#rt7Badges li")].map((li) => {
      const e = li.querySelector(".e"), svgs = e.querySelectorAll("svg.lc"), sv = svgs[0], kind = [...e.classList].find((c) => c.startsWith("k-"))?.slice(2);
      const lb = li.getBoundingClientRect(), sb = sv?.getBoundingClientRect(), cs = getComputedStyle(e), on = !li.classList.contains("off");
      return { on, kind, text: (on ? "+" : "-") + li.innerText.replace(/\s+/g, ""), n: svgs.length, use: sv?.querySelector("use")?.getAttribute("href"), w: sb && Math.round(sb.width), h: sb && Math.round(sb.height),
        eh: Math.round(e.getBoundingClientRect().height), mid: sb ? Math.round(Math.abs(sb.left + sb.width / 2 - (lb.left + lb.width / 2))) : null,
        colorOk: cs.color === (on ? want[kind] : muted), op: cs.opacity, label: li.getAttribute("aria-label") };
    }) };
});
const check = (l, tag) => {
  ok(l.tiles.map((t) => t.text).join("|") === TEXT && l.sum === "6/19", `${tag}: the names, もらった・あと ○日 and 6 / 19 as they were`, { t: l.tiles.map((t) => t.text), sum: l.sum });
  ok(l.tiles.map((t) => t.kind).join() === KINDS && l.tiles.every((t) => t.n === 1 && t.use === `#lc-${ICON[t.kind]}`) && l.shield && !l.emoji, `${tag}: each kind its Lucide icon (flame・star・square-check-big・shield・trophy); no emoji left`, l.tiles.map((t) => [t.kind, t.use, t.n]));
  ok(l.tiles.every((t) => t.colorOk && t.op === (t.on ? "1" : "0.6")), `${tag}: those got in their kind's colour, those not yet grey`, l.tiles.map((t) => [t.kind, t.on, t.colorOk, t.op]));
  ok(l.tiles.every((t) => t.w === 28 && t.h === 28 && t.eh === 34 && t.mid <= 1) && !l.wide, `${tag}: 28px, in the middle of each; no sideways scroll`, l.tiles.map((t) => [t.w, t.h, t.eh, t.mid]));
};

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  const l1 = await look(p);
  check(l1, "1. light");
  ok(l1.tiles[0].label === "3日連続：もらった" && l1.tiles[2].label === "14日連続：まだ（あと 1日）", "1. what VoiceOver reads, as it was", [l1.tiles[0].label, l1.tiles[2].label]);
  await p.reload(); await wait(p, 900); await p.locator("#rt7BadgesCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  check(await look(p), "2. after a reload");
  ok(!p.errs.length && !p.real.length, "2. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const l3 = await look(q);
  check(l3, "3. 320 wide, dark");
  ok(l3.tiles[0].colorOk && l3.tiles[0].on, "3. dark: the dark colours (the tokens' own)");
  ok(!q.errs.length && !q.real.length, "3. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
