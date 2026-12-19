// バイト その11 ①②③④⑤⑨⑩: what is shown (③ and the words on each shift's row: taken out with the month's list of shifts
// at the user's call, 2026-11-26; ④ 週のはじめのお知らせ, its settings and what it sent, 2026-12-12: none, weekOn stays saved)
process.env.URL0 = process.env.URL0 || "http://localhost:8862/";
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // ② 次のバイト: there and back, 傘, home at 23:30
  // (the weather there and back, 行き … ・帰り …, and 傘を持っていきましょう on 次のバイト: taken out at the user's call,
  // 2026-11-27, tools/REMOVED.md; the 傘 in その7's お知らせ went with them, 2026-12-12, below; when home is reached, 家に着くのは
  // ○ ごろ, kept then: taken out with the job's 通勤 at the user's call, 2026-12-19, 「80をお願い」, baitocommutegone)
  const wx = await txt(p, "#bt3Next .bt11-wx"), nxt = await txt(p, "#bt3Next");
  ok(!wx && !(await p.$("#bt3Next .bt11-wx")) && nxt.includes("次のバイト") && !nxt.includes("家に着くのは") && !nxt.includes("行き"), "② (taken out, 2026-12-19) no 家に着くのは 23:30 ごろ; 次のバイト kept: " + nxt);
  // ① 前の勤務から 8 時間（短め） on a shift's row: went with the month's list at the user's call (2026-11-26,
  // tools/REMOVED.md); ① 勤務と勤務のあいだ itself (the setting and the words as a shift goes in): taken out at the user's call,
  // 2026-12-12 (t2, baitonogap)
  // ③ シフト希望とのちがい (11月のシフト希望とくらべると…, and シフト希望では × on a row): taken out with the month's list
  ok(!(await p.$("#bt11AskSum")) && !(await p.$("#shiftList")) && !(await p.$("#shiftCard")), "③ gone, with the month's list");
  // ⑤ 休業手当: 8〜10月 12 回 × 5,300 円 → 平均賃金 3,180 円（日数で割ると 691 円）→ 6割 1,908 円
  const cafe = await p.evaluate(() => [...document.querySelectorAll("#jobSum .job-block")].find((x) => x.innerText.includes("カフェ"))?.querySelector(".bt11-notes")?.innerText.replace(/\s+/g, " ").trim() || "");
  ok(cafe.startsWith("お店の都合でなくなったのなら、休業手当が出ることがあります（めやす 約 1,908 円、1日あたり平均賃金の6割）"), "⑤ " + cafe);
  ok(!(await p.evaluate(() => [...document.querySelectorAll("#jobSum .job-block")].find((x) => x.innerText.includes("塾"))?.querySelector(".bt11-notes"))), "⑤ not 塾's");
  // ⑨ colours: the jobs' blocks, the calendar's days (each shift's row: went with the month's list, 2026-11-26)
  const st = await p.evaluate(() => ({ blk: [...document.querySelectorAll("#jobSum .job-block.bt11-c")].length,
    cafe: [...document.querySelectorAll("#jobSum .job-block")].find((x) => x.innerText.includes("カフェ"))?.getAttribute("style") || "",
    juku: [...document.querySelectorAll("#jobSum .job-block")].find((x) => x.innerText.includes("塾"))?.getAttribute("style") || "",
    dots: [...document.querySelectorAll('#bt6Cal .bt6-d[data-day="2026-11-17"] .bt11-dots i')].map((i) => i.getAttribute("style")) }));
  ok(/--jc:\s*var\(--lc-blue\)/.test(st.cafe) && /--lc-green/.test(st.juku) && st.blk === 2 && st.dots.length === 2 && /--lc-blue/.test(st.dots[0]) && /--lc-green/.test(st.dots[1]), "⑨ " + JSON.stringify(st));
  // ④ 週のはじめ (日曜 8:00, set on): taken out at the user's call, 2026-12-12 (tools/REMOVED.md): none, though weekOn stays saved;
  // ⑩ 有給: went 2026-11-19; ② 傘 in その7's お知らせ: went with 家を出る時刻と、前の晩のお知らせ, 2026-12-12 (bt7 on, a rainy day: none)
  const al = await p.evaluate(() => window.__bt11.alarms(Date.now()).filter((a) => /^(bt11|bt7)/.test(a.tag)).map((a) => ({ tag: a.tag, at: new Date(a.at).toISOString(), title: a.title, body: a.body })));
  const by = (t) => al.find((a) => a.tag === t);
  ok(!al.some((a) => a.tag.startsWith("bt11-week")) && !al.some((a) => /今週のバイトは/.test(a.title || "")), "④ 週のはじめのお知らせ: none (taken out, 2026-12-12)", al.filter((a) => a.tag.startsWith("bt11")));
  // ⑩ 有給が使えなくなる前: went with その4 ⑧ 有給休暇のめやす (taken out at the user's call (2026-11-19, tools/REMOVED.md))
  ok(!al.some((a) => a.tag.startsWith("bt11-leave")), "⑩ none");
  ok(!al.some((a) => a.tag.startsWith("bt7")) && !(await p.evaluate(() => window.__bt11.alarms(Date.now()).some((a) => /傘を持っていきましょう/.test(a.body || "")))), "② (その7's お知らせ, with its 傘: taken out, 2026-12-12) none", al.filter((a) => a.tag.startsWith("bt7")));
  // ⑨ the settings (① 勤務と勤務のあいだ and ④ 週のはじめのお知らせ: taken out at the user's call, 2026-12-12: not there; ⑩, 2026-11-19)
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  const f = await p.evaluate(() => ({ gap: !!document.getElementById("bt11Gap") || [...document.querySelectorAll("dialog[open] h3")].some((h) => h.textContent.includes("勤務と勤務のあいだ")), week: ["bt11WeekForm", "bt11WeekOn", "bt11WeekAt", "bt11WeekFoot"].filter((id) => document.getElementById(id)).length + [...document.querySelectorAll("dialog[open] h3")].filter((h) => h.textContent.includes("週のはじめのお知らせ")).length,
    color: document.querySelector('#jobForms [data-job="j1"] [data-f="color"]').value, sw: document.querySelector('#jobForms [data-job="j1"] .bt11-swatch').getAttribute("style") }));
  ok(f.gap === false && f.week === 0 && f.color === "blue" && /--lc-blue/.test(f.sw), "①④(gone)⑨ the settings: " + JSON.stringify(f));
  ok(!/週のはじめ（|その週のシフトと時間/.test(await txt(p, "dialog[open]")) && !(await p.$("#bt11LeaveOn")) && !(await p.$("#bt11LeaveFoot")), "④ its words gone, ⑩ gone");
  const s11 = await setting(p, "bt11");
  ok(s11 && s11.weekOn === true && s11.weekAt === "08:00", "④ what was set (weekOn, weekAt) stays saved", s11);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
