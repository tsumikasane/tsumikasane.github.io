// 下に引っぱって更新 (the user's call, 2026-12-22: 「つみかさねアプリのページすべてにpull to refreshを実装して」; つみあげる alone had it):
// every page, pulled down by a finger from its top: the mark comes with the finger, bright once far enough, turns while
// the records are synced and the weather is asked for again, and 「更新しました」; the page is the same one after, with what
// another device had recorded meanwhile. The five tabs, the records' pages (ダイエット's three parts), ランレベル, カウント
// ダウン, and the pages under つみかさね (a kind's list, a day, 最近削除した項目, the copies, 同期, a year)
const { launch, DAY, T, add, device, drag, mark, tabNow, over, elsewhere, goPage, reporter } = require("./lib");
const R = reporter(), ok = R.ok;
// [the page, the address it opens at, its data-tab, where the finger starts, a record from another device and its words there]
const at = (hm) => T(DAY, hm);
const PAGES = [
  ["つみあげる", "home", "home", null, ["todos", { id: "n1", text: "例のToDo5", due: DAY, createdAt: at("09:30") }], "例のToDo5"],
  ["カレンダー", "calendar", "calendar", null, ["events", { id: "n2", title: "例の予定B", date: DAY, time: "18:00", endTime: "19:00", createdAt: at("09:30") }], "例の予定B"],
  ["ToDo", "todo", "todo", null, ["todos", { id: "n3", text: "例のToDo6", createdAt: at("09:30") }], "例のToDo6"],
  ["目標", "goal", "goal", null, ["goals", { id: "n4", title: "例の目標B", criterion: "例の目標B", depth: 1, done: false, createdAt: at("09:30") }], "例の目標B"],
  ["つみかさね", "tsumi", "tsumi", null, null, null],
  ["日記", "journal", "journal", null, ["journal", { id: DAY, date: DAY, text: "例の日記B", createdAt: at("09:30"), updatedAt: at("09:30") }], "例の日記B"],
  ["からだ", "weight", "diet", null, ["weights", { id: DAY, date: DAY, kg: 61.5, createdAt: at("07:00") }], "61.5"],
  ["食事", "meal", "diet", null, ["meals", { id: "n5", date: DAY, slot: "昼食", text: "ラーメン", kcal: 700, createdAt: at("09:30") }], "ラーメン"],
  ["運動", "workout", "diet", null, null, null],
  ["勉強", "study", "study", null, ["study", { id: "n6", date: DAY, subjectId: "s1", minutes: 47, createdAt: at("09:30") }], "47"],
  ["ルーティーン", "routine", "routine", null, ["routines", { id: "r2", name: "例の項目B", createdAt: at("09:30") }], "例の項目B"],
  ["家計簿", "money", "money", null, ["expenses", { id: "n7", date: DAY, kind: "out", category: "食費", amount: 777, memo: "例のメモB", createdAt: at("09:30") }], "例のメモB"],
  ["ランレベル", "runlevel", "runlevel", null, null, null],
  ["カウントダウン", "countdown", "countdown", null, ["events", { id: "n8", title: "例の予定D", date: add(5), count: true, createdAt: at("09:30") }], "例の予定D"],
  ["種類の一覧", "tsumi", "reclist", null, ["meals", { id: "n9", date: DAY, slot: "夕食", text: "とんかつ", kcal: 800, createdAt: at("09:30") }], "とんかつ"],
  ["1日の記録", "tsumi", "recday", null, ["meals", { id: "n10", date: DAY, slot: "夕食", text: "天ぷら", kcal: 800, createdAt: at("09:30") }], "天ぷら"],
  ["最近削除した項目", "tsumi", "trash", null, null, null],
  ["コピーから戻す", "tsumi", "copies", null, null, null],
  ["同期", "tsumi", "sync", null, null, null],
  ["1年のつみかさね", "tsumi", "tsumiyear", null, null, null],
];
// (part of them alone: PART of OF)
const PART = Number(process.env.PART || 0), OF = Number(process.env.OF || 1);
module.exports = { PAGES };
if (require.main === module) (async () => {
  const b = await launch();
  const list = PAGES.filter((_, i) => i % OF === PART), one = async ([name, hash, key, , rec, words]) => {
    const p = await device(b, hash);
    if (hash === "tsumi" && key !== "tsumi") await goPage(p, key); else await goPage(p, "");
    const t0 = await tabNow(p);
    const was = await p.evaluate(() => window.__pulls), wx = p.wx, shown = () => p.evaluate((w) => { const s = [...document.querySelectorAll('section[id^="sec-"]')].filter((x) => x.offsetParent !== null || x.getClientRects().length); return s.some((x) => x.innerText.includes(w) || [...x.querySelectorAll("textarea, input")].some((f) => f.value.includes(w))); }, words);
    if (rec) await elsewhere(p, ...rec);
    const before = rec ? await shown() : false;
    const m = await drag(p, { x: 200, y: 260 }, 4, 130);
    await p.waitForTimeout(250);
    const turning = await mark(p), said = await over(p);
    const now = await p.evaluate(() => window.__pulls), after = rec ? await shown() : true;
    ok(t0 === key && !!m && m.op === 1 && m.ready && !!turning && turning.busy && turning.turn !== "none", `${name}: pulled down, the mark comes and turns`, { t0, m, turning });
    ok(now > was && p.wx === wx + 1 && said === "更新しました" && (await tabNow(p)) === key && !before && after, `${name}: synced, the weather asked for, 「更新しました」, the same page${rec ? ` with 「${words}」 from another device` : ""}`, { pulls: [was, now], wx: [wx, p.wx], said, before, after });
    ok(!p.errs.length && !p.real.length, `${name}: no errors; no real server asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  };
  // (three at a time: each its own device)
  const q = [...list];
  await Promise.all([1, 2, 3].map(async () => { while (q.length) await one(q.shift()); }));
  await b.close();
  console.log(R.fails ? `FAIL ${R.fails}` : "ALL OK"); process.exit(R.fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.stack); process.exit(1); });
