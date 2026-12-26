// カレンダー (the user's call, 2026-12-02): 「日数で探す」 in the month picker (the day a number of days from today:
// きょうから○日後 typed, or 7日後・30日後・100日後・365日後 at a press, and that day at その日へ) taken out, the whole of it.
// In the month picker, as it opens and with the wheels turned: no heading, no box for the days, no chips, no その日へ, no
// words of it; nothing under the wheels (今月に戻る: taken out too, 2026-12-03); 完了 still goes to the month on the
// wheels, and back to this month the same way. 予定 (the magnifier) still opens a day typed as 「100日後」 (その11 ⑨ 日付で探す, kept): the
// day offered, and pressed, open with its plan; the plans kept as they were; no sideways scroll; no errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const DAY = "2026-12-02"; // a Wednesday: 100 days on, 2027-03-12 (a Friday)
const DATA = {
  events: [
    { id: "e1", title: "ゼミ発表", date: "2026-12-03", time: "10:00", endTime: "11:30", createdAt: 1 },
    { id: "e2", title: "旅行", date: "2027-03-12", time: "09:00", endTime: "18:00", createdAt: 2 },
  ],
};
const KEYS = ["events"];
const kept = (p) => p.evaluate(({ P, KEYS }) => KEYS.map((k) => localStorage.getItem(P + k)), { P, KEYS });
const GONE = /日数で探す|きょうから|その日へ|\d+日後|\d+日前/;
// the month picker: anything of 日数で探す, what is under the wheels, in order, how far apart
const look = (p) => p.evaluate(() => {
  const v = document.getElementById("monthView"), sheet = document.getElementById("daySheet");
  const kids = [...v.children].filter((x) => !x.hidden && x.getBoundingClientRect().height);
  const name = (x) => x.id || x.querySelector("button[id]")?.id || x.className;
  return { open: sheet.open && !v.hidden, els: document.querySelectorAll("#cal6JumpN, #cal6JumpGo, #cal6JumpTo, #cal6JumpWord, .cal6-jump, .cal6-jump-chips").length,
    text: v.innerText.replace(/\s+/g, " ").trim(), order: kids.map(name),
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

  // 1–4. the month picker, as it opens
  await p.click("#calMonthBtn"); await p.waitForTimeout(800);
  let a = await look(p);
  ok(a.open && !a.els && !GONE.test(a.text), "1. no 日数で探す in the month picker (no heading, no box, no 7日後〜365日後, no その日へ, no words of it)", { els: a.els, said: a.text.match(GONE)?.[0] });
  ok(JSON.stringify(a.order) === JSON.stringify(["mpWheels"]) && !a.gaps.length, "2–3. under the wheels: nothing (今月に戻る: taken out too, 2026-12-03)", a.order);
  ok(!a.wide, "4. no sideways scroll");
  await p.screenshot({ path: out + "/calnojump.png" });

  // 5. the wheels turned (11月): still none; 6. 完了 goes there
  await p.click("#mpYM-2026-11"); await p.waitForTimeout(600);
  a = await look(p);
  ok(a.open && !a.els && !GONE.test(a.text), "5. the wheels turned to 11月: still no 日数で探す", { els: a.els, said: a.text.match(GONE)?.[0] });
  await p.click("#sheetDone"); await p.waitForTimeout(800);
  ok((await month(p) || "").includes("2026年11月") && !(await sheetOpen(p)), "6. 完了: the calendar goes to 2026年11月", await month(p));
  // 7. (今月に戻る: taken out too, 2026-12-03, tools/REMOVED.md): not there; back to 2026年12月 by the wheels (12月, 完了)
  await p.click("#calMonthBtn"); await p.waitForTimeout(800);
  ok(!(await p.$("#mpToday")) && !/今月に戻る/.test((await look(p)).text), "7. (今月に戻る: taken out too) not there", (await look(p)).text.slice(-120));
  await p.click("#mpYM-2026-12"); await p.waitForTimeout(600);
  await p.click("#sheetDone"); await p.waitForTimeout(800);
  ok((await month(p) || "").includes("2026年12月") && !(await sheetOpen(p)), "7. back to 2026年12月 by the wheels (12月, 完了)", await month(p));

  // 8–9. 予定 (the magnifier), 「100日後」 typed (その11 ⑨ 日付で探す, kept): the day offered, and pressed, open
  await p.click("#calFind"); await p.waitForTimeout(700);
  await p.fill("#findText", "100日後"); await p.waitForTimeout(500);
  const offer = await txt(p, '[data-k="find-day"]');
  ok(offer === "2027年3月12日（金）を開く", "8. 予定: 「100日後」 offers 2027年3月12日（金）", offer);
  await p.click('[data-k="find-day"]'); await p.waitForTimeout(800);
  const day = { title: await txt(p, "#sheetTitle"), list: await txt(p, "#calDayList"), month: await month(p) };
  ok((day.title || "").includes("3月12日") && (day.list || "").includes("旅行") && (day.month || "").includes("2027年3月"), "9. pressed: that day open, its plan there", day);

  // 10. the plans, kept as they were
  ok(JSON.stringify(await kept(p)) === JSON.stringify(kept0), "10. the plans kept as they were", await kept(p));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
