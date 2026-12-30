// #959 (2026-12-30): the smaller buttons stand 44px tall (the user's call: 「19、20、21をお願い」, the held proposal 20): the
// capsules, chips, fields and rows that were 28〜36px. Those kept as they looked (the choices side by side, the round colours)
// are pressed over 44px. Nothing goes over the side, 393 and 320 wide.
const { chromium } = require("playwright");
const { phone, seed, P, URL0 } = require("./lib");
const { NOW, data: mk } = require("../press950/seed");
let fails = 0;
const ok = (c, what, got) => { if (!c) { fails++; console.log("FAIL", what, got === undefined ? "" : JSON.stringify(got).slice(0, 500)); } };
const TALL = '.chip-btn, .btn.sm, .jn-tag, .h3-rec, .dt13-quick-pill, .goal-sort select, .gl-row, .gy-row, .dt18-chip, .dt13-t-day, .wo-chart-pick select, .m-cnt-in, #exFind, .stepper button, .emo-btn, .sg-head .btn, .td9-step-cal, .bd2-cal-nav .icon-btn, .dt12-nk-kcal, .ts-kg-pick, .mr-x, .mr-h-tab';
const REACH = '.seg button, .seg-radio label, .goal-palette .pal-c, .chip-add, .tsumi-only, .when-pill:not(.dt13-quick-pill)';
const look = (p) => p.evaluate(([TALL, REACH]) => {
  const seen = (e) => e.getClientRects().length && e.checkVisibility({ contentVisibilityAuto: true, opacityProperty: false, visibilityProperty: true }) && !e.closest("details:not([open]) > :not(summary)");
  const name = (e) => `${e.tagName}.${e.className}#${e.id}「${(e.getAttribute("aria-label") || e.textContent).trim().slice(0, 10)}」`;
  const t = [...document.querySelectorAll(TALL)].filter(seen), r = [...document.querySelectorAll(REACH)].filter(seen);
  return { t: t.length, low: t.filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => name(e) + Math.round(e.getBoundingClientRect().height)), r: r.length,
    short: r.filter((e) => !(parseFloat(getComputedStyle(e, "::after").height) >= 43.5) || getComputedStyle(e, "::after").position !== "absolute").map((e) => name(e) + getComputedStyle(e, "::after").height), wide: document.documentElement.scrollWidth - innerWidth };
}, [TALL, REACH]);
const PAGES = [["home"], ["todo"], ["goal"], ["tsumi"], ["journal"], ["diet", "dietPart", "body"], ["diet", "dietPart", "meal"], ["diet", "dietPart", "workout"], ["study"], ["routine"], ["money", "moneyPart", "book"], ["money", "moneyPart", "stats"], ["money", "moneyPart", "job"]];
(async () => {
  const b = await chromium.launch(), d = mk();
  const all = async (w) => {
    const p = await phone(b, NOW, { viewport: { width: w, height: 852 } }); p.setDefaultTimeout(8000);
    await seed(p, d, "home");
    let t = 0, r = 0;
    for (const [hash, k, v] of PAGES) {
      if (k) await p.evaluate(([k, v]) => localStorage.setItem(k, v), [P + k, v]);
      await p.goto(URL0 + "#" + hash); await p.reload(); await p.waitForTimeout(500);
      const l = await look(p); t += l.t; r += l.r;
      ok(!l.low.length, `1 ${w}px ${v || hash}: the small buttons and fields stand 44px`, l.low);
      ok(!l.short.length, `2 ${w}px ${v || hash}: those that look as before are pressed over 44px`, l.short);
      ok(l.wide <= 0, `3 ${w}px ${v || hash}: nothing over the side`, l.wide);
    }
    ok(t > 60 && r > 20, `${w}px: enough looked at`, [t, r]);
    // the sheet of 目標を追加: 分割's −／＋, the colours, the icons
    await p.goto(URL0 + "#goal"); await p.reload(); await p.waitForTimeout(500);
    await p.evaluate(() => [...document.querySelectorAll("#sec-goal button")].find((x) => x.getAttribute("aria-label") === "目標を追加")?.click()); await p.waitForTimeout(700);
    const s = await p.evaluate(() => ({ minus: Math.round(document.getElementById("goalSplitMinus")?.getBoundingClientRect().height || 0), plus: Math.round(document.getElementById("goalSplitPlus")?.getBoundingClientRect().height || 0) }));
    ok(s.minus >= 44 && s.plus >= 44, `4 ${w}px 目標を追加: 分割's −／＋ stand 44px`, s);
    ok((await look(p)).wide <= 0, `4 ${w}px 目標を追加: nothing over the side`);
    // the words of a switch's row turn it, pressed 9px over them too
    await p.goto(URL0 + "#money"); await p.reload(); await p.waitForTimeout(500); await p.evaluate(() => document.getElementById("moneySettings").click()); await p.waitForTimeout(700);
    const sw = await p.evaluate(() => { const l = [...document.querySelectorAll("#daySheet label")].find((x) => x.textContent.trim().startsWith("先の日から始める") && x.getClientRects().length); if (!l) return null; const r = l.getBoundingClientRect(), hit = (y) => document.elementFromPoint(r.left + 20, y) === l; return { up: hit(r.top - 8), down: hit(r.bottom + 8), h: Math.round(r.height), for: !!l.control?.matches("input.switch") }; });
    ok(sw && sw.for && sw.up && sw.down, `5 ${w}px a switch's words are pressed over 44px`, sw);
    ok(!p.errs.length, `${w}px no page errors`, p.errs);
    await p.context().close();
  };
  await Promise.all([all(393), all(320)]);
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
