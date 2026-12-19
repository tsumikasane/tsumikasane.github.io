// バイト その13 ①②④⑥⑦⑧⑨: what is shown (③ は使う人が消した: 2026-11-18; ② 期間の目標: 2026-11-30; ① 来週のシフトの入れ忘れ and ④ バイトのお知らせを休む: 2026-12-12)
process.env.URL0 = process.env.URL0 || "http://localhost:8864/";
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // ② 期間の目標 (冬休み 11/1〜11/30・目標 50,000 円 with its bar, 足す, 「夏休み・春休みなど、期間を決めて、稼ぎたい額を入れら
  // れます。」): taken out at the user's call (2026-11-30, tools/REMOVED.md); the goal put in kept as it was
  const goal = await p.evaluate((P) => ({ card: [...document.querySelectorAll("#bt13Goal, #bt13GoalAdd, .bt13-goal-card, .bt13-bar")].length, text: /期間の目標|夏休み・春休み|稼ぎたい額を入れ/.test(document.getElementById("moneyJob").innerText),
    kept: (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((s) => s.id === "bt13Goal") || {}).items }), P);
  ok(!goal.card && !goal.text && JSON.stringify(goal.kept) === JSON.stringify([{ id: "g1", name: "冬休み", from: "2026-11-01", to: "2026-11-30", amount: 50000 }]), "② (taken out) 期間の目標: gone, the goal put in kept", goal);
  // ⑥ 代わりの貸し借り (田中 1 and 1, 佐藤 1 and 0): taken out at the user's call, 2026-12-19 (「74をお願い」,
  // tools/REMOVED.md, baitomapswapgone): gone, the names put in kept
  const sw = await p.evaluate((P) => ({ card: !!document.getElementById("bt13Swap"), text: /代わりの貸し借り|代わりに入った|おあいこ/.test(document.getElementById("moneyJob").innerText),
    cover: JSON.parse(localStorage.getItem(P + "shifts") || "[]").filter((x) => x.coverFor).length }), P);
  ok(!sw.card && !sw.text && sw.cover > 0, "⑥ (taken out) gone, the names kept", sw);
  // (⑥ 代わり：田中さん on its row: went with the month's list at the user's call, 2026-11-26, tools/REMOVED.md)
  // ⑦⑧ がんばりの記録 and ⑨ 1週間の勤務: taken out at the user's call (2026-11-19, tools/REMOVED.md)
  ok(!(await p.$("#bt13Miles")) && !(await p.$("#bt13Week")), "⑦⑧⑨ がんばりの記録・1週間の勤務: gone");
  // ①④ お知らせ: ① 来週のシフトの入れ忘れ (金曜 20:00 put in) and ④ バイトのお知らせを休む (11/19〜11/21 put in): taken out at the
  // user's call (2026-12-12, tools/REMOVED.md), so no 来週のぶん and nothing held
  const al = await p.evaluate(() => window.__bt13.alarms(Date.now()).filter((a) => a.url === "./#job").map((a) => [a.tag, new Date(a.at).toISOString()]));
  const tags = al.map((a) => a[0]);
  // (出勤前 for 11/20, which showed nothing held: taken out too, at the user's call, 2026-12-12, tools/REMOVED.md: none, though
  // bt2Before stays saved on; 前の晩 before that)
  ok(!tags.some((t) => t.startsWith("bt2-before")), "④ (taken out) 出勤前のお知らせ: none (taken out 2026-12-12): " + JSON.stringify(al));
  ok(!tags.some((t) => t.startsWith("bt13-")), "① (taken out) no 来週のシフト お知らせ: " + JSON.stringify(tags));
  // ①④ (taken out): none of it in the settings, what was set kept
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  const f = await p.evaluate((P) => ({ ids: ["bt13NextForm", "bt13NextOn", "bt13NextWd", "bt13NextAt", "bt13NextFoot", "bt13MuteFrom", "bt13MuteTo", "bt13MuteOff", "bt13MuteFoot"].filter((id) => document.getElementById(id)),
    words: /来週のシフト|お知らせを休む|休むのをやめる/.test(document.querySelector("dialog[open]").innerText),
    kept: (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((s) => s.id === "bt13") || {}) }), P);
  ok(!f.ids.length && !f.words && f.kept.nextOn === true && f.kept.nextWd === 5 && f.kept.nextAt === "20:00" && f.kept.muteFrom === "2026-11-19" && f.kept.muteTo === "2026-11-21", "①④ (taken out) gone from the settings, what was set kept: " + JSON.stringify(f));
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
