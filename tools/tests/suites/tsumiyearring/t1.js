// つみかさね's page: the year's ring, 「2026年」, moved there from つみあげる (the user's call, 2026-12-09: 「つみあげるページにある
// 円状の2026年の進み具合を見ることができるタイルをつみかさねページに移して」). Under 続けている記録 (the last of つみかさね's tiles
// till 天気・きょうのタイムライン・メモ・リンク came after it, 2026-12-09, tsumimoved),
// a whole row as they are; its name the year, its ring as far as the year has gone, the per cent alone in its middle,
// nothing under it; pressed, nothing opens (as before). Not on つみあげる (まだ nor 完了), nor in the gear's つみあげるのタイル,
// nor among the tiles ぜんぶ brings back; its key left in the saved order, hidden, size, fold or 完了 passed over, つみあげる
// drawn as before and the ring on つみかさね's page still; 今月の予算 and 睡眠 side by side on つみあげる. Dark and 320 wide:
// the ring seen, no sideways scroll. No errors; the real notification server never asked
// (家計簿's, 予算の残り's and バイト's tiles in one, お金, a whole row, since the user's call, 2026-12-10, homeokane: お金 a whole
// row and 睡眠 on つみあげる; 予算の残り's key in the saved order, お金 in its place, seen in the gear's list)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { allTiles } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-09", T = (hm) => Date.parse(`${DAY}T${hm}:00+09:00`);
const ORDER = "h3recs,tssum,h5since,h3streak,h3time,weather,h3line,h4memo,h5links,goal"; // (tssum, まとめ: 今週・今月・ことしのまとめ in one, 2026-12-10, tsumisum)
// how far 2026 has gone at 14:15 on the 9th of December
const F = (T("14:15") - Date.parse("2026-01-01T00:00:00+09:00")) / (365 * 86400000);
async function device(b, data = {}, o = {}, hash = "tsumi") {
  const p = await phone(b, at("14:15", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, hash); await wait(p, 1200);
  return p;
}
const tab = (p, k) => p.click(`.menu button[data-tab="${k}"]`).then(() => wait(p, 900));
// つみかさね's tiles, and the ring's tile as it shows: its name, icon and head, its ring and what is in it, where the ring
// sits, what is under it, beside 続けている記録's tile; the colour of its per cent; sideways scroll
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("tsTiles"), t = box?.querySelector(':scope > .tile[data-tile="h3time"]'), s = box?.querySelector(':scope > .tile[data-tile="h3streak"]');
  const since = box?.querySelector(':scope > .tile[data-tile="h5since"]');
  const out = { tab: document.documentElement.dataset.tab, order: box ? [...box.children].map((x) => x.dataset.tile).join() : null, side: document.documentElement.scrollWidth - innerWidth };
  if (!t || !s) return out;
  const R = (e) => e.getBoundingClientRect(), tr = R(t), sr = R(s), head = t.querySelector(".tile-head"), r = t.querySelector(".h3-ring"), c = t.querySelector(".h3-ring-c"), b = c?.querySelector("b");
  const rr = r ? R(r) : null, br = b ? R(b) : null, d = (r?.querySelector(".arc")?.getAttribute("stroke-dasharray") || "0 1").split(" ").map(Number);
  const kids = [...t.children].filter((x) => x.getClientRects().length > 0), rgb = b ? getComputedStyle(b).color.match(/[\d.]+/g).map(Number) : null;
  return { ...out, text: t.innerText.replace(t.querySelector(".h3-left")?.innerText ?? "", "").replace(/\s+/g, ""), name: head?.querySelector(".lbl")?.textContent ?? null, plain: !!head?.classList.contains("plain") && head.tagName === "DIV",
    icon: head?.querySelector("use")?.getAttribute("href") ?? null, wideCls: t.classList.contains("wide"),
    width: [Math.round(tr.width), Math.round(sr.width)], left: [Math.round(tr.left), Math.round(sr.left)],
    gaps: [Math.round(tr.top - sr.bottom), since ? Math.round(sr.top - R(since).bottom) : null],
    ring: r ? { role: r.getAttribute("role"), label: r.getAttribute("aria-label"), now: r.getAttribute("aria-valuenow"), arc: !!r.querySelector(".arc"), f: d[0] / d[1], w: Math.round(rr.width),
      mid: c ? [...c.children].map((x) => x.tagName.toLowerCase() + ":" + x.textContent) : null,
      off: br ? [Math.abs((br.left + br.right) / 2 - (rr.left + rr.right) / 2), Math.abs((br.top + br.bottom) / 2 - (rr.top + rr.bottom) / 2)] : null,
      start: Math.round(rr.left - R(head).left), inside: rr.left >= tr.left && rr.right <= tr.right && rr.top >= tr.top && rr.bottom <= tr.bottom } : null,
    last: kids.length ? (kids[kids.length - 1].className || kids[kids.length - 1].tagName) : null, light: rgb ? (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255 : null };
});
// the ring's tile as it should show at 14:15 on the 9th: under 続けている記録, a whole row as it is, the year its
// name, 93% alone in the middle of the ring (as far as the year has gone), nothing under it; the ring at the tile's start,
// what is left of the year beside it (the user's call, 2027-01-01, tsumiyearleft; its words left out here; in the middle till then)
const right = (g) => !!g && g.order === ORDER && g.text === "2026年93%" && g.name === "2026年" && g.plain && g.icon === "#i-timer" && g.wideCls
  && Math.abs(g.width[0] - g.width[1]) <= 1 && g.left[0] === g.left[1] && g.gaps[1] !== null && Math.abs(g.gaps[0] - g.gaps[1]) <= 1
  && !!g.ring && g.ring.role === "progressbar" && g.ring.label === "2026年" && g.ring.now === "93" && g.ring.arc && Math.abs(g.ring.f - F) < 1e-3 && g.ring.w === 104
  && JSON.stringify(g.ring.mid) === JSON.stringify(["b:93%"]) && g.ring.off[0] <= 1.5 && g.ring.off[1] <= 1.5 && Math.abs(g.ring.start) <= 6 && g.ring.inside && g.last === "h3-year" && g.side <= 0;
// つみあげる's tiles that show (まだ's), where お金 (今月の予算's tile till 2026-12-10) and 睡眠 are, the grid's width, any ring on the page
const home = (p) => p.evaluate(() => {
  const at = (k) => { const t = document.querySelector(`#homeTiles > .tile[data-tile="${k}"]`); if (!t) return null; const r = t.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.left), Math.round(r.width)]; };
  return { keys: [...document.querySelectorAll("#homeTiles > .tile")].map((t) => t.dataset.tile), ring: !!document.querySelector("#homeTiles .h3-ring"), okane: at("okane"), half: at("journal"), sleep: at("h4sleep"), grid: Math.round(document.getElementById("homeTiles").clientWidth),
    none: document.querySelector("#homeTiles .tiles-none")?.textContent ?? null, side: document.documentElement.scrollWidth - innerWidth };
});
// the gear's つみあげるのタイル: the tiles' rows
async function listed(p) {
  await p.click("#homeSettings"); await wait(p, 700);
  const keys = await p.$$eval("#tileList li[data-key]", (l) => l.map((x) => x.dataset.key));
  const old = await p.evaluate(() => (document.getElementById("tileList")?.textContent || "").includes("時間の進み"));
  return { keys, old };
}
const shut = async (p) => { await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await wait(p, 700); };
(async () => {
  const b = await chromium.launch();

  // ---- 1–3. 393 wide: つみかさね's page
  const p = await device(b);
  let g = await look(p);
  ok(g.tab === "tsumi" && g.order === ORDER, "1. つみかさね's tiles: the year's ring under 続けている記録 (天気・きょうのタイムライン・メモ・リンク after it)", g.order);
  ok(right(g), "2. 「2026年」: a whole row as the others, the year its name, 93% alone in the middle of the ring (as far as the year has gone), nothing under it", g);
  // (pressed: nothing opens, as on つみあげる: no page nor sheet, the page where it was)
  await p.click('#tsTiles > .tile[data-tile="h3time"] .h3-ring'); await wait(p, 700);
  const pr = await p.evaluate(() => ({ tab: document.documentElement.dataset.tab, sheet: !!document.getElementById("daySheet")?.open, dlg: document.querySelectorAll("dialog[open]").length }));
  ok(pr.tab === "tsumi" && !pr.sheet && !pr.dlg, "3. pressed: nothing opens (as before)", pr);

  // ---- 4–7. つみあげる: not there, not in the gear's list, nor brought back by ぜんぶ; お金 a whole row, 睡眠 there
  await tab(p, "home");
  const all = await allTiles(p), h = await home(p);
  ok(all.length > 5 && !all.includes("h3time") && !h.ring, "4. つみあげる: no 2026年 tile (まだ nor 完了), no ring on the page", { all, ring: h.ring });
  ok(!!h.okane && !!h.half && !h.sleep && h.okane[2] > h.half[2] * 1.8 && h.okane[2] >= h.grid - 2 && h.side <= 0, "5. お金 a whole row there, where the ring was (日記 half of one; 今月の予算 and 睡眠 side by side till お金, 2026-12-10, and 睡眠's tile till 2026-12-29)", h);
  const l = await listed(p);
  ok(l.keys.length > 5 && l.keys.includes("okane") && l.keys.includes("todo") && !l.keys.includes("h3time") && !l.old, "6. the gear's つみあげるのタイル: no 2026年 row, the others there", l);
  await p.click('#h5Set [data-set="all"]'); await wait(p, 500);
  await shut(p);
  const every = await allTiles(p);
  ok(every.includes("todo") && every.includes("okane") && !every.includes("h3time"), "7. タイルの見本の「ぜんぶ」: every tile back, the ring not among them", every);
  await tab(p, "tsumi");
  ok(right(await look(p)), "7. back on つみかさね: the ring as it was");
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 8–9. its key kept from before (the saved order, hidden, size, fold, 完了): passed over on つみあげる, the ring on
  // つみかさね's page still
  // (ToDo, then 日記, where 天気, then ToDo, were: 天気 on つみかさね's page since 2026-12-09, tsumimoved)
  const KEEP = [{ id: "home", order: ["h3time", "todo", "journal", "h3spend", "h4sleep"], hidden: ["h3time"], size: { h3time: "wide" }, fold: ["h3time"], updatedAt: T("09:00") },
    { id: "homeDone", day: DAY, keys: ["h3time", "journal"], updatedAt: T("09:30") }];
  const q = await device(b, { settings: KEEP }, {}, "home");
  const qa = await allTiles(q), qh = await home(q);
  await q.click('#homeParts button[data-part="done"]'); await wait(q, 400);
  const done = (await home(q)).keys;
  await q.click('#homeParts button[data-part="todo"]'); await wait(q, 400);
  // (allTiles: まだ's, then 完了's; 日記, first in the saved order, in 完了; the saved order itself in the gear's list, お金 in
  // 予算の残り's place, since 2026-12-10)
  const ql = await listed(q), ix = (k) => ql.keys.indexOf(k);
  ok(qa.length > 5 && qa[0] === "todo" && qa.includes("okane") && !qa.includes("h4sleep") && ix("todo") < ix("okane") && ix("h4sleep") < 0 && !qa.includes("h3time") && !qh.ring && JSON.stringify(done) === '["journal"]' && qh.side <= 0,
    "8. kept from before (its key first in the order, hidden, a size, folded, in 完了): passed over, つみあげる as before (the saved order kept: ToDo first in まだ, 日記 in 完了 alone)", { qa, gear: ql.keys, done, ring: qh.ring });
  await shut(q);
  await tab(q, "tsumi");
  ok(!ql.keys.includes("h3time") && right(await look(q)), "9. not in the gear's list; the ring on つみかさね's page still", ql);
  ok(!q.errs.length && !q.real.length, "no page errors there, the real notification server never asked", { errs: q.errs, real: q.real });

  // ---- 10. dark: the ring seen, its per cent light on the dark; light: dark on the light
  const d = await device(b, {}, { colorScheme: "dark" });
  const dg = await look(d);
  ok(right(dg) && dg.light > 0.6 && g.light < 0.4, "10. dark: as it is in light, its 93% light (in light, dark)", { dark: dg.light, light: g.light });
  ok(!d.errs.length && !d.real.length, "no page errors there, the real notification server never asked", { errs: d.errs, real: d.real });

  // ---- 11. 320 wide: the ring inside its tile, in its middle; no sideways scroll
  const n = await device(b, {}, { viewport: { width: 320, height: 700 } });
  const ng = await look(n);
  ok(right(ng) && ng.width[0] <= 288, "11. 320 wide: as it is, the tile within the page, no sideways scroll", ng);
  ok(!n.errs.length && !n.real.length, "no page errors there, the real notification server never asked", { errs: n.errs, real: n.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
