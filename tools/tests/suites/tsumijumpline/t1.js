// つみかさね's row under the stairs (◀ ▶, the day, 「てっぺんへ」 or 「いちばん新しいブロックへ」): the user's call, 2026-12-30:
// 「32と34をお願い」: 「てっぺんへ」 stood in three lines on a 320px page. Made-up records only
const { chromium } = require("playwright");
const { phone, seed, URL0 } = require("./lib");
const { data: mk } = require("../press950/seed");
let bad = 0;
const ok = (c, m, x) => { if (!c) { bad++; console.log("FAIL " + m, x === undefined ? "" : JSON.stringify(x)); } else console.log("ok " + m); };
// the row with one of the two buttons shown (as 大きく shows it away from the summit, or from the block)
const look = (p, id) => p.evaluate((id) => {
  const $ = (i) => document.getElementById(i), other = id === "tsumiToTop" ? "tsumiToNew" : "tsumiToTop";
  $(other).hidden = true; $(id).hidden = false; $("tsumiJumps").hidden = false;
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), h: Math.round(r.height), t: Math.round(r.top) }; };
  // (the lines its words stand in: each text's own boxes)
  const lines = (e) => { const tops = []; const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (w.nextNode()) { const g = document.createRange(); g.selectNodeContents(w.currentNode); for (const r of g.getClientRects()) if (r.width > 1) { const y = r.top + r.height / 2; if (!tops.some((t) => Math.abs(t - y) < 5)) tops.push(y); } } return tops.length; };
  const card = document.querySelector(".tsumi-nav").closest(".card, section").getBoundingClientRect();
  const btns = ["tsumiPrev", "tsumiNext", "tsumiMonthBox", id].map((i) => R($(i)));
  return { nav: R(document.querySelector(".tsumi-nav")), btn: R($(id)), lines: lines($(id)), phrases: [...$(id).querySelectorAll(".phrase")].map((e) => [e.textContent, lines(e)]), day: $("tsumiMonthText").textContent, dayLines: lines($("tsumiMonthText")), over: btns.some((b, i) => i && b.t === btns[i - 1].t && b.l < btns[i - 1].r - 1), small: btns.some((b) => b.h < 44 || b.r - b.l < 44), card: Math.round(card.right), doc: document.documentElement.scrollWidth, w: innerWidth };
}, id);
(async () => {
  const b = await chromium.launch(); const errs = [];
  const open = async (now, w) => {
    const p = await phone(b, now, { viewport: { width: w, height: 700 } }); p.setDefaultTimeout(8000);
    await seed(p, mk(), "tsumi"); await p.goto(URL0 + "#tsumi"); await p.reload(); await p.waitForSelector("#tsumiMonthBox:not([hidden])"); await p.waitForTimeout(900);
    return p;
  };
  const NOW = require("../press950/seed").NOW, LATER = typeof NOW === "string" ? NOW.replace("2026-12-29", "2027-01-03") : new Date(+NOW + 5 * 864e5);
  for (const [name, now] of [["this year's day", NOW], ["last year's day", LATER]]) {
    await Promise.all([320, 360, 375, 393].map(async (w) => {
      const p = await open(now, w), at = `${name}, ${w}px: `;
      let s = await look(p, "tsumiToTop");
      ok(s.lines === 1 && s.btn.h === 44 && s.nav.h === 44, at + "てっぺんへ in one line, the row 44px", s);
      ok(s.btn.r <= s.card && s.doc <= s.w && !s.over && !s.small, at + "all in the card, none over another, 44px and more to press", s);
      ok(name === "this year's day" ? s.day === "12月29日" && s.dayLines === 1 : s.day === "2026年12月29日" && s.dayLines === 2, at + "the day in its line, the year over it when another year's", [s.day, s.dayLines]);
      s = await look(p, "tsumiToNew");
      ok(s.phrases.length === 2 && s.phrases.every((x) => x[1] === 1) && s.phrases.map((x) => x[0]).join("|") === "いちばん新しい|ブロックへ" && s.lines === 2 && s.nav.h === 44, at + "いちばん新しい／ブロックへ in its two lines, not broken inside", s);
      ok(s.btn.r <= s.card && s.doc <= s.w && !s.over && !s.small, at + "that too in the card", s);
      errs.push(...p.errs); await p.context().close();
    }));
  }
  // neither shown: the day in one line, with its year
  const p = await open(LATER, 393);
  const plain = await p.evaluate(() => { document.getElementById("tsumiJumps").hidden = true; const g = document.createRange(); g.selectNodeContents(document.getElementById("tsumiMonthText")); return { t: document.getElementById("tsumiMonthText").textContent, tops: new Set([...g.getClientRects()].map((r) => Math.round(r.top + r.height / 2))).size }; });
  ok(plain.t === "2026年12月29日" && plain.tops === 1, "neither button: 2026年12月29日 in one line", plain);
  // large text: under ◀ ▶, not out of the card
  await p.evaluate(() => { document.documentElement.style.fontSize = "28px"; });
  const big = await look(p, "tsumiToTop");
  ok(big.lines === 1 && big.btn.r <= big.card && big.doc <= big.w && !big.over, "text set large: one line still, in the card", big);
  errs.push(...p.errs); ok(!errs.length, "no errors", errs.slice(0, 3));
  await b.close(); console.log(bad ? `FAIL ${bad}` : "ALL OK"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log("FAIL", e.message.slice(0, 300)); process.exit(1); });
