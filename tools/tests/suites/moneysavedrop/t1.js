// 家計簿の設定：貯金の目標の「「…」を削除」(the user's call, 2026-12-14: 「薄赤色のボタンに」): the same light red capsule as the
// 固定費's, with the trash icon, to the left under the card, smaller than the row, with no line over it; its words as before; a
// 44px reach. Pressed: the 貯金の目標 gone, said so, the other one and the 固定費 kept. With no name: 「この目標」を削除. Dark and
// 320 wide: the same in the dark red, nothing out sideways. Made-up names and amounts. No errors; the real notification server
// never asked
const { chromium } = require("playwright");
const { phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T0 = Date.parse("2026-12-01T09:00:00+09:00");
const FIXED = [{ id: "f1", name: "例のサブスク", kind: "out", category: "通信費", amount: 1000, day: 10, method: "", since: "2026-12-01" }];
const SAVE = [{ id: "s1", name: "例の貯金", target: 50000, since: "2026-12", base: 0, until: "" },
  { id: "s2", name: "", target: 0, since: "2026-12", base: 0, until: "" }];
async function device(b, o = {}) {
  const p = await phone(b, new Date("2026-12-14T12:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [{ id: "fixed", items: FIXED, updatedAt: T0 }, { id: "savings", items: SAVE, updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "money"), P); await p.reload(); await wait(p, 900);
  await p.click("#moneySettings"); await wait(p, 700);
  return p;
}
// the button of a 貯金の目標 (or of a 固定費): its look, where it is against the card, and what it says
const look = (p, sel) => p.evaluate((sel) => {
  const box = document.querySelector(sel);
  if (!box) return null;
  box.scrollIntoView({ block: "center" });
  const tools = box.querySelector(".label-tools"), btn = tools?.querySelector("button"), form = box.querySelector("form");
  const cs = getComputedStyle(btn), ts = getComputedStyle(tools), after = getComputedStyle(btn, "::after");
  const b = btn.getBoundingClientRect(), f = form.getBoundingClientRect(), r = getComputedStyle(document.documentElement);
  return { text: btn.textContent, cls: btn.className, icon: btn.querySelector("svg.icon use")?.getAttribute("href") || null,
    color: cs.color, bg: cs.backgroundColor, radius: parseFloat(cs.borderRadius), h: Math.round(b.height), reach: Math.round(b.height + 2 * Math.max(0, -parseFloat(after.top) || 0)),
    left: Math.round(b.left - f.left), w: Math.round(b.width), fw: Math.round(f.width), line: ts.borderTopStyle !== "none" && parseFloat(ts.borderTopWidth) > 0,
    pad: ts.paddingTop, warn: r.getPropertyValue("--warn").trim(), side: document.documentElement.scrollWidth - innerWidth };
}, sel);
const rgb = (hex) => { const n = parseInt(hex.replace("#", ""), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`; };
// a light red: the warn colour, a little of it (not clear, not the full colour)
const tinted = (bg, warn) => { const m = bg.match(/[\d.]+/g); if (!m) return false; const a = m.length > 3 ? +m[3] : 1, w = rgb(warn).match(/\d+/g);
  return (a > 0.05 && a < 0.3 && m.slice(0, 3).every((v, i) => Math.abs(+v - +w[i]) <= 2)) || bg.startsWith("color(srgb"); };
const capsule = (t) => !!t && t.icon === "#i-trash" && /\bbtn\b/.test(t.cls) && /\btint\b/.test(t.cls) && /\bdanger\b/.test(t.cls) && t.color === rgb(t.warn)
  && tinted(t.bg, t.warn) && t.radius >= t.h / 2 - 1 && t.h >= 40 && t.h < 60 && t.reach >= 44 && Math.abs(t.left) <= 1 && t.w < t.fw * 0.85 && !t.line && t.side <= 0;
const same = (a, c) => !!a && !!c && ["cls", "color", "bg", "radius", "h", "left", "pad"].every((k) => a[k] === c[k]);
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
const SV = (id) => `.fixed-edit[data-save="${id}"]`;

(async () => {
  const b = await chromium.launch();

  // 1. 393 light: a light red capsule with the trash icon, at the card's left edge, smaller than the row, no line over it;
  // just as the 固定費's
  const p = await device(b);
  const a = await look(p, SV("s1")), e = await look(p, SV("s2")), f = await look(p, '.fixed-edit[data-fixed="f1"]');
  ok(capsule(a) && a.text === "「例の貯金」を削除", "1. 「例の貯金」を削除: a light red capsule, trash icon, to the left, no line over it", a);
  ok(capsule(e) && e.text === "「この目標」を削除", "1. with no name: 「この目標」を削除, the same", e);
  ok(capsule(f) && same(a, f), "1. the same as the 固定費's 「例のサブスク」を削除", { a, f });

  // 2. pressed: 例の貯金 gone, said so; the other 貯金の目標 and the 固定費 kept; the one left still the capsule
  await p.click(`${SV("s1")} .label-tools button`); await wait(p, 500);
  const r = await p.evaluate((P) => { const st = JSON.parse(localStorage.getItem(P + "settings") || "[]");
    return { save: (st.find((x) => x.id === "savings")?.items || []).map((g) => g.id), fixed: (st.find((x) => x.id === "fixed")?.items || []).map((g) => g.id),
      boxes: [...document.querySelectorAll(".fixed-edit[data-save]")].map((x) => x.dataset.save), flash: document.body.innerText.includes("「例の貯金」を削除しました") }; }, P);
  ok(JSON.stringify(r.save) === '["s2"]' && JSON.stringify(r.boxes) === '["s2"]' && JSON.stringify(r.fixed) === '["f1"]' && r.flash,
    "2. pressed: 例の貯金 gone and said so; the other one and the 固定費 kept", r);
  ok(capsule(await look(p, SV("s2"))), "2. the one left still the capsule after the redraw", await look(p, SV("s2")));
  clean(p, "1–2");

  // 3. 320 wide, dark: the same in the dark red, nothing out sideways
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const d = await look(q, SV("s1"));
  ok(capsule(d) && d.warn.toLowerCase() === "#ff6165" && d.text === "「例の貯金」を削除", "3. 320 dark: the capsule in the dark red, nothing out sideways", d);
  clean(q, "3");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
