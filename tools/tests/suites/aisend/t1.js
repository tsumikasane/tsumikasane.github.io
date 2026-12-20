// つみかさね：バックアップと記録の設定の「Claudeに送る」 (the user's call, 2026-12-12: 「2でお願い」, the second way offered for
// sending the records to Claude: a button turning the records picked into words). Between バックアップ (表にして書き出す（CSV）
// there before, taken out at the user's call, 2026-12-19; 日記を1冊に, 2026-12-16) and データの削除:
// 期間 (この1週間, 2週間, 1か月, 3か月), the kinds to send as checked rows (all at first), and the button with the days it
// holds. Pressed on a phone: the phone's share sheet gets the words (what was recorded added up, each day under its date,
// the ToDos still to do last; nothing from outside the span); cancelled, nothing more. On a computer, or with no share
// sheet: copied, and said so. A kind unchecked or the span changed: the words follow, kept on this device. None checked,
// or nothing in the span: said, nothing sent. The records stay as they were. Dark and 320 wide: nothing out sideways. No
// errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-12", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const data = () => ({
  subjects: [{ id: "sb1", name: "英語", createdAt: T("2026-11-01", "09:00") }],
  study: [
    { id: "s1", date: "2026-12-10", minutes: 30, subjectId: "sb1", note: "単語帳", createdAt: T("2026-12-10", "20:00") },
    { id: "s2", date: "2026-12-12", minutes: 45, subjectId: "sb1", createdAt: T("2026-12-12", "09:00") },
    { id: "s0", date: "2026-11-20", minutes: 60, subjectId: "sb1", createdAt: T("2026-11-20", "20:00") },
  ],
  journal: [{ id: "2026-12-11", date: "2026-12-11", text: "本を読んだ", createdAt: T("2026-12-11", "22:00") }],
  weights: [{ id: "2026-12-08", kg: 60, createdAt: T("2026-12-08", "07:00") }, { id: "2026-12-12", kg: 59.5, fat: 20, createdAt: T("2026-12-12", "07:00") }],
  expenses: [{ id: "e1", date: "2026-12-09", kind: "out", amount: 1000, category: "食費", memo: "ケーキ", createdAt: T("2026-12-09", "15:00") }],
  meals: [{ id: "m1", date: "2026-12-12", slot: "朝食", text: "ケーキ", kcal: 300, createdAt: T("2026-12-12", "08:00") }],
  routines: [{ id: "r1", name: "ストレッチ", createdAt: T("2026-11-01", "09:00") }, { id: "r2", name: "読書", createdAt: T("2026-11-01", "09:01") }],
  routineDays: [{ id: "2026-12-07", date: "2026-12-07", done: ["r1", "r2"] }],
  todos: [
    { id: "t1", text: "レポートを出す", due: "2026-12-15", createdAt: T("2026-12-01", "09:00") },
    { id: "t2", text: "ケーキを買う", done: true, doneAt: T("2026-12-11", "18:00"), createdAt: T("2026-12-09", "09:00") },
    { id: "t3", text: "単語を覚える", createdAt: T("2026-12-02", "09:00") },
    { id: "t4", text: "夜ふかしをやめる", done: true, doneAt: T("2026-11-01", "18:00"), createdAt: T("2026-10-30", "09:00") },
  ],
});
// the words for the week, as they should come
const WEEK = [
  "記録アプリ「つみかさね」の記録（2026年12月6日（日）〜2026年12月12日（土）、7日間）", "",
  "【まとめ】", "・日記：1 日", "・食事：1 日・合計 300 kcal", "・勉強：2 日・合計 1 時間 15 分", "・からだ：2 日・体重 60.0 kg → 59.5 kg",
  "・ルーティーン：1 日", "・家計簿：1 日・支出 1,000 円", "・完了したToDo：1 件", "",
  "■ 12月7日（月）", "【ルーティーン】", "・ストレッチ・読書", "",
  "■ 12月8日（火）", "【からだ】", "・体重 60.0 kg", "",
  "■ 12月9日（水）", "【家計簿】 支出 1,000 円", "・食費 ケーキ 1,000 円", "",
  "■ 12月10日（木）", "【勉強】 合計 30 分", "・英語 30 分 単語帳", "",
  "■ 12月11日（金）", "【日記】", "本を読んだ", "【完了したToDo】 1 件", "✓ ケーキを買う", "",
  "■ 12月12日（土）", "【食事】 合計 300 kcal", "・朝食 ケーキ 300 kcal", "【勉強】 合計 45 分", "・英語 45 分", "【からだ】", "・体重 59.5 kg・体脂肪率 20.0%", "",
  "【まだのToDo】 2 件", "・レポートを出す（期限 12月15日（火））", "・単語を覚える", "",
].join("\n");
// share: "ok" (the sheet takes it), "abort" (closed without sending), "none" (no sheet). What it got, and what was copied, kept
async function device(b, d, o = {}, share = "ok") {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript((mode) => {
    window.__pushServer = "https://push.example.test";
    window.__shared = []; window.__copied = [];
    navigator.share = mode === "none" ? undefined : async (x) => { window.__shared.push(x); if (mode === "abort") { const e = new Error("closed"); e.name = "AbortError"; throw e; } };
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { window.__copied.push(t); } } });
  }, share);
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, d, "tsumi"); await wait(p, 1200);
  return p;
}
const gear = async (p) => {
  await p.click("#recSettings"); await wait(p, 1200);
  await p.evaluate(() => document.getElementById("aiSend").scrollIntoView({ block: "center" })); await wait(p, 400);
};
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
const sent = (p) => p.evaluate(() => ({ shared: window.__shared.map((x) => x.text), copied: window.__copied.slice() }));
const press = async (p) => { await p.click("#aiSend"); await wait(p, 500); };
const pick = async (p, k) => { await p.click(`#aiKinds li[data-key="${k}"] .tile-pick`); await wait(p, 300); };
const kept = (p) => p.evaluate(() => { const o = {}; for (const k of ["study", "journal", "weights", "expenses", "meals", "routineDays", "todos"]) o[k] = localStorage.getItem("tsumikasane:" + k); return o; });
// the sheet: its headings shown, in order; 期間 (its label, value and choices); the kinds (in order, checked or not); the
// button (its words) and its count; the group within the sheet; sideways scroll
const look = (p) => p.evaluate(() => {
  const g = document.getElementById("backupGroup"), sh = g.closest("dialog"), sel = document.getElementById("aiSpan");
  const btn = document.getElementById("aiSend"), br = btn.getBoundingClientRect(), gr = g.getBoundingClientRect();
  const kr = document.getElementById("aiKinds").getBoundingClientRect();
  return { open: !!sh?.open && !g.hidden, heads: [...g.querySelectorAll("h3.group-head")].filter((h) => h.getClientRects().length).map((h) => h.textContent.trim()),
    label: document.querySelector('label[for="aiSpan"]').textContent.trim(), span: sel.value, opts: [...sel.options].map((o) => o.value + ":" + o.textContent),
    kinds: [...document.querySelectorAll("#aiKinds li")].map((li) => (li.querySelector(".tile-pick").getAttribute("aria-checked") === "true" && li.classList.contains("on") ? "+" : "-") + li.querySelector(".tname").textContent),
    btn: btn.querySelector("span").textContent, count: document.getElementById("aiSendCount").textContent,
    inside: br.left >= gr.left - 1 && br.right <= gr.right + 1 && kr.left >= gr.left - 1 && kr.right <= gr.right + 1 && br.width > 0,
    side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
});
const HEADS = J(["カード", "バックアップ", "Claudeに送る", "はじめに", "データの削除"]); // (日記を1冊に: taken out, 2026-12-16; 表にして書き出す（CSV）, 2026-12-19; はじめに, はじめての設定と使い方: put in before データの削除, 2026-12-20)
const OPTS = J(["7:この1週間", "14:この2週間", "30:この1か月", "90:この3か月"]);
// (予定 last, added after: the user's call, 2026-12-12, 「足して」; its words in t2.js. These records have no plans)
const KINDS = ["日記", "食事", "運動", "勉強", "からだ", "ルーティーン", "家計簿", "ToDo", "目標", "予定"];
const COPIED = "記録をコピーしました。Claudeに貼り付けられます";

(async () => {
  const b = await chromium.launch();
  let p = await device(b, data());
  await gear(p);
  // 1. the group, as it first comes
  let s = await look(p);
  ok(s.open && J(s.heads) === HEADS && s.label === "期間" && s.span === "7" && J(s.opts) === OPTS && J(s.kinds) === J(KINDS.map((k) => "+" + k))
    && s.btn === "Claudeに送る" && s.count === "6 日分" && s.inside && s.side <= 0,
    "1. Claudeに送る between バックアップ and データの削除: 期間 この1週間 (4 choices), the 10 kinds all checked, the button with 6 日分", s);
  // 2. pressed (a phone): the week's words to the share sheet, nothing said; the records as they were
  const before = await kept(p);
  await press(p);
  let x = await sent(p);
  ok(x.shared.length === 1 && x.shared[0] === WEEK && !x.copied.length && (await toast(p)) === "", "2. pressed: the week's words to the share sheet (added up, each day, the ToDos still to do; nothing from before the week)", { x, t: await toast(p) });
  ok(J(await kept(p)) === J(before), "3. the records as they were");
  // 4. 日記 and ToDo unchecked: the words without them, 5 日分
  await pick(p, "journal"); await pick(p, "todo");
  s = await look(p);
  ok(J(s.kinds) === J(KINDS.map((k) => (k === "日記" || k === "ToDo" ? "-" : "+") + k)) && s.count === "5 日分", "4. 日記 and ToDo unchecked: shown so, 5 日分", s);
  await press(p);
  x = await sent(p);
  const t4 = x.shared[1] || "";
  ok(x.shared.length === 2 && !/日記|本を読んだ|ToDo|ケーキを買う|レポート|単語を覚える/.test(t4) && t4.includes("・勉強：2 日・合計 1 時間 15 分") && !t4.includes("■ 12月11日"),
    "5. the words without 日記 and ToDo (12/11 gone, as it had nothing else)", t4);
  // 6. 期間 この1か月: the 30 days, 11/20's 勉強 in them
  await p.selectOption("#aiSpan", "30"); await wait(p, 300);
  s = await look(p);
  ok(s.span === "30" && s.count === "6 日分", "6. この1か月: 6 日分 (11/20 too)", s);
  await press(p);
  x = await sent(p);
  const t6 = x.shared[2] || "";
  ok(t6.startsWith("記録アプリ「つみかさね」の記録（2026年11月13日（金）〜2026年12月12日（土）、30日間）\n") && t6.includes("・勉強：3 日・合計 2 時間 15 分") && t6.includes("■ 11月20日（金）\n【勉強】 合計 1 時間\n・英語 60 分"),
    "7. the 30 days' words, 11/20 in them", t6);
  // 8. kept on this device: opened again, as left
  await p.reload(); await wait(p, 1500); await gear(p);
  s = await look(p);
  ok(s.span === "30" && J(s.kinds) === J(KINDS.map((k) => (k === "日記" || k === "ToDo" ? "-" : "+") + k)) && s.count === "6 日分", "8. opened again: この1か月, 日記 and ToDo still unchecked", s);
  // 9. none checked: said, nothing sent, no count
  for (const k of ["meal", "workout", "study", "weight", "routine", "money", "goal", "event"]) await pick(p, k);
  s = await look(p);
  await press(p);
  x = await sent(p);
  ok(s.count === "" && J(s.kinds) === J(KINDS.map((k) => "-" + k)) && !x.shared.length && !x.copied.length && (await toast(p)) === "送るものを選んでください", "9. none checked: 「送るものを選んでください」, nothing sent", { s, x, t: await toast(p) });
  ok(!p.errs.length && !p.real.length, "10. no errors; the real server never asked", { e: p.errs, r: p.real });
  await p.context().close();

  // 11. nothing in the week (only 11/20's 勉強): no count; said, nothing sent
  p = await device(b, { subjects: data().subjects, study: [data().study[2]] });
  await gear(p);
  s = await look(p);
  await press(p);
  x = await sent(p);
  ok(s.count === "" && !x.shared.length && !x.copied.length && (await toast(p)) === "その期間に送る記録がありません", "11. nothing in the week: 「その期間に送る記録がありません」, nothing sent", { s, x, t: await toast(p) });
  ok(!p.errs.length && !p.real.length, "12. no errors; the real server never asked", { e: p.errs, r: p.real });
  await p.context().close();

  // 13. the share sheet closed without sending: nothing more (not copied, nothing said)
  p = await device(b, data(), {}, "abort");
  await gear(p); await press(p);
  x = await sent(p);
  ok(x.shared.length === 1 && !x.copied.length && (await toast(p)) === "", "13. the sheet closed: nothing copied, nothing said", { x, t: await toast(p) });
  await p.context().close();

  // 14. a phone with no share sheet: copied, said
  p = await device(b, data(), {}, "none");
  await gear(p); await press(p);
  x = await sent(p);
  ok(!x.shared.length && x.copied.length === 1 && x.copied[0] === WEEK && (await toast(p)) === COPIED, "14. no share sheet: the words copied, 「" + COPIED + "」", { x, t: await toast(p) });
  ok(!p.errs.length && !p.real.length, "15. no errors; the real server never asked", { e: p.errs, r: p.real });
  await p.context().close();

  // 16. a computer (a sheet there, but not used): copied, said
  p = await device(b, data(), { viewport: { width: 1280, height: 860 }, hasTouch: false, isMobile: false });
  await gear(p); await press(p);
  x = await sent(p);
  ok(!x.shared.length && x.copied.length === 1 && x.copied[0] === WEEK && (await toast(p)) === COPIED, "16. a computer: the words copied, said", { x, t: await toast(p) });
  ok(!p.errs.length && !p.real.length, "17. no errors; the real server never asked", { e: p.errs, r: p.real });
  await p.context().close();

  // 18. dark, 320 wide: the same, nothing out sideways
  p = await device(b, data(), { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await gear(p);
  s = await look(p);
  ok(s.open && J(s.heads) === HEADS && s.count === "6 日分" && s.inside && s.side <= 0, "18. dark, 320 wide: the group as above, nothing out sideways", s);
  await press(p);
  x = await sent(p);
  ok(x.shared.length === 1 && x.shared[0] === WEEK, "19. dark, 320 wide: pressed, the same words");
  ok(!p.errs.length && !p.real.length, "20. no errors; the real server never asked", { e: p.errs, r: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0); })().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
