// カレンダー (the user's call, 2026-12-02): under ゴミの日 in the gear, 「ゴミを出す曜日を入れると、日のシートに出て、前の日の夜か
// その日の朝に通知でお知らせできます。」 (none put in yet) taken out, the words only. None put in: not there, the foot hidden; the
// heading, the box to put one in (種類・曜日・第何週・追加) and お知らせ・いつ・時刻 kept, 過ぎた日 next (1日のふりかえりのお知らせ,
// there till it was taken out at the user's call, 2026-12-03, tools/REMOVED.md), no
// further off than a heading is elsewhere. One put in (燃えるゴミ, 月・木): what it says then kept (「前の日の20:00に「あしたは
// 〇〇の日」と通知で届けます。（お知らせはオフです）」), kept in the settings, said in the day's sheet (ゴミの日：燃えるゴミ); taken
// out again (削除, pressed twice): the foot hidden again. Put in and on from before, the notifications not set up here: what it
// says then, kept, but for what to do (「通知を受け取るには、…」, taken out 2026-12-19, 「116,117をお願い」). No sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30"; // (a Monday)
const GONE = /ゴミを出す曜日を入れると|前の日の夜かその日の朝に通知でお知らせできます/;
async function open(b, data) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "calendar"); await p.waitForTimeout(900);
  return p;
}
const gear = async (p) => { await p.click("#calSettings"); await p.waitForTimeout(900); };
// ゴミの日 in the gear: its foot, its parts, and how far the next heading is from the form above the foot
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("cal13TrashFoot"), form = document.getElementById("cal13TrashForm"), list = document.getElementById("cal13TrashList");
  let n = f ? f.nextElementSibling : null;
  while (n && (n.hidden || !n.getBoundingClientRect().height)) n = n.nextElementSibling;
  return { foot: f ? { hidden: f.hidden, shown: !!f.getBoundingClientRect().height, text: f.textContent } : null,
    head: [...document.querySelectorAll("#daySheet h3.group-head")].some((h) => h.textContent === "ゴミの日"),
    list: list ? { hidden: list.hidden, text: list.innerText.replace(/\s+/g, " ").trim() } : null,
    add: !!document.getElementById("cal13TrashName") && document.querySelectorAll("#cal13TrashWd .chip-btn").length === 7 && document.querySelectorAll("#cal13TrashNth .chip-btn").length === 5 && !!document.querySelector('[data-k="trash-add"]'),
    form: ["cal13TrashOn", "cal13TrashWhen", "cal13TrashAt"].every((id) => document.getElementById(id)),
    next: n ? n.textContent.slice(0, 30) : null, gap: n && form ? Math.round(n.getBoundingClientRect().top - form.getBoundingClientRect().bottom) : null };
});
// how far a heading sits under what comes before it (a card or a form, hidden ones passed over) elsewhere in the gear
const usual = (p) => p.evaluate(() => {
  const gaps = [];
  for (const h of document.querySelectorAll("#daySheet h3.group-head")) {
    if (!h.getBoundingClientRect().height) continue;
    let prev = h.previousElementSibling;
    if (prev && prev.id === "cal13TrashFoot") continue;
    while (prev && (prev.hidden || !prev.getBoundingClientRect().height)) prev = prev.previousElementSibling;
    if (!prev || !(prev.classList.contains("card") || (prev.tagName === "FORM" && prev.classList.contains("add")))) continue;
    gaps.push(Math.round(h.getBoundingClientRect().top - prev.getBoundingClientRect().bottom));
  }
  return gaps;
});
const trashSet = async (p) => (await ls(p, "settings")).find((x) => x.id === "calendar")?.trash13 || null;
(async () => {
  const b = await chromium.launch();

  // A. none put in
  let p = await open(b, {});
  await gear(p);
  let a = await look(p);
  const body = await p.evaluate(() => document.body.innerText);
  ok(a.foot && a.foot.hidden && !a.foot.shown && a.foot.text === "" && !GONE.test(body), "1. none put in: no 「ゴミを出す曜日を入れると、日のシートに出て、前の日の夜かその日の朝に通知でお知らせできます。」, the foot hidden", a.foot);
  ok(a.head && a.add && a.form && a.list && a.list.hidden, "2. ゴミの日 kept: the heading, the box to put one in (種類・曜日・第何週・追加), お知らせ・いつ・時刻", a);
  const room = await usual(p);
  ok(a.next === "過ぎた日" && a.gap !== null && room.length && a.gap <= Math.max(...room) + 2, "3. 過ぎた日 next (1日のふりかえりのお知らせ: taken out, 2026-12-03), no further off than a heading is elsewhere", { next: a.next, gap: a.gap, usual: room });
  await p.locator("#cal13TrashForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/caltrashnote-none.png" });
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "4. no sideways scroll");

  // B. one put in, in the gear: 燃えるゴミ, 月・木
  await p.fill("#cal13TrashName", "燃えるゴミ");
  await p.click('#cal13TrashWd [data-wd="1"]'); await p.click('#cal13TrashWd [data-wd="4"]');
  await p.click('[data-k="trash-add"]'); await p.waitForTimeout(700);
  a = await look(p);
  ok(a.foot && !a.foot.hidden && a.foot.shown && a.foot.text === "前の日の20:00に「あしたは〇〇の日」と通知で届けます。（お知らせはオフです）", "5. one put in: what it says then, kept", a.foot);
  ok(a.list && !a.list.hidden && a.list.text.includes("燃えるゴミ"), "6. 燃えるゴミ in the list", a.list);
  let t = await trashSet(p);
  ok(t && Array.isArray(t.items) && t.items.length === 1 && t.items[0].name === "燃えるゴミ" && JSON.stringify(t.items[0].wd) === "[1,4]", "7. kept in the settings (燃えるゴミ, 月・木)", t);
  await p.locator("#cal13TrashFoot").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/caltrashnote-one.png" });
  // the day's sheet (11/30, a Monday): said there
  await p.click("#sheetDone").catch(() => {}); await p.waitForTimeout(700);
  await p.evaluate(() => [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith("11月30日"))?.click()); await p.waitForTimeout(800);
  const day = await p.evaluate(() => document.querySelector("#cal4Day .cal13-info")?.textContent || "");
  ok(/ゴミの日：燃えるゴミ/.test(day), "8. the day's sheet (11/30): ゴミの日：燃えるゴミ", day);
  await p.keyboard.press("Escape"); await p.waitForTimeout(700);

  // C. taken out again (削除, pressed twice): the foot hidden again
  await gear(p);
  await p.click("#cal13TrashList .del"); await p.waitForTimeout(250); await p.click("#cal13TrashList .del"); await p.waitForTimeout(700);
  a = await look(p);
  t = await trashSet(p);
  ok(a.foot && a.foot.hidden && a.foot.text === "" && !GONE.test(await p.evaluate(() => document.body.innerText)) && t && t.items.length === 0, "9. taken out again: the foot hidden again, still no words of it", { foot: a.foot, t });
  ok(!p.errs.length && !p.real.length, "A–C: no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // D. put in and on from before (燃えないゴミ, 第2・第4 水, その日 07:00); the notifications not set up here
  const CAL = { id: "calendar", trash13: { items: [{ id: "t1", name: "燃えないゴミ", wd: [3], nth: [2, 4] }], on: true, when: "day", at: "07:00" }, updatedAt: 1 };
  p = await open(b, { settings: [CAL] });
  await gear(p);
  a = await look(p);
  ok(a.foot && !a.foot.hidden && a.foot.text === "その日の07:00に「きょうは〇〇の日」と通知で届けます。", "10. on from before, not set up here: what it says then, kept, but no 「通知を受け取るには、…」 (taken out, 2026-12-19)", a.foot);
  ok(a.list && a.list.text.includes("燃えないゴミ") && !GONE.test(await p.evaluate(() => document.body.innerText)), "11. 燃えないゴミ listed; no words of it", a.list);
  ok(JSON.stringify(await trashSet(p)) === JSON.stringify(CAL.trash13), "12. the settings kept as they were", await trashSet(p));
  ok(!p.errs.length && !p.real.length, "D: no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
