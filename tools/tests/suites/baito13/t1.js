// バイト その13 ①②④⑥⑦⑧⑨: what is shown (③ は使う人が消した: 2026-11-18; ② 期間の目標: 2026-11-30; ④ バイトのお知らせを休む: 2026-12-12)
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
  // ⑥ 代わりの貸し借り: 田中 1 and 1, 佐藤 1 and 0
  const sw = await txt(p, "#bt13Swap");
  ok(sw.startsWith("代わりの貸し借り（この1年） 田中 代わりに入った 1 回・代わってもらった 1 回 おあいこ 佐藤 代わりに入った 1 回・代わってもらった 0 回 入ったほうが 1 回多い"), "⑥ " + sw);
  // (⑥ 代わり：田中さん on its row: went with the month's list at the user's call, 2026-11-26, tools/REMOVED.md)
  // ⑦⑧ がんばりの記録 and ⑨ 1週間の勤務: taken out at the user's call (2026-11-19, tools/REMOVED.md)
  ok(!(await p.$("#bt13Miles")) && !(await p.$("#bt13Week")), "⑦⑧⑨ がんばりの記録・1週間の勤務: gone");
  // ①④ お知らせ: 来週のぶん (金曜 20:00); ④ バイトのお知らせを休む (11/19〜11/21 put in): taken out at the user's call
  // (2026-12-12, tools/REMOVED.md), so nothing is held
  const al = await p.evaluate(() => window.__bt13.alarms(Date.now()).filter((a) => a.url === "./#job").map((a) => [a.tag, new Date(a.at).toISOString()]));
  const tags = al.map((a) => a[0]);
  ok(tags.includes("bt13-next:2026-11-22") && tags.includes("bt7-eve:2026-11-20"), "④ (taken out) held no more: " + JSON.stringify(al));
  ok(JSON.stringify(al.find((a) => a[0] === "bt13-next:2026-12-06")) === JSON.stringify(["bt13-next:2026-12-06", "2026-12-04T11:00:00.000Z"]) && !tags.includes("bt13-next:2026-11-29"), "① the weeks without a shift: " + JSON.stringify(tags));
  // ① the settings; ④ (taken out): none of it there, the days put in kept
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  const f = await p.evaluate((P) => ({ on: document.getElementById("bt13NextOn").checked, wd: document.getElementById("bt13NextWd").value, at: document.getElementById("bt13NextAt").value,
    mute: ["bt13MuteFrom", "bt13MuteTo", "bt13MuteOff", "bt13MuteFoot"].filter((id) => document.getElementById(id)), words: /お知らせを休む|休むのをやめる/.test(document.querySelector("dialog[open]").innerText),
    kept: (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((s) => s.id === "bt13") || {}) }), P);
  ok(f.on && f.wd === "5" && f.at === "20:00" && !f.mute.length && !f.words && f.kept.muteFrom === "2026-11-19" && f.kept.muteTo === "2026-11-21", "① the settings, ④ (taken out) gone, the days kept: " + JSON.stringify(f));
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
