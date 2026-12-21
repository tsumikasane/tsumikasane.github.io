// ToDo's きょうやる (the user's calls, 2026-12-21, IMG_1496 and IMG_1497): 「選び直す」 beside 「きょうやるだけ表示」 in the list,
// and 「すべてのToDoに戻る」 at the card's head under きょうやるだけ: light green capsules as 案B (btn tint, 40 high, round,
// the accent at a little behind words in the accent), their words as they were. きょうやるだけ表示 and 選び直す side by side,
// 8px apart; すべてのToDoに戻る at the head's right (on a line of its own under the head's words, at its right, where both
// don't fit), never over the words. Pressed, each does as it did (選び直す: the sheet to pick; すべてのToDoに戻る: back to
// the whole list). 320 wide, dark: inside the card, nothing out sideways. No page errors; the real notification server
// never asked. (The ToDos are made up)
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const shot = (p, name) => process.env.SHOTS ? p.locator("#tdFocusCard").screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const DAY = "2026-12-21";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const TODOS = [
  { id: "a", text: "例のToDo1", done: false, due: DAY, createdAt: T("2026-12-10"), today: DAY },
  { id: "b", text: "例のToDo2", done: false, due: DAY, createdAt: T("2026-12-11") },
];
const wait = (p, ms) => p.waitForTimeout(ms);
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("tdFocusCard"), acc = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  const R = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom }; };
  const k = box && !box.hidden ? box.getBoundingClientRect() : null, pad = k ? parseFloat(getComputedStyle(box).paddingRight) : 0;
  const btn = (t) => { const x = [...(box?.querySelectorAll("button") || [])].find((e) => e.textContent.trim() === t); if (!x) return null; const cs = getComputedStyle(x);
    return { cls: x.className, color: cs.color, bg: cs.backgroundColor, radius: parseFloat(cs.borderRadius), h: Math.round(x.getBoundingClientRect().height), weight: Number(cs.fontWeight), ...R(x) }; };
  const title = box?.querySelector(".td-fc-title");
  return { acc, card: k ? { l: k.left, r: k.right, inner: k.right - pad } : null, title: title ? R(title) : null,
    only: btn("きょうやるだけ表示"), again: btn("選び直す"), back: btn("すべてのToDoに戻る"),
    focus: !!document.getElementById("sec-todo")?.classList.contains("td-focus"), side: document.documentElement.scrollWidth - innerWidth };
});
const rgbOf = (s) => (s.match(/[\d.]+/g) || []).map(Number);
const hexRgb = (hex) => { const n = parseInt(hex.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const capsule = (b, acc) => { if (!b) return false; const c = b.cls.split(/\s+/), w = hexRgb(acc), fg = rgbOf(b.color), bg = rgbOf(b.bg);
  const tinted = (bg.length > 3 && bg[3] > 0.05 && bg[3] < 0.3 && bg.slice(0, 3).every((v, i) => Math.abs(v - w[i]) <= 2)) || b.bg.startsWith("color(srgb");
  return c.includes("btn") && c.includes("tint") && !c.includes("link-btn") && fg.slice(0, 3).every((v, i) => Math.abs(v - w[i]) <= 2) && tinted && b.h === 40 && b.radius >= b.h / 2 - 1 && b.weight >= 600; };
const inside = (b, k) => !!b && !!k && b.l >= k.l - 0.5 && b.r <= k.r + 0.5;
const apart = (a, b) => !a || !b || a.b <= b.t || b.b <= a.t || a.r <= b.l || b.r <= a.l;
const sheetTitle = (p) => p.evaluate(() => (document.getElementById("daySheet").open ? document.getElementById("sheetTitle").textContent : null));
const shut = async (p) => { await p.evaluate(() => { const s = document.getElementById("daySheet"); if (s.open) s.close(); }); await wait(p, 600); };
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = []; p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message));
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { todos: TODOS }, "todo"); await wait(p, 1000);
  await p.locator("#tdFocusCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  return p;
}
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
async function run(p, m, narrow) {
  // in the list, one picked: きょうやるだけ表示 and 選び直す
  let g = await look(p);
  ok(capsule(g.again, g.acc), `${m}: 選び直す a light green capsule`, g.again);
  ok(capsule(g.only, g.acc), `${m}: きょうやるだけ表示 a light green capsule, as before`, g.only);
  ok(inside(g.again, g.card) && inside(g.only, g.card) && apart(g.only, g.again), `${m}: both inside the card, apart`, { card: g.card, only: g.only, again: g.again });
  if (!narrow) ok(Math.abs(g.only.t - g.again.t) <= 1 && Math.abs(g.again.l - g.only.r - 8) <= 1, `${m}: side by side, 8px apart`, { only: g.only, again: g.again });
  await shot(p, `todofocustint-${m.replace(/\W+/g, "-")}-list`);
  await p.locator("#tdFocusCard button", { hasText: "選び直す" }).click(); await wait(p, 700);
  ok(await sheetTitle(p) === "きょうやるを選ぶ", `${m}: 選び直す pressed: the sheet to pick, as before`, await sheetTitle(p));
  await shut(p);
  // under きょうやるだけ: すべてのToDoに戻る at the head's right
  await p.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await wait(p, 1000);
  g = await look(p);
  ok(g.focus && capsule(g.back, g.acc), `${m}: under きょうやるだけ, すべてのToDoに戻る a light green capsule`, g.back);
  ok(inside(g.back, g.card) && Math.abs(g.back.r - g.card.inner) <= 2 && apart(g.back, g.title), `${m}: すべてのToDoに戻る at the head's right, inside the card, not over its words`, { card: g.card, back: g.back, title: g.title });
  if (!narrow) ok(Math.abs((g.back.t + g.back.b) / 2 - (g.title.t + g.title.b) / 2) <= 4, `${m}: on the head's line`, { back: g.back, title: g.title });
  else ok(g.back.t >= g.title.t - 12, `${m}: on the head's line or the one under it`, { back: g.back, title: g.title });
  ok(capsule(g.again, g.acc), `${m}: its 選び直す a light green capsule, as before`, g.again);
  ok(g.side <= 0, `${m}: nothing out sideways`, g.side);
  await shot(p, `todofocustint-${m.replace(/\W+/g, "-")}-focus`);
  await p.locator("#tdFocusCard button", { hasText: "すべてのToDoに戻る" }).click(); await wait(p, 900);
  g = await look(p);
  ok(!g.focus && !!g.only, `${m}: すべてのToDoに戻る pressed: the whole list again, as before`, { focus: g.focus });
}

(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  await run(p, "1. phone", false);
  clean(p, "1");
  await p.context().close();
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await run(p, "2. 320 dark", true);
  clean(p, "2");
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
