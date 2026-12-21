// つみかさね (the user's call, 2026-12-21, IMG_1561: 「「いちばん多いのは ToDo（1 こ）」この文言を削除して」): 種類 has no
// 「いちばん多いのは ○○（○ こ）」 over its pillars. The pillars as before (「日記 6 こ」「食事 3 こ」, the counts over them), the
// row a little under the 階段・種類 switch; a pillar pressed still lights its kind on the stairs. Six days of 日記 and three of
// 食事 (made up). Light, and 320 wide dark; nothing out sideways. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const shot = (p, name) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const today = "2026-12-21", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00+09:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }); };
const JOURNAL = [...Array(6)].map((_, i) => { const d = add(today, i - 5); return { id: d, date: d, text: "例の日記", createdAt: T(d, "22:00") }; });
const MEALS = [...Array(3)].map((_, i) => { const d = add(today, -i); return { id: "m" + i, date: d, slot: "夕食", text: ["カレー", "うどん", "ラーメン"][i], createdAt: T(d, "19:00") }; });
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
const shown = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden"; }, sel);
const kinds = (p) => p.evaluate(() => {
  const box = document.getElementById("tsumiCal"), sw = document.getElementById("tsumiViews"), row = box.querySelector(".ts-pillars-row"), top = box.querySelector(".ts-pillar-top");
  return { text: box.innerText.replace(/\s+/g, ""), line: !!box.querySelector(".ts-pillars-line"),
    pillars: [...box.querySelectorAll(".ts-pillar")].map((x) => x.getAttribute("aria-label")), counts: [...box.querySelectorAll(".ts-pillar .n")].map((x) => x.textContent),
    gap: row && sw ? Math.round(row.getBoundingClientRect().top - sw.getBoundingClientRect().bottom) : null,
    over: top && sw ? Math.round(top.getBoundingClientRect().top - sw.getBoundingClientRect().bottom) : null, side: document.documentElement.scrollWidth - innerWidth };
});
async function run(b, name, opts) {
  const p = await device(b, opts);
  await seed(p, { journal: JOURNAL, meals: MEALS }, "tsumi"); await wait(p, 1500);
  await p.click('#tsumiViews button[data-view="kinds"]'); await wait(p, 700);
  const k = await kinds(p);
  await shot(p, `tsumipillarnoline-${name}`);
  ok(!k.line && !k.text.includes("いちばん多いのは") && !/（\d+こ）/.test(k.text), `${name}: no 「いちばん多いのは ○○（○ こ）」 over the pillars`, k);
  ok(k.pillars.includes("日記 6 こ") && k.pillars.includes("食事 3 こ") && k.counts.includes("6") && k.counts.includes("3"), `${name}: the pillars as before, their counts over them`, k);
  ok(k.gap !== null && k.gap >= 0 && k.gap <= 30 && k.over > 0, `${name}: the row a little under the switch, the pillars below it`, k);
  ok(k.side <= 0, `${name}: nothing out sideways`, k.side);
  await p.locator("#tsumiCal .ts-pillar", { hasText: "日記" }).click(); await wait(p, 900);
  const tip = await p.evaluate(() => document.getElementById("tsumiTip").innerText.replace(/\s+/g, " ").trim());
  ok(await shown(p, "#tsumiCanvas") && !(await shown(p, "#tsumiCal .ts-pillars")) && tip.startsWith("日記"), `${name}: a pillar pressed still lights its kind on the stairs`, tip);
  ok(!p.errs.length && !p.real.length, `${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await run(b, "light", {});
  await run(b, "320-dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
