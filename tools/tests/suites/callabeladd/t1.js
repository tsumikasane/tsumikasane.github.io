// カレンダーの設定：「ラベルを追加」(the user's call, 2026-12-14: 「薄緑色のボタンに」, as 案B): a light green capsule with its ＋,
// in the labels' card's last row, under its line, at the label rows' left (their ring), smaller than the row; its words as
// before; a 44px reach; in its row with room over and under it. Pressed: a new label (新しいラベル) saved, its name box
// focused; the button still the capsule. ToDo's ラベルを追加 the same capsule (2026-12-14). Dark and 320 wide: the same in the dark
// green, nothing out sideways. Labels ゼミ and 遊び only. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-14";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "green", createdAt: 2 }];
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { labels: LABELS }, "calendar"); await wait(p, 900);
  await p.click("#calSettings"); await wait(p, 900);
  return p;
}
// ラベルを追加: its look, and where it is against the labels' rows and its own row
const look = (p) => p.evaluate(() => {
  const btn = document.getElementById("labelAdd");
  if (!btn) return null;
  btn.scrollIntoView({ block: "center" });
  const tools = btn.closest(".label-tools"), card = document.getElementById("labelList").parentElement, dot = document.querySelector("#labelList li[data-id] .check");
  const cs = getComputedStyle(btn), ts = getComputedStyle(tools), after = getComputedStyle(btn, "::after");
  const b = btn.getBoundingClientRect(), t = tools.getBoundingClientRect(), c = card.getBoundingClientRect(), d = dot.getBoundingClientRect(), r = getComputedStyle(document.documentElement);
  return { text: btn.textContent, cls: btn.className, icon: btn.querySelector("svg.icon use")?.getAttribute("href") || null,
    color: cs.color, bg: cs.backgroundColor, radius: parseFloat(cs.borderRadius), h: Math.round(b.height), reach: Math.round(b.height + 2 * Math.max(0, -parseFloat(after.top) || 0)),
    left: Math.round(b.left - d.left), toolsLeft: Math.round(t.left - d.left), w: Math.round(b.width), cw: Math.round(c.width), inCard: tools.parentElement === card && card.lastElementChild === tools,
    line: ts.borderTopStyle !== "none" && parseFloat(ts.borderTopWidth) > 0, over: Math.round(b.top - t.top - parseFloat(ts.borderTopWidth || 0)), under: Math.round(t.bottom - b.bottom),
    accent: r.getPropertyValue("--accent").trim(), side: document.documentElement.scrollWidth - innerWidth };
});
const rgb = (hex) => { const n = parseInt(hex.replace("#", ""), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`; };
// a light green: the accent colour, a little of it (not clear, not the full colour)
const tinted = (bg, acc) => { const m = bg.match(/[\d.]+/g); if (!m) return false; const a = m.length > 3 ? +m[3] : 1, w = rgb(acc).match(/\d+/g);
  return (a > 0.05 && a < 0.3 && m.slice(0, 3).every((v, i) => Math.abs(+v - +w[i]) <= 2)) || bg.startsWith("color(srgb"); };
const capsule = (t) => !!t && t.text === "ラベルを追加" && t.icon === "#i-plus" && /\bbtn\b/.test(t.cls) && /\btint\b/.test(t.cls) && !/\bdanger\b/.test(t.cls)
  && t.color === rgb(t.accent) && tinted(t.bg, t.accent) && t.radius >= t.h / 2 - 1 && t.h >= 40 && t.h < 60 && t.reach >= 44 && Math.abs(t.left) <= 2
  && t.w < t.cw * 0.85 && t.inCard && t.line && t.over >= 8 && t.under >= 8 && Math.abs(t.over - t.under) <= 1 && t.side <= 0;
const stored = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "labels") || "[]").map((l) => l.name), P);
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();

  // 1. 393 light: a light green capsule with the ＋, in the card's last row under its line, at the rows' left
  const p = await device(b);
  const a = await look(p);
  ok(capsule(a), "1. ラベルを追加: a light green capsule, ＋, in the card's last row, at the rows' left", a);

  // 2. ToDo's ラベルを追加 the same capsule now (the user's call, 2026-12-14, tools/tests/suites/addtint)
  const td = await p.evaluate(() => document.getElementById("todoLabelAdd")?.className || null);
  ok(td === "btn tint", "2. ToDo's ラベルを追加: the same capsule", td);

  // 3. pressed: a new label saved, its name box focused; the button still the capsule
  await p.click("#labelAdd"); await wait(p, 800);
  const names = await stored(p), focus = await p.evaluate(() => { const e = document.activeElement; return e && e.closest("#labelList li") ? e.value : null; });
  ok(JSON.stringify(names) === JSON.stringify(["ゼミ", "遊び", "新しいラベル"]) && focus === "新しいラベル", "3. pressed: 新しいラベル saved, its name box focused", { names, focus });
  ok(capsule(await look(p)), "3. still the capsule after", await look(p));
  clean(p, "1–3");
  await p.context().close();

  // 4. 320 wide, dark: the same in the dark green, nothing out sideways
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const d = await look(q);
  ok(capsule(d), "4. 320 wide, dark: the same capsule", d);
  clean(q, "4");
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
