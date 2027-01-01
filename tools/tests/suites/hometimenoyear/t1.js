// つみあげる's 時間の進み (the user's call, 2026-12-03, asked twice): 「つみあげるページの時間の進みタイルの「2026年」「あと28日」の
// 表示機能を削除して」. In the ring its per cent alone, 「92%」, no 「2026年」 under it; nothing under the ring, no 「あと 28 日」;
// the ring as far as the year has gone, the per cent in its middle, still read out by its year; the year's last day's
// 「きょうが最後の日」 taken out too (the user's call, 2026-12-03: 「全部やって」 to the offers, one of them that one), the
// last day 「99%」 alone with nothing under the ring; the year's first moment 「0%」 alone, no 「2027年」 nor 「あと364日」; its
// このタイルについて taken out (2026-12-07, homenoabout); つみかさね's ことしのまとめ (「2026年の…」) kept; no sideways scroll; no errors; the
// real notification server never asked. Its name the year since 2026-12-07 (時間の進み till then, tools/tests/suites/homeyearname):
// 「2026年」 its name alone, none in the ring nor under it. On つみかさね's page since 2026-12-09 (the user's call,
// tools/tests/suites/tsumiyearring): looked at there, with no menu on a long press (つみあげる's tiles alone have one)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const flat = (s) => (s ?? "").replace(/[\s  ]+/g, "");
// the tile: its words as shown, the ring (its name read out, how far, its arc), what is in its middle and where, and what
// is under the ring
// (what is left of the year beside the ring since 2027-01-01, tsumiyearleft: left out of the words looked at here)
const look = (p) => p.evaluate(() => {
  const t = document.querySelector('#tsTiles > .tile[data-tile="h3time"]');
  if (!t) return null;
  const r = t.querySelector(".h3-ring"), c = t.querySelector(".h3-ring-c"), b = c?.querySelector("b"), R = Math.round;
  const d = (r?.querySelector(".arc")?.getAttribute("stroke-dasharray") || "0 1").split(" ").map(Number);
  const rr = r?.getBoundingClientRect(), br = b?.getBoundingClientRect(), tr = t.getBoundingClientRect();
  const kids = [...t.children].filter((x) => x.getClientRects().length > 0);
  return { text: t.innerText.replace(t.querySelector(".h3-left")?.innerText ?? "", "").replace(/[\s  ]+/g, ""), mid: c ? [...c.children].map((x) => x.tagName.toLowerCase() + ":" + x.textContent) : null,
    name: r?.getAttribute("aria-label") ?? null, now: r?.getAttribute("aria-valuenow") ?? null, arc: !!r?.querySelector(".arc"), f: d[0] / d[1],
    off: br && rr ? [Math.abs((br.left + br.right) / 2 - (rr.left + rr.right) / 2), Math.abs((br.top + br.bottom) / 2 - (rr.top + rr.bottom) / 2)] : null,
    ringIn: rr ? rr.left >= tr.left && rr.right <= tr.right && rr.bottom <= tr.bottom : null,
    last: kids.length ? (kids[kids.length - 1].className || kids[kids.length - 1].tagName) : null, under: [...t.querySelectorAll(".h3-ring-left")].map((x) => x.textContent),
    head: t.querySelector(".tile-head .lbl")?.textContent ?? null, rest: [...t.children].filter((x) => !x.classList.contains("tile-head")).map((x) => x.innerText).join("").replace(t.querySelector(".h3-left")?.innerText ?? "", "").replace(/[\s  ]+/g, ""),
    wide: document.documentElement.scrollWidth > innerWidth };
});
async function device(b, when) {
  const p = await phone(b, when, { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, "tsumi"); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // ---- 2026-12-03 10:00: 92% of the year gone
  const p = await device(b, at("10:00", "2026-12-03"));
  ok(!!(await p.$('#tsTiles > .tile[data-tile="h3time"]')) && !(await p.$('#homeTiles > .tile[data-tile="h3time"]')), "the 2026年 tile on つみかさね's page, not on つみあげる (moved, 2026-12-09)");
  let g = await look(p);
  const f = (Date.parse("2026-12-03T10:00:00+09:00") - Date.parse("2026-01-01T00:00:00+09:00")) / (365 * 86400000);
  ok(g && JSON.stringify(g.mid) === JSON.stringify(["b:92%"]) && !/年/.test(g.rest), "1. in the ring 「92%」 alone, no 「2026年」 (the year its name alone)", g && { mid: g.mid, rest: g.rest });
  ok(g && !g.under.length && !/あと|\d+日/.test(g.text) && g.last === "h3-year", "2. nothing under the ring: no 「あと 28 日」", g && { under: g.under, last: g.last, text: g.text });
  ok(g && g.text === "2026年92%" && g.head === "2026年", "3. the tile: its name, 2026年, and 92%", g && { text: g.text, head: g.head });
  ok(g && g.now === "92" && g.arc && Math.abs(g.f - f) < 1e-3 && g.name === "2026年", "4. the ring as far as the year has gone; read out by its year still", g && { now: g.now, f: g.f, want: f, name: g.name });
  ok(g && g.off && g.off[0] <= 1.5 && g.off[1] <= 1.5 && g.ringIn, "5. 92% in the ring's middle, the ring inside the tile", g && { off: g.off, ringIn: g.ringIn });
  ok(g && !g.wide, "6. no sideways scroll");
  await p.locator('#tsTiles > .tile[data-tile="h3time"]').scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/hometimenoyear.png" });

  // 7. no menu on a long press on つみかさね's page (つみあげる's tiles alone have one; its このタイルについて taken out at the
  // user's call, 2026-12-07, homenoabout)
  await p.evaluate(() => document.querySelector('#tsTiles > .tile[data-tile="h3time"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await wait(p, 400);
  const about = await p.evaluate(() => ({ menu: !!document.getElementById("h2TileMenu")?.open, guide: !!document.getElementById("h6Guide"), said: document.body.innerText.includes("このタイルについて") }));
  ok(!about.menu && !about.guide && !about.said, "7. no menu on a long press here, このタイルについて nowhere", about);
  await p.keyboard.press("Escape"); await wait(p, 400);

  // 8. つみかさね's ことしのまとめ kept (with nothing yet, its name alone: its words, 「記録すると、2026年の合計がここに出ます」,
  // taken out at the user's call, 2026-12-09, tools/REMOVED.md; tsumiyearnowords)
  // (まとめ's ことし since the user's call, 2026-12-10: 今週・今月・ことしのまとめ in one, tsumisum: nothing yet, nothing under
  // ことし pressed)
  const year = await p.evaluate(() => { const t = document.querySelector('#tsTiles .tile[data-tile="tssum"]'); t?.querySelector('[data-sum="year"]').click(); return t ? t.innerText.replace(/\s+/g, "") + (t.querySelector(".h5-year, .sub") ? "+" : "") : null; });
  ok(year === "まとめ今週今月ことし", "8. つみかさね's ことしのまとめ kept, まとめ's ことし (with nothing yet, nothing under it: its words taken out, 2026-12-09)", year);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 9. 2026-12-31 22:00, the year's last day: 「99%」 alone, nothing under the ring (its 「きょうが最後の日」 taken out,
  // 2026-12-03), no 2026年
  const q = await device(b, at("22:00", "2026-12-31"));
  const e = await look(q);
  ok(e && e.text === "2026年99%" && e.head === "2026年" && !/年/.test(e.rest) && !e.under.length && e.last === "h3-year" && JSON.stringify(e.mid) === JSON.stringify(["b:99%"]) && e.arc,
    "9. the year's last day: 「99%」 alone, nothing under the ring (no 「きょうが最後の日」), 2026年 its name alone", e && { text: e.text, under: e.under, last: e.last, mid: e.mid });
  ok(e && !e.wide && !q.errs.length && !q.real.length, "no sideways scroll, no page errors there, the real notification server never asked", { errs: q.errs, real: q.real });

  // ---- 10. 2027-01-01 00:00, the year's first moment: 0% alone, no arc, no 2027年, no あと364日
  const r = await device(b, at("00:00", "2027-01-01"));
  const s = await look(r);
  ok(s && s.text === "2027年0%" && s.head === "2027年" && !/年/.test(s.rest) && !s.arc && !s.under.length && s.name === "2027年", "10. the year's first moment: 「0%」 alone, no arc, 2027年 its name alone, no あと364日", s && { text: s.text, arc: s.arc, under: s.under });
  ok(s && !s.wide && !r.errs.length && !r.real.length, "no sideways scroll, no page errors there, the real notification server never asked", { errs: r.errs, real: r.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
