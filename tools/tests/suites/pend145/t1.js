// からだ's 設定 (the user's call, 2026-12-19: 「144,145をお願い」, the pending 修正案 145, tools/REMOVED.md): 目標の期限 on
// wheels as ダイエットを始めた日 is. In place of its date field a grey capsule saying the day (2027/02/28; 未設定 till one
// is set), 目標の期限 naming it and level with it; pressed, the 年月 and the 日（曜日） on two wheels under it (案B, the user's call,
// 2026-12-27; the year, the month and the day on three before; each on the day set, else today, in the band), nothing saved by opening; pressed again, shut; shut too as the gear opens. A wheel
// come to rest saves the day (settings' weightBy, as the field did), the wheels not drawn again; 年月 turned to 2月 on a 31日:
// 2月28日; ten years on; the keys turn a wheel too. Under the wheels, with a day set, 「期限なしにする」 (a light green
// capsule): the day taken away, as emptying the date field did, the capsule 未設定 and focused. 目標までの見通し's 期限を決める:
// the gear, the capsule focused. Dark, 320 wide: the wheels inside the form, no sideways scroll. No page errors; the real
// notification server never asked. (The weights and the target are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-16", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const WEIGHTS = ["2026-11-20", "2026-11-28", "2026-12-06", "2026-12-12", DAY].map((d, i) => ({ id: d, date: d, kg: [61.8, 61.5, 61.1, 60.9, 60.6][i], createdAt: T(d, "07:30") }));
const TARGET = { id: "weight", target: 57.5, updatedAt: T("2026-11-20", "08:00") };
const wait = (p, ms) => p.waitForTimeout(ms);
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id && !x.deleted) || null), { P, id });
// a wheel turned to an option, as a flick that comes to rest there
async function turn(p, id) {
  await p.evaluate((id) => { const it = document.getElementById(id), col = it.parentElement; col.scrollTop = it.offsetTop - col.firstElementChild.offsetTop; }, id);
  await wait(p, 600);
}
// 目標の期限: its label and what it names, a date field seen or not, the capsule, the wheels (each one's day, in the band or
// not, its last row), 期限なしにする, where they sit, how level the label is with the capsule, focus, sideways scroll
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none" && n.getClientRects().length > 0;
  const rr = (n) => { if (!n) return null; const r = n.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; };
  const form = document.getElementById("wtTargetForm"), pill = document.getElementById("wtByPill"), pick = document.getElementById("wtByPick"), sheet = document.getElementById("daySheet");
  if (!form || !pill || !pick) return null;
  const band = pick.querySelector(".wheel-band")?.getBoundingClientRect();
  const cols = [...pick.querySelectorAll(".wheel-col")].map((c) => {
    const on = c.querySelector('[aria-selected="true"]'), r = on?.getBoundingClientRect(), mid = r ? (r.top + r.bottom) / 2 : null;
    return { label: c.getAttribute("aria-label"), role: c.getAttribute("role"), on: on?.id ?? null, inBand: !!band && mid !== null && mid > band.top && mid < band.bottom,
      last: c.lastElementChild?.id ?? null };
  });
  const label = form.querySelector('label[for="wtByPill"]'), clear = pick.querySelector(".wt-by-clear");
  const lv = (l, b) => { const g = document.createRange(); g.selectNodeContents(l); const a = g.getBoundingClientRect(), r = b.getBoundingClientRect(); return Math.round(((a.top + a.bottom) - (r.top + r.bottom)) / 2); };
  const cs = clear && getComputedStyle(clear);
  return { label: label?.textContent.trim(), dates: [...form.querySelectorAll('input[type="date"]')].filter(shown).length, value: document.getElementById("wtBy").value,
    pill: { text: pill.textContent, aria: pill.getAttribute("aria-label"), open: pill.getAttribute("aria-expanded"), controls: pill.getAttribute("aria-controls"), cls: pill.className, shown: shown(pill) },
    wheels: shown(pick) ? cols : null, empty: !pick.children.length,
    clear: shown(clear) ? { text: clear.textContent, cls: clear.className, h: Math.round(clear.getBoundingClientRect().height), radius: parseFloat(cs.borderRadius), bg: cs.backgroundColor } : null,
    at: { form: rr(form), pill: rr(pill), wheel: rr(pick.querySelector(".wheel")), clear: shown(clear) ? rr(clear) : null }, level: label ? lv(label, pill) : null,
    focus: document.activeElement?.id ?? null, side: document.documentElement.scrollWidth - innerWidth, sheetSide: sheet.scrollWidth - sheet.clientWidth };
});
async function device(b, settings, o = {}) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = []; p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message));
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { weights: WEIGHTS, settings }, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function gear(p) { await p.click("#wtSettings"); await wait(p, 900); await p.locator("#wtByPill").scrollIntoViewIfNeeded(); await wait(p, 200); }
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  const p = await device(b, [TARGET]);

  // 1. 目標までの見通し's 期限を決める (none set): the gear, the capsule focused
  await p.locator("#wtPlan button", { hasText: "期限を決める" }).click(); await wait(p, 900);
  let s = await look(p);
  ok(s?.focus === "wtByPill", "1. 期限を決める: the gear, at 目標の期限's capsule", s?.focus);

  // 2. the capsule: 未設定, grey, shut; 目標の期限 naming it, level with it; no date field seen; no wheels
  ok(s.label === "目標の期限" && s.dates === 0 && s.value === "", "2. 目標の期限 naming the capsule, no date field seen", s);
  ok(s.pill.shown && s.pill.cls === "when-pill" && s.pill.text === "未設定" && s.pill.aria === "目標の期限、未設定" && s.pill.open === "false" && s.pill.controls === "wtByPick", "2. the capsule: 未設定, shut", s.pill);
  ok(Math.abs(s.level) <= 2 && s.wheels === null && s.empty && s.clear === null, "2. level with its label; no wheels, no 期限なしにする", { level: s.level, wheels: s.wheels, clear: s.clear });

  // 3. pressed: 年月 and 日 on wheels under it, on today (none set), in the band; nothing saved; no 期限なしにする (none set)
  await p.click("#wtByPill"); await wait(p, 600);
  s = await look(p);
  ok(s.pill.open === "true" && s.wheels?.length === 2 && J(s.wheels.map((c) => c.label)) === J(["年月", "日"]) && s.wheels.every((c) => c.role === "listbox"), "3. pressed: 年月 and 日 on wheels", s.wheels);
  ok(J(s.wheels?.map((c) => c.on)) === J(["wtByYM-2026-12", "wtByD-2026-12-16"]) && s.wheels.every((c) => c.inBand), "3. each on today (2026年12月16日), in the band", s.wheels);
  ok(s.at.wheel?.t >= s.at.pill.b && s.at.wheel.t - s.at.pill.b <= 16 && s.at.wheel.l >= s.at.form.l && s.at.wheel.r <= s.at.form.r && s.side <= 0, "3. the wheels straight under the capsule, inside the form", s.at);
  ok((await setting(p, "weightBy")) === null && s.value === "" && s.pill.text === "未設定" && s.clear === null, "3. nothing saved by opening; no 期限なしにする", { set: await setting(p, "weightBy"), clear: s.clear });

  // 4. 年月 turned to 2027年12月: 2027-12-16 kept (weightBy), the capsule says 2027/12/16, the wheels as turned (not drawn
  // again); 期限なしにする under them, a light green capsule
  await p.evaluate(() => { document.querySelector("#wtByPick .wheel").dataset.mark = "1"; });
  await turn(p, "wtByYM-2027-12");
  s = await look(p);
  const same = await p.evaluate(() => document.querySelector("#wtByPick .wheel")?.dataset.mark === "1");
  ok((await setting(p, "weightBy"))?.date === "2027-12-16" && s.value === "2027-12-16" && s.pill.text === "2027/12/16" && s.pill.aria === "目標の期限、2027/12/16", "4. 2027年12月: 2027-12-16 kept, the capsule says 2027/12/16", { set: await setting(p, "weightBy"), pill: s.pill });
  ok(same && J(s.wheels?.map((c) => c.on)) === J(["wtByYM-2027-12", "wtByD-2027-12-16"]) && s.wheels.every((c) => c.inBand), "4. the wheels as turned, not drawn again", { same, wheels: s.wheels });
  ok(s.clear?.text === "期限なしにする" && s.clear.cls.split(" ").includes("tint") && s.clear.h >= 40 && s.clear.radius >= s.clear.h / 2 - 1 && s.at.clear.t >= s.at.wheel.b && s.at.clear.l >= s.at.form.l,
    "4. 期限なしにする under the wheels, a light green capsule", { clear: s.clear, at: s.at });

  // 5. the day turned to 12月31日, then 年月 to 2027年2月: 2027-02-28 (the month's last), the day's wheel on it; the 年月 go to
  // ten years on
  await turn(p, "wtByD-2027-12-31"); await turn(p, "wtByYM-2027-02"); await wait(p, 600);
  s = await look(p);
  ok((await setting(p, "weightBy"))?.date === "2027-02-28" && s.pill.text === "2027/02/28" && J(s.wheels?.map((c) => c.on)) === J(["wtByYM-2027-02", "wtByD-2027-02-28"]),
    "5. 年月 to 2月 on a 31日: 2027/02/28, the day's wheel on it", { set: await setting(p, "weightBy"), wheels: s.wheels });
  ok(s.wheels?.[0].last === "wtByYM-2036-12", "5. the 年月 to 2036年12月", s.wheels?.[0].last);

  // 6. the keys: 年月's wheel, ↓: 2027-03-28
  await p.focus("#wtByPick .wheel-col.ym"); await p.keyboard.press("ArrowDown"); await wait(p, 500);
  s = await look(p);
  ok((await setting(p, "weightBy"))?.date === "2027-03-28" && s.pill.text === "2027/03/28", "6. ↓ on 年月's wheel: 2027/03/28", await setting(p, "weightBy"));

  // 7. pressed again: shut; the day kept. 完了 and the gear again: shut as it opens, the capsule saying the day
  await p.click("#wtByPill"); await wait(p, 400);
  s = await look(p);
  ok(s.pill.open === "false" && s.wheels === null && s.empty && s.pill.text === "2027/03/28", "7. pressed again: shut, the day kept", s.pill);
  await p.click("#wtByPill"); await wait(p, 400);
  await p.click("#sheetDone"); await wait(p, 700);
  await gear(p);
  s = await look(p);
  ok(s.pill.open === "false" && s.wheels === null && s.pill.text === "2027/03/28" && (await setting(p, "weightBy"))?.date === "2027-03-28", "7. the gear again: shut as it opens, 2027/03/28", s.pill);

  // 8. 期限なしにする: the day taken away (weightBy gone, as emptying the field did), the capsule 未設定, shut, focused
  await p.click("#wtByPill"); await wait(p, 600);
  s = await look(p);
  ok(J(s.wheels?.map((c) => c.on)) === J(["wtByYM-2027-03", "wtByD-2027-03-28"]) && s.clear?.text === "期限なしにする", "8. opened: on the day set, 期限なしにする there", s);
  await p.locator("#wtByPick .wt-by-clear").click(); await wait(p, 600);
  s = await look(p);
  ok((await setting(p, "weightBy")) === null && s.value === "" && s.pill.text === "未設定" && s.pill.open === "false" && s.wheels === null && s.focus === "wtByPill", "8. 期限なしにする: none set, 未設定, shut, the capsule focused", { set: await setting(p, "weightBy"), s });
  await p.click("#wtByPill"); await wait(p, 600);
  s = await look(p);
  ok(s.clear === null && J(s.wheels?.map((c) => c.on)) === J(["wtByYM-2026-12", "wtByD-2026-12-16"]), "8. opened again: on today, no 期限なしにする", s.wheels);
  clean(p, "1–8");
  await p.context().close();

  // 9. dark, 320 wide, a day set: the capsule says it; opened, on it; the wheels and 期限なしにする inside the form, no sideways
  // scroll
  const q = await device(b, [TARGET, { id: "weightBy", date: "2027-06-30", updatedAt: T("2026-12-01", "08:00") }], { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await gear(q);
  s = await look(q);
  ok(s.pill.text === "2027/06/30" && s.pill.open === "false" && s.dates === 0, "9. dark, 320: the capsule says 2027/06/30", s.pill);
  await q.click("#wtByPill"); await wait(q, 600);
  s = await look(q);
  ok(J(s.wheels?.map((c) => c.on)) === J(["wtByYM-2027-06", "wtByD-2027-06-30"]) && s.wheels.every((c) => c.inBand) && s.at.wheel.l >= s.at.form.l && s.at.wheel.r <= s.at.form.r
    && s.at.clear && s.at.clear.r <= s.at.form.r && s.side <= 0 && s.sheetSide <= 0, "9. dark, 320: on the day, inside the form, no sideways scroll", s);
  clean(q, "9");
  await q.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
