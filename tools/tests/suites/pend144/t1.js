// ToDo's きょうやる (the user's call, 2026-12-19: 「144,145をお願い」, the pending 修正案 144, tools/REMOVED.md): its
// buttons light green capsules as 案B (class btn tint: the accent at a little behind its words in the accent, round ends,
// 40 high), in place of the filled green and the grey ones:
// 144-1 in the list, one picked: 「きょうやるだけ表示」 (was filled green); 「選び直す」 beside it kept as words (link-btn)
// till 2026-12-21, a capsule too since then (the user's call, IMG_1497; under きょうやるだけ, すべてのToDoに戻る as well, IMG_1496),
// then taken out the same day (the user's call, IMG_1521: the one under きょうやるだけ kept).
// 144-2 under きょうやるだけ: its card's 「選び直す」 (was grey).
// 144-3 under きょうやるだけ, none picked: 「きょうやるを選ぶ」 in the list (was filled green) and in the card (was grey).
// With none picked in the list, its きょうやるを選ぶ a capsule as before (2026-12-14). Pressed, each does as it did (きょうやる
// だけ, the sheet to pick). Dark, 320 wide: the same capsules in the card, no sideways scroll. No page errors; the real
// notification server never asked. (The ToDos are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-16";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const TODOS = (picked) => [
  { id: "a", text: "例のToDo1", done: false, due: DAY, createdAt: T("2026-12-10"), ...(picked ? { today: DAY } : {}) },
  { id: "b", text: "例のToDo2", done: false, due: DAY, createdAt: T("2026-12-11") },
  { id: "c", text: "例のToDo3", done: false, createdAt: T("2026-12-12") },
];
const wait = (p, ms) => p.waitForTimeout(ms);
const rgb = (hex) => { const n = parseInt(hex.replace("#", ""), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`; };
// the buttons in the card (and, under きょうやるだけ with none picked, the one in the list): words, class, look, inside
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("tdFocusCard"), empty = document.querySelector("#todoList .td-fc-empty-acts button");
  const r = getComputedStyle(document.documentElement), k = box && !box.hidden ? box.getBoundingClientRect() : null;
  const one = (x, frame) => {
    const cs = getComputedStyle(x), b = x.getBoundingClientRect(), f = frame?.getBoundingClientRect();
    return { text: x.textContent.trim(), cls: x.className, color: cs.color, bg: cs.backgroundColor, radius: parseFloat(cs.borderRadius), h: Math.round(b.height), weight: Number(cs.fontWeight),
      inside: !f || (b.left >= f.left - 0.5 && b.right <= f.right + 0.5), pop: x.getAttribute("aria-haspopup") };
  };
  return { card: k ? [...box.querySelectorAll("button")].map((x) => one(x, box)) : null, empty: empty ? one(empty, document.getElementById("todoList")) : null,
    focus: document.getElementById("sec-todo")?.classList.contains("td-focus"), accent: r.getPropertyValue("--accent").trim(), side: document.documentElement.scrollWidth - innerWidth };
});
// a light green capsule: btn tint (not sm, not danger), its words in the accent, the accent at a little behind them
const tinted = (bg, acc) => { const m = bg.match(/[\d.]+/g); if (!m) return false; const a = m.length > 3 ? +m[3] : 1, w = rgb(acc).match(/\d+/g);
  return (a > 0.05 && a < 0.3 && m.slice(0, 3).every((v, i) => Math.abs(+v - +w[i]) <= 2)) || bg.startsWith("color(srgb"); };
const capsule = (b, acc) => !!b && b.cls.split(/\s+/).includes("btn") && b.cls.split(/\s+/).includes("tint") && !b.cls.split(/\s+/).some((c) => ["sm", "danger", "link-btn", "chip-btn"].includes(c))
  && b.color === rgb(acc) && tinted(b.bg, acc) && b.radius >= b.h / 2 - 1 && b.h === 40 && b.weight >= 600 && b.inside;
const words = (b) => !!b && b.cls.split(/\s+/).includes("link-btn") && !b.cls.split(/\s+/).includes("btn") && !b.cls.split(/\s+/).includes("tint") && (b.bg === "rgba(0, 0, 0, 0)" || b.bg === "transparent");
const find = (g, t) => g?.card?.find((x) => x.text === t);
const sheetTitle = (p) => p.evaluate(() => (document.getElementById("daySheet").open ? document.getElementById("sheetTitle").textContent : null));
const shut = async (p) => { await p.evaluate(() => { const s = document.getElementById("daySheet"); if (s.open) s.close(); }); await wait(p, 600); };
async function device(b, picked, o = {}) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = []; p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message));
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { todos: TODOS(picked) }, "todo"); await wait(p, 1000);
  return p;
}
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  let p = await device(b, false);

  // 1. none picked, in the list: its きょうやるを選ぶ a capsule, as before (2026-12-14)
  let g = await look(p);
  ok(g.card?.length === 1 && find(g, "きょうやるを選ぶ") && capsule(find(g, "きょうやるを選ぶ"), g.accent), "1. none picked: きょうやるを選ぶ a light green capsule, as before", g);

  // 2–3. 144-1: one picked (from the sheet): きょうやるだけ表示 a capsule (not the filled green); 選び直す beside it words
  await p.locator("#tdFocusCard button", { hasText: "きょうやるを選ぶ" }).click(); await wait(p, 700);
  ok(await sheetTitle(p) === "きょうやるを選ぶ", "2. pressed: the sheet to pick, as before", await sheetTitle(p));
  await p.click('#tdPanelBody [data-pick="a"]'); await wait(p, 400); await shut(p);
  g = await look(p);
  ok(JSON.stringify(g.card?.map((x) => x.text)) === JSON.stringify(["きょうやるだけ表示"]) && capsule(find(g, "きょうやるだけ表示"), g.accent),
    "2. 144-1 one picked: きょうやるだけ表示 a light green capsule (no longer the filled green)", g.card);
  ok(!find(g, "選び直す"), "3. 144-1 選び直す beside it: none (taken out, 2026-12-21)", g.card);

  // 4–5. 144-2: きょうやるだけ表示 pressed: today's alone, as before; its card's 選び直す a capsule (not the grey one);
  // すべてのToDoに戻る kept as words
  await p.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await wait(p, 1000);
  g = await look(p);
  ok(g.focus && JSON.stringify(g.card?.map((x) => x.text)) === JSON.stringify(["すべてのToDoに戻る", "選び直す"]), "4. きょうやるだけ表示 pressed: today's alone, as before", g);
  ok(capsule(find(g, "選び直す"), g.accent) && find(g, "選び直す").pop === "dialog" && capsule(find(g, "すべてのToDoに戻る"), g.accent), "5. 144-2 its 選び直す: a light green capsule (no longer grey); すべてのToDoに戻る a capsule too (2026-12-21)", g.card);

  // 6–8. 144-3: 選び直す pressed: the sheet, as before; the one picked taken out: under きょうやるだけ, none picked: きょうやる
  // を選ぶ a capsule in the list (not the filled green) and in the card (not the grey one)
  await p.locator("#tdFocusCard button", { hasText: "選び直す" }).click(); await wait(p, 700);
  ok(await sheetTitle(p) === "きょうやるを選ぶ", "6. 選び直す pressed: the sheet to pick, as before", await sheetTitle(p));
  await p.click('#tdPanelBody [data-pick="a"]'); await wait(p, 400); await shut(p);
  g = await look(p);
  ok(g.focus && g.empty?.text === "きょうやるを選ぶ" && capsule(g.empty, g.accent) && g.empty.pop === "dialog", "7. 144-3 none picked under きょうやるだけ: the list's きょうやるを選ぶ a light green capsule (no longer the filled green)", g.empty);
  ok(capsule(find(g, "きょうやるを選ぶ"), g.accent) && capsule(find(g, "すべてのToDoに戻る"), g.accent), "8. 144-3 the card's きょうやるを選ぶ: a light green capsule (no longer grey); すべてのToDoに戻る too", g.card);
  // 9. the list's one pressed: the sheet, as before; the card's too
  await p.locator("#todoList .td-fc-empty-acts button").click(); await wait(p, 700);
  const t1 = await sheetTitle(p); await shut(p);
  await p.locator("#tdFocusCard button", { hasText: "きょうやるを選ぶ" }).click(); await wait(p, 700);
  const t2 = await sheetTitle(p); await shut(p);
  ok(t1 === "きょうやるを選ぶ" && t2 === "きょうやるを選ぶ", "9. pressed (the list's, the card's): the sheet to pick, as before", [t1, t2]);
  // 10. the same light green as 1's
  g = await look(p);
  ok(g.empty?.bg === find(g, "きょうやるを選ぶ")?.bg && g.empty?.color === find(g, "きょうやるを選ぶ")?.color, "10. the capsules in the same light green", g);
  clean(p, "1–10");
  await p.context().close();

  // 11–13. dark, 320 wide, one picked: the same capsules, inside the card, no sideways scroll
  const q = await device(b, true, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  g = await look(q);
  ok(capsule(find(g, "きょうやるだけ表示"), g.accent) && !find(g, "選び直す") && g.side <= 0, "11. dark, 320: きょうやるだけ表示 a capsule in the dark green (選び直す beside it: none, 2026-12-21)", g);
  await q.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await wait(q, 1000);
  g = await look(q);
  ok(g.focus && capsule(find(g, "選び直す"), g.accent) && capsule(find(g, "すべてのToDoに戻る"), g.accent) && g.side <= 0, "12. dark, 320, under きょうやるだけ: 選び直す and すべてのToDoに戻る capsules", g);
  await q.evaluate(({ P, DAY }) => { const k = P + "todos", a = JSON.parse(localStorage.getItem(k)); a.forEach((t) => { if (t.today === DAY) delete t.today; }); localStorage.setItem(k, JSON.stringify(a)); }, { P, DAY });
  await q.reload(); await wait(q, 1200);
  g = await look(q);
  ok(g.focus && capsule(g.empty, g.accent) && capsule(find(g, "きょうやるを選ぶ"), g.accent) && g.side <= 0, "13. dark, 320, none picked: both きょうやるを選ぶ capsules", g);
  clean(q, "11–13");
  await q.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
