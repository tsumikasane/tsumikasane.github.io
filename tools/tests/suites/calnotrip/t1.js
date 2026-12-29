// カレンダー (the user's call, 2026-12-29: 「7、8、9をお願い」, 案9 of tools/HOLD.md): a plan of more than one day opened has no
// 「しおり（日ごとのメモ）」 (a line for each of its days) nor 「しおりを文字で送る」, and its days in the list no 「1日目：…」. What was
// written before is kept with the plan, also when the plan is saved again; its name, days and the rest as before. 320 wide,
// dark: the same, nothing out sideways. Made-up plans. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-29", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`), z = (n) => String(n).padStart(2, "0");
const TRIP = { "2026-12-29": "例の移動", "2026-12-30": "例の観光" };
const data = { events: [{ id: "e7", title: "例の旅行", date: "2026-12-29", endDate: "2026-12-31", trip: TRIP, createdAt: 70, updatedAt: 70 }, { id: "e8", title: "例の予定A", date: "2026-12-29", time: "15:00", endTime: "16:00", createdAt: 80, updatedAt: 80 }] };
const flat = (p, sel) => p.evaluate((sel) => document.querySelector(sel).innerText.replace(/\s+/g, " ").trim(), sel);
// a day pressed on the calendar (its sheet, opened by the press before, closed first)
const day = async (p, md) => { await p.evaluate(() => { const d = document.getElementById("daySheet"); if (d.open) document.getElementById("sheetDone").click(); }); await p.waitForTimeout(700);
  await p.evaluate((md) => [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith(md)).click(), md); await p.waitForTimeout(700); };
const plan = async (p) => (await p.evaluate(() => JSON.parse(localStorage.getItem("tsumikasane:events") || "[]"))).find((e) => e.id === "e7");
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o }); p.setDefaultTimeout(8000);
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "calendar"); await p.waitForTimeout(1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  for (const [n, name, o] of [[1, "the phone", {}], [2, "320 wide, dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" }]]) {
    const p = await device(b, o);
    // the lists of its days: its name, no words of the しおり
    const lists = [];
    for (const md of ["12月30日", "12月29日"]) { await day(p, md); lists.push(await flat(p, "#calDayList")); }
    ok(lists[0].includes("2日目（全3日）") && lists[1].includes("1日目（全3日）") && lists.every((t) => t.includes("例の旅行") && !/例の移動|例の観光|\d日目：/.test(t)), `${n}. ${name}: its days' lists: its name, no 「1日目：…」`, lists);
    // the plan opened
    await p.locator("#calDayList .row-btn", { hasText: "例の旅行" }).first().click(); await p.waitForTimeout(900);
    const s = await p.evaluate(() => { const d = document.getElementById("edTitle").closest("dialog, [role=dialog]") || document.getElementById("daySheet"); return { text: d.innerText.replace(/\s+/g, " "), title: document.getElementById("edTitle").value, trip: d.querySelectorAll('.cal14-trip, .cal14-trip-row, [id^="cal14Trip"], [data-k="trip-share"]').length, start: document.getElementById("edDate")?.value, end: document.getElementById("edEndDate")?.value }; });
    ok(s.trip === 0 && !/しおり|日ごとのメモ|日目/.test(s.text), `${n}. ${name}: opened: no しおり（日ごとのメモ） nor しおりを文字で送る`, s);
    ok(s.title === "例の旅行" && s.start === "2026-12-29" && s.end === "2026-12-31", `${n}. ${name}: its name and its days as before`, s);
    // saved again with another name: what was written stays with it
    await p.fill("#edTitle", "例の旅行B"); await p.evaluate(() => [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "保存" && x.getClientRects().length).click()); await p.waitForTimeout(900);
    const e = await plan(p);
    ok(e.title === "例の旅行B" && JSON.stringify(e.trip) === JSON.stringify(TRIP), `${n}. ${name}: saved again: what was written before kept`, e);
    ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${n}. ${name}: nothing out sideways`);
    ok(!p.errs.length && !p.real.length, `${n}. ${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
