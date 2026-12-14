// 家計簿の設定：固定費の「「…」を削除」(the user's call, 2026-12-13: 案B of the five, 「薄赤色のやつだけど、Bでお願い。」): a light red
// capsule with the trash icon, to the left under the card, smaller than the row, with no line over it; its words as before;
// a 44px reach. Pressed: the 固定費 gone, said so, the 明細 already put in kept. 貯金の目標's 「…」を削除: the
// same capsule (since 2026-12-14). Dark and 320 wide: the same in the dark red, nothing out sideways. Made-up names and amounts. No errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T0 = Date.parse("2026-12-01T09:00:00+09:00");
const FIXED = [{ id: "f1", name: "例のサブスク", kind: "out", category: "通信費", amount: 1000, day: 10, method: "", since: "2026-12-01" },
  { id: "f2", name: "例の固定費", kind: "out", category: "住まい", amount: 2000, day: 25, method: "", since: "2026-12-01" }];
const SAVE = [{ id: "s1", name: "例の貯金", target: 50000, since: "2026-12", base: 0, until: "" }];
async function device(b, o = {}) {
  const p = await phone(b, new Date("2026-12-13T12:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [{ id: "fixed", items: FIXED, updatedAt: T0 }, { id: "savings", items: SAVE, updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "money"), P); await p.reload(); await wait(p, 900);
  await p.click("#moneySettings"); await wait(p, 700);
  return p;
}
// the button of a 固定費: its look, where it is against the card, and what it says
const look = (p, id) => p.evaluate((id) => {
  const box = document.querySelector(`.fixed-edit[data-fixed="${id}"]`);
  if (!box) return null;
  box.scrollIntoView({ block: "center" });
  const tools = box.querySelector(".label-tools"), btn = tools?.querySelector("button"), form = box.querySelector("form");
  const cs = getComputedStyle(btn), ts = getComputedStyle(tools), after = getComputedStyle(btn, "::after");
  const b = btn.getBoundingClientRect(), f = form.getBoundingClientRect(), r = getComputedStyle(document.documentElement);
  return { text: btn.textContent, cls: btn.className, icon: btn.querySelector("svg.icon use")?.getAttribute("href") || null,
    color: cs.color, bg: cs.backgroundColor, radius: parseFloat(cs.borderRadius), h: Math.round(b.height), reach: Math.round(b.height + 2 * Math.max(0, -parseFloat(after.top) || 0)),
    left: Math.round(b.left - f.left), w: Math.round(b.width), fw: Math.round(f.width), line: ts.borderTopStyle !== "none" && parseFloat(ts.borderTopWidth) > 0,
    warn: r.getPropertyValue("--warn").trim(), side: document.documentElement.scrollWidth - innerWidth };
}, id);
const rgb = (hex) => { const n = parseInt(hex.replace("#", ""), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`; };
// a light red: the warn colour, a little of it (not clear, not the full colour)
const tinted = (bg, warn) => { const m = bg.match(/[\d.]+/g); if (!m) return false; const a = m.length > 3 ? +m[3] : 1, w = rgb(warn).match(/\d+/g);
  return (a > 0.05 && a < 0.3 && m.slice(0, 3).every((v, i) => Math.abs(+v - +w[i]) <= 2)) || bg.startsWith("color(srgb"); };
const capsule = (t) => !!t && t.icon === "#i-trash" && /\bbtn\b/.test(t.cls) && /\btint\b/.test(t.cls) && /\bdanger\b/.test(t.cls) && t.color === rgb(t.warn)
  && tinted(t.bg, t.warn) && t.radius >= t.h / 2 - 1 && t.h >= 40 && t.reach >= 44 && Math.abs(t.left) <= 1 && t.w < t.fw * 0.85 && !t.line && t.side <= 0;
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();

  // 1. 393 light: a light red capsule with the trash icon, at the card's left edge, smaller than the row, no line over it
  const p = await device(b);
  const a = await look(p, "f1"), c = await look(p, "f2");
  ok(capsule(a) && a.text === "「例のサブスク」を削除", "1. 「例のサブスク」を削除: a light red capsule, trash icon, to the left, no line over it", a);
  ok(capsule(c) && c.text === "「例の固定費」を削除", "1. 「例の固定費」を削除: the same", c);

  // 2. 貯金の目標's 「…」を削除: the same light red capsule since 2026-12-14 (the user's call; moneysavedrop looks at it closely)
  const s = await p.evaluate(() => { const x = document.querySelector('.fixed-edit[data-save="s1"] .label-tools button'); return x ? { cls: x.className, text: x.textContent, svg: x.querySelector("svg.icon use")?.getAttribute("href") || null } : null; });
  ok(!!s && s.cls === "btn tint danger" && s.text === "「例の貯金」を削除" && s.svg === "#i-trash", "2. 貯金の目標's 「例の貯金」を削除: the same capsule", s);

  // 3. pressed: 例のサブスク gone, said so; 例の固定費 and the 明細 already in (this month's 例のサブスク, put in by itself) kept
  const before = await p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "expenses") || "[]")).map((e) => e.id), P);
  await p.click('.fixed-edit[data-fixed="f1"] .label-tools button'); await wait(p, 500);
  const r = await p.evaluate((P) => ({ fixed: (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "fixed")?.items || []).map((f) => f.id),
    exp: (JSON.parse(localStorage.getItem(P + "expenses") || "[]")).map((e) => e.id), boxes: [...document.querySelectorAll(".fixed-edit[data-fixed]")].map((x) => x.dataset.fixed),
    flash: document.body.innerText.includes("「例のサブスク」を削除しました") }), P);
  ok(JSON.stringify(r.fixed) === '["f2"]' && JSON.stringify(r.boxes) === '["f2"]' && before.includes("fx-f1-2026-12") && JSON.stringify(r.exp) === JSON.stringify(before) && r.flash,
    "3. pressed: 例のサブスク gone and said so; 例の固定費 and the 明細 kept", { ...r, before });
  ok(capsule(await look(p, "f2")), "3. 例の固定費's button still the capsule after the redraw", await look(p, "f2"));
  clean(p, "1–3");

  // 4. 320 wide, dark: the same in the dark red, nothing out sideways
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const d = await look(q, "f1");
  ok(capsule(d) && d.warn.toLowerCase() === "#ff6165" && d.text === "「例のサブスク」を削除", "4. 320 dark: the capsule in the dark red, nothing out sideways", d);
  clean(q, "4");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
