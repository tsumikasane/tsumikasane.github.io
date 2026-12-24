// つみかさね: 記念日 (a name and a day of the year put in in the gear) taken out whole at the user's call (2026-12-24, 「「記念日 名前 日付
// 登録する」機能を削除して」; till then this looked at its words alone, taken out 2026-12-01). With one put in before, its day today: in the
// gear no heading, list nor form, 見え方と音 right under スタンプカード; on the page no line of it, nothing said, つみねこ in no party hat; on
// 記録's page of the day not named. What was put in stays with the account. Kept: はじめてからの記念日 (the 100th day: its line, pressed,
// the party hat). 320 wide, dark: the same, no sideways scroll. No errors; the real notification server never asked. Made-up records
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-10-08", FIRST = "2026-07-01", T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`); // (10/8 the 100th day from 7/1; no hat of a season's then)
const ANNIV = { id: "tsumiAnniv", items: [{ id: "a1", name: "例のお祝い", md: DAY.slice(5) }], updatedAt: 1 };
const meal = (id, d) => ({ id, date: d, slot: "朝食", text: "例のごはん", createdAt: T(d, 8) });
const saved = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]")).find((x) => x.id === "tsumiAnniv") || null, P);
const said = (p) => p.evaluate(() => window.__said.join("｜"));
const hats = (p) => p.evaluate(() => window.__hat);
const side = (p) => p.evaluate(() => { const s = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, s.open ? s.scrollWidth - s.clientWidth : 0); });
async function device(b, meals, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test"; window.__said = []; window.__hat = 0;
    // what is said at the foot, all of it; and the party hat's fills (its orange) on the stairs
    addEventListener("DOMContentLoaded", () => { const s = document.getElementById("status"); if (s) new MutationObserver(() => window.__said.push(s.textContent)).observe(s, { childList: true, subtree: true, characterData: true }); });
    const C = CanvasRenderingContext2D.prototype, fill = C.fill;
    C.fill = function (...a) { if (this.canvas?.id === "tsumiCanvas" && String(this.fillStyle).toLowerCase() === "#ff9f0a") window.__hat++; return fill.apply(this, a); };
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals, settings: [ANNIV] }, "tsumi"); await p.waitForTimeout(2300);
  return p;
}
const gear = (p) => p.evaluate(() => {
  const stamp = document.getElementById("ts9Stamp"), shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none", box = document.getElementById("daySheet");
  let n = stamp.nextElementSibling; while (n && !shown(n)) n = n.nextElementSibling;
  const chal = document.getElementById("tsumiChal"), gap = (a, z) => Math.round(z.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  return { ids: ["tsumiAnnivHead", "tsumiAnnivList", "tsumiAnnivForm", "tsumiAnnivFoot"].filter((k) => document.getElementById(k)), text: /記念日|例のお祝い|登録する/.test(box.innerText), next: n?.id, gap: gap(stamp, n), ref: gap(chal, document.getElementById("ts9StampHead")) };
});
(async () => {
  const b = await chromium.launch();
  const p = await device(b, [meal("m0", "2026-10-07"), meal("m1", DAY)]);
  ok(!(await p.$("#tsumiAnnivLine")) && !(await p.evaluate(() => document.getElementById("sec-tsumi")?.innerText || document.body.innerText)).includes("例のお祝い"), "1. its day today: no line of it on the page");
  ok(!/例のお祝い|おめでとう/.test(await said(p)), "2. nothing said of it", await said(p));
  ok((await hats(p)) === 0, "3. つみねこ in no party hat", await hats(p));
  await p.click("#tsumiSettings"); await p.waitForTimeout(800);
  const g = await gear(p);
  ok(!g.ids.length && !g.text, "4. the gear: no 記念日, 名前, 日付, 登録する, nor the one put in", g);
  ok(g.next === "tsumiLookHead" && g.gap === g.ref, "5. 見え方と音 right under スタンプカード, as far as スタンプカード under 30日チャレンジ", g);
  await p.click("#sheetDone"); await p.waitForTimeout(600);
  await p.locator("button", { hasText: "その日をまとめて見る" }).first().click(); await p.waitForTimeout(1000);
  const note = await p.evaluate(() => document.getElementById("recDayNote")?.innerText ?? null);
  ok(note !== null && !/記念日|例のお祝い/.test(note), "6. 記録's page of the day: not named", note);
  ok(JSON.stringify(await saved(p)) === JSON.stringify(ANNIV), "7. what was put in: kept with the account", await saved(p));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // はじめてからの記念日 stays; 320 wide, dark
  const q = await device(b, [meal("m0", FIRST), meal("m1", DAY)], { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok((await q.textContent("#tsumiStartBtn")) === "きょうはつみかさねをはじめて100日目。おめでとう！" && (await said(q)).includes("つみかさねをはじめて100日目") && !(await said(q)).includes("例のお祝い") && (await hats(q)) > 0, "8. the 100th day: its line, said, the party hat, as before", [await said(q), await hats(q)]);
  await q.click("#tsumiStartBtn"); await q.waitForTimeout(400);
  ok((await q.isVisible("#nekoSay")) && (await q.textContent("#nekoSaySr")).includes("100日目！おめでとう！"), "9. pressed: つみねこ says it, as before", await q.textContent("#nekoSaySr"));
  await q.click("#tsumiSettings"); await q.waitForTimeout(800);
  const g2 = await gear(q);
  ok(!g2.ids.length && !g2.text && g2.next === "tsumiLookHead" && (await side(q)) <= 0, "10. 320 wide, dark: the gear the same, no sideways scroll", [g2, await side(q)]);
  ok(!q.errs.length && !q.real.length, "no page errors at 320 dark, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
