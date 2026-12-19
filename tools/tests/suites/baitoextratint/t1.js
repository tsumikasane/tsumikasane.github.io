// 家計簿 バイト: 「その月だけの手当・ボーナスを入れる」 under the month's pay, and 「入れる」 in what it opens, made light green
// capsules as 案B (.btn.tint) at the user's call, 2026-12-20 (green words alone, and a deep green .btn.sm, till then). The
// values here are made up: カフェ (時給 1,000円) paid twice, to the 10th and to the month's end. 1. 393 light: the opener in the
// last block alone (12月後半), the same ground and ink as the app's other light green capsules, at least 40px high, as wide
// as its words at the block's left, a little under what is above it; aria-expanded false. 2. pressed: the name, the amount
// and 入れる (a light green capsule too, not .sm, at least 40px high, on the amount's row, in the card); the name's field
// focused. 3. 入れる with no amount: nothing put in, the amount's field focused. 4. 例の手当 3,000: kept in 家計簿's settings
// (bt7Extra), the block's pay 4,000 → 7,000円, 「例の手当：+3,000 円」 under it, the form closed. 5. 320 wide, dark: both
// capsules with their own dark ground or ink, nothing out sideways. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, start, end) => ({ id, date, start, end, rest: 0, jobId: "j1", createdAt: T0 });
const DATA = {
  shifts: [S("a", "2026-12-05", "17:00", "22:00"), S("c", "2026-12-15", "17:00", "21:00")],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, cutoff: 10, payday: 25, cutoff2: 0, payday2: 10, color: "blue" }], updatedAt: T0 }],
  expenses: [],
};
const OPEN = "その月だけの手当・ボーナスを入れる";
async function device(b, o = {}) {
  const p = await phone(b, new Date("2026-12-20T07:30:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money"); await wait(p, 800);
  await p.click('#moneyParts button[data-part="job"]'); await wait(p, 700);
  return p;
}
// a button by its words in #jobSum: classes, ground and ink against a light green capsule of the app's own (made beside it
// and taken away), height, width, its left against the block's pay, the room above it, in the card; sideways scroll
const look = (p, words) => p.evaluate((words) => {
  const c = document.getElementById("jobSum"), btn = [...c.querySelectorAll("button")].find((x) => x.textContent.trim() === words);
  if (!btn) return { missing: true };
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "見本"; c.append(ref);
  const cs = (x) => { const s = getComputedStyle(x); return { bg: s.backgroundColor, ink: s.color }; };
  const r = cs(ref); ref.remove();
  const q = btn.getBoundingClientRect(), k = c.getBoundingClientRect(), blk = btn.closest(".job-block"), pay = blk?.querySelector(".job-pay")?.getBoundingClientRect();
  const prev = btn.previousElementSibling || btn.parentElement.previousElementSibling, amt = btn.parentElement.querySelector('[data-a="amount"]');
  const w0 = q.width, was = btn.style.width; btn.style.width = "max-content"; const nat = Math.round(w0 - btn.getBoundingClientRect().width); btn.style.width = was;
  return { cls: btn.className, ...cs(btn), ref: r, h: Math.round(q.height), w: Math.round(q.width), cardW: Math.round(k.width), nat,
    left: pay ? Math.round(q.left - pay.left) : null, above: prev ? Math.round(q.top - prev.getBoundingClientRect().bottom) : null,
    row: amt ? Math.abs((q.top + q.bottom) / 2 - (amt.getBoundingClientRect().top + amt.getBoundingClientRect().bottom) / 2) : null,
    inCard: q.left >= k.left && q.right <= k.right && q.top >= k.top && q.bottom <= k.bottom, block: blk?.dataset.pay, expanded: btn.getAttribute("aria-expanded"),
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
}, words);
const tint = (v) => !v.missing && /\bbtn\b/.test(v.cls) && /\btint\b/.test(v.cls) && !/\blink-btn\b|\bsm\b/.test(v.cls)
  && v.bg === v.ref.bg && v.ink === v.ref.ink && v.h >= 40 && v.nat <= 1 && v.w < v.cardW - 20 && v.inCard && v.side <= 0;
const opens = (p) => p.$$eval("#jobSum button", (l) => l.filter((x) => x.textContent.trim() === "その月だけの手当・ボーナスを入れる").map((x) => x.closest(".job-block")?.dataset.pay));
const pays = (p) => p.$$eval("#jobSum .job-block", (l) => l.map((b) => b.querySelector(".job-pay")?.textContent.replace(/\s+/g, "")));
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  // 1. the opener
  let p = await device(b);
  ok(JSON.stringify(await opens(p)) === JSON.stringify(["j1|2026-12|2"]), "1. the opener in the month's last block alone (12月後半), as before", await opens(p));
  const o = await look(p, OPEN);
  ok(tint(o) && Math.abs(o.left) <= 1 && o.above >= 4 && o.expanded === "false",
    "1. その月だけの手当・ボーナスを入れる: a light green capsule (.btn.tint), the same ground and ink as the others, as wide as its words at the block's left, a little under the pay; aria-expanded false", o);
  await shot(p, "#jobSum", "baitoextratint");
  // 2. pressed: the form, 入れる a light green capsule on the amount's row
  await p.locator("#jobSum button", { hasText: OPEN }).click(); await wait(p, 500);
  const f = await p.evaluate(() => { const box = document.querySelector('#jobSum [data-extra="j1|2026-12"]');
    return { box: !!box, name: !!box?.querySelector('[data-a="name"]'), amount: !!box?.querySelector('[data-a="amount"]'), focus: document.activeElement?.dataset?.a || "",
      expanded: [...document.querySelectorAll("#jobSum button")].find((x) => x.textContent.trim() === "その月だけの手当・ボーナスを入れる")?.getAttribute("aria-expanded") }; });
  ok(f.box && f.name && f.amount && f.focus === "name" && f.expanded === "true", "2. pressed: the name and the amount, the name's field focused; aria-expanded true", f);
  const a = await look(p, "入れる");
  ok(tint(a) && a.row !== null && a.row <= 4, "2. 入れる: a light green capsule (.btn.tint, not .sm), the same ground and ink, at least 40px high, on the amount's row, in the card", a);
  await shot(p, "#jobSum", "baitoextratint-open");
  // 3. no amount: nothing put in
  await p.fill('#jobSum [data-extra] [data-a="name"]', "例の手当");
  await p.locator("#jobSum [data-extra] button", { hasText: "入れる" }).click(); await wait(p, 400);
  const n = await p.evaluate((P) => ({ s: localStorage.getItem(P + "settings") || "", focus: document.activeElement?.dataset?.a || "", box: !!document.querySelector("#jobSum [data-extra]") }), P);
  ok(!/例の手当/.test(n.s) && n.focus === "amount" && n.box, "3. 入れる with no amount: nothing put in, the amount's field focused, the form still open", { focus: n.focus, box: n.box });
  // 4. 例の手当 3,000
  await p.fill('#jobSum [data-extra] [data-a="amount"]', "3000");
  await p.locator("#jobSum [data-extra] button", { hasText: "入れる" }).click(); await wait(p, 600);
  const s4 = await p.evaluate((P) => { const all = JSON.parse(localStorage.getItem(P + "settings") || "[]"), x = (Array.isArray(all) ? all : []).find((y) => y.id === "bt7Extra");
    return { items: x ? x.items : null, form: !!document.querySelector("#jobSum [data-extra]"), text: document.getElementById("jobSum").innerText.replace(/\s+/g, " ") }; }, P);
  const put = s4.items && s4.items["j1|2026-12"];
  ok(Array.isArray(put) && put.length === 1 && put[0].name === "例の手当" && put[0].amount === 3000, "4. kept: 例の手当 3,000 in bt7Extra for the month", s4.items);
  ok(JSON.stringify(await pays(p)) === JSON.stringify(["5,000円", "7,000円"]) && /例の手当：\+3,000 ?円/.test(s4.text) && !s4.form,
    "4. 12月後半 4,000 → 7,000円, 「例の手当：+3,000 円」 under it, the form closed", { pays: await pays(p), text: s4.text.slice(0, 200) });
  clean(p, "1-4");
  await p.context().close();

  // 5. 320 wide, dark
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const od = await look(p, OPEN);
  await p.locator("#jobSum button", { hasText: OPEN }).click(); await wait(p, 500);
  const ad = await look(p, "入れる");
  ok(tint(od) && Math.abs(od.left) <= 1 && tint(ad) && ad.row <= 4, "5. 320 wide, dark: both light green capsules, in the card, nothing out sideways", { od, ad });
  ok((od.bg !== o.bg || od.ink !== o.ink) && (ad.bg !== a.bg || ad.ink !== a.ink), "5. dark: their own ground or ink, as the app's other light green capsules", { light: [o.bg, o.ink], dark: [od.bg, od.ink] });
  await shot(p, "#jobSum", "baitoextratint-dark");
  clean(p, "5");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
