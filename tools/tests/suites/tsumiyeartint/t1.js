// つみかさね (the user's calls, 2026-12-21, IMG_1504 and IMG_1505): round the turn of the year, 「2026年のつみかさねをふりかえる」
// at the foot of the stairs is the light green button (案B: a capsule, the accent's colour on its light tint), in the card, and
// pressed, the year's page opens. A 家計簿 block no longer offers 「きょうも同じものを家計簿に」 (none of the 家計簿's records
// added), nor (2026-12-23, IMG_1632) a 食事 block 「きょうも同じ食事を記録（○ 回）」 (none of the 食事 added); a 運動 or 勉強 block still
// offers its own 「きょうも同じ…」. 「その日をまとめて見る」 under a block's words is that light green button too (2026-12-23, IMG_1633),
// at the right as before; pressed, the day opens in 記録. 320 wide, dark: the same, nothing out sideways.
// The values are made up (例のパン…). No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const shot = (p, name) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const today = "2026-12-21", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const expenses = [{ id: "e1", date: "2026-12-20", kind: "out", category: "食費", amount: 500, memo: "例のパン", createdAt: T("2026-12-20", "12:00") }];
const meals = [{ id: "m1", date: "2026-12-19", slot: "朝食", text: "例のパン", kcal: 300, createdAt: T("2026-12-19", "07:30") }];
const workouts = [{ id: "w1", date: "2026-12-18", type: "ランニング", minutes: 20, km: 3, createdAt: T("2026-12-18", "18:00") }];
const study = [{ id: "s1", date: "2026-12-17", minutes: 30, createdAt: T("2026-12-17", "21:00") }];
const DATA = { expenses, meals, workouts, study };
async function guard(p) {
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
}
async function device(b, opts = {}) {
  const p = await phone(b, at("20:00", today), { deviceScaleFactor: 1, ...opts });
  await guard(p);
  await seed(p, DATA, "tsumi"); await wait(p, 1600);
  return p;
}
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
// the button at the foot, against a light green button made the same way on the page (the look of 案B)
const look = (p, id = "tsumiYearBtn") => p.evaluate((id) => {
  const b = document.getElementById(id), line = b.parentElement;
  const probe = document.createElement("button"); probe.className = "btn tint"; probe.textContent = "見本"; line.parentElement.append(probe);
  const s = getComputedStyle(b), q = getComputedStyle(probe), r = b.getBoundingClientRect();
  const card = b.closest(".card, section, .tsumi-card"), cr = card?.getBoundingClientRect();
  const out = { cls: b.className, shown: !line.hidden && b.getClientRects().length > 0, text: b.textContent.trim(),
    color: s.color, bg: s.backgroundColor, qColor: q.color, qBg: q.backgroundColor, weight: Number(s.fontWeight), h: Math.round(r.height),
    radius: parseFloat(s.borderTopLeftRadius), border: s.borderTopStyle === "none" || parseFloat(s.borderTopWidth) === 0 ? "none" : s.borderTopColor,
    qBorder: q.borderTopStyle === "none" || parseFloat(q.borderTopWidth) === 0 ? "none" : q.borderTopColor, under: s.textDecorationLine,
    inCard: !!cr && r.left >= cr.left - 0.5 && r.right <= cr.right + 0.5 && r.top >= cr.top - 0.5 && r.bottom <= cr.bottom + 0.5, card: card?.className || null,
    lines: (() => { const rg = document.createRange(); rg.selectNodeContents(b); return new Set([...rg.getClientRects()].map((x) => Math.round(x.top))).size; })(), over: b.scrollWidth - b.clientWidth,
    l: Math.round(r.left), rr: Math.round(r.right), w: innerWidth, side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  probe.remove();
  return out;
}, id);
async function checkTint(p, m, id, words) {
  await p.evaluate((id) => document.getElementById(id)?.scrollIntoView({ block: "center" }), id); await wait(p, 400);
  const l = await look(p, id);
  ok(l.shown && l.text === words, `${m}: 「${words}」 there`, l);
  ok(/\bbtn\b/.test(l.cls) && /\btint\b/.test(l.cls) && !/\blink-btn\b/.test(l.cls), `${m}: the light green button (btn tint), not words alone`, l.cls);
  ok(l.color === l.qColor && l.bg === l.qBg && l.bg !== "rgba(0, 0, 0, 0)" && l.border === l.qBorder, `${m}: the colours of the light green button (案B)`, { color: l.color, bg: l.bg, want: [l.qColor, l.qBg], border: [l.border, l.qBorder] });
  ok(l.h >= 40 && l.radius >= l.h / 2 - 1 && l.weight >= 600 && !/underline/.test(l.under), `${m}: a capsule, 40 high at least, the words bold, no underline`, { h: l.h, radius: l.radius, weight: l.weight, under: l.under });
  ok(l.lines === 1 && l.over <= 0, `${m}: the words on one line, all of them in sight`, { lines: l.lines, over: l.over });
  ok(l.inCard && l.l >= 0 && l.rr <= l.w && l.side <= 0, `${m}: in the card, nothing out sideways`, { inCard: l.inCard, card: l.card, l: l.l, r: l.rr, w: l.w, side: l.side });
  return l;
}
// 「その日をまとめて見る」 under a block's words: the light green button, at the right end where the words were; pressed, the day
async function checkDay(p, m) {
  const l = await checkTint(p, m, "tsumiDayAll", "その日をまとめて見る");
  const at = await p.evaluate(() => { const r = (e) => e.getBoundingClientRect(), b = r(document.getElementById("tsumiDayAll")), a = r(document.querySelector(".tsumi-acts")), t = r(document.getElementById("tsumiTip")), y = r(document.getElementById("tsumiYearBtn")); return { right: Math.round(a.right - b.right), under: Math.round(b.top - t.bottom), room: Math.round(y.top - b.bottom) }; });
  ok(at.right === 0 && at.under >= 0 && at.room >= 8, `${m}: at the right as before, under the words, clear of the button under it`, { at, l: l.l });
  await shot(p, `tsumidaytint-${m.replace(/\W+/g, "-")}`);
  await p.click("#tsumiDayAll"); await wait(p, 1000);
  ok(await p.evaluate(() => document.documentElement.dataset.tab) === "recday", `${m}: pressed, the day in 記録`, await p.evaluate(() => document.documentElement.dataset.tab));
}
async function checkButton(p, m) {
  await checkTint(p, m, "tsumiYearBtn", "2026年のつみかさねをふりかえる");
  await shot(p, `tsumiyeartint-${m.replace(/\W+/g, "-")}`);
  await p.click("#tsumiYearBtn"); await wait(p, 900);
  ok(await p.evaluate(() => document.documentElement.dataset.tab) === "tsumiyear" && (await txt(p, "#tyTitle")) === "2026年のつみかさね", `${m}: pressed, the year's page (2026年のつみかさね)`, { tab: await p.evaluate(() => document.documentElement.dataset.tab), title: await txt(p, "#tyTitle") });
}
// the block of a kind, by going back one by one (as tsumi7)
async function toKind(p, kind) {
  for (let i = 0; i < 8 && !((await txt(p, "#tsumiTip")) || "").startsWith(kind); i++) { await p.click("#tsumiPrev"); await wait(p, 250); }
  return (await txt(p, "#tsumiTip")) || "";
}
const acts = (p) => p.evaluate(() => [...document.querySelectorAll(".tsumi-acts button")].filter((x) => !x.hidden && x.getClientRects().length).map((x) => x.textContent.trim()));
const count = (p, k) => p.evaluate(({ P, k }) => (JSON.parse(localStorage.getItem(P + k) || "[]") || []).length, { P, k });

(async () => {
  const b = await chromium.launch();
  // 1. a phone: the button at the foot, pressed
  let p = await device(b);
  await checkButton(p, "1. phone");
  clean(p, "1");
  await p.context().close();

  // 2. the blocks: 家計簿's has no 「きょうも同じものを家計簿に」, the others keep theirs
  p = await device(b);
  const n0 = await count(p, "expenses");
  const tipM = await toKind(p, "家計簿");
  const a = await acts(p);
  ok(tipM.startsWith("家計簿") && await p.evaluate(() => document.getElementById("tsumiAgain").hidden) && !a.some((x) => x.includes("家計簿に")) && !(await p.evaluate(() => document.querySelector(".tsumi-acts").innerText)).includes("きょうも同じものを家計簿に"),
    "2. a 家計簿 block: no 「きょうも同じものを家計簿に」", { tip: tipM, acts: a });
  await p.click("#tsumiAgain", { force: true, timeout: 1500 }).catch(() => {}); await wait(p, 500);
  ok((await count(p, "expenses")) === n0 && n0 === 1, "2. none of the 家計簿's records added", { was: n0, now: await count(p, "expenses") });
  const tipF = await toKind(p, "食事");
  const f0 = await count(p, "meals"), aF = await acts(p);
  ok(tipF.startsWith("食事") && await p.isHidden("#tsumiAgain") && !aF.some((x) => x.includes("同じ")) && aF.includes("その日をまとめて見る"), "2. a 食事 block: no 「きょうも同じ食事を記録（○ 回）」", { tip: tipF, acts: aF });
  await p.click("#tsumiAgain", { force: true, timeout: 1500 }).catch(() => {}); await wait(p, 500);
  ok((await count(p, "meals")) === f0 && f0 === 1, "2. none of the 食事 added", { was: f0, now: await count(p, "meals") });
  const tipW = await toKind(p, "運動");
  ok(tipW.startsWith("運動") && (await txt(p, "#tsumiAgain")) === "きょうも同じ運動を記録" && await p.isVisible("#tsumiAgain"), "2. a 運動 block: 「きょうも同じ運動を記録」 still there", { tip: tipW, again: await txt(p, "#tsumiAgain") });
  const tipS = await toKind(p, "勉強");
  ok(tipS.startsWith("勉強") && (await txt(p, "#tsumiAgain")) === "きょうも同じ勉強を記録" && await p.isVisible("#tsumiAgain"), "2. a 勉強 block: 「きょうも同じ勉強を記録」 still there", { tip: tipS, again: await txt(p, "#tsumiAgain") });
  clean(p, "2");
  await p.context().close();

  // 2b. 「その日をまとめて見る」, light green
  p = await device(b);
  await toKind(p, "食事"); await checkDay(p, "2b. phone");
  clean(p, "2b"); await p.context().close();
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await toKind(p, "食事"); await checkDay(p, "2b. 320 dark");
  clean(p, "2b. 320"); await p.context().close();

  // 3. 320 wide, dark
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await checkButton(p, "3. 320 dark");
  clean(p, "3");
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
