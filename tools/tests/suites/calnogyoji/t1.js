// カレンダー (the user's call, 2026-11-30): 季節の行事 in the gear (カレンダーに出す, and 「節分・バレンタインデー・…・大晦日を、
// 祝日のように（灰色で）出します。」) taken out, and the days it put on the calendar. On from before (gyoji): 七五三 (11/15)
// not on the month, nor in 週, nor in its sheet; a holiday still one (勤労感謝の日, 11/23); (1日のふりかえりのお知らせ: taken out, 2026-12-03) 過ぎた
// 日, under it before, now just under ゴミの日; the setting kept as it was; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const cell = (p, md) => p.evaluate((md) => { const c = [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith(md)); return c ? { text: c.innerText, label: c.getAttribute("aria-label"), hol: c.querySelector(".hol")?.textContent || "", red: c.classList.contains("hol") } : null; }, md);
const DAY = "2026-11-16"; // (a Monday: 週 has 11/15)
const CAL = { id: "calendar", gyoji: true, updatedAt: 1 };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T09:00:00+09:00`), { deviceScaleFactor: 1 });
  await seed(p, { settings: [CAL] }, "calendar"); await p.waitForTimeout(900);
  // 1. the month
  const c15 = await cell(p, "11月15日"), c23 = await cell(p, "11月23日");
  ok(c15 && !c15.text.includes("七五三") && !c15.label.includes("七五三") && !(await p.$(".cal13-ev")), "1. the month: no 七五三 on 11/15 (on from before)", c15);
  ok(c23 && c23.red && c23.hol === "勤労感謝の日", "2. a holiday still one: 勤労感謝の日 on 11/23", c23);
  // 3. 週, and the day's sheet
  await p.click('#calViews [data-view="week"]'); await p.waitForTimeout(900);
  const wk = await p.evaluate(() => ({ all: document.getElementById("tgAllDay")?.innerText || "", head: document.getElementById("tgHead")?.innerText || "", ev: !!document.querySelector(".cal13-ev") }));
  ok(/15/.test(wk.head) && !wk.all.includes("七五三") && !wk.ev, "3. 週 (11/15〜): no 七五三", wk);
  await p.click('#calViews [data-view="month"]'); await p.waitForTimeout(700);
  await p.evaluate(() => [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith("11月15日"))?.click()); await p.waitForTimeout(800);
  ok(!(await txt(p, "#daySheet")).includes("七五三"), "4. its sheet: no 七五三");
  await p.keyboard.press("Escape"); await p.waitForTimeout(700);
  // 5. the gear
  await p.click("#calSettings"); await p.waitForTimeout(900);
  const g = await p.evaluate(() => {
    // (1日のふりかえりのお知らせ, there under ゴミの日 too: taken out at the user's call, 2026-12-03, tools/REMOVED.md)
    const hs = [...document.querySelectorAll("h3.group-head")], rev = hs.find((h) => h.textContent === "1日のふりかえりのお知らせ"), past = hs.find((h) => h.textContent === "過ぎた日");
    return { text: document.body.innerText, ev: !!document.getElementById("cal13EvOn") || !!document.getElementById("cal13EvForm"), head: hs.some((h) => h.textContent === "季節の行事"),
      rev: !!rev, past: !!past, afterTrash: past?.previousElementSibling?.id === "cal13TrashFoot" };
  });
  ok(!g.head && !g.ev && !/季節の行事|祝日のように（灰色で）出します/.test(g.text), "5. the gear: no 季節の行事 (カレンダーに出す, its words)", { head: g.head, ev: g.ev });
  ok(!g.rev && g.past && g.afterTrash, "6. 過ぎた日 kept, just under ゴミの日 (1日のふりかえりのお知らせ: taken out, 2026-12-03)", g);
  // (with no ゴミの日 put in, its foot hidden since its words were taken out, 2026-12-02: the form above it, looked at)
  await p.locator("#cal13TrashForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnogyoji.png" });
  ok((await ls(p, "settings")).find((x) => x.id === "calendar")?.gyoji === true, "7. the setting kept as it was");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
