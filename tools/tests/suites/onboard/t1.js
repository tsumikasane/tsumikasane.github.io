// 全体：はじめての設定と使い方 (the user's call, 2026-12-20; thicker at the second, 「初めての設定とチュートリアルをもっと
// 厚みを持たせて。内容をより濃くして欲しい」, and the tour straight after it, 「「はじめる」の後に「使い方を見る」の機能が自動で
// 行われるようにして」), a first launch walked through with every kind picked. On a device with nothing yet the setup
// opens by itself over the page (the whole screen on a phone): つみかさねへようこそ (what comes, in a list) → アカウント
// (同期's own sign-in; the test version, titled テスト版, has no 新しく登録する nor the words on the プライバシーポリシー) →
// 記録するもの (each kind with its few words) → からだ (身長・年齢・性別・活動レベル・いまの体重・体脂肪率) → からだの目標
// (目標体重, its 期限 on wheels, 目標体脂肪率, 摂取カロリーの目安) → 運動の目標 (運動する日, 1日の歩数, 月のラン, the menu
// kept or emptied) → 日記のテンプレート → 科目・教材・試験 → 毎日の項目 → 月の予算 → 固定費と貯金 (one of each; the 固定費
// in at once when its day is today) → バイト先 → カレンダー (週のはじまり, ラベル) → ToDo (リスト, ラベル, 1日の目標) → 目標
// (all three needed; made once, then said) → タイル (a 見本, or as they are) → 天気の場所 → お知らせ (毎日の記録のお知らせ and
// the other pages' own) → 準備ができました (each step with what is set; a row pressed goes back to it, まとめにもどる comes
// back). Each step under its part's name, with where it is changed later; what is wrong said at its foot and stayed on;
// what was typed kept where the pages themselves keep it; 戻る with it kept. Its 次へ: 使い方 straight on, from its first
// place (nothing to pick). Not opened by itself again; from 記録's 設定 it comes again with what is set filled in, とじる
// leaving all as it was, and 使い方だけ見る opens the tour's 目次 (とじる ends it). No errors; the real notification server
// never asked
const { chromium } = require("playwright");
const { URL0, DAY, J, wait, device, open, again, ls, flag, setting, server, signedIn, st, tip, next, seen, rect, pick } = require("./kit");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + J(x) : "")); if (!c) fails++; };
const KINDS = [["日記", "1日のひとこと"], ["からだ", "体重・体脂肪率"], ["食事", "食べたものとカロリー"], ["運動", "ラン・筋トレ・歩数"], ["睡眠", "寝た時刻と起きた時刻"], ["勉強", "時間・科目・教材"], ["ルーティーン", "毎日のチェック"], ["家計簿", "支出・収入・予算"], ["バイト", "シフトと給料"]];
// (睡眠: a kind of its own since 2026-12-28, the user's call)
const ALL = ["journal", "weight", "meal", "workout", "sleep", "study", "routine", "money", "job"];
const STEPS = ["つみかさねへようこそ", "アカウント", "記録するもの", "からだ", "からだの目標", "運動の目標", "日記のテンプレート", "科目・教材・試験", "毎日の項目", "月の予算", "固定費と貯金", "バイト先", "カレンダー", "ToDo", "目標", "タイル", "天気の場所", "お知らせ", "準備ができました"];
const N = STEPS.length; // (19: no ホーム画面に追加 on this browser)
const names = async (p, k) => ((await ls(p, k)) || []).map((x) => x.name);
const pressed = (p) => p.evaluate(() => [...document.querySelectorAll('#obMain .ob-kind[aria-pressed="true"]')].map((x) => x.id.slice(7)));
// where a step is: its title, its part, "n / N", the words on where it is changed later
const at = async (p, title, group, i, where) => {
  const s = await st(p);
  return s.title === title && s.group === group && s.dots === N && s.at === i && (where === undefined || s.where === `あとで変えるとき：${where}`) && !s.say;
};

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await p.goto(URL0);
  const TEST = await p.evaluate(() => document.title.includes("テスト版"));
  // (the test version makes no account: one is there already, as the real one would be)
  await open(p, {}, TEST ? { "__fake:server": { users: { u1: { email: "taro@example.com", pw: "secret12", docs: {}, mails: 1, verified: false } }, seq: 1e12 } } : {});

  // ---- 1. it opens by itself
  let s = await st(p);
  const box = await rect(p, "#obDlg");
  const plan = await p.evaluate(() => [...document.querySelectorAll("#obPlan li")].map((x) => x.querySelector("b").textContent.trim()));
  ok(s.open && s.title === "つみかさねへようこそ" && !s.group && !s.back && s.next === "はじめる" && s.alt === "使い方だけ見る" && s.dots === 10 && s.at === 1, "1. nothing on the device yet: the setup opens by itself, つみかさねへようこそ (はじめる, 使い方だけ見る; no 戻る), 1 / 10 with no kind picked yet", s);
  ok(J(plan) === J(["アカウント", "記録するもの", "記録の準備", "予定・ToDo・目標", "つみあげる", "天気とお知らせ"]) && s.main.includes("わからないところは、何も入れずに「次へ」でかまいません。"), "1. what comes, in a list (アカウント … 天気とお知らせ), and that a step can be left empty", { plan, main: s.main });
  ok(box && box.x === 0 && box.y === 0 && box.w === 393 && box.h === 852, "1. over the whole screen of a phone", box);
  ok((await flag(p)) === null && await seen(p, "#obShut"), "1. nothing kept about it yet; とじる is there");

  // ---- 2. アカウント
  await next(p);
  s = await st(p);
  ok(s.title === "アカウント" && s.group === "はじめに" && s.dots === 10 && s.at === 2 && s.where === "あとで変えるとき：つみかさね → バックアップと記録の設定 → 同期" && s.back && s.next === "あとで" && s.ghost && !s.alt && await seen(p, "#obEmail") && await seen(p, "#obPassword") && await seen(p, "#obSignIn") && await seen(p, "#obForgot"), "2. はじめる: アカウント, under はじめに, 2 / 10, where it is changed later (メールアドレス, パスワード, ログイン, パスワードを忘れたとき; あとで at its foot)", s);
  const up = await seen(p, "#obSignUp"), pol = await seen(p, "#obPolicy");
  if (TEST) ok(!up && !pol, "2. テスト版: no 新しく登録する, nor the words on agreeing by pressing it", { up, pol });
  else ok(up && pol && (await p.locator("#obPolicy").innerText()).replace(/\s+/g, "") === "「新しく登録する」を押すと、プライバシーポリシーに同意したことになります。" && /privacy\.html$/.test(await p.getAttribute("#obPolicy a", "href")), "2. 新しく登録する, and the words on the プライバシーポリシー with its link", { up, pol });
  ok(J(await flag(p)) === J({ step: "account", kinds: [] }), "2. where it is, kept (for the next launch)", await flag(p));
  await p.click("#obSignIn"); await wait(p);
  ok((await st(p)).say === "メールアドレスとパスワードを入れてください。", "2. ログイン with nothing typed: said so", (await st(p)).say);
  await p.fill("#obEmail", "taro@example.com");
  await p.fill("#obPassword", "wrong-one");
  await p.click("#obSignIn"); await wait(p, 600);
  s = await st(p);
  ok(s.title === "アカウント" && s.say === "メールアドレスかパスワードがちがいます。" && !s.quiet && await seen(p, "#obEmail"), "2. a wrong password: 同期's own words, still on the step", s.say);
  await p.fill("#obPassword", "secret12");
  await p.click(TEST ? "#obSignIn" : "#obSignUp");
  await p.waitForSelector("#obWho", { timeout: 15000 }); await wait(p, 500);
  s = await st(p);
  ok(s.title === "アカウント" && s.next === "次へ" && !s.ghost && !s.say && (await p.locator("#obWho").innerText()).trim() === "taro@example.com でログインしています。" && (await signedIn(p)) === "u1" && (await server(p)).users.u1.mails === 1, TEST ? "2. ログイン: who is signed in, 次へ" : "2. 新しく登録する: who is signed in, the mail to confirm the address gone (once), 次へ", s);

  // ---- 3. 記録するもの
  await next(p);
  s = await st(p);
  const kinds = await p.evaluate(() => [...document.querySelectorAll("#obMain .ob-kind")].map((x) => [x.querySelector("span").firstChild.textContent.trim(), x.querySelector("small").textContent.trim(), x.getAttribute("aria-pressed")]));
  ok(s.title === "記録するもの" && s.group === "記録するもの" && s.at === 3 && s.dots === 10 && s.where === "あとで変えるとき：つみかさね → 右上の歯車 → 毎日記録するもの" && J(kinds.map((k) => [k[0], k[1]])) === J(KINDS) && kinds.every((k) => k[2] === "false"), "3. 次へ: 記録するもの, the nine kinds each with its few words, none picked yet", kinds);
  await p.click("#obKind_journal"); await p.click("#obKind_journal"); // (in, and out again)
  for (const k of ALL) await p.click("#obKind_" + k);
  ok(J(await pressed(p)) === J(ALL), "3. all nine picked (日記 in, out and in again)", await pressed(p));
  await next(p);
  ok(await at(p, "からだ", "ダイエット", 4, "ダイエット → からだ → 右上の歯車") && J((await setting(p, "recRemind"))?.kinds) === J(ALL.filter((k) => k !== "job")), "3. 次へ: からだ, under ダイエット, 4 / 19 (a step for each kind now); the kinds are 毎日記録するもの's (バイト is not one of those)", { s: await st(p), kinds: (await setting(p, "recRemind"))?.kinds });

  // ---- 4. からだ
  await p.fill("#obHeight", "50");
  await next(p);
  s = await st(p);
  ok(s.title === "からだ" && s.say === "身長は 100〜250 の範囲で入力してください" && (await setting(p, "body")) === null, "4. 身長 out of its range: said, still on the step, nothing kept", s.say);
  await p.fill("#obHeight", "170"); await p.fill("#obAge", "20"); await pick(p, "obSex", "m"); await pick(p, "obPal", "mid"); await p.fill("#obFat", "20.5");
  await next(p);
  ok((await st(p)).say === "体脂肪率は、体重といっしょに入れてください" && !((await ls(p, "weights")) || []).length, "4. 体脂肪率 without a 体重: said, no 体重 kept", (await st(p)).say);
  await p.fill("#obKg", "65.5");
  await next(p);
  const body = await setting(p, "body"), w = ((await ls(p, "weights")) || [])[0];
  ok(await at(p, "からだの目標", "ダイエット", 5, "ダイエット → からだ → 右上の歯車 → 目標") && body && body.height === 170 && body.age === 20 && body.sex === "m" && (await setting(p, "activity"))?.level === "mid", "4. 次へ: からだの目標; 身長・年齢・性別 and 活動レベル kept as からだ's settings", { s: await st(p), body });
  ok(w && w.id === DAY && w.kg === 65.5 && w.fat === 20.5 && w.bmr > 0, "4. いまの体重 and its 体脂肪率 are きょう's (with its 基礎代謝)", w);

  // ---- 5. からだの目標
  await p.fill("#obGoalKg", "500");
  await next(p);
  ok((await st(p)).say === "目標体重は 20〜300 の範囲で入力してください" && (await setting(p, "weight")) === null, "5. 目標体重 out of its range: said, nothing kept", (await st(p)).say);
  await p.fill("#obGoalKg", "62");
  const none = (await p.locator("#obByPill").innerText()).trim();
  await p.click("#obByPill"); await wait(p);
  const wheels = await p.evaluate(() => document.querySelectorAll("#obByPick .wheel-col").length);
  await p.locator("#obByPick .wheel-col").first().press("ArrowDown"); await wait(p, 500);
  const by = (await p.locator("#obByPill").innerText()).trim();
  ok(none === "未設定" && wheels === 2 && by === "2027/01/20" && await seen(p, "#obByClear"), "5. 目標の期限: 未設定, its 年月 and day on two wheels (案B, 2026-12-27; three before); a month on: 2027/01/20 (期限なしにする there)", { none, wheels, by });
  await p.fill("#obFatGoal", "80");
  await next(p);
  ok((await st(p)).say === "目標体脂肪率は 1〜70 の範囲で入力してください", "5. 目標体脂肪率 out of its range: said", (await st(p)).say);
  await p.fill("#obFatGoal", "18"); await p.fill("#obKcal", "2200");
  await next(p);
  ok(await at(p, "運動の目標", "ダイエット", 6, "ダイエット → 運動 → 右上の歯車") && (await setting(p, "weight"))?.target === 62 && (await setting(p, "weightBy"))?.date === "2027-01-20" && (await setting(p, "fat"))?.target === 18 && (await setting(p, "kcalGoal"))?.target === 2200, "5. 次へ: 運動の目標; 目標体重, its 期限, 目標体脂肪率 and 摂取カロリーの目安 kept", { s: await st(p), by: await setting(p, "weightBy") });

  // ---- 6. 運動の目標
  const wo = await p.evaluate(() => ({ days: [...document.querySelectorAll("#obWoDays option")].map((o) => o.textContent), steps: document.getElementById("obSteps").value, menu: document.querySelector('#obDlg input[name="obWoMenu"]:checked')?.value }));
  ok(J(wo.days) === J(["目標なし", "週 1 日", "週 2 日", "週 3 日", "週 4 日", "週 5 日", "週 6 日", "毎日"]) && wo.steps === "8000" && wo.menu === "keep", "6. 運動する日 (目標なし … 毎日), 1日の歩数 8,000 as the page has it, the menu as the app comes with it kept unless asked", wo);
  await p.selectOption("#obWoDays", "3"); await p.selectOption("#obSteps", "10000"); await p.fill("#obRunKm", "0");
  await next(p);
  ok((await st(p)).say === "月のランの目標は 1〜9999 km の範囲で入力してください" && (await setting(p, "woDaysGoal")) === null, "6. 月のラン 0: said, nothing kept", (await st(p)).say);
  await p.fill("#obRunKm", "30"); await pick(p, "obWoMenu", "none");
  await next(p);
  const menu = await setting(p, "woMenu");
  ok(await at(p, "日記のテンプレート", "日記", 7, "日記 → 右上の歯車") && (await setting(p, "woDaysGoal"))?.days === 3 && (await setting(p, "stepGoal"))?.steps === 10000 && (await setting(p, "runGoal"))?.km === 30, "6. 次へ: 日記のテンプレート; 週の目標, 歩数の目標 and 月のラン kept", await st(p));
  ok(menu && menu.days.length === 7 && menu.days.every((d) => d.moves.length === 0 && !d.km), "6. 空にする: the week's menu kept empty, seven days with nothing in them", menu);

  // ---- 7. 日記のテンプレート
  await p.fill("#obJnTpl", "きょうのこと\nよかったこと");
  await next(p);
  ok(await at(p, "科目・教材・試験", "勉強", 8, "勉強 → 右上の歯車") && (await setting(p, "jnTemplate"))?.text === "きょうのこと\nよかったこと", "7. 次へ: 科目・教材・試験; 日記's テンプレート kept", await setting(p, "jnTemplate"));

  // ---- 8. 科目・教材・試験
  await p.fill("#obSubject", "英語"); await p.click("#obSubjectAdd");
  await p.fill("#obSubject", "数学"); await p.press("#obSubject", "Enter");
  await p.fill("#obSubject", "歴史"); await p.click("#obSubjectAdd");
  await p.click('#obSubjectList button[aria-label="「歴史」を消す"]');
  await p.fill("#obMat", "単語帳"); // (left in the field)
  const chips = await p.evaluate(() => [...document.querySelectorAll("#obSubjectList .ob-name")].map((x) => x.textContent.trim()));
  ok(J(chips) === J(["英語", "数学"]), "8. 科目: 英語 (追加), 数学 (the return key), 歴史 added and taken back with its ×", chips);
  await p.fill("#obExamName", "例の科目");
  await next(p);
  ok((await st(p)).say === "試験の日を入れてください" && !((await ls(p, "subjects")) || []).length, "8. a 試験 with no day: said, nothing kept", (await st(p)).say);
  await p.fill("#obExamName", ""); await p.fill("#obExamDate", "2027-01-20");
  await next(p);
  ok((await st(p)).say === "試験の名前を入れてください", "8. a day with no name: said", (await st(p)).say);
  await p.fill("#obExamName", "例の科目");
  await next(p);
  const subs = (await ls(p, "subjects")) || [], mats = (await setting(p, "studyMats"))?.list || [], exams = (await setting(p, "studyExams"))?.list || [];
  ok(await at(p, "毎日の項目", "ルーティーン", 9) && J(subs.map((x) => x.name)) === J(["英語", "数学"]) && subs[0].color && subs[1].color && subs[0].color !== subs[1].color && J(mats.map((m) => [m.name, m.unit])) === J([["単語帳", "ページ"]]), "8. 次へ: 毎日の項目; the 科目 kept, each its own colour, and the 教材 still in the field (ページ)", { subs, mats });
  ok(J(exams.map((e) => [e.name, e.date])) === J([["例の科目", "2027-01-20"]]), "8. the 試験 kept with its day", exams);

  // ---- 9. 毎日の項目
  await p.fill("#obRoutine", "ストレッチ"); await p.click("#obRoutineAdd");
  await p.fill("#obRoutine", "読書"); await p.click("#obRoutineAdd");
  await next(p);
  ok(await at(p, "月の予算", "家計簿", 10, "家計簿 → 右上の歯車 → 月の予算") && J(await names(p, "routines")) === J(["ストレッチ", "読書"]), "9. 次へ: 月の予算; ルーティーン's 項目 kept", await names(p, "routines"));

  // ---- 10. 月の予算
  await p.fill("#obBudget", "0");
  await next(p);
  ok((await st(p)).say === "月の予算は 1 円以上で入力してください", "10. 月の予算 0: said", (await st(p)).say);
  await p.fill("#obBudget", "50000");
  await next(p);
  ok(await at(p, "固定費と貯金", "家計簿", 11) && (await setting(p, "budget"))?.monthly === 50000, "10. 次へ: 固定費と貯金; 月の予算 kept", await setting(p, "budget"));

  // ---- 11. 固定費と貯金
  await p.fill("#obFxAmount", "1000");
  await next(p);
  ok((await st(p)).say === "固定費の名前を入れてください", "11. a 固定費's 金額 with no name: said", (await st(p)).say);
  await p.fill("#obFxName", "例のサイト"); await p.selectOption("#obFxDay", "20");
  await p.fill("#obSvTarget", "50000");
  await next(p);
  ok((await st(p)).say === "貯金の目標の名前を入れてください" && !(await setting(p, "fixed")), "11. a 貯金の目標's 額 with no name: said, nothing kept", (await st(p)).say);
  await p.fill("#obSvName", "例の目標"); await p.selectOption("#obSvUntil", "2027-06");
  await next(p);
  const fx = (await setting(p, "fixed"))?.items || [], sv = (await setting(p, "savings"))?.items || [], ex = (await ls(p, "expenses")) || [];
  ok(await at(p, "バイト先", "バイト", 12) && fx.length === 1 && fx[0].name === "例のサイト" && fx[0].amount === 1000 && fx[0].day === 20 && fx[0].kind === "out" && fx[0].since === DAY, "11. 次へ: バイト先; the 固定費 kept (名前・金額・費目・毎月20日, from today)", fx);
  ok(ex.length === 1 && ex[0].date === DAY && ex[0].amount === 1000 && ex[0].memo === "例のサイト" && ex[0].fixed === fx[0].id, "11. its day being today: in 家計簿 at once", ex);
  ok(sv.length === 1 && sv[0].name === "例の目標" && sv[0].target === 50000 && sv[0].until === "2027-06", "11. the 貯金の目標 kept (名前・目標の額・期限)", sv);

  // ---- 12. バイト先
  await p.fill("#obJobName", "例のバイト先"); await p.fill("#obJobWage", "1000"); await p.fill("#obJobFare", "500"); await p.selectOption("#obJobCut", "10"); await p.selectOption("#obJobPay", "25");
  await next(p);
  const jobs = (await setting(p, "jobs"))?.items || [];
  ok(await at(p, "カレンダー", "予定・ToDo・目標", 13, "カレンダー → 右上の歯車") && jobs.length === 1 && jobs[0].name === "例のバイト先" && jobs[0].wage === 1000 && jobs[0].fare === 500 && jobs[0].cutoff === 10 && jobs[0].payday === 25 && jobs[0].night === true && !!jobs[0].id, "12. 次へ: カレンダー; the バイト先 kept (名前・時給・交通費・深夜・締め日・給料日)", jobs);

  // ---- 13. カレンダー
  ok((await p.evaluate(() => document.querySelector('#obDlg input[name="obWeek"]:checked')?.value)) === "0", "13. 週のはじまり: 日曜 as it is");
  await pick(p, "obWeek", "1");
  await p.fill("#obCalLabel", "ゼミ"); await p.click("#obCalLabelAdd");
  await p.fill("#obCalLabel", "遊び"); // (left in the field)
  await next(p);
  const lb = (await ls(p, "labels")) || [];
  ok(await at(p, "ToDo", "予定・ToDo・目標", 14, "ToDo → 右上の歯車") && (await setting(p, "calendar"))?.weekStart === 1 && J(lb.map((x) => x.name)) === J(["ゼミ", "遊び"]) && lb[0].color && lb[0].color !== lb[1].color, "13. 次へ: ToDo; 月曜はじまり and the 予定のラベル (each its own colour) kept", { cal: await setting(p, "calendar"), lb });

  // ---- 14. ToDo
  await p.fill("#obTodoList", "例のリスト"); await p.click("#obTodoListAdd");
  await p.fill("#obTodoLabel", "授業"); await p.click("#obTodoLabelAdd");
  await p.selectOption("#obTd8Goal", "3");
  await next(p);
  ok(await at(p, "目標", "予定・ToDo・目標", 15) && J(await names(p, "todoLists")) === J(["例のリスト"]) && J(await names(p, "todoLabels")) === J(["授業"]) && (await setting(p, "td8Goal"))?.n === 3, "14. 次へ: 目標; ToDo's リスト, ラベル and 1日の目標 kept", { lists: await names(p, "todoLists"), labels: await names(p, "todoLabels") });

  // ---- 15. 目標
  await p.fill("#obGoalTitle", "例の目標");
  await next(p);
  ok((await st(p)).say === "目標を作るには、目標・達成基準・期限の3つを入れてください" && !((await ls(p, "goals")) || []).length, "15. a 目標 with no 達成基準 nor 期限: said, none made", (await st(p)).say);
  await p.fill("#obGoalCrit", "例の数値"); await p.fill("#obGoalBy", "2027-03-31");
  await next(p);
  const gl = (await ls(p, "goals")) || [];
  ok(await at(p, "タイル", "つみあげる", 16, "つみあげる → 右上の「タイルの設定」") && gl.length === 1 && gl[0].title === "例の目標" && gl[0].criterion === "例の数値" && gl[0].deadline === "2027-03-31" && gl[0].depth === 2 && gl[0].done === false, "15. 次へ: タイル; the 目標 made (分割 2)", gl);

  // ---- 16. タイル
  const tiles = await p.evaluate(() => [...document.querySelectorAll('#obDlg input[name="obTiles"]')].map((x) => [x.value, x.checked, x.closest("label").querySelector("b").textContent.trim()]));
  ok(J(tiles.map((t) => t[2])) === J(["いまのまま", "シンプル", "ToDoとお金", "記録をしっかり", "ぜんぶ"]) && tiles[0][1], "16. いまのまま (picked), シンプル, ToDoとお金, 記録をしっかり, ぜんぶ", tiles);
  const shown0 = await setting(p, "home");
  await pick(p, "obTiles", "simple");
  await next(p);
  const hidden = (await setting(p, "home"))?.hidden || [];
  ok(await at(p, "天気の場所", "天気とお知らせ", 17, "つみかさね → 天気のカード") && shown0 === null && hidden.length > 3 && !hidden.includes("todo") && !hidden.includes("tomorrow") && hidden.includes("journal") && hidden.includes("okane"), "16. シンプル: つみあげる's tiles but ToDo (and あした) hidden", hidden);

  // ---- 17. 天気の場所
  await p.fill("#obPlaceQ", "例の場所"); await p.click("#obPlaceGo"); await wait(p, 700);
  const found = await p.evaluate(() => [...document.querySelectorAll("#obPlaceFound li")].map((x) => x.textContent.trim()));
  ok(found.length === 2 && found[0].startsWith("例の場所A") && found[1].startsWith("例の場所B") && p.geo.length === 1, "17. a place looked for by its name: what was found, listed", found);
  await p.click("#obPlaceFound li:first-child button"); await wait(p, 500);
  const place = await ls(p, "wxPlace");
  ok((await p.locator("#obPlaceNow").innerText()).trim() === "いまの場所：例の場所A" && place && place.name === "例の場所A" && place.lat === 35.6 && place.lon === 139.7 && !(await seen(p, "#obPlaceFound")), "17. one pressed: いまの場所：例の場所A, 天気's place on this device", place);

  // ---- 18. お知らせ
  await next(p);
  s = await st(p);
  const alarms = await p.evaluate(() => [...document.querySelectorAll("#obAlarmForm .ob-alarm-name")].map((x) => x.firstChild.textContent.trim()));
  ok(await at(p, "お知らせ", "天気とお知らせ", 18) && !(await p.isChecked("#obRemindOn")) && await p.isDisabled("#obRemindAt") && (await p.inputValue("#obRemindAt")) === "21:00", "18. 次へ: お知らせ (毎日の記録のお知らせ off, its 時刻 21:00 not to be set yet)", s);
  ok(J(alarms) === J(["朝の予定", "朝のToDo", "ルーティーン", "運動", "寝る時刻"]) && (await p.inputValue("#obAlAt_calMorning")) === "07:00" && await p.isDisabled("#obAlAt_calMorning"), "18. ほかのお知らせ: 朝の予定, 朝のToDo, and for the kinds picked ルーティーン, 運動, 寝る時刻 (each off, its time as the page has it)", alarms);
  ok((await p.locator("#obRemindWhat").innerText()).trim() === "日記・からだ・食事・運動・睡眠・勉強・ルーティーン・家計簿のうち、その日まだ記録していないものがあると届きます。" || /のうち、その日まだ記録していないものがあると届きます。$/.test((await p.locator("#obRemindWhat").innerText()).trim()), "18. what it is about: the kinds picked", (await p.locator("#obRemindWhat").innerText()).trim());
  await p.check("#obRemindOn", { force: true });
  await p.fill("#obRemindAt", "20:30");
  await p.check("#obAl_calMorning", { force: true });
  await p.fill("#obAlAt_calMorning", "06:30");
  await next(p, 2500);
  s = await st(p);
  const r = await setting(p, "recRemind"), cm = await setting(p, "calMorning");
  ok(s.title === "お知らせ" && s.say === "通知をオンにできませんでした。インターネットにつながっているか確かめて、もう一度ためしてください。" && (await p.evaluate(() => window.__asked)) === 1 && !s.toast, "18. on, 次へ: the phone asked in the press; this device not let get them (no notification server): said at its foot, still on the step", s);
  ok(r.on === true && J(r.times) === J(["20:30"]) && cm && cm.on === true && cm.at === "06:30", "18. the switches and their 時刻 kept (毎日の記録のお知らせ, 朝の予定)", { r, cm });
  await next(p, 2500);
  s = await st(p);
  ok(await at(p, "準備ができました", "", 19) && s.next === "次へ" && !s.alt && !s.say && !s.toast, "18. 次へ once more: 準備ができました, 19 / 19 (次へ only)", s);
  ok(J(await flag(p)) === J({ step: "done", kinds: ALL }), "18. where it is, kept", await flag(p));

  // ---- 19. 準備ができました: what is set, a row to go back by
  const sum = () => p.evaluate(() => [...document.querySelectorAll("#obSum button[data-step]")].map((x) => [x.querySelector(".ob-sum-t").textContent.trim(), x.querySelector(".ob-sum-v").textContent.trim()]));
  const SUM = [["アカウント", "taro@example.com でログイン"], ["記録するもの", "日記、からだ、食事、運動、睡眠、勉強、ルーティーン、家計簿、バイト"], ["からだ", "170 cm・20歳・男性・65.5 kg"], ["からだの目標", "62.0 kg・2027/01/20まで・18.0 %・2,200 kcal"],
    ["運動の目標", "週 3 日・10,000 歩・月 30 km"], ["日記のテンプレート", "テンプレートあり"], ["科目・教材・試験", "科目 2・教材 1・試験 1"], ["毎日の項目", "2 項目"], ["月の予算", "月 50,000 円"], ["固定費と貯金", "固定費 1・貯金の目標 1"],
    ["バイト先", "例のバイト先"], ["カレンダー", "月曜はじまり・ラベル 2"], ["ToDo", "リスト 1・ラベル 1・1日 3件"], ["目標", "1 こ"], ["タイル", "シンプル"], ["天気の場所", "例の場所A"], ["お知らせ", "毎日 20:30・朝の予定"]];
  ok(J(await sum()) === J(SUM), "19. each step with what is set in it", await sum());
  await p.click('#obSum button[data-step="money"]'); await wait(p);
  s = await st(p);
  ok(s.title === "月の予算" && s.next === "まとめにもどる" && (await p.inputValue("#obBudget")) === "50000", "19. 月の予算's row pressed: that step, as set, its 次へ まとめにもどる", s);
  await p.fill("#obBudget", "60000");
  await next(p);
  s = await st(p);
  ok(s.title === "準備ができました" && (await sum()).find((x) => x[0] === "月の予算")?.[1] === "月 60,000 円" && (await setting(p, "budget"))?.monthly === 60000, "19. まとめにもどる: back to the list, the 月の予算 changed", await sum());

  // ---- 20. 戻る
  await p.click("#obBack"); await wait(p);
  const t1 = (await st(p)).title, on1 = await p.isChecked("#obRemindOn"), at1 = await p.inputValue("#obRemindAt");
  await p.click("#obBack"); await wait(p);
  const t2 = (await st(p)).title, now2 = (await p.locator("#obPlaceNow").innerText()).trim();
  await p.click("#obBack"); await wait(p);
  const t3 = (await st(p)).title, tl3 = await p.evaluate(() => document.querySelector('#obDlg input[name="obTiles"]:checked')?.value);
  await p.click("#obBack"); await wait(p);
  const t4 = (await st(p)).title, made = (await seen(p, "#obGoalMade")) ? (await p.locator("#obGoalMade").innerText()).trim() : "";
  ok(t1 === "お知らせ" && on1 && at1 === "20:30" && t2 === "天気の場所" && now2 === "いまの場所：例の場所A" && t3 === "タイル" && tl3 === "simple" && t4 === "目標" && made === "「例の目標」を作りました。", "20. 戻る, four times: お知らせ (on, 20:30), 天気の場所 (its place), タイル (シンプル), 目標 (the one made, said)", { t1, on1, at1, t2, now2, t3, tl3, t4, made });
  await next(p); await next(p); await next(p); await next(p, 2500);
  s = await st(p);
  ok(s.title === "準備ができました" && ((await ls(p, "goals")) || []).length === 1 && ((await setting(p, "jobs"))?.items || []).length === 1 && ((await ls(p, "expenses")) || []).length === 1 && (await p.evaluate(() => window.__asked)) <= 2, "20. 次へ back to the end: nothing made twice", s);

  // ---- 21. 次へ: 使い方, straight on from its first place
  await next(p, 900);
  s = await st(p);
  let t = await tip(p);
  const f = await flag(p);
  ok(!s.open && t.open && t.ch === "つみあげる" && t.title === "きょうのタイル" && t.count === "1 / 5" && t.tab === "home" && t.next === "次へ" && t.end === "スキップ" && t.list.length === 0, "21. 次へ: the setup shut, the tour open at its first place (つみあげる, きょうのタイル, 1 / 5), no 目次 to pick from", t);
  ok(f && typeof f.done === "number" && !f.step, "21. the setup marked as seen", f);
  await p.click("#obTourEnd"); await wait(p, 600);
  s = await st(p);
  ok(!s.tour && !s.open && s.tab === "home", "21. スキップ: the tour gone, つみあげる", s);

  // ---- 22. not by itself again; again from 記録's 設定
  await again(p);
  s = await st(p);
  ok(!s.open && !s.tour && typeof (await flag(p))?.done === "number", "22. the app opened again: no setup by itself");
  await again(p, "tsumi");
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator("#obOpen").scrollIntoViewIfNeeded(); await wait(p, 300);
  const before = (await ls(p, "settings")) || [];
  const row = await p.evaluate(() => { const b = document.getElementById("obOpen"), head = b.closest("ul").previousElementSibling; return { text: b.textContent.trim(), head: head.textContent.trim(), shown: b.getClientRects().length > 0 }; });
  ok(row.shown && row.text === "はじめての設定と使い方" && row.head === "はじめに", "22. バックアップと記録の設定: はじめに, はじめての設定と使い方", row);
  await p.click("#obOpen"); await wait(p, 600);
  s = await st(p);
  ok(s.open && s.title === "つみかさねへようこそ" && s.dots === N && !(await p.evaluate(() => document.getElementById("daySheet").open)), "22. pressed: the setup again, from its start (the sheet gone), with a step for each kind in use", s);
  await next(p);
  ok((await st(p)).next === "次へ" && (await p.locator("#obWho").innerText()).trim() === "taro@example.com でログインしています。", "22. アカウント: who is signed in", await st(p));
  await next(p);
  ok(J(await pressed(p)) === J(ALL), "22. 記録するもの: the kinds in use picked (バイト, with its バイト先)", await pressed(p));
  await next(p);
  const filled = await p.evaluate(() => { const v = (id) => document.getElementById(id).value, c = (n) => document.querySelector(`#obDlg input[name="${n}"]:checked`)?.value || ""; return [v("obHeight"), v("obAge"), c("obSex"), c("obPal"), v("obKg"), v("obFat")]; });
  ok(J(filled) === J(["170", "20", "m", "mid", "65.5", "20.5"]), "22. からだ: what is set, filled in", filled);
  await next(p);
  const filled2 = await p.evaluate(() => [document.getElementById("obGoalKg").value, document.getElementById("obByPill").textContent.trim(), document.getElementById("obFatGoal").value, document.getElementById("obKcal").value]);
  ok(J(filled2) === J(["62", "2027/01/20", "18.0", "2200"]), "22. からだの目標: what is set, filled in", filled2);
  await next(p);
  const filled3 = await p.evaluate(() => [document.getElementById("obWoDays").value, document.getElementById("obSteps").value, document.getElementById("obRunKm").value, !!document.querySelector('#obDlg input[name="obWoMenu"]')]);
  ok(J(filled3) === J(["3", "10000", "30", false]), "22. 運動の目標: what is set, filled in (the menu no longer the app's own: not asked)", filled3);
  await p.click("#obShut"); await wait(p, 500);
  s = await st(p);
  const after = (await ls(p, "settings")) || [], changed = [...new Set([...before, ...after].map((x) => x.id))].filter((id) => J(before.find((x) => x.id === id)) !== J(after.find((x) => x.id === id)));
  ok(!s.open && !s.tour && !s.toast && changed.length === 0 && typeof (await flag(p))?.done === "number", "22. とじる: gone without a word, every setting as it was", { s, changed: changed.map((id) => [id, before.find((x) => x.id === id), after.find((x) => x.id === id)]) });
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator("#obOpen").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.click("#obOpen"); await wait(p, 600);
  await p.click("#obAlt"); await wait(p, 800);
  t = await tip(p);
  ok(t.open && t.title === "使い方" && !t.ch && t.list.length === 11 && t.next === "はじめから見る" && t.end === "とじる" && !t.back && !t.toc && !t.try && !(await st(p)).open, "22. 使い方だけ見る: the tour's 目次 (its eleven parts; はじめから見る, とじる)", t);
  await p.click("#obTourEnd"); await wait(p, 600);
  s = await st(p);
  ok(!s.tour && s.tab === "home", "22. とじる: the tour gone, つみあげる", s);

  ok(p.errs.length === 0, "no errors", p.errs);
  ok(p.real.length === 0, "the real notification server never asked", p.real);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
