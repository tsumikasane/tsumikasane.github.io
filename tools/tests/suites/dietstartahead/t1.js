// からだ (the user's call, 2026-12-28, IMG_2157: 「「はじめた日」を未来の任意の日付も選択できるようしてほしい」): 設定's
// はじめた日, ダイエットを始めた日's wheels go past today, to ten years on (no day past today before). Opened, still at the day
// they were at, nothing saved. A day to come is saved and said on the capsule, kept over a reload, the wheels at it. Till it
// comes はじめてから says how many days are left and the day alone (nothing counted), with no weight yet as well; its
// 始める日を変える opens the gear, the capsule focused; the day come, it is 1日目 and counted. Back to a day gone by as before.
// 320 wide no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-04", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const WEIGHTS = ["2026-11-20", "2026-12-01", DAY].map((d, i) => ({ id: d, date: d, kg: [64, 63, 62][i], createdAt: T(d, "07:30") }));
const saved = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "dietStart")?.date || null), P);
// a wheel turned to an option, as a flick that comes to rest there
async function turn(p, id) {
  const there = await p.evaluate((id) => { const it = document.getElementById(id); if (!it) return false; const col = it.parentElement; col.scrollTop = it.offsetTop - col.firstElementChild.offsetTop; return true; }, id);
  await wait(p, 700);
  return there;
}
const look = (p) => p.evaluate(() => {
  const pill = document.getElementById("dt4StartPill"), pick = document.getElementById("dt4StartPick"), band = pick.querySelector(".wheel-band")?.getBoundingClientRect(), sheet = document.getElementById("daySheet");
  return { pill: pill.textContent, aria: pill.getAttribute("aria-label"), focus: document.activeElement?.id ?? null, side: document.documentElement.scrollWidth - innerWidth, sheetSide: sheet.scrollWidth - sheet.clientWidth,
    wheels: [...pick.querySelectorAll(".wheel-col")].map((c) => { const on = c.querySelector('[aria-selected="true"]'), r = on?.getBoundingClientRect(), mid = r ? (r.top + r.bottom) / 2 : -1; return { on: on?.id ?? null, inBand: !!band && mid > band.top && mid < band.bottom, last: c.lastElementChild?.id ?? null, off: c.querySelectorAll('[role="option"].off').length }; }) };
});
const on = (s, d) => J(s.wheels.map((c) => c.on)) === J([`dt4StartYM-${d.slice(0, 7)}`, `dt4StartD-${d}`]) && s.wheels.every((c) => c.inBand);
const since = (p) => p.evaluate(() => { const b = document.getElementById("dt4Since"); return b && !b.hidden ? b.innerText.replace(/\s+/g, "") : null; });
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function gear(p) { await p.click("#wtSettings"); await wait(p, 900); await p.locator("#dt4StartPill").scrollIntoViewIfNeeded(); await p.click("#dt4StartPill"); await wait(p, 700); }
const shut = async (p) => { await p.click("#sheetDone"); await wait(p, 800); };

(async () => {
  const b = await chromium.launch();
  const p = await device(b, { weights: WEIGHTS, settings: [] });

  // 1. opened: at the first weight's day as before, nothing saved; the months to ten years on
  await gear(p);
  let s = await look(p);
  ok(s.pill === "未設定" && on(s, "2026-11-20") && !(await saved(p)), "1. opened: 未設定, the wheels at the first weight's day, nothing saved", s);
  ok(s.wheels[0]?.last === "dt4StartYM-2036-12" && s.wheels.every((c) => !c.off), "1. the months go on to 2036年12月, none paler", s.wheels);

  // 2. tomorrow, on the days' wheel
  const t2 = [await turn(p, "dt4StartD-2026-12-05")];
  s = await look(p);
  ok(t2[0] && (await saved(p)) === "2026-12-05" && s.pill === "2026/12/05" && on(s, "2026-12-05"), "2. tomorrow: saved, 2026/12/05 on the capsule, the wheels at it", { t2, s, set: await saved(p) });

  // 3. another month, then a day there: 2027年1月8日; はじめてから: あと35日 and the day, nothing counted
  const t3 = [await turn(p, "dt4StartYM-2027-01"), await turn(p, "dt4StartD-2027-01-08")];
  s = await look(p);
  ok(t3.every(Boolean) && (await saved(p)) === "2027-01-08" && s.pill === "2027/01/08" && s.aria === "ダイエットを始めた日、2027/01/08" && on(s, "2027-01-08"), "3. 2027年1月8日: saved, on the capsule, the wheels at it", { t3, s, set: await saved(p) });
  await shut(p);
  let c = await since(p);
  ok(c === "はじめてからあと35日2027年1月8日（金）から始めます。始める日を変える", "3. はじめてから: あと35日 and the day alone, nothing counted", c);

  // 4. reloaded: kept; 始める日を変える: the gear, the capsule focused and at the day
  await p.reload(); await wait(p, 1200);
  ok((await saved(p)) === "2027-01-08" && (await since(p)) === c, "4. reloaded: kept, the card the same", await since(p));
  const link = p.getByRole("button", { name: "始める日を変える" });
  if (await link.count()) { await link.focus(); await p.keyboard.press("Enter"); await wait(p, 1000); }
  s = await look(p);
  ok(s.pill === "2027/01/08" && s.focus === "dt4StartPill", "4. 始める日を変える: the gear, the capsule focused, 2027/01/08", s);

  // 5. years on: 2031年2月 (the 8th kept), its 28th
  if (await p.locator("#daySheet").isVisible()) { await p.click("#dt4StartPill"); await wait(p, 700); }
  const t5 = [await turn(p, "dt4StartYM-2031-02"), await turn(p, "dt4StartD-2031-02-28")];
  s = await look(p);
  ok(t5.every(Boolean) && (await saved(p)) === "2031-02-28" && on(s, "2031-02-28"), "5. 2031年2月28日: any day years on", { t5, s });

  // 6. back to a day gone by: counted as before
  const t6 = [await turn(p, "dt4StartYM-2026-12"), await turn(p, "dt4StartD-2026-12-01")];
  await shut(p);
  c = await since(p);
  ok(t6.every(Boolean) && (await saved(p)) === "2026-12-01" && c?.startsWith("はじめてから4日目体重") && c.includes("12月1日（火）から数えています。始めた日を変える"), "6. back to 12月1日: 4日目, counted from it", { t6, c });

  // 7. a day to come with no weight yet: the card there. The day before: あと1日; the day come: 1日目, counted, its words as before
  const q = await device(b, { weights: [], settings: [{ id: "dietStart", date: "2026-12-06", updatedAt: T(DAY, "09:00") }] });
  c = await since(q);
  ok(c === "はじめてからあと2日12月6日（日）から始めます。始める日を変える", "7. no weight yet: あと2日, 12月6日（日）から始めます。", c);
  await q.context().clock.setFixedTime(at("08:00", "2026-12-05")); await q.reload(); await wait(q, 1200);
  ok((await since(q))?.startsWith("はじめてからあと1日"), "7. the day before: あと1日", await since(q));
  await q.context().clock.setFixedTime(at("00:05", "2026-12-06")); await q.reload(); await wait(q, 1200);
  c = await since(q);
  ok(c?.startsWith("はじめてから1日目") && c.includes("12月6日（日）から数えています。始めた日を変える"), "7. the day come: 1日目, counted from it", c);

  // 8. 320 wide, a day to come: the wheels at it, no sideways scroll, on the page nor in the sheet
  const r = await device(b, { weights: WEIGHTS, settings: [{ id: "dietStart", date: "2027-12-30", updatedAt: T(DAY, "09:00") }] }, { viewport: { width: 320, height: 700 } });
  const side = await r.evaluate(() => { const x = document.getElementById("dt4Since"); return { page: document.documentElement.scrollWidth - innerWidth, card: x ? x.scrollWidth - x.clientWidth : null }; });
  await gear(r);
  s = await look(r);
  ok(on(s, "2027-12-30") && s.side <= 0 && s.sheetSide <= 0 && side.page <= 0 && side.card === 0, "8. 320 wide: the wheels at 2027年12月30日, no sideways scroll", { s, side });

  // 9. no errors; the real notification server never asked
  ok([p, q, r].every((x) => !x.errs.length && !x.real.length), "9. no page errors, the real notification server never asked", [p, q, r].map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
