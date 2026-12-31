// 全体: the page showing comes first, and the heavy pages not showing are drawn a moment after it (renderAll, drawLater), at the
// app's start and after every change to the records: the user's call, 2026-12-31: 「てかなんかアプリの立ち上げ重くない？調べて修正して」.
// Whoever is quicker finds them drawn all the same. Made-up records only
const { chromium } = require("playwright");
const { phone, seed, P, URL0 } = require("./lib");
const { NOW, data: mk } = require("../press950/seed");
let bad = 0;
const ok = (c, m, x) => { if (!c) { bad++; console.log("FAIL " + m, x === undefined ? "" : JSON.stringify(x)); } else console.log("ok " + m); };
const FAR = { diet: "mealList", study: "studyList", money: "exList", goal: "goalList", calendar: "calGrid" };
(async () => {
  const b = await chromium.launch(), errs = [];
  const open = async (hash, init) => { const p = await phone(b, NOW); p.setDefaultTimeout(8000); await seed(p, mk(), "home"); await p.evaluate(([a, c]) => { localStorage.setItem(a + "dietPart", "meal"); localStorage.setItem(a + "moneyPart", "book"); }, [P]); await p.addInitScript(init, FAR); await p.goto("about:blank"); await p.goto(URL0 + "#" + hash); await p.waitForTimeout(900); return p; };
  // 1. as the app starts: きょう is there, the others not yet; a moment later they are
  let p = await open("home", (FAR) => { window.__n = () => Object.fromEntries(Object.entries(FAR).map(([k, id]) => [k, document.getElementById(id)?.childElementCount ?? -1])); document.addEventListener("DOMContentLoaded", () => { if (document.getElementById("sec-home")) window.__at0 = { ...window.__n(), home: document.getElementById("sec-home").innerText.trim().length }; }); });
  let r = await p.evaluate(() => ({ at0: window.__at0, now: window.__n() }));
  ok(r.at0.home > 20 && ["diet", "study", "money", "goal"].every((k) => r.at0[k] === 0), "1. きょう first, the pages not showing not drawn yet", r.at0);
  ok(Object.keys(FAR).every((k) => r.now[k] > 0), "1. a moment later they are", r.now);
  // 2. each of them as it was drawn unseen is what it is once opened
  const words = () => p.evaluate((far) => Object.fromEntries(Object.entries(far).map(([k, id]) => [k, document.getElementById(id).textContent])), FAR);
  const unseen = await words();
  for (const k of Object.keys(FAR)) { await p.evaluate((k) => { location.hash = k; }, k); await p.goto(URL0 + "#" + k); await p.reload(); await p.waitForTimeout(500); const seen = (await words())[k]; ok(seen === unseen[k] && seen.length > 0, `2. ${k}: the same as when it is opened`, [unseen[k].slice(0, 80), seen.slice(0, 80)]); }
  errs.push(...p.errs); await p.context().close();
  // 3. another page's button pressed the moment the app is there: that page whole, at once
  p = await open("home", () => { document.addEventListener("DOMContentLoaded", () => { const go = document.querySelector('button[data-tab="calendar"]'); if (!go) return; go.click(); const s = document.getElementById("sec-calendar"); window.__cal = { shown: !s.hidden, cells: document.getElementById("calGrid").childElementCount }; }); });
  r = await p.evaluate(() => window.__cal); ok(r?.shown && r.cells > 20, "3. カレンダー pressed at once: there, its days drawn", r);
  errs.push(...p.errs); await p.context().close();
  // 4. a record put in by another tab while きょう shows: on its page, even opened in the same moment
  p = await open("home", () => {});
  r = await p.evaluate(([P, day]) => { const k = P + "expenses", l = JSON.parse(localStorage.getItem(k)); l.push({ id: "new1", date: day, kind: "out", category: "食費", amount: 4321, memo: "例の新しい店", createdAt: Date.now() }); localStorage.setItem(k, JSON.stringify(l)); window.dispatchEvent(new StorageEvent("storage", { key: k })); const before = document.getElementById("exList").textContent.includes("例の新しい店"); document.body.click(); return { before, after: document.getElementById("exList").textContent.includes("例の新しい店") }; }, [P, "2026-12-29"]);
  ok(!r.before && r.after, "4. a record from another tab: drawn as soon as anything is pressed", r);
  errs.push(...p.errs); ok(!errs.length, "no errors", errs.slice(0, 3));
  await b.close(); console.log(bad ? `FAIL ${bad}` : "ALL OK"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log("FAIL", e.message.slice(0, 300)); process.exit(1); });
