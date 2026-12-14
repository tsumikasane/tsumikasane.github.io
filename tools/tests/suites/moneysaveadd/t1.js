// 家計簿の設定：「貯金の目標を追加」(the user's call, 2026-12-14: 「薄緑色のボタンに」): the same light green capsule with its ＋ as
// 固定費を追加, to the left (the cards' left edge), smaller than the row, with no line over it; its words as before; a 44px reach.
// Pressed: a new 貯金の目標 to fill in, saved, its name box focused, the one there kept. With none yet: the same. Dark and 320 wide:
// the same in the dark green, nothing out sideways. Made-up names and amounts. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T0 = Date.parse("2026-12-01T09:00:00+09:00");
const FIXED = [{ id: "f1", name: "例のサブスク", kind: "out", category: "通信費", amount: 1000, day: 10, method: "", since: "2026-12-01" }];
const SAVE = [{ id: "s1", name: "例の貯金", target: 50000, since: "2026-12", base: 0, until: "" }];
async function device(b, save, o = {}) {
  const p = await phone(b, new Date("2026-12-14T12:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [{ id: "fixed", items: FIXED, updatedAt: T0 }, ...(save ? [{ id: "savings", items: save, updatedAt: T0 }] : [])] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "money"), P); await p.reload(); await wait(p, 900);
  await p.click("#moneySettings"); await wait(p, 700);
  return p;
}
// 貯金の目標を追加 (or 固定費を追加): its look, and where it is against the cards' column
const look = (p, id = "saveAdd", colId = "saveForms") => p.evaluate(([id, colId]) => {
  const btn = document.getElementById(id);
  if (!btn) return null;
  btn.scrollIntoView({ block: "center" });
  const tools = btn.closest(".label-tools"), col = document.getElementById(colId);
  const cs = getComputedStyle(btn), ts = getComputedStyle(tools), after = getComputedStyle(btn, "::after");
  const b = btn.getBoundingClientRect(), f = col.getBoundingClientRect(), r = getComputedStyle(document.documentElement);
  return { text: btn.textContent, cls: btn.className, icon: btn.querySelector("svg.icon use")?.getAttribute("href") || null,
    color: cs.color, bg: cs.backgroundColor, radius: parseFloat(cs.borderRadius), h: Math.round(b.height), reach: Math.round(b.height + 2 * Math.max(0, -parseFloat(after.top) || 0)),
    left: Math.round(b.left - f.left), w: Math.round(b.width), fw: Math.round(f.width), line: ts.borderTopStyle !== "none" && parseFloat(ts.borderTopWidth) > 0,
    pad: ts.paddingTop, accent: r.getPropertyValue("--accent").trim(), side: document.documentElement.scrollWidth - innerWidth };
}, [id, colId]);
const rgb = (hex) => { const n = parseInt(hex.replace("#", ""), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`; };
// a light green: the accent colour, a little of it (not clear, not the full colour)
const tinted = (bg, acc) => { const m = bg.match(/[\d.]+/g); if (!m) return false; const a = m.length > 3 ? +m[3] : 1, w = rgb(acc).match(/\d+/g);
  return (a > 0.05 && a < 0.3 && m.slice(0, 3).every((v, i) => Math.abs(+v - +w[i]) <= 2)) || bg.startsWith("color(srgb"); };
const capsule = (t, text = "貯金の目標を追加") => !!t && t.text === text && t.icon === "#i-plus" && /\bbtn\b/.test(t.cls) && /\btint\b/.test(t.cls) && !/\bdanger\b/.test(t.cls)
  && t.color === rgb(t.accent) && tinted(t.bg, t.accent) && t.radius >= t.h / 2 - 1 && t.h >= 40 && t.h < 60 && t.reach >= 44 && Math.abs(t.left) <= 1
  && t.w < t.fw * 0.85 && !t.line && t.side <= 0;
const stored = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "savings")?.items || []).map((f) => f.id), P);
const boxes = (p) => p.evaluate(() => [...document.querySelectorAll(".fixed-edit[data-save]")].map((x) => x.dataset.save));
const same = (a, c) => !!a && !!c && ["cls", "color", "bg", "radius", "h", "left", "pad", "line"].every((k) => a[k] === c[k]);
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();

  // 1. 393 light, one 貯金の目標: a light green capsule with the ＋, at the cards' left edge, smaller than the row, no line over it;
  // just as 固定費を追加
  const p = await device(b, SAVE);
  const a = await look(p), f = await look(p, "fixedAdd", "fixedForms");
  ok(capsule(a), "1. 貯金の目標を追加: a light green capsule, ＋, to the left, no line over it", a);
  ok(capsule(f, "固定費を追加") && same(a, f), "1. the same as 固定費を追加", { a, f });

  // 2. pressed: a new 貯金の目標 to fill in (saved), its name box focused, the one there kept; the button still the capsule
  await p.click("#saveAdd"); await wait(p, 500);
  const ids = await stored(p), bx = await boxes(p);
  const focus = await p.evaluate(() => document.activeElement?.id || "");
  ok(ids.length === 2 && ids[0] === "s1" && JSON.stringify(bx) === JSON.stringify(ids) && focus === `svName-${ids[1]}`, "2. pressed: a new 貯金の目標 added and saved, its name box focused, 例の貯金 kept", { ids, bx, focus });
  ok(capsule(await look(p)), "2. still the capsule after the redraw", await look(p));
  clean(p, "1–2");

  // 3. none yet: the same capsule; pressed, the first 貯金の目標
  const q = await device(b, null);
  const e = await look(q);
  ok(capsule(e) && JSON.stringify(await boxes(q)) === "[]", "3. none yet: the same capsule", e);
  await q.click("#saveAdd"); await wait(q, 500);
  ok((await stored(q)).length === 1 && (await boxes(q)).length === 1, "3. pressed: the first 貯金の目標", { ids: await stored(q) });
  clean(q, "3");

  // 4. 320 wide, dark: the same in the dark green, nothing out sideways
  const r = await device(b, SAVE, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const d = await look(r);
  ok(capsule(d) && d.accent.toLowerCase() === "#30d158", "4. 320 dark: the capsule in the dark green, nothing out sideways", d);
  clean(r, "4");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
