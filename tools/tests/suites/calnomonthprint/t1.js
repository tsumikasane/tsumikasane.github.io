// カレンダー (the user's call, 2026-12-02): 「この月を印刷・PDFにする」 in the month picker (the month on its wheels as a
// table on paper: each day its plans, holidays, shifts and note) taken out, the whole of it. In the month picker: no such
// button, no words of it, and nothing printed with the wheels turned; nothing under the wheels (日数で探す, under it:
// taken out too, 2026-12-02; 今月に戻る, 2026-12-03); 完了 still goes to the month on the wheels, and back to this month the same way. この週を
// 印刷 (a day's 文字で送る), which printed on the same paper, was kept till it was taken out too (the user's call,
// 2026-12-16): not there, nothing printed; the plans and shifts kept as they were; no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const DAY = "2026-12-02"; // a Wednesday: its week (from Sunday) 11/29〜12/5
const DATA = {
  events: [
    { id: "e1", title: "ゼミ発表", date: "2026-12-02", time: "10:00", endTime: "11:30", place: "研究棟", createdAt: 1 },
    { id: "e2", title: "映画", date: "2026-12-03", time: "18:00", endTime: "20:00", createdAt: 2 },
    { id: "e3", title: "買い物", date: "2026-11-20", time: "13:00", endTime: "14:00", createdAt: 3 },
  ],
  shifts: [{ id: "s1", date: "2026-12-05", start: "17:00", end: "22:00", createdAt: 1 }],
};
const KEYS = ["events", "shifts"];
const kept = (p) => p.evaluate(({ P, KEYS }) => KEYS.map((k) => localStorage.getItem(P + k)), { P, KEYS });
const GONE = /この月を印刷|PDFにする/;
// the month picker: what is under the wheels, in order, how far apart
const look = (p) => p.evaluate(() => {
  const v = document.getElementById("monthView"), sheet = document.getElementById("daySheet");
  const kids = [...v.children].filter((x) => !x.hidden && x.getBoundingClientRect().height);
  const name = (x) => x.id || x.querySelector("button[id]")?.id || x.className;
  return { open: sheet.open && !v.hidden, btn: !!document.getElementById("cal8PrintBtn"), text: v.innerText.replace(/\s+/g, " ").trim(), order: kids.map(name),
    gaps: kids.slice(1).map((x, i) => Math.round(x.getBoundingClientRect().top - kids[i].getBoundingClientRect().bottom)),
    wide: document.documentElement.scrollWidth > innerWidth || v.scrollWidth > v.clientWidth };
});
const month = (p) => txt(p, "#calMonthName");
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "calendar"); await p.waitForTimeout(900);
  const kept0 = await kept(p);
  // what is printed, and how often (the browser's print stood in for)
  await p.evaluate(() => { window.__prints = []; window.print = () => { window.__prints.push(document.getElementById("cal8Print")?.innerText || ""); }; });

  // 1–4. the month picker, as it opens
  await p.click("#calMonthBtn"); await p.waitForTimeout(800);
  let a = await look(p);
  ok(a.open && !a.btn && !GONE.test(a.text), "1. no 「この月を印刷・PDFにする」 in the month picker (no button, no words of it)", { btn: a.btn, said: a.text.match(GONE)?.[0] });
  ok(JSON.stringify(a.order) === JSON.stringify(["mpWheels"]) && !a.gaps.length, "2–3. under the wheels: nothing (今月に戻る: taken out too, 2026-12-03)", a.order);
  ok(!a.wide, "4. no sideways scroll");
  await p.screenshot({ path: out + "/calnomonthprint.png" });

  // 5. the wheels turned (11月): still none, nothing printed; 完了 goes there
  await p.click("#mpYM-2026-11"); await p.waitForTimeout(600);
  a = await look(p);
  ok(!a.btn && !GONE.test(a.text) && !(await p.evaluate(() => window.__prints.length || !!document.getElementById("cal8Print"))), "5. the wheels turned to 11月: still none, nothing printed", { btn: a.btn, prints: await p.evaluate(() => window.__prints) });
  await p.click("#sheetDone"); await p.waitForTimeout(800);
  ok((await month(p) || "").includes("2026年11月") && !(await sheetOpen(p)), "6. 完了: the calendar goes to 2026年11月", await month(p));
  // 7. (今月に戻る: taken out too, 2026-12-03, tools/REMOVED.md): not there; back to 2026年12月 by the wheels (12月, 完了)
  await p.click("#calMonthBtn"); await p.waitForTimeout(800);
  ok(!(await p.$("#mpToday")) && !/今月に戻る/.test((await look(p)).text), "7. (今月に戻る: taken out too) not there", (await look(p)).text.slice(-120));
  await p.click("#mpYM-2026-12"); await p.waitForTimeout(600);
  await p.click("#sheetDone"); await p.waitForTimeout(800);
  ok((await month(p) || "").includes("2026年12月") && !(await sheetOpen(p)), "7. back to 2026年12月 by the wheels (12月, 完了)", await month(p));

  // 8–9. この週を印刷 (kept till it was taken out too, the user's call, 2026-12-16, tools/REMOVED.md; calnorestprint): not
  // among a day's 文字で送る, the other chips kept; nothing printed, and no paper (#cal8Print) left in the page
  await p.evaluate(() => [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith("12月2日")).click()); await p.waitForTimeout(700);
  await p.evaluate(() => document.getElementById("dayShare").click()); await p.waitForTimeout(300);
  const chips = await p.evaluate(() => [...document.querySelectorAll("#dayShareBox [data-share]")].map((b) => b.dataset.share));
  ok(!chips.includes("week-print") && !/この週を印刷/.test(await p.evaluate(() => document.getElementById("dayShareBox").innerText)) && chips.includes("week") && !chips.includes("week-image"),
    "8. この週を印刷: taken out too (2026-12-16); この週の予定 kept (この週を画像で taken out, 2026-12-18)", chips);
  ok(!(await p.evaluate(() => window.__prints.length || !!document.getElementById("cal8Print"))), "9. nothing printed, no paper in the page", await p.evaluate(() => window.__prints));

  // 10. the plans and shifts, kept as they were
  ok(JSON.stringify(await kept(p)) === JSON.stringify(kept0), "10. the plans and shifts kept as they were", await kept(p));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
