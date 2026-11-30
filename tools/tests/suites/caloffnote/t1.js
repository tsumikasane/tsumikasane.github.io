// カレンダー (the user's call, 2026-11-30): under 自分の休みの日 in the gear, 「学校や会社の休み（休校日・創立記念日・夏休み
// など）を入れると、祝日のように赤く出ます。「祝日はお休み」の繰り返しの予定（授業も）は、この日もお休みになります。」 taken
// out. What it told of kept: 名前・日にち・追加 and the list, and a day off put in red in the month as a holiday; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const cell = (p, md) => p.evaluate((md) => { const c = [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith(md)); return c ? { hol: c.querySelector(".hol")?.textContent || "", red: c.classList.contains("hol") } : null; }, md);
const DAY = "2026-11-30";
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T09:00:00+09:00`), { deviceScaleFactor: 1 });
  await seed(p, {}, "calendar"); await p.waitForTimeout(800);
  await p.click("#calSettings"); await p.waitForTimeout(900);
  const g = await p.evaluate(() => ({ text: document.body.innerText, kept: ["cal7OffName", "cal7OffFrom", "cal7OffTo", "cal7OffAdd"].filter((id) => document.getElementById(id)).length, list: !!document.querySelector(".cal7-offs"),
    head: [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent === "自分の休みの日") }));
  ok(!/学校や会社の休み|祝日のように赤く出ます|この日もお休みになります/.test(g.text), "1. 自分の休みの日: no 「学校や会社の休み…この日もお休みになります。」");
  ok(g.head && g.kept === 4 && g.list, "2. 自分の休みの日 with 名前・日にち・追加 and its list kept", g.kept);
  await p.locator(".cal7-off-add").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/caloffnote.png" });
  // 3. one put in: listed, kept, and red in the month
  await p.fill("#cal7OffName", "創立記念日"); await setVal(p, "cal7OffFrom", "2026-12-03"); await setVal(p, "cal7OffTo", "2026-12-03");
  await p.click("#cal7OffAdd"); await p.waitForTimeout(600);
  const offs = ((await ls(p, "settings")).find((x) => x.id === "calendar")?.offDays || []).map((x) => [x.name, x.from, x.to]);
  ok(JSON.stringify(offs) === JSON.stringify([["創立記念日", "2026-12-03", "2026-12-03"]]) && (await txt(p, ".cal7-offs")).includes("創立記念日"), "3. 創立記念日 put in and listed", offs);
  await p.click("#sheetDone").catch(() => {}); await p.waitForTimeout(700);
  const c = await cell(p, "12月3日");
  ok(c && c.red && c.hol === "創立記念日", "4. red in the month as a holiday", c);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
