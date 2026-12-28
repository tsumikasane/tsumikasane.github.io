// 全体：使い方 (thicker at the user's call, 2026-12-20: 「初めての設定とチュートリアルをもっと厚みを持たせて。内容をより濃く
// して欲しい」), the tour on its own. 使い方だけ見る opens its 目次: its eleven parts, each with its few words (はじめから見る,
// とじる). はじめから見る goes through every part in order, page by page, each stop under its part's name with "n / m" in
// that part, its place lit (the rest dimmed) and its words clear of it: つみあげる 5, カレンダー 5, ToDo 5, 目標 3, 日記 4,
// ダイエット 10, 勉強 3, ルーティーン 4, 家計簿・バイト 6, つみかさね 7, 設定とバックアップ 2 (54 with no kind picked). 戻る
// across a part's edge goes to the last stop of the one before; the last stop has no place, おわる and no スキップ, and
// ends on つみあげる at its top. A part pressed on the 目次 starts there; ためしてみる puts the tour away for the page itself,
// a capsule at the foot (使い方にもどる) bringing it back to the same stop, its × letting it go. ダイエット's part as it was
// before the tour is put back at its end (スキップ, or the capsule's ×). With kinds picked, はじめから見る goes through those kinds' pages (and in
// ダイエット, their stops) only; a part not in use, pressed on the 目次, shows all of its stops (that time only: はじめから見る after it as before). The Esc key ends it. On a
// computer's width, its places lit as on a phone. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, J, wait, device, open, again, st, tip, next, rect } = require("./kit");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + J(x) : "")); if (!c) fails++; };
const PARTS = [["つみあげる", "きょうの記録をするページ"], ["カレンダー", "予定を入れるページ"], ["ToDo", "やることを書いておくページ"], ["目標", "目標と期限を決めるページ"], ["日記", "一日のできごとを書く"],
  ["ダイエット", "からだ・食事・運動・睡眠を記録する"], ["勉強", "勉強した時間を記録する"], ["ルーティーン", "毎日やることをチェックする"], ["家計簿・バイト", "お金の出入りと給料を記録する"], ["つみかさね", "つみあげた記録をふりかえるページ"], ["設定とバックアップ", "記録を守る・もう一度見る"]];
// every stop: its part, title, page, and where its place is (the first of these on the page)
const STOPS = [
  ["つみあげる", "きょうのタイル", "home", ["#homeTiles"]], ["つみあげる", "タイルを長押し", "home", ["#homeTiles > .tile", "#homeTiles"]], ["つみあげる", "「まだ」と「完了」", "home", ["#homeParts"]], ["つみあげる", "タイルの設定", "home", ["#homeSettings"]], ["つみあげる", "メニュー", "home", ["#menu"]],
  ["カレンダー", "日を押す", "calendar", ["#calGrid"]], ["カレンダー", "予定を追加", "calendar", ["#calAdd"]], ["カレンダー", "月を選ぶ・予定を探す", "calendar", ["#calMonthBtn"]], ["カレンダー", "月・週・カウントダウン", "calendar", ["#calViews"]], ["カレンダー", "カレンダーの設定", "calendar", ["#calSettings"]],
  ["ToDo", "ToDoを追加", "todo", ["#td23Fab", "#todoAdd"]], ["ToDo", "リスト", "todo", ["#todoTabs"]], ["ToDo", "探す・絞り込み", "todo", ["#todoSearchBox", "#todoTabs"]], ["ToDo", "見通し・編集・その他", "todo", ["*:has(> #todoWeek)", "#todoWeek"]], ["ToDo", "完了と長押し", "todo", ["#todoParts"]],
  ["目標", "目標を追加", "goal", ["#goalAdd"]], ["目標", "マスと「進行中」「達成」", "goal", ["#goalFilters"]], ["目標", "目標の設定", "goal", ["#goalSettings"]],
  ["日記", "日記を書く", "journal", ["#jnCard"]], ["日記", "テンプレートとタグ", "journal", ["#sec-journal .jn-tool-row", "#sec-journal #jnTools .chip-btn", "#jnCard"]], ["日記", "日付", "journal", ["#sec-journal .dp-btn"]], ["日記", "日記の設定", "journal", ["#jnSettings"]],
  ["ダイエット", "からだ・食事・運動・睡眠", "diet", ["#dietParts"]], ["ダイエット", "体重", "diet", ["#wtForm"]], ["ダイエット", "カロリー", "diet", ["#wtKcalForm"]], ["ダイエット", "食事", "diet", ["#mealSlots"]],
  ["ダイエット", "きょうの食事", "diet", ["#mealGoalCard"]], ["ダイエット", "メニュー", "diet", ["#woMenu"]], ["ダイエット", "運動を記録", "diet", ["#workoutForm"]], ["ダイエット", "ランレベル", "diet", ["#runLevelCard"]], ["ダイエット", "睡眠", "diet", ["#bd2Daily"]], ["ダイエット", "ダイエットの設定", "diet", ["#wtSettings"]],
  ["勉強", "勉強を記録", "study", ["#studyForm"]], ["勉強", "タイマー", "study", ["#stTimer"]], ["勉強", "勉強の設定", "study", ["#studySettings"]],
  ["ルーティーン", "項目を追加", "routine", ["#rtForm"]], ["ルーティーン", "チェック", "routine", ["#sec-routine #rtList > li[data-rt]", "#rtForm"]], ["ルーティーン", "項目の設定", "routine", ["#sec-routine #rtList .rt-opts", "#sec-routine #rtList > li[data-rt]", "#rtForm"]], ["ルーティーン", "ルーティーンの設定", "routine", ["#rtSettings"]],
  ["家計簿・バイト", "家計簿・まとめ・バイト", "money", ["#moneyParts"]], ["家計簿・バイト", "支出を入力", "money", ["#exForm"]], ["家計簿・バイト", "今月の合計", "money", ["#sec-money .mo-sum-card", "#exForm"]], ["家計簿・バイト", "まとめ", "money", ["#trendCard", "#moneyParts"]], ["家計簿・バイト", "バイト", "money", ["#jobSum", "#moneyParts"]], ["家計簿・バイト", "家計簿の設定", "money", ["#moneySettings"]],
  ["つみかさね", "ブロック", "tsumi", ["#tsumiWrap"]], ["つみかさね", "きょうの記録", "tsumi", ['#sec-tsumi [data-tile="h3recs"]', "#tsTiles"]], ["つみかさね", "まとめと続けている記録", "tsumi", ['#sec-tsumi [data-tile="tssum"]', "#tsTiles"]], ["つみかさね", "天気", "tsumi", ['#sec-tsumi [data-tile="weather"]', "#tsTiles"]],
  ["つみかさね", "メモとリンク", "tsumi", ['#sec-tsumi [data-tile="h4memo"]', "#tsTiles"]], ["つみかさね", "記録を探す", "tsumi", ["#recAllBox"]], ["つみかさね", "つみかさねの設定", "tsumi", ["#tsumiSettings"]],
  ["設定とバックアップ", "バックアップと記録の設定", "tsumi", ["#recSettings"]], ["設定とバックアップ", "おわりです", "home", []],
];
const COUNTS = { つみあげる: 5, カレンダー: 5, ToDo: 5, 目標: 3, 日記: 4, ダイエット: 10, 勉強: 3, ルーティーン: 4, "家計簿・バイト": 6, つみかさね: 7, 設定とバックアップ: 2 };
// the hole over the stop's place: around it by 6px (kept inside the screen), a tall place cut short; its words on the
// screen and not over it. No place: no hole, the words in the middle
const lit = (p, sels) => p.evaluate((sels) => {
  const vis = (e) => !!e && e.getClientRects().length > 0, R = (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  const vw = innerWidth, vh = innerHeight, h = R(document.getElementById("obHole")), tp = R(document.getElementById("obTip"));
  const words = tp.y >= 0 && tp.b <= vh + 1;
  if (!sels.length) return { okay: h.w === 0 && h.h === 0 && words, h, tp };
  let t = null;
  for (const s of sels) { const e = [...document.querySelectorAll(s)].find(vis); if (e) { t = e; break; } }
  if (!t) return { okay: false, none: sels };
  const a = R(t), near = (x, y) => Math.abs(x - y) <= 2;
  const okay = near(h.x, Math.max(6, a.x - 6)) && near(h.y, Math.max(6, a.y - 6)) && near(h.r, Math.min(vw - 6, a.r + 6)) && h.h >= Math.min(a.h, 56) && h.b <= Math.min(vh - 6, a.b + 6) + 2
    && words && (tp.y >= h.b - 1 || tp.b <= h.y + 1);
  return { okay, h, a, tp };
}, sels);
const pressedPart = (p) => p.evaluate(() => document.querySelector('#dietParts button[aria-pressed="true"]')?.dataset.part);
async function fromSettings(p) {
  await again(p, "tsumi");
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator("#obOpen").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.click("#obOpen"); await wait(p, 600);
  await p.click("#obAlt"); await wait(p, 800);
}

(async () => {
  const b = await chromium.launch();
  const all = [];
  const dev = async (o) => { const p = await device(b, o); all.push(p); return p; };

  // ---- 1. its 目次
  let p = await dev();
  await open(p, {});
  await p.click("#obAlt"); await wait(p, 800);
  let t = await tip(p);
  const subs = await p.evaluate(() => [...document.querySelectorAll("#obTipList button")].map((x) => [x.querySelector(".t").textContent.trim(), x.querySelector(".s").textContent.trim()]));
  const hole0 = await rect(p, "#obHole");
  ok(t.open && !(await st(p)).open && t.title === "使い方" && !t.ch && t.text === "見たいところを押すと、そこから始まります。" && J(subs) === J(PARTS), "1. 使い方だけ見る: the tour's 目次, its eleven parts each with its few words", { t, subs });
  ok(t.next === "はじめから見る" && t.end === "とじる" && !t.back && !t.toc && !t.try && t.count === "" && hole0.w === 0, "1. はじめから見る and とじる (no 戻る, 目次, ためしてみる; nothing lit)", { t, hole0 });

  // ---- 2. はじめから見る: every stop
  await p.click("#obTourNext"); await wait(p, 700);
  const per = {}, walked = [];
  for (const [i, [part, title, tab, sels]] of STOPS.entries()) {
    t = await tip(p);
    per[part] = (per[part] || 0) + 1;
    const n = per[part], last = i === STOPS.length - 1, l = await lit(p, sels);
    walked.push(t.title);
    ok(t.ch === part && t.title === title && t.count === `${n} / ${COUNTS[part]}` && t.tab === tab && t.text.length > 10 && t.back && t.toc && t.end === (last ? "" : "スキップ") && t.next === (last ? "おわる" : "次へ") && t.try === !(last || (part === "つみあげる" && title === "メニュー")),
      `2. stop ${i + 1}: ${part} ${n} / ${COUNTS[part]}, ${title}, on its page (${tab})${last ? ", おわる, no スキップ" : ""}`, t);
    ok(l.okay, `2. stop ${i + 1}: ${sels.length ? "its place lit, its words clear of it" : "no place: nothing lit, its words on the screen"}`, l);
    if (i === 5) { // (back across a part's edge, and on again)
      await p.click("#obTourBack"); await wait(p, 700);
      const bk = await tip(p);
      ok(bk.ch === "つみあげる" && bk.title === "メニュー" && bk.count === "5 / 5" && bk.tab === "home", "2. 戻る from カレンダー's first: つみあげる's last (メニュー, 5 / 5), its page again", bk);
      await p.click("#obTourNext"); await wait(p, 700);
    }
    await p.click("#obTourNext"); await wait(p, 700);
  }
  const s = await st(p);
  ok(walked.length === 54 && !s.tour && !s.open && s.tab === "home" && (await p.evaluate(() => Math.round(scrollY))) === 0 && (await tip(p)).resume === false, "2. 54 stops; おわる: the tour gone, つみあげる at its top", { n: walked.length, s });

  // ---- 3. a part from the 目次; ためしてみる
  await fromSettings(p);
  await p.click("#obTipList li:nth-child(3) button"); await wait(p, 700);
  t = await tip(p);
  ok(t.ch === "ToDo" && t.title === "ToDoを追加" && t.count === "1 / 5" && t.tab === "todo", "3. ToDo pressed on the 目次: from its first stop", t);
  await p.click("#obTourNext"); await wait(p, 700);
  await p.click("#obTourTry"); await wait(p, 500);
  t = await tip(p);
  const open3 = await p.evaluate(() => [...document.querySelectorAll("dialog[open]")].map((d) => d.id));
  ok(!t.open && t.resume && t.tab === "todo" && open3.length === 0 && (await p.locator("#obResumeGo").innerText()).trim() === "使い方にもどる", "3. ためしてみる at リスト: the tour put away, ToDo's page as it is, 使い方にもどる at the foot", { t, open3 });
  await p.click("#todoTabs button:last-child", { trial: true }); // (the page under it can be pressed)
  await p.click("#obResumeGo"); await wait(p, 700);
  t = await tip(p);
  ok(t.open && t.ch === "ToDo" && t.title === "リスト" && t.count === "2 / 5" && !t.resume, "3. 使い方にもどる: the same stop again (リスト, 2 / 5)", t);
  await p.click("#obTourTry"); await wait(p, 500);
  await p.click("#obResumeX"); await wait(p, 400);
  t = await tip(p);
  ok(!t.open && !t.resume, "3. its ×: let go", t);

  // ---- 4. ダイエット's part put back
  await again(p, "diet");
  await p.click('#dietParts button[data-part="meal"]'); await wait(p, 400);
  const was = await pressedPart(p);
  await fromSettings(p);
  await p.click("#obTipList li:nth-child(6) button"); await wait(p, 700);
  t = await tip(p);
  const first = t.title;
  await p.click("#obTourNext"); await wait(p, 700);
  t = await tip(p);
  const shown = await pressedPart(p);
  ok(first === "からだ・食事・運動・睡眠" && t.title === "体重" && t.count === "2 / 10" && shown === "weight", "4. ダイエット pressed: からだ・食事・運動・睡眠, then 体重 with からだ put up", { first, t, shown });
  await p.click("#obTourEnd"); await wait(p, 600);
  await again(p, "diet");
  ok(was === "meal" && (await pressedPart(p)) === "meal" && !(await tip(p)).open, "4. スキップ: ダイエット's part as before the tour (食事)", await pressedPart(p));
  await fromSettings(p);
  await p.click("#obTipList li:nth-child(6) button"); await wait(p, 700);
  await p.click("#obTourNext"); await wait(p, 700); // (体重: からだ put up)
  await p.click("#obTourTry"); await wait(p, 500);
  const tried = await pressedPart(p);
  await p.click("#obResumeX"); await wait(p, 500);
  const after = await pressedPart(p);
  await again(p, "diet");
  ok(tried === "weight" && after === "meal" && (await pressedPart(p)) === "meal", "4. ためしてみる at 体重, then the capsule's ×: ダイエット's part as before the tour (食事), opened again too", { tried, after });

  // ---- 5. kinds picked: their pages only
  p = await dev();
  await open(p, {});
  await next(p); await next(p); // (はじめる, あとで)
  await p.click("#obKind_journal"); await p.click("#obKind_meal");
  await next(p);
  await p.click("#obShut"); await wait(p, 500);
  await fromSettings(p);
  await p.click("#obTourNext"); await wait(p, 700);
  const path = [];
  for (let i = 0; i < 60; i++) {
    t = await tip(p);
    path.push([t.ch, t.title, t.count]);
    if (t.next === "おわる") break;
    await p.click("#obTourNext"); await wait(p, 600);
  }
  const chs = [...new Set(path.map((x) => x[0]))], diet = path.filter((x) => x[0] === "ダイエット");
  ok(J(chs) === J(["つみあげる", "カレンダー", "ToDo", "目標", "日記", "ダイエット", "つみかさね", "設定とバックアップ"]) && path.length === 35, "5. 日記 and 食事 picked: はじめから見る goes through つみあげる, カレンダー, ToDo, 目標, 日記, ダイエット, つみかさね, 設定とバックアップ (35 stops)", { chs, n: path.length });
  ok(J(diet) === J([["ダイエット", "からだ・食事・運動・睡眠", "1 / 4"], ["ダイエット", "食事", "2 / 4"], ["ダイエット", "きょうの食事", "3 / 4"], ["ダイエット", "ダイエットの設定", "4 / 4"]]), "5. in ダイエット, 食事's stops only (and those for all of it)", diet);
  await p.click("#obTourToc"); await wait(p, 600);
  await p.click("#obTipList li:nth-child(7) button"); await wait(p, 700);
  t = await tip(p);
  ok(t.ch === "勉強" && t.title === "勉強を記録" && t.count === "1 / 3" && t.tab === "study", "5. 目次, 勉強 (not picked) pressed: all of its stops", t);
  await p.click("#obTourToc"); await wait(p, 600);
  await p.click("#obTourNext"); await wait(p, 600);
  const path2 = [];
  for (let i = 0; i < 60; i++) {
    t = await tip(p);
    path2.push(t.ch);
    if (t.next === "おわる") break;
    await p.click("#obTourNext"); await wait(p, 250);
  }
  ok(path2.length === 35 && !path2.includes("勉強"), "5. 目次, はじめから見る again: 勉強 (looked at) not in it, the same 35 stops", { n: path2.length, chs: [...new Set(path2)] });
  await p.click("#obTourToc"); await wait(p, 600);
  await p.click("#obTourNext"); await wait(p, 600);
  await p.keyboard.press("Escape"); await wait(p, 600);
  t = await tip(p);
  ok(!t.open && t.tab === "home", "5. the Esc key: the tour gone, つみあげる", t);

  // ---- 6. a computer's width
  p = await dev({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });
  await open(p, {});
  await p.click("#obAlt"); await wait(p, 800);
  await p.click("#obTourNext"); await wait(p, 700);
  const wide = [];
  for (const [i, [, title, , sels]] of STOPS.slice(0, 18).entries()) {
    const l = await lit(p, sels), x = await tip(p);
    if (!(l.okay && x.title === title)) wide.push([i + 1, x.title, l]);
    await p.click("#obTourNext"); await wait(p, 600);
  }
  ok(wide.length === 0, "6. a computer's width: つみあげる to 目標, each place lit, its words clear of it", wide);

  ok(all.every((x) => x.errs.length === 0), "no errors", all.map((x) => x.errs));
  ok(all.every((x) => x.real.length === 0), "the real notification server never asked", all.map((x) => x.real));
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
