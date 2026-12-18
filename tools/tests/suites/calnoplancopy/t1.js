// カレンダー (the user's call, 2026-12-18: 「22、23、24をお願い」, the pending 修正案 22, tools/REMOVED.md): 「複製」 in the menu a
// plan in the day's list opens when held (or right-clicked) taken out with what it did (the form 「予定を複製」 with a copy in it).
// Kept: この回を中止にする, 1時間後にずらす, 次の日にずらす, この予定から後ろを30分ずらす, 文字で送る and 削除 as before; 文字で送る still sends the plan as words;
// no plan added. Dark, 320 wide: the same, no sideways scroll; no errors; the real notification server never asked. (The plans
// here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-18";
const EVENTS = [
  { id: "e1", title: "例の予定A", date: today, time: "18:00", endTime: "19:00", place: "例の場所A", createdAt: 1 },
  { id: "e2", title: "例の予定B", date: today, time: "20:00", endTime: "21:00", createdAt: 2 },
];
const KEEP = ["m-cx", "m-hour", "m-day", "m-after", "m-share", "m-del"];
const wait = (p, ms) => p.waitForTimeout(ms);
const J = (x) => JSON.stringify(x);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wide = (p) => p.evaluate(() => { const s = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, s && s.open ? s.scrollWidth - s.clientWidth : 0); });
async function device(b, o = {}) {
  const p = await phone(b, at("10:30", today), { deviceScaleFactor: 1, ...o });
  p.real = []; p.errs = p.errs || [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    window.__shared = [];
    Object.defineProperty(navigator, "share", { configurable: true, value: (d) => { window.__shared.push(d); return Promise.resolve(); } });
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, settings: [{ id: "calendar", updatedAt: T0 }] }, "calendar"); await wait(p, 900);
  await p.click(`#calGrid .cal-day[aria-label^="12月18日"]`); await wait(p, 900);
  return p;
}
const plan = (p, name) => p.locator("#calDayList li[data-ev]", { hasText: name }).first();
// the menu as it is open: its buttons' keys and words
const menu = (p) => p.evaluate(() => {
  const m = document.getElementById("cal16Menu");
  return { open: !!m.open, ks: [...document.querySelectorAll("#cal16MenuGroup [data-k]")].map((b) => b.dataset.k), words: m.innerText.replace(/\s+/g, " ").trim() };
});
const shut = async (p) => { await p.click("#cal16MenuNo"); await wait(p, 400); };
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  // 1–3. held (a finger kept down 0.5s and more)
  const box = await plan(p, "例の予定A").boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await wait(p, 800); await p.mouse.up(); await wait(p, 400);
  let m = await menu(p);
  ok(m.open && m.words.includes("例の予定A"), "1. held: the menu opens for 例の予定A", m);
  ok(!m.ks.includes("m-copy") && !m.words.includes("複製"), "2. held: no 複製 in it", m);
  ok(J(m.ks) === J(KEEP) && ["この回を中止にする", "1時間後にずらす", "次の日にずらす", "この予定から後ろを30分ずらす", "文字で送る", "削除"].every((w) => m.words.includes(w)), "3. kept: 中止・1時間後・次の日・後ろを30分・文字で送る・削除, in that order", m);
  await shut(p);
  // 4–6. right-clicked: the same; 文字で送る sends it as before; no plan added
  await plan(p, "例の予定B").dispatchEvent("contextmenu"); await wait(p, 400);
  m = await menu(p);
  ok(m.open && J(m.ks) === J(KEEP) && !m.words.includes("複製"), "4. right-clicked (例の予定B): the same menu, no 複製", m);
  await shut(p);
  await plan(p, "例の予定A").dispatchEvent("contextmenu"); await wait(p, 400);
  await p.click('#cal16Menu [data-k="m-share"]'); await wait(p, 700);
  const sh = await p.evaluate(() => window.__shared.slice());
  ok(sh.length === 1 && /^例の予定A\n/.test(sh[0].text || "") && (sh[0].text || "").includes("例の場所A"), "5. 文字で送る: still sends 例の予定A as words", sh);
  const ev = await ls(p, "events");
  ok(ev.length === 2 && J(ev.map((x) => x.title).sort()) === J(["例の予定A", "例の予定B"]) && (await p.evaluate(() => document.getElementById("sheetTitle")?.textContent || "")) !== "予定を複製", "6. no plan added, no 「予定を複製」 form", ev.map((x) => x.title));
  ok(!(await wide(p)), "7. no sideways scroll");
  ok(p.errs.length === 0 && p.real.length === 0, "8. no errors, the real server never asked", { e: p.errs, r: p.real });
  await p.context().close();
  // dark, 320 wide
  p = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 640 } });
  await plan(p, "例の予定A").dispatchEvent("contextmenu"); await wait(p, 400);
  m = await menu(p);
  ok(m.open && J(m.ks) === J(KEEP) && !m.words.includes("複製") && !(await wide(p)), "9. dark, 320 wide: the same menu, no 複製, no sideways scroll", m);
  await shut(p);
  ok(p.errs.length === 0 && p.real.length === 0, "10. dark: no errors, the real server never asked", { e: p.errs, r: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
