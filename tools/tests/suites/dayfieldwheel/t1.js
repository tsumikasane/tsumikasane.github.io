// 全体: a day field pressed (the user's call, 2026-12-30: 「日付の欄もドラムロールにそろえるのをお願い」): 年月 and 日（曜日） on two
// wheels in a sheet from the bottom, as a time's (suite timewheel) and as the page's own day (suite daywheel), not the phone's calendar.
// 完了 puts the day in, as picked in the field; Esc leaves it. From the field's min to its max; 消す where it may be left
// empty; ToDo's あとで has the day's wheels and the time's. The records here are made up
const { chromium } = require("playwright");
const { phone, seed, P, URL0 } = require("./lib");
const { NOW, data } = require("../press950/seed");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 700) : "")); if (!c) fails++; };
(async () => {
  const b = await chromium.launch();
  const open = async (hash, { parts = {}, more = {}, ...o } = {}) => {
    const p = await phone(b, NOW, { deviceScaleFactor: 1, ...o }); p.setDefaultTimeout(8000);
    await p.context().addInitScript(() => { window.__picker = 0; HTMLInputElement.prototype.showPicker = function () { window.__picker++; }; });
    await seed(p, { ...data(), ...more }, hash);
    await p.evaluate(([P, parts]) => { for (const [k, v] of Object.entries(parts)) localStorage.setItem(P + k, v); }, [P, parts]);
    await p.goto(URL0 + "#" + hash); await p.reload(); await p.waitForTimeout(900);
    return p;
  };
  const st = async (p) => { await p.waitForTimeout(450); return p.evaluate(() => { const d = document.getElementById("timeDlg"); if (!d?.open) return null; const c = [...d.querySelectorAll(".wheel-col")], r = d.getBoundingClientRect(); return { t: document.getElementById("timeTitle").textContent, on: [...d.querySelectorAll(".wheel-item.on")].map((x) => x.textContent).join(" "), wheels: c.length, first: c[0].firstElementChild.textContent, last: c[0].lastElementChild.textContent, clear: !document.getElementById("timeClear").hidden, field: document.activeElement?.matches('input[type="date"], input[type="datetime-local"]'), picker: window.__picker, side: d.scrollWidth - d.clientWidth, foot: Math.round(innerHeight - r.bottom), top: Math.round(r.top) }; }); };
  const turn = (p, i, n) => p.evaluate(([i, n]) => { document.querySelectorAll("#timeDlg .wheel-col")[i].scrollTop += 54 * n; }, [i, n]);
  const press = async (p, sel) => { await p.locator(sel).scrollIntoViewIfNeeded(); await p.tap(sel); };
  const val = (p, sel) => p.evaluate((s) => document.querySelector(s).value, sel);
  const errs = [];
  const one = async () => {
    // 1. 家計簿's 日付
    let p = await open("money", { parts: { moneyPart: "book" } }); errs.push(p.errs);
    await press(p, "#exDate"); let s = await st(p);
    ok(s && s.t === "日付" && s.on === "2026年12月 29日（火）" && s.wheels === 2 && !s.clear && !s.field && !s.picker && s.side <= 0 && s.foot === 0, "1. 家計簿's 日付 pressed: 年月 and 日 on two wheels at its day, at the foot; the field not focused, the phone's own not asked for", s);
    if (!s) { console.log(`FAIL ${fails}`); process.exit(1); }
    await turn(p, 1, -3); await p.waitForTimeout(400); s = await st(p);
    ok(s.on === "2026年12月 26日（土）" && await val(p, "#exDate") === "2026-12-29", "1. turned: 26日（土）, the field as it was till 完了", s);
    await p.tap("#timeDone"); s = await st(p);
    ok(!s && await val(p, "#exDate") === "2026-12-26" && (await p.textContent("#exDateText")).includes("12月26日"), "1. 完了: in the field, and its words say it", await p.textContent("#exDateText"));
    await press(p, "#exDate"); await st(p); await turn(p, 0, -1); await p.waitForTimeout(500); s = await st(p);
    ok(s.on === "2026年11月 26日（木）", "1. the month turned: the same day of 11月", s);
    await p.keyboard.press("Escape"); s = await st(p); ok(!s && await val(p, "#exDate") === "2026-12-26", "1. Esc: put away, the day as it was");
    await press(p, "#exDate"); await st(p); await turn(p, 1, 2); await p.waitForTimeout(300); await p.touchscreen.tap(196, 60); s = await st(p);
    ok(!s && await val(p, "#exDate") === "2026-12-26", "1. a tap above it: the day as it was");
    await p.evaluate(() => document.getElementById("exDate").focus()); s = await st(p); ok(!s, "1. reached by the keyboard: no sheet, typed in as before", s);
    // every day field there is in the page: the press taken, the wheels up with a name
    const every = await p.evaluate(async () => {
      const out = { n: 0, bad: [], long: [] }, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      for (const f of [...document.querySelectorAll('input[type="date"], input[type="datetime-local"]')]) {
        if (/^(plan|ed)(End)?Date$/.test(f.id) || f.hidden) continue; // (the forms' own, never seen)
        f.disabled = false; out.n++;
        const down = f.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true })), click = f.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
        const d = document.getElementById("timeDlg"), t = document.getElementById("timeTitle");
        if (down || click || !d?.open || !t.textContent) out.bad.push(f.id || f.className);
        else if (t.scrollWidth > t.clientWidth + 1 || t.getClientRects()[0].height > 60) out.long.push(f.id + " " + t.textContent);
        d?.close(); await wait(20);
      }
      return out;
    });
    ok(every.n >= 15 && !every.bad.length && !every.long.length && !(await p.evaluate(() => window.__picker)), "1. every day field in the page: the press taken, the wheels up with a name, the phone's own never asked for", every);
    await p.context().close();
  };
  const two = async () => {
    // 2. つみかさね's day: from the first block's to today, no further
    let p = await open("tsumi"); errs.push(p.errs);
    await p.waitForSelector("#tsumiMonthBox:not([hidden])"); const [min, max] = await p.evaluate(() => { const f = document.getElementById("tsumiDate"); return [f.min, f.max]; });
    const ym = (d) => `${Number(d.slice(0, 4))}年${Number(d.slice(5, 7))}月`;
    await press(p, "#tsumiMonthBox"); let s = await st(p);
    ok(s && s.t === "日付" && s.first === ym(min) && s.last === ym(max) && !s.clear && !s.picker, "2. つみかさね's day: the wheels from the first block's month to this one", { s, min, max });
    await turn(p, 1, 9); await p.waitForTimeout(400); s = await st(p); ok(s?.on.endsWith("29日（火）"), "2. no day after today", s);
    await turn(p, 1, -1); await p.waitForTimeout(400); await p.tap("#timeDone"); await p.waitForTimeout(700);
    ok((await p.textContent("#tsumiMonthText")) === "12月28日" || /12月2\d日/.test(await p.textContent("#tsumiMonthText")), "2. 完了: that day's block shown", await p.textContent("#tsumiMonthText"));
    await p.context().close();
    // 3. a new goal sent with no 期限: its wheels, not the browser's own words
    p = await open("goals", { colorScheme: "dark" }); errs.push(p.errs);
    await p.evaluate(() => document.getElementById("goalAdd").click()); await p.waitForTimeout(700);
    await p.fill("#goalTitle", "例の目標"); await p.fill("#goalCriterion", "例の達成基準"); await p.evaluate(() => { const f = document.getElementById("goalDeadline"); f.value = ""; f.form.requestSubmit(); });
    s = await st(p); ok(s && /期限/.test(s.t) && s.on === "2026年12月 29日（火）" && !s.clear && !s.field, "3. 期限 empty as it is sent: its wheels, at today", s);
    await turn(p, 0, 6); await p.waitForTimeout(500); await p.tap("#timeDone"); await p.waitForTimeout(400);
    ok(await val(p, "#goalDeadline") === "2027-06-29", "3. 完了: six months on, in the field", await val(p, "#goalDeadline"));
    await p.context().close();
  };
  const three = async () => {
    // 4. ToDo's 期限, and its あとで (a day and a time)
    const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
    const p = await open("todo", { viewport: { width: 375, height: 667 }, userAgent: iphone }); errs.push(p.errs);
    const ask = async (make) => p.evaluate((make) => { document.getElementById("propHost")?.remove(); const h = document.createElement("div"); h.id = "propHost"; h.style.cssText = "position:fixed;left:20px;top:120px;z-index:9999;background:#fff"; h.innerHTML = make; document.body.append(h); }, make);
    await ask('<input type="datetime-local" id="tAt" min="2026-12-29T00:00" value="2026-12-30T08:00" aria-label="一覧に戻す日時">');
    await press(p, "#tAt"); let s = await st(p);
    ok(s && s.t === "一覧に戻す日時" && s.wheels === 4 && s.on === "2026年12月 30日（水） 8 00" && s.first === "2026年12月" && !s.clear && s.foot === 0 && s.top >= 0, "4. あとで's: the day's wheels and the time's, all on a 667px page", s);
    await turn(p, 1, 1); await turn(p, 2, 2); await turn(p, 3, 3); await p.waitForTimeout(500); await p.tap("#timeDone"); await p.waitForTimeout(400);
    ok(await val(p, "#tAt") === "2026-12-31T10:15", "4. 完了: the day and the time in the field", await val(p, "#tAt"));
    // two of one name, drawn anew as the one being typed in is left: the one pressed gets it
    await ask('<input id="tText"><input type="date" aria-label="サブタスクの期限" class="td-step-due"><input type="date" aria-label="サブタスクの期限" class="td-step-due" value="2026-12-31">');
    await p.evaluate(() => { const h = document.getElementById("propHost"); document.getElementById("tText").addEventListener("blur", () => { h.innerHTML = h.innerHTML.replace('id="tText"', 'id="tText2"'); }); document.getElementById("tText").focus(); });
    ok(await p.evaluate(() => [...document.querySelectorAll('#propHost input[type="date"]')].every((f) => f.tabIndex === -1)), "4. an iPhone, typing: the keyboard's ⌄ goes past the day fields");
    await p.tap('#propHost input[type="date"] >> nth=1'); s = await st(p);
    ok(s?.on === "2026年12月 31日（木）" && s.clear, "4. the second of two alike pressed: at its own day, with 消す", s);
    await p.tap("#timeClear"); s = await st(p); const two = await p.evaluate(() => [...document.querySelectorAll('#propHost input[type="date"]')].map((f) => f.value));
    ok(!s && two.join("|") === "|", "4. 消す: empty", two);
    await p.context().close();
  };
  await Promise.all([one(), two(), three()]);
  ok(errs.every((e) => !e.length), "5. no page errors", errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message.slice(0, 400)); process.exit(1); });
