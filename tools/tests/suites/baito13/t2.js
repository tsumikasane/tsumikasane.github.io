// バイト その13 ①②④⑥: what is pressed and typed (⑨ 1週間の勤務: taken out 2026-11-19, the user's call; ⑤ 帰る連絡 and ⑩ 休憩の終わり
// went with 出勤・退勤; ② 期間の目標: taken out at the user's call, 2026-11-30; ① 来週のシフトの入れ忘れ and ④ バイトのお知らせを休む: 2026-12-12)
process.env.URL0 = process.env.URL0 || "http://localhost:8864/";
const { chromium } = require("playwright");
const { P, at, phone, seed, openShift } = require("./lib");
const { DATA, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const shift = async (p, id) => (await ls(p, "shifts")).find((x) => x.id === id);
const tags = (p) => p.evaluate(() => window.__bt13.alarms(Date.now()).filter((a) => a.url === "./#job").map((a) => a.tag));
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today));
  await p.addInitScript(() => { Object.defineProperty(navigator, "share", { value: undefined, configurable: true }); window.__copied = ""; Object.defineProperty(navigator, "clipboard", { value: { writeText: async (t) => { window.__copied = t; } }, configurable: true }); });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // ⑨ 1週間の勤務: taken out at the user's call (2026-11-19, tools/REMOVED.md)
  ok(!(await p.$("#bt13Week")), "⑨ gone");
  // ② 期間の目標 (a goal put in with 足す, taken off with × and back): taken out at the user's call (2026-11-30,
  // tools/REMOVED.md); nothing to press, the goal put in before kept
  ok(!(await p.$("#bt13GoalAdd, #bt13Goal, [data-goal]")) && (await setting(p, "bt13Goal")).items.length === 1, "② (taken out) 期間の目標's 足す and ×: gone, the goal kept");
  // ⑥ its 代わり in the shift's sheet (「だれの代わりに入ったか」) and 代わってくれた人 by 「代わってもらった」 (その5 ⑥): taken
  // out at the user's call (2026-12-12, tools/REMOVED.md, baitonooff): none in r2's sheet; saved, r2 keeps 佐藤, still in
  // 代わりの貸し借り (till then: 佐藤 taken off r2 there, and 鈴木 put in by 代わってもらった on 11/7)
  await openShift(p, "r2"); // (from 勤務カレンダー: the month's list was taken out, 2026-11-26)
  ok(!(await p.$("#recForm #reShiftCover, #recForm #bt13SwapBy, #recForm [data-off]")), "⑥ (taken out) nothing of it in the sheet");
  await p.locator("#recSave").click(); await p.waitForTimeout(500);
  // (代わりの貸し借り, where 佐藤 showed: taken out at the user's call, 2026-12-19, tools/REMOVED.md, baitomapswapgone)
  ok((await shift(p, "r2")).coverFor === "佐藤" && !(await p.$("#bt13Swap")), "⑥ r2's 佐藤 kept (代わりの貸し借り: taken out)");
  // ① 来週のシフトの入れ忘れ (its お知らせ・曜日・時刻) and ④ バイトのお知らせを休む (its から・まで, 休むのをやめる): taken out at the
  // user's call (2026-12-12, tools/REMOVED.md): nothing to press, no 来週のシフト お知らせ, nothing held, what was set kept
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  ok(!(await p.$("#bt13NextOn, #bt13NextWd, #bt13NextAt, #bt13MuteFrom, #bt13MuteTo, #bt13MuteOff")) && !(await tags(p)).some((t) => t.startsWith("bt13-")) && !(await tags(p)).some((t) => t.startsWith("bt2-before")) /* (出勤前, which showed nothing held: taken out too, 2026-12-12; 前の晩 before that) */, "①④ (taken out) nothing to press, none sent, none held: " + JSON.stringify(await tags(p)));
  const s = await setting(p, "bt13");
  ok(s.nextOn === true && s.nextWd === 5 && s.nextAt === "20:00" && s.muteFrom === "2026-11-19" && s.muteTo === "2026-11-21", "①④ what was set kept: " + JSON.stringify(s));
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  // ⑤⑩ 帰る連絡 and 休憩の終わり: gone with 出勤・退勤 (2026-11-19)
  ok(!(await p.$("#bt2Clock")) && !(await p.$("#bt13BreakFor")) && !(await p.$("#bt13Home")) && !(await tags(p)).some((t) => t.startsWith("bt13-break")), "⑤⑩ gone");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
