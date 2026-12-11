// ToDo (the user's call, 2026-12-11: 「「期限カレンダー」を「月」、「週の見通し」を「週」に変更して」): 見通し's sheet named 週
// under 1週間 and 月 under 1か月 (週の見通し and 期限カレンダー before), each as it is pressed, and the one kept when the sheet
// is opened again; the names alone (1週間 / 1か月 and what is under them as before); the name on one line, clear of 完了.
// 320 wide and dark: the same, no sideways scroll. The ToDos kept; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-11", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({ todos: [
  { id: "a", text: "例のメモ", done: false, due: DAY, mins: 30, createdAt: T0 },
  { id: "b", text: "例の目標", done: false, due: "2026-12-15", createdAt: T0 + 1 },
] });
const look = (p) => p.evaluate(() => {
  const t = document.getElementById("sheetTitle"), r = t.getBoundingClientRect(), done = document.getElementById("sheetDone")?.getBoundingClientRect(), cs = getComputedStyle(t);
  const rg = document.createRange(); rg.selectNodeContents(t);
  const seg = [...document.querySelectorAll(".td5-week-seg button")].map((b) => [b.textContent, b.getAttribute("aria-pressed")]);
  return { open: document.getElementById("daySheet").open, title: t.textContent, oneLine: rg.getBoundingClientRect().height < 1.5 * parseFloat(cs.lineHeight),
    clear: !done || r.right <= done.left || rg.getBoundingClientRect().right <= done.left, seg, week: !!document.querySelector("#tdPanelBody ul.td-week"), month: !!document.querySelector("#tdPanelBody .td5-cal"),
    head: document.querySelector("#daySheet")?.innerText.includes("週の見通し") || document.querySelector("#daySheet")?.innerText.includes("期限カレンダー"), side: document.documentElement.scrollWidth - innerWidth };
});
const isWeek = (s) => s.open && s.title === "週" && s.week && !s.month && JSON.stringify(s.seg) === JSON.stringify([["1週間", "true"], ["1か月", "false"]]) && s.oneLine && s.clear && !s.head && s.side <= 0;
const isMonth = (s) => s.open && s.title === "月" && s.month && !s.week && JSON.stringify(s.seg) === JSON.stringify([["1週間", "false"], ["1か月", "true"]]) && s.oneLine && s.clear && !s.head && s.side <= 0;
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 800);
  return p;
}
const week = async (p) => { await p.click("#todoWeek"); await wait(p, 700); };
const seg = async (p, w) => { await p.locator(".td5-week-seg button", { hasText: w }).click(); await wait(p, 600); };
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await device(b); all.push(p);

  // 1. 1週間: 週 (週の見通し before), its days as before
  await week(p);
  let s = await look(p);
  ok(isWeek(s), "1. 1週間: the sheet named 週, its days under 1週間 / 1か月 as before; on one line, clear of 完了", s);
  // 2. 1か月 pressed: 月 (期限カレンダー before), the month under it
  await seg(p, "1か月");
  s = await look(p);
  ok(isMonth(s), "2. 1か月 pressed: the sheet named 月, the month under it", s);
  // 3. shut and opened again: 月 kept; 1週間 pressed: 週
  await shut(p); await week(p);
  s = await look(p);
  ok(isMonth(s), "3. opened again: 月, as it was left", s);
  await seg(p, "1週間");
  s = await look(p);
  ok(isWeek(s), "3. 1週間 pressed: 週 again", s);
  await shut(p);
  ok(JSON.stringify((await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "todos") || "[]"), P)).map((t) => t.id).sort()) === '["a","b"]', "3. the ToDos kept");

  // 4. 320 wide and dark: the same, no sideways scroll
  const s2 = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s2);
  await week(s2);
  const w = await look(s2);
  await seg(s2, "1か月");
  const m = await look(s2);
  ok(isWeek(w) && isMonth(m), "4. 320 wide and dark: 週 and 月 as above, no sideways scroll", { w, m });

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
