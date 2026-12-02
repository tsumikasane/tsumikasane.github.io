// カレンダー (the user's call, 2026-12-02): the month picker's 「○年○月のまとめ」 under the wheels (the month in their band
// summed up as they turned: plans and their hours, called off, the busiest day, the labels, shifts and 費用) taken out,
// the whole of it. With plans, labels, shifts and a 費用 in the month: no まとめ under the wheels (no heading, no list, no
// words of it), at the start or with the wheels turned; under them 今月に戻る, この月を印刷・PDFにする and 日数で探す, in
// that order as before, each card the same room from the next; the wheels still take the month in their band (この月を
// 印刷・PDFにする prints it, 完了 goes there); 今月に戻る and 日数で探す (その日へ) still work; the plans, labels, shifts and
// 費用 kept as they were; no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const DAY = "2026-12-02"; // a Wednesday
// a month with what the まとめ summed up: two plans on the 3rd (the busiest day), a weekly one, two labels, a 費用, two
// shifts; and a plan in the month before, for the wheels turned
const DATA = {
  labels: [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "orange", createdAt: 2 }],
  events: [
    { id: "e1", title: "ゼミ発表", date: "2026-12-03", time: "10:00", endTime: "11:30", labelId: "l1", createdAt: 1 },
    { id: "e2", title: "映画", date: "2026-12-03", time: "18:00", endTime: "20:00", labelId: "l2", cost: 2000, createdAt: 2 },
    { id: "e3", title: "歯医者", date: "2026-12-10", time: "09:00", endTime: "09:30", createdAt: 3 },
    { id: "e4", title: "英会話", date: "2026-11-04", time: "18:00", endTime: "19:00", repeat: "weekly", labelId: "l2", createdAt: 4 },
    { id: "e5", title: "買い物", date: "2026-11-20", time: "13:00", endTime: "14:00", createdAt: 5 },
  ],
  shifts: [{ id: "s1", date: "2026-12-05", start: "17:00", end: "22:00", createdAt: 1 }, { id: "s2", date: "2026-12-12", start: "17:00", end: "22:00", createdAt: 2 }],
};
const GONE = /のまとめ|いちばん多い日|ラベル：|バイト ?\d+回|予定の費用|合計 ?\d|中止 ?\d+件|この月の予定はありません/;
const KEYS = ["events", "labels", "shifts"];
const kept = (p) => p.evaluate(({ P, KEYS }) => KEYS.map((k) => localStorage.getItem(P + k)), { P, KEYS });
// the month picker: what is under the wheels, in order, how far apart, and anything of the まとめ
const look = (p) => p.evaluate(() => {
  const v = document.getElementById("monthView"), sheet = document.getElementById("daySheet");
  const kids = [...v.children].filter((x) => !x.hidden && x.getBoundingClientRect().height);
  const name = (x) => x.id || (x.classList.contains("cal6-jump") ? "日数で探す" : x.querySelector("button[id]")?.id) || x.className;
  const head = v.querySelector(".cal6-jump h3");
  return { open: sheet.open && !v.hidden, sum: document.querySelectorAll("#cal6Sum, .cal6-sum, .cal6-sum-list").length,
    text: v.innerText.replace(/\s+/g, " ").trim(), order: kids.map(name),
    gaps: kids.slice(1).map((x, i) => Math.round(x.getBoundingClientRect().top - kids[i].getBoundingClientRect().bottom)),
    head: head ? { text: head.textContent, weight: getComputedStyle(head).fontWeight } : null,
    wide: document.documentElement.scrollWidth > innerWidth || v.scrollWidth > v.clientWidth };
});
const month = (p) => txt(p, "#calMonthName");
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "calendar"); await p.waitForTimeout(900);
  const kept0 = await kept(p);

  // 1–3. the month picker, as it opens (2026年12月 in the band)
  await p.click("#calMonthBtn"); await p.waitForTimeout(800);
  let a = await look(p);
  ok(a.open && !a.sum && !GONE.test(a.text), "1. no 「2026年12月のまとめ」 under the wheels (no heading, no list, no words of it)", { sum: a.sum, said: a.text.match(GONE)?.[0], text: a.text.slice(0, 200) });
  ok(JSON.stringify(a.order) === JSON.stringify(["mpWheels", "mpToday", "cal8PrintBtn", "日数で探す"]) && a.head && a.head.text === "日数で探す" && Number(a.head.weight) >= 600,
    "2. under the wheels: 今月に戻る, この月を印刷・PDFにする, 日数で探す (its heading as it was), in that order", { order: a.order, head: a.head });
  ok(a.gaps.length === 3 && Math.max(...a.gaps) - Math.min(...a.gaps) <= 2, "3. each card the same room from the next", a.gaps);
  ok(!a.wide, "4. no sideways scroll");
  await p.screenshot({ path: out + "/calnomonthsum.png" });

  // 5. the wheels turned to 11月: still nothing of the まとめ; この月を印刷・PDFにする prints the month in the band
  await p.click("#mpM-11"); await p.waitForTimeout(600);
  a = await look(p);
  ok(a.open && !a.sum && !GONE.test(a.text), "5. the wheels turned to 11月: still no まとめ", { sum: a.sum, said: a.text.match(GONE)?.[0] });
  await p.evaluate(() => { window.__printed = null; window.print = () => { window.__printed = document.getElementById("cal8Print")?.innerText.replace(/\s+/g, " "); }; });
  await p.click("#cal8PrintBtn"); await p.waitForTimeout(400);
  const printed = await p.evaluate(() => window.__printed);
  ok(printed && printed.includes("2026年11月") && printed.includes("買い物") && !printed.includes("2026年12月"), "6. この月を印刷・PDFにする: the month in the band (2026年11月) printed", printed && printed.slice(0, 200));

  // 7. 完了: the calendar at the month in the band
  await p.click("#sheetDone"); await p.waitForTimeout(800);
  ok((await month(p) || "").includes("2026年11月") && !(await p.evaluate(() => document.getElementById("daySheet").open)), "7. 完了: the calendar goes to 2026年11月", await month(p));

  // 8. 今月に戻る
  await p.click("#calMonthBtn"); await p.waitForTimeout(800);
  await p.click("#mpToday"); await p.waitForTimeout(800);
  ok((await month(p) || "").includes("2026年12月") && !(await p.evaluate(() => document.getElementById("daySheet").open)), "8. 今月に戻る: back to 2026年12月", await month(p));

  // 9. 日数で探す: 100日後, and その日へ
  await p.click("#calMonthBtn"); await p.waitForTimeout(800);
  await p.fill("#cal6JumpN", "100"); await p.waitForTimeout(200);
  const to = await txt(p, "#cal6JumpTo");
  await p.click("#cal6JumpGo"); await p.waitForTimeout(900);
  ok(to === "→ 2027年3月12日（金）" && (await month(p) || "").includes("2027年3月"), "9. 日数で探す: 100日後 → 2027年3月12日（金）, その日へ goes there", [to, await month(p)]);

  // 10. what the まとめ summed up, kept as it was
  ok(JSON.stringify(await kept(p)) === JSON.stringify(kept0) && JSON.parse(kept0[0]).find((e) => e.id === "e2")?.cost === 2000 && JSON.parse(kept0[2]).length === 2,
    "10. the plans (and their 費用), labels and shifts kept as they were", await kept(p));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
