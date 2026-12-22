// つみかさね：きょうの記録の「毎日記録するものを選ぶ」 (the user's call, 2026-12-19: 「「毎日記録するものを選ぶ」のボタンを
// 薄緑色のボタンに修正して」): a light green capsule as 案B (.btn.tint, green words till then), the same ground and ink as the
// app's other light green capsules, under the tile's name, inside the tile; both where it shows (nothing kept nor picked, and
// the kinds kept lately). Pressed: つみかさね's settings at 毎日記録するもの, as before. 毎日記録するものを変える, under the
// checklist once kinds are picked, moved to the settings (the user's call, 2026-12-23): not on the tile; there, each kind's
// switch as before, one turned on and one off seen on the tile. 320 wide and dark: the same, no sideways scroll. No errors; the
// real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const today = "2026-12-19", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const MEALS = [{ id: "m1", date: today, slot: "朝食", text: "パン", createdAt: T(today, "08:00") }];
const JOURNAL = [{ id: "2026-12-17", date: "2026-12-17", text: "例の日記", createdAt: T("2026-12-17", "21:00") }];
const PICKED = [{ id: "recRemind", on: true, kinds: ["journal", "meal"], times: ["21:00"], updatedAt: 1 }];
const TILE = '#tsTiles [data-tile="h3recs"]';
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", today), o);
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "tsumi"); await wait(p, 1200);
  return p;
}
// the tile's button: its words, classes, ground and ink, height, where it is against the name and the tile; a light green
// capsule of the app's own (.btn.tint, made beside it and taken away) to hold it to; the kinds kept lately; sideways scroll
const look = (p) => p.evaluate((TILE) => {
  const tile = document.querySelector(TILE), btn = tile?.querySelector(".h3-recs-set"), head = tile?.querySelector(".tile-head");
  if (!btn) return null;
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "見本"; btn.parentElement.append(ref);
  const cs = (x) => { const s = getComputedStyle(x); return { bg: s.backgroundColor, ink: s.color }; };
  const r = cs(ref); ref.remove();
  const q = btn.getBoundingClientRect(), t = tile.getBoundingClientRect(), h = head.getBoundingClientRect();
  return { tab: document.documentElement.dataset.tab, words: btn.textContent.trim(), cls: btn.className, ...cs(btn), ref: r,
    h: Math.round(q.height), l: Math.round(q.left), rt: Math.round(q.right), top: Math.round(q.top), bot: Math.round(q.bottom),
    tl: Math.round(t.left), tr: Math.round(t.right), tb: Math.round(t.bottom), headBot: Math.round(h.bottom),
    kinds: [...tile.querySelectorAll(".h3-rec")].map((x) => x.dataset.k).sort().join(), checks: tile.querySelectorAll(".h3-check-go, .h3-check").length,
    side: document.documentElement.scrollWidth - innerWidth };
}, TILE);
const tint = (v, words) => !!v && v.tab === "tsumi" && v.words === words && /\bbtn\b/.test(v.cls) && /\btint\b/.test(v.cls) && !/\blink-btn\b/.test(v.cls)
  && v.bg === v.ref.bg && v.ink === v.ref.ink && v.h >= 40;
const placed = (v) => !!v && v.top >= v.headBot && v.l >= v.tl && v.rt <= v.tr && v.bot <= v.tb && v.side <= 0;

(async () => {
  const b = await chromium.launch();

  // 1. nothing kept nor picked: 毎日記録するものを選ぶ a light green capsule, under the name, inside the tile
  const p = await device(b, {});
  const v = await look(p);
  ok(tint(v, "毎日記録するものを選ぶ"), "1. nothing kept nor picked: 毎日記録するものを選ぶ a light green capsule (.btn.tint), the same ground and ink as the others", v);
  ok(placed(v), "1. under the tile's name, inside the tile, no sideways scroll", v);
  await shot(p, TILE, "recspicktint-empty");

  // 2. pressed: つみかさね's settings at 毎日記録するもの, as before (as near the top as the sheet goes: at its end, the whole
  // list in view, since 目標's row was taken out, 2026-12-22)
  await p.click(`${TILE} .h3-recs-set`); await wait(p, 900);
  const there = await p.evaluate(() => { const h = document.getElementById("recRemindKindsHead"), r = h?.getBoundingClientRect(), s = document.getElementById("daySheet"), l = document.getElementById("recRemindKinds")?.getBoundingClientRect(); return !!h && r.top > 0 && (r.top < 320 || (s.scrollTop + s.clientHeight >= s.scrollHeight - 1 && l.bottom <= innerHeight)); });
  ok(there, "2. pressed: つみかさね's settings, at 毎日記録するもの, as before");

  // 3. kinds kept lately (日記, 食事), none picked: the kinds as before and the same light green capsule
  const q = await device(b, { meals: MEALS, journal: JOURNAL });
  const w = await look(q);
  ok(tint(w, "毎日記録するものを選ぶ") && placed(w) && w.kinds === "journal,meal", "3. kinds kept lately: the kinds as before, 毎日記録するものを選ぶ the same light green capsule, inside the tile", w);
  await shot(q, TILE, "recspicktint-kept");

  // 4. kinds picked: the checklist, 毎日記録するものを変える nowhere on the tile or the page, nothing left under the last row
  const r = await device(b, { settings: PICKED });
  const list = () => r.evaluate((TILE) => { const t = document.querySelector(TILE), l = t?.querySelector(".h3-checks"), q = l?.getBoundingClientRect(); return !l ? null : { kinds: [...l.children].map((x) => x.dataset.k).join(), set: !!t.querySelector(".h3-recs-set"), words: document.body.innerText.includes("毎日記録するものを変える"), last: l === t.lastElementChild || l === l.parentElement.lastElementChild, below: Math.round(t.getBoundingClientRect().bottom - q.bottom), side: document.documentElement.scrollWidth - innerWidth }; }, TILE);
  const x = await list();
  ok(!!x && x.kinds === "journal,meal" && !x.set && !x.words && x.last && x.below >= 8 && x.below <= 28 && x.side <= 0, "4. kinds picked: the checklist alone, 毎日記録するものを変える not there", x);
  await shot(r, TILE, "recspicktint-picked");
  // ... the settings by the gear: 毎日記録するもの, a switch for each kind, those picked on; 食事 off and 勉強 on: the tile so
  await r.evaluate(() => document.getElementById("tsumiSettings").scrollIntoView({ block: "center" }));
  await r.click("#tsumiSettings"); await wait(r, 700);
  await r.evaluate(() => document.getElementById("recRemindKindsHead").scrollIntoView()); await wait(r, 300);
  const set = await r.evaluate(() => { const h = document.getElementById("recRemindKindsHead"), q = h.getBoundingClientRect(); return { head: h.textContent, seen: q.height > 0 && q.top >= 0 && q.bottom <= innerHeight, on: [...document.querySelectorAll("#recRemindKinds input")].filter((i) => i.checked).map((i) => i.id).join() }; });
  ok(set.head === "毎日記録するもの" && set.seen && set.on === "recKind_journal,recKind_meal", "4. the settings: 毎日記録するもの, those picked on", set);
  await shot(r, "#daySheet", "recspicktint-settings");
  await r.click("label[for=recKind_meal]"); await r.click("label[for=recKind_study]"); await wait(r, 300);
  await r.click("#sheetDone"); await wait(r, 700);
  const x2 = await list();
  ok(x2?.kinds === "journal,study", "4. 食事 off and 勉強 on there: the tile so", x2);

  // 5. 320 wide, dark: the same light green capsule, its own dark ground or ink, inside the tile
  const s = await device(b, {}, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const y = await look(s);
  ok(tint(y, "毎日記録するものを選ぶ") && placed(y), "5. 320 wide, dark: the same light green capsule, under the name, inside the tile, no sideways scroll", y);
  ok(!!y && (y.bg !== v.bg || y.ink !== v.ink), "5. dark: its own ground or ink, as the app's other light green capsules", { light: v, dark: y });
  await shot(s, TILE, "recspicktint-dark");

  // 6. no errors; the real notification server never asked
  const all = [p, q, r, s];
  ok(all.every((z) => !z.errs.length && !z.real.length), "6. no page errors, the real notification server never asked", all.map((z) => ({ errs: z.errs, real: z.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
