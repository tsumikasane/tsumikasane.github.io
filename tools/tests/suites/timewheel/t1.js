// 全体: a time field pressed (the user's call, 2026-12-30, 「29、30、31をお願い」, 案29): 時 and 分 on two wheels in a sheet from the
// bottom, as the days' (案B), not the phone's own: the field isn't focused, nor its picker asked for. 完了 puts the time in,
// as picked in the field (saved); pulled down, a tap above it and Esc leave it. お知らせ every 5 minutes, a time of its own
// kept; 食事・寝た時刻・勤務 and the like every minute; 消す where it may be left empty. The records here are made up
const { chromium } = require("playwright");
const { phone, seed, P, URL0 } = require("./lib");
const { NOW, data } = require("../press950/seed");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 700) : "")); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const open = async (hash, { parts = {}, more = {}, settings = [], ...o } = {}) => {
    const p = await phone(b, NOW, { deviceScaleFactor: 1, ...o }); p.setDefaultTimeout(8000);
    await p.context().addInitScript(() => { window.__picker = 0; HTMLInputElement.prototype.showPicker = function () { window.__picker++; }; });
    const d = { ...data(), ...more }; d.settings = [...(d.settings || []).filter((x) => !settings.some((y) => y.id === x.id)), ...settings];
    await seed(p, d, hash);
    await p.evaluate(([P, parts]) => { for (const [k, v] of Object.entries(parts)) localStorage.setItem(P + k, v); }, [P, parts]);
    await p.goto(URL0 + "#" + hash); await p.reload(); await p.waitForTimeout(900);
    return p;
  };
  const st = async (p) => { await p.waitForTimeout(420); return p.evaluate(() => { const d = document.getElementById("timeDlg"); return d?.open ? { t: document.getElementById("timeTitle").textContent, on: [...d.querySelectorAll(".wheel-item.on")].map((x) => x.textContent.padStart(2, "0")).join(":"), clear: !document.getElementById("timeClear").hidden, mins: [...d.querySelectorAll(".wheel-col")][1]?.children.length / 5, field: document.activeElement?.matches("input"), picker: window.__picker, side: d.scrollWidth - d.clientWidth, foot: Math.round(innerHeight - d.getBoundingClientRect().bottom) } : null; }); };
  const turn = (p, h, m) => p.evaluate(([h, m]) => { const c = document.querySelectorAll("#timeDlg .wheel-col"); c[0].scrollTop += 54 * h; c[1].scrollTop += 54 * m; }, [h, m]);
  const press = async (p, sel) => { await p.locator(sel).scrollIntoViewIfNeeded(); await p.tap(sel); };
  const val = (p, sel) => p.evaluate((s) => document.querySelector(s).value, sel);
  const saved = (p, id) => p.evaluate(([k, id]) => JSON.parse(localStorage.getItem(k)).find((x) => x.id === id), [P + "settings", id]);
  const errs = [];

  // 1. ルーティーン's お知らせ: every 5 minutes; 完了 puts it in and saves it, the gear still open
  let p = await open("routine", { settings: [{ id: "rtRemind", on: true, at: "21:00", updatedAt: 1 }] }); errs.push(p.errs);
  await p.tap("#rtSettings"); await p.waitForTimeout(500);
  await press(p, "#rtRemindAt"); let s = await st(p);
  ok(s && s.on === "21:00" && s.t === "時刻" && s.mins === 12 && !s.clear && !s.field && !s.picker && s.side <= 0 && s.foot === 0, "1. pressed: 時刻 on two wheels at 21:00, every 5 minutes, at the foot; the field not focused, no 消す", s);
  if (!s) { console.log(`FAIL ${fails}`); process.exit(1); }
  await turn(p, -2, 3); await p.waitForTimeout(400); s = await st(p);
  ok(s.on === "19:15" && await val(p, "#rtRemindAt") === "21:00", "1. turned: 19:15 in the band, the field as it was till 完了", s);
  await p.tap("#timeDone"); s = await st(p);
  ok(!s && await val(p, "#rtRemindAt") === "19:15" && (await saved(p, "rtRemind")).at === "19:15" && await p.evaluate(() => document.getElementById("daySheet").open), "1. 完了: 19:15 in the field and saved, the gear still there");
  // 完了 while it still turns: the row in the band
  await press(p, "#rtRemindAt"); await st(p); await turn(p, 1, 0); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.tap("#timeDone"); await p.waitForTimeout(400);
  ok(await val(p, "#rtRemindAt") === "20:15", "1. 完了 as it turns: the time in the band", await val(p, "#rtRemindAt"));
  // 2. left as it was: Esc, a tap above, pulled down; its label opens it too
  await press(p, 'label[for="rtRemindAt"]'); s = await st(p); ok(s?.on === "20:15" && !s.field, "2. its label pressed: the wheels", s);
  await turn(p, 3, 0); await p.waitForTimeout(300); await p.keyboard.press("Escape"); s = await st(p);
  ok(!s && await val(p, "#rtRemindAt") === "20:15", "2. Esc: put away, the time as it was");
  await press(p, "#rtRemindAt"); await st(p); await turn(p, 3, 0); await p.waitForTimeout(300); await p.touchscreen.tap(196, 60); s = await st(p);
  ok(!s && await val(p, "#rtRemindAt") === "20:15" && await p.evaluate(() => document.getElementById("daySheet").open), "2. a tap above it: put away alone, the time as it was");
  await press(p, "#rtRemindAt"); await st(p); await turn(p, 3, 0); await p.waitForTimeout(300);
  const h = await p.evaluate(() => { const r = document.querySelector("#timeDlg .sheet-head").getBoundingClientRect(); return r.top + 12; });
  await p.mouse.move(196, h); await p.mouse.down(); for (let i = 1; i <= 8; i++) await p.mouse.move(196, h + i * 25); await p.mouse.up(); s = await st(p);
  ok(!s && await val(p, "#rtRemindAt") === "20:15" && await p.evaluate(() => document.getElementById("daySheet").open), "2. its bar pulled down: put away alone, the time as it was");
  // the keyboard as before: reached by Tab, typed in
  await p.evaluate(() => document.getElementById("rtRemindAt").focus()); s = await st(p); ok(!s, "2. the field reached by the keyboard: no sheet, typed in as before", s);
  await p.context().close();

  // 3. 睡眠: every minute, 消す empties it; an empty one starts at now, and a sheet put away leaves it empty
  p = await open("diet", { parts: { dietPart: "sleep" }, colorScheme: "dark" }); errs.push(p.errs);
  await press(p, "#bd2Bed"); s = await st(p);
  ok(s?.t === "寝た時刻" && s.mins === 60 && s.clear && !s.picker && s.on === await val(p, "#bd2Bed"), "3. 寝た: its name over the wheels, every minute, 消す; the phone's own not asked for", s);
  await turn(p, 0, 1); await p.waitForTimeout(400); const want = (await st(p)).on; await p.tap("#timeDone"); await p.waitForTimeout(400);
  ok(await val(p, "#bd2Bed") === want && (await p.innerText(".bd2-sleep-pill >> nth=0")).trim().padStart(5, "0") === want, "3. a minute on: put in, its capsule says it", want);
  await press(p, "#bd2Bed"); await st(p); await p.tap("#timeClear"); s = await st(p);
  ok(!s && await val(p, "#bd2Bed") === "" && await p.evaluate((k) => !JSON.parse(localStorage.getItem(k) || "[]").some((x) => x.id === "2026-12-29" && x.bed), P + "bodyDays"), "3. 消す: empty, and saved so");
  await press(p, "#bd2Bed"); s = await st(p); ok(s?.on === "10:00" && !s.clear, "3. an empty one: at now, no 消す", s);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400); ok(await val(p, "#bd2Bed") === "", "3. put away: still empty");
  await p.context().close();

  // 4. 320 wide, a time between the fives kept in its place; every time field there is, in each gear and form: the wheels
  p = await open("todo", { viewport: { width: 320, height: 568 }, settings: [{ id: "tdMorning", on: true, at: "07:32", updatedAt: 1 }] }); errs.push(p.errs);
  await p.tap("#todoSettings"); await p.waitForTimeout(500); await press(p, "#tdMorningAt"); s = await st(p);
  const at = await val(p, "#tdMorningAt");
  ok(s && s.on === at && s.mins === (Number(at.slice(3)) % 5 ? 13 : 12) && s.side <= 0, "4. 320 wide: its own minutes among the fives, no sideways scroll", { s, at });
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  const every = await p.evaluate(async () => {
    const out = { n: 0, bad: [] }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
    for (const f of [...document.querySelectorAll('input[type="time"]')]) {
      if (f.closest("div[hidden]") && /^(plan|ed)(End)?Time$|^todoTime$/.test(f.id)) continue; // (the forms' own, never seen)
      f.disabled = false; out.n++;
      const down = f.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })), click = f.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
      const d = document.getElementById("timeDlg");
      if (down || click || !d?.open || !document.getElementById("timeTitle").textContent) out.bad.push(f.id || f.className);
      d?.close(); await wait(20);
    }
    return out;
  });
  ok(every.n >= 14 && !every.bad.length, "4. every time field in the page: the press taken, the wheels up with a name", every);
  await p.context().close();

  // 5. 食事's form, over its own dialog: the minute kept, 完了 puts it in there
  p = await open("diet", { parts: { dietPart: "meal" } }); errs.push(p.errs);
  await p.locator(".meal-slot-btn").first().tap(); await p.waitForTimeout(600);
  await p.fill("#mealText", "例のごはん"); await p.waitForTimeout(400); await p.evaluate(() => { for (const d of document.querySelectorAll("#mealRec details")) d.open = true; });
  await press(p, "#mealAt"); s = await st(p);
  ok(s && s.t === "時刻" && s.mins === 60 && s.on === (await val(p, "#mealAt") || "10:00"), "5. 食事's 時刻: every minute, over the form", s);
  await turn(p, 2, 7); await p.waitForTimeout(400); await p.tap("#timeDone"); await p.waitForTimeout(400);
  ok(await val(p, "#mealAt") === "12:07" && await p.evaluate(() => document.getElementById("mealRec").open), "5. 完了: 12:07 in the form, still open", await val(p, "#mealAt"));
  await p.context().close();
  ok(errs.every((e) => !e.length), "6. no page errors", errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message.slice(0, 400)); process.exit(1); });
