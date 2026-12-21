// ToDo's きょうやる card (the user's call, 2026-12-21, IMG_1526 and IMG_1527: 「きょうやるのカラーをクリーム色の方に統一して」):
// the same cream in the list and under きょうやるだけ (white there till then), its buttons light green capsules still.
// A phone and 320 wide in dark alike. No page errors; the real notification server never asked. (The ToDos are made up)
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
  const box = document.getElementById("tdFocusCard");
  const probe = document.createElement("div"); probe.style.background = "var(--surface)"; document.body.append(probe);
  const surface = getComputedStyle(probe).backgroundColor; probe.remove();
  const kinds = [...(box?.querySelectorAll("button") || [])].map((x) => ({ text: x.textContent.trim(), cls: x.className }));
  return { shown: !!box && !box.hidden, bg: box ? getComputedStyle(box).backgroundColor : "", surface, page: getComputedStyle(document.body).backgroundColor, kinds,
    focus: !!document.getElementById("sec-todo")?.classList.contains("td-focus"), side: document.documentElement.scrollWidth - innerWidth };
});
// rgb(…)/rgba(…) or color(srgb …) as 0–255
const rgbOf = (s) => { const n = (s.match(/-?[\d.]+/g) || []).map(Number); return s.startsWith("color(") ? n.slice(0, 3).map((v) => v * 255) : n.slice(0, 3); };
const near = (a, b, d = 1.5) => { const x = rgbOf(a), y = rgbOf(b); return x.length === 3 && y.length === 3 && x.every((v, i) => Math.abs(v - y[i]) <= d); };
const far = (a, b) => { const x = rgbOf(a), y = rgbOf(b); return x.length === 3 && y.length === 3 && x.reduce((s, v, i) => s + Math.abs(v - y[i]), 0) >= 6; };
const warm = (s) => { const [r, , b] = rgbOf(s); return r > b; }; // (cream: more red than blue)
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
async function run(p, m) {
  const list = await look(p);
  ok(list.shown && !list.focus, `${m}: in the list, the card there`, list);
  ok(far(list.bg, list.surface) && warm(list.bg), `${m}: in the list, cream (not the white of a card)`, { bg: list.bg, surface: list.surface });
  await shot(p, `todofocuscream-${m.replace(/\W+/g, "-")}-list`);
  await p.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await wait(p, 1000);
  const f = await look(p);
  ok(f.shown && f.focus, `${m}: under きょうやるだけ, the card there`, f);
  ok(near(f.bg, list.bg), `${m}: under きょうやるだけ, the same cream as in the list`, { focus: f.bg, list: list.bg });
  ok(far(f.bg, f.surface), `${m}: under きょうやるだけ, not white`, { bg: f.bg, surface: f.surface });
  const tint = (t) => f.kinds.find((k) => k.text === t)?.cls.split(/\s+/).includes("tint");
  ok(tint("すべてのToDoに戻る") && tint("選び直す"), `${m}: its buttons light green capsules still`, f.kinds);
  ok(f.side <= 0, `${m}: nothing out sideways`, f.side);
  await shot(p, `todofocuscream-${m.replace(/\W+/g, "-")}-focus`);
  await p.locator("#tdFocusCard button", { hasText: "すべてのToDoに戻る" }).click(); await wait(p, 900);
  const back = await look(p);
  ok(!back.focus && near(back.bg, list.bg), `${m}: back in the list, the same cream`, { bg: back.bg, list: list.bg });
}

(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  await run(p, "1. phone");
  clean(p, "1");
  await p.context().close();
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await run(p, "2. 320 dark");
  clean(p, "2");
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
