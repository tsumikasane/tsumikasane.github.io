// 運動's 記録の推移: the field that picks the chart (#woChartPick) in the frame 家計簿's 並べ方 has, not the browser's own square
// one: the user's call, 2026-12-30: 「32と34をお願い」. Made-up records and a made-up menu only
const { chromium } = require("playwright");
const { phone, seed, P, URL0 } = require("./lib");
const { NOW, data: mk } = require("../press950/seed");
let bad = 0;
const ok = (c, m, x) => { if (!c) { bad++; console.log("FAIL " + m, x === undefined ? "" : JSON.stringify(x)); } else console.log("ok " + m); };
const style = (p, id) => p.evaluate((id) => { const e = document.getElementById(id), c = getComputedStyle(e), r = e.getBoundingClientRect(); return { radius: c.borderTopLeftRadius, bw: c.borderTopWidth, bc: c.borderTopColor, bg: c.backgroundColor, pad: c.paddingLeft, fg: c.color, fs: parseFloat(c.fontSize), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), w: innerWidth, chev: c.backgroundImage !== "none" }; }, id);
(async () => {
  const b = await chromium.launch(); const errs = [];
  await Promise.all(["light", "dark"].map(async (colorScheme) => {
    const p = await phone(b, NOW, { colorScheme }); p.setDefaultTimeout(8000);
    await seed(p, mk(), "diet"); await p.evaluate((k) => localStorage.setItem(k, "workout"), P + "dietPart"); await p.goto(URL0 + "#diet"); await p.reload(); await p.waitForTimeout(1200);
    await p.locator("#woChartPick").scrollIntoViewIfNeeded();
    const a = await style(p, "woChartPick"), m = await style(p, "mo3Sort");
    ok(a.radius === "10px" && a.bw === "1px" && ["radius", "bw", "bc", "bg", "pad", "fg"].every((k) => a[k] === m[k]), colorScheme + ": the frame 家計簿's 並べ方 has", { a, m });
    ok(a.h === 44 && a.fs >= 16 && a.chev && a.l >= 16 && a.r <= a.w - 16, colorScheme + ": 44px to press, 16px words, its ⌄, in the card", a);
    const opts = await p.evaluate(() => [...document.getElementById("woChartPick").options].filter((o) => !o.disabled).map((o) => o.value));
    const chart = () => p.evaluate(() => document.getElementById("woChartPick").closest(".card, section").innerHTML.replace(/<select[\s\S]*?<\/select>/, "").length + "|" + document.getElementById("woChartPick").value);
    const was = await chart(); await p.selectOption("#woChartPick", opts.find((v) => v !== was.split("|")[1])); await p.waitForTimeout(500);
    ok(opts.length > 1 && (await chart()) !== was, colorScheme + ": another picked, another chart", [opts.length]);
    errs.push(...p.errs);
  }));
  ok(!errs.length, "no errors", errs.slice(0, 3));
  await b.close(); console.log(bad ? `FAIL ${bad}` : "ALL OK"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log("FAIL", e.message.slice(0, 300)); process.exit(1); });
