// 天気's page, its top line (the user's call, 2027-01-02, tools/REMOVED.md): the place's name alone. 共有's mark (the day as a
// picture to send), 「○:○○ に更新」 and 更新 nowhere, on today, on another day, while the forecast is being asked for, and with
// none to be had; かんたん表示 under it as before, clear of it. The forecast is still got afresh: an hour on, as the page is
// opened, and by the page pulled down, also after it could not be had. 320 dark: the same, no sideways scroll
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../weather7/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 600) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
async function open(b, o = {}, mode = "ok") {
  const p = await phone(b, new Date(`${D.DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.setDefaultTimeout(8000); p.real = []; p.asked = 0; p.mode = mode; p.slow = 0; p.saved = 0;
  p.on("download", () => p.saved++);
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.route("https://api.open-meteo.com/**", async (r) => {
    const u = r.request().url(), own = u.includes("latitude=35.68&") && u.includes("sunrise") && !u.includes("past_days=31");
    if (own) { p.asked++; if (p.mode === "down") return r.abort(); if (p.slow) await new Promise((z) => setTimeout(z, p.slow)); }
    return r.fulfill(json(u.includes("latitude=43.06,38.27") ? [] : u.includes("latitude=35.68,34.69") ? D.places() : u.includes("latitude=34.69") || u.includes("latitude=35.01") ? D.osaka() : u.includes("past_days=31") ? D.month() : u.includes("forecast_days=16") || u.includes("models=") ? { daily: { time: [] } } : D.forecast()));
  });
  await p.route("https://archive-api.open-meteo.com/**", (r) => r.fulfill(json(D.archive(r.request().url()))));
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json({ hourly: { time: [], pm2_5: [], dust: [] } })));
  await p.route("https://mreversegeocoder.gsi.go.jp/**", (r) => r.fulfill(json({ results: { muniCd: "13101" } })));
  await seed(p, D.all(), "tsumi"); await wait(p, 1200);
  p.cdp = await p.context().newCDPSession(p);
  return p;
}
const page = async (p) => { await p.click('.tile[data-tile="weather"]'); await wait(p, 1800); };
const look = (p) => p.evaluate(() => {
  const sh = document.getElementById("daySheet"), line = sh.querySelector(".wx-place-line"), chip = document.getElementById("wx7Jump"), r = (e) => e && e.getBoundingClientRect(), body = document.getElementById("calPanelBody");
  return { line: line ? line.innerText.trim() : null, in: line ? line.querySelectorAll("button, a").length : null, kids: line ? line.children.length : null, h: line ? Math.round(r(line).height) : null,
    pic: !!document.getElementById("wx8Pic") || !!body.querySelector("[aria-label='天気を画像で送る']"), said: /に更新|更新しています|(^|\n)更新($|\n)/.test(body.innerText),
    gap: line && chip ? Math.round(r(chip).top - r(line).bottom) : null, chip: chip?.innerText.trim() || null, card: body.querySelector(".card.empty")?.innerText.trim() || null, big: !!body.querySelector(".wx-daycard"),
    side: Math.max(document.documentElement.scrollWidth - innerWidth, sh.scrollWidth - sh.clientWidth) };
});
const bare = (s) => s.line === "東京" && s.in === 0 && s.kids === 1 && !s.pic && !s.said && s.side <= 0;
const top = async (p, n) => { const s = await look(p); ok(bare(s) && s.chip === "かんたん表示" && s.gap >= 4 && s.gap <= 20 && s.big, n, s); };
// the sheet pulled down by a finger from its very top
async function pull(p) {
  await p.evaluate(() => document.getElementById("daySheet").scrollTo(0, 0)); await wait(p, 150);
  const at = await p.evaluate(() => { const r = document.querySelector("#daySheet .wx-place-line").getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; });
  const t = (type, pts) => p.cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
  await t("touchStart", [at]); for (let k = 1; k <= 9; k++) { await t("touchMove", [{ x: at.x, y: at.y + 22 * k }]); await wait(p, 16); } await t("touchEnd", []);
}
const toast = (p) => p.evaluate(() => document.getElementById("toast")?.innerText || [...document.querySelectorAll("[role=status]")].map((x) => x.innerText).join("|"));
const said = async (p, w) => { for (let i = 0; i < 40; i++) { const t = await toast(p); if (t.includes(w)) return true; await wait(p, 150); } return toast(p); };
async function main(b) {
  const p = await open(b); await page(p);
  await top(p, "1. today: the place's name alone, かんたん表示 under it");
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + "-393.png" });
  await p.evaluate(() => document.querySelectorAll(".wx-days li button")[1].click()); await wait(p, 500);
  await top(p, "2. another day: the same");
  let n = p.asked; p.slow = 900;
  await pull(p); await wait(p, 500);
  const busy = await look(p), done = await said(p, "更新しました"); await wait(p, 300);
  ok(bare(busy) && p.asked === n + 1 && done === true, "3. pulled down: asked for again, 「更新しました」, nothing on the line meanwhile", { busy, asked: [n, p.asked], done });
  await top(p, "3b. after it: the same"); p.slow = 0;
  await p.keyboard.press("Escape"); await wait(p, 700);
  n = p.asked; await page(p);
  ok(p.asked === n, "4. opened again within the hour: not asked for", [n, p.asked]);
  await p.keyboard.press("Escape"); await wait(p, 700);
  await p.evaluate((P) => { const k = P + "wxData", w = Object.keys(localStorage).find((x) => x === k) || Object.keys(localStorage).find((x) => x.startsWith(P) && /"hourly"/.test(localStorage.getItem(x)) && /"daily"/.test(localStorage.getItem(x))); const d = JSON.parse(localStorage.getItem(w)); d.at -= 61 * 60000; localStorage.setItem(w, JSON.stringify(d)); }, P);
  n = p.asked; await page(p);
  ok(p.asked === n + 1, "4b. opened an hour on: asked for by itself", [n, p.asked]);
  await top(p, "4c. and the line: the same");
  ok(!p.saved && !p.errs.length && !p.real.length, "5. no picture saved, no errors, the real server never asked", [p.saved, p.errs, p.real]);
  await p.context().close();
}
async function down(b) {
  const p = await open(b, {}, "down"); await page(p);
  const s = await look(p);
  ok(bare(s) && /天気を取得できませんでした/.test(s.card || "") && !s.big, "6. none to be had: why, and the place's name alone", s);
  p.mode = "ok"; await pull(p); const done = await said(p, "更新しました"); await wait(p, 400);
  const t = await look(p);
  ok(done === true && bare(t) && t.big, "6b. pulled down once it can be had: there", { done, t });
  ok(!p.real.length, "6c. the real server never asked", p.real);
  await p.context().close();
}
async function small(b) {
  const p = await open(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); await page(p);
  await top(p, "7. 320 dark: the same, no sideways scroll");
  ok(!p.errs.length, "7b. no errors", p.errs);
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await Promise.all([["main", main], ["down", down], ["small", small]].map(([n, f]) => f(b).catch((e) => ok(false, `${n} stopped: ` + e.message.split("\n")[0]))));
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
