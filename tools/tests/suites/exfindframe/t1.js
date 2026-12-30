// 家計簿's 明細を探す (#exFind) in the frame of 並べ方 under it, not the browser's own square one: the user's call, 2026-12-30:
// 「36をお願い」. What it finds is as it was. Made-up records only
const { chromium } = require("playwright");
const { phone, seed, P, URL0 } = require("./lib");
const { NOW, data: mk } = require("../press950/seed");
let bad = 0;
const ok = (c, m, x) => { if (!c) { bad++; console.log("FAIL " + m, x === undefined ? "" : JSON.stringify(x)); } else console.log("ok " + m); };
const style = (p, id) => p.evaluate((id) => { const e = document.getElementById(id), c = getComputedStyle(e), r = e.getBoundingClientRect(); return { radius: c.borderTopLeftRadius, bw: c.borderTopWidth, bs: c.borderTopStyle, bc: c.borderTopColor, bg: c.backgroundColor, fg: c.color, pad: parseFloat(c.paddingLeft), fs: parseFloat(c.fontSize), h: Math.round(r.height), l: Math.round(r.left), r: Math.round(r.right), w: innerWidth }; }, id);
(async () => {
  const b = await chromium.launch(); const errs = [];
  await Promise.all([["light", 393], ["dark", 320]].map(async ([colorScheme, width]) => {
    const p = await phone(b, NOW, { colorScheme, viewport: { width, height: 800 } }); p.setDefaultTimeout(8000);
    await seed(p, mk(), "money"); await p.evaluate((k) => localStorage.setItem(k, "book"), P + "moneyPart"); await p.goto(URL0 + "#money"); await p.reload(); await p.waitForTimeout(1000);
    await p.locator("#exFind").scrollIntoViewIfNeeded();
    const f = await style(p, "exFind"), m = await style(p, "mo3Sort");
    ok(f.radius === "10px" && f.bw === "1px" && ["radius", "bw", "bs", "bc", "bg", "fg"].every((k) => f[k] === m[k]), colorScheme + ": the frame 並べ方 under it has", { f, m });
    ok(f.h === 44 && f.fs >= 16 && f.pad >= 10 && f.l === m.l && f.r <= f.w - 16, colorScheme + ": 44px to press, 16px words, off the frame's edge, in the card", { f, m });
    const rows = () => p.evaluate(() => document.getElementById("exFind").closest(".card, section").innerText.replace(/\s+/g, " "));
    const all = await rows(); await p.fill("#exFind", "交通費"); await p.waitForTimeout(500); const some = await rows();
    ok(some !== all && some.includes("交通費"), colorScheme + ": a word typed: the 明細 with it, as before", some.slice(0, 160));
    errs.push(...p.errs);
  }));
  ok(!errs.length, "no errors", errs.slice(0, 3));
  await b.close(); console.log(bad ? `FAIL ${bad}` : "ALL OK"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log("FAIL", e.message.slice(0, 300)); process.exit(1); });
