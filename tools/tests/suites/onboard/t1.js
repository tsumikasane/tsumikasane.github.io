// 全体：はじめての設定と使い方 (the user's call, 2026-12-20), a first launch walked through. On a device with nothing yet
// the setup opens by itself over the page (the whole screen on a phone): つみかさねへようこそ → アカウント (同期's own
// sign-in: 新しく登録する, ログイン, パスワードを忘れたとき, the words on the プライバシーポリシー; what is wrong said at its
// foot; signed in: who, and that the mail to confirm the address went; the test version, titled テスト版, has no 新しく
// 登録する nor those words) → 記録するもの (none picked at first; the kinds picked say which steps come) → からだ (身長・年齢・
// 性別・活動レベル・いまの体重, a number out of its range said and stayed on) → からだの目標 (目標体重, its 期限 on wheels,
// 摂取カロリーの目安) → 勉強 (科目 and 教材, added one by one, one taken back with its ×, what is still in the field
// counted) → ルーティーン → 家計簿 (月の予算) → バイト (名前・時給・交通費・締め日・給料日) → 天気の場所 (looked for by its
// name) → お知らせ (毎日の記録のお知らせ: the phone asked in the press; this device not let get them: said once, the press
// after it goes on) → 準備ができました. Each step keeps what was typed where the pages themselves keep it; 戻る goes back
// with it kept. 使い方を見る: the tour, seven stops (つみあげる, メニュー, カレンダー, ToDo, 目標, つみかさね, 設定), each on
// its page with its place lit, 戻る and 次へ, おわる on the last, then つみあげる at its top. Not opened by itself again;
// from 記録's 設定 (バックアップと記録の設定 → はじめての設定と使い方) it comes again with what is set filled in, とじる
// leaving all as it was, and 使い方だけ見る goes straight to the tour (スキップ ends it). No errors; the real notification
// server never asked
const { chromium } = require("playwright");
const { URL0, DAY, J, wait, device, open, again, ls, flag, setting, server, signedIn, st, next, seen, rect, pick } = require("./kit");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + J(x) : "")); if (!c) fails++; };
const KINDS = ["日記", "からだ", "食事", "運動", "勉強", "ルーティーン", "家計簿", "バイト"];
const MINE = ["weight", "study", "routine", "money", "job"];
const STOPS = [["つみあげる", "home", "#homeTiles"], ["メニュー", "home", "#menu"], ["カレンダー", "calendar", "#calGrid"], ["ToDo", "todo", "#td23Fab"], ["目標", "goal", "#goalAdd"], ["つみかさね", "tsumi", "#tsumiWrap"], ["設定", "tsumi", "#recSettings"]];
const names = async (p, k) => ((await ls(p, k)) || []).map((x) => x.name);
const tip = (p) => p.evaluate(() => { const $ = (id) => document.getElementById(id), seen = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
  return { open: $("obTour").open, title: $("obTipTitle").textContent.trim(), text: $("obTipText").textContent.trim(), count: $("obTipCount").textContent.trim(), back: seen($("obTourBack")), skip: seen($("obTourEnd")), next: $("obTourNext").textContent.trim(), tab: document.documentElement.dataset.tab }; });
// the hole over its place: around it by 6px (kept inside the screen), a tall place cut short
async function lit(p, sel) {
  const h = await rect(p, "#obHole"), t = await rect(p, sel), tp = await rect(p, "#obTip"), vw = 393, vh = 852;
  if (!h || !t || !tp) return { okay: false, h, t, tp };
  const near = (a, b) => Math.abs(a - b) <= 2;
  const okay = near(h.x, Math.max(6, t.x - 6)) && near(h.y, Math.max(6, t.y - 6)) && near(h.x + h.w, Math.min(vw - 6, t.x + t.w + 6)) && h.h >= Math.min(t.h, 56) && h.y + h.h <= Math.min(vh - 6, t.y + t.h + 6) + 2
    && tp.y >= 0 && tp.y + tp.h <= vh && (tp.y >= h.y + h.h || tp.y + tp.h <= h.y); // (its words on the screen, not over the place)
  return { okay, h, t, tp };
}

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
  ok(s.open && s.title === "つみかさねへようこそ" && !s.back && s.next === "はじめる" && s.alt === "使い方だけ見る" && s.main === "はじめに、アカウントと、記録するものを決めます。", "1. nothing on the device yet: the setup opens by itself, つみかさねへようこそ (はじめる, 使い方だけ見る; no 戻る)", s);
  ok(box && box.x === 0 && box.y === 0 && box.w === 393 && box.h === 852, "1. over the whole screen of a phone", box);
  ok((await flag(p)) === null && await seen(p, "#obShut"), "1. nothing kept about it yet; とじる is there");

  // ---- 2. アカウント
  await next(p);
  s = await st(p);
  ok(s.title === "アカウント" && s.back && s.next === "あとで" && s.ghost && !s.alt && await seen(p, "#obEmail") && await seen(p, "#obPassword") && await seen(p, "#obSignIn") && await seen(p, "#obForgot"), "2. はじめる: アカウント (メールアドレス, パスワード, ログイン, パスワードを忘れたとき; あとで at its foot)", s);
  const up = await seen(p, "#obSignUp"), pol = await seen(p, "#obPolicy");
  if (TEST) ok(!up && !pol, "2. テスト版: no 新しく登録する, nor the words on agreeing by pressing it", { up, pol });
  else ok(up && pol && (await p.locator("#obPolicy").innerText()).replace(/\s+/g, "") === "「新しく登録する」を押すと、プライバシーポリシーに同意したことになります。" && /privacy\.html$/.test(await p.getAttribute("#obPolicy a", "href")), "2. 新しく登録する, and the words on the プライバシーポリシー with its link", { up, pol });
  ok(J(await flag(p)) === J({ step: "account", kinds: [] }), "2. where it is, kept (for the next launch)", await flag(p));
  await p.click("#obSignIn"); await wait(p);
  ok((await st(p)).say === "メールアドレスとパスワードを入れてください。", "2. ログイン with nothing typed: said so", (await st(p)).say);
  await p.click("#obForgot"); await wait(p);
  ok((await st(p)).say === "メールアドレスを入れてから押してください。", "2. パスワードを忘れたとき with no address: said so", (await st(p)).say);
  await p.fill("#obEmail", "taro@example.com");
  await p.click("#obForgot"); await wait(p);
  s = await st(p);
  ok(s.say === "パスワードを決め直すメールを送りました。メールのリンクから、新しいパスワードを決めてください。" && s.quiet, "2. with one: the mail goes (said quietly)", s.say);
  await p.fill("#obPassword", "wrong-one");
  await p.click("#obSignIn"); await wait(p, 600);
  s = await st(p);
  ok(s.title === "アカウント" && s.say === "メールアドレスかパスワードがちがいます。" && !s.quiet && await seen(p, "#obEmail"), "2. a wrong password: 同期's own words, still on the step", s.say);
  await p.fill("#obPassword", "secret12");
  await p.click(TEST ? "#obSignIn" : "#obSignUp");
  await p.waitForSelector("#obWho", { timeout: 15000 }); await wait(p, 500);
  s = await st(p);
  const srv = await server(p);
  ok(s.title === "アカウント" && s.next === "次へ" && !s.ghost && !s.say && (await p.locator("#obWho").innerText()).trim() === "taro@example.com でログインしています。" && !(await seen(p, "#obEmail")), TEST ? "2. ログイン: who is signed in, 次へ" : "2. 新しく登録する: who is signed in, 次へ", s);
  ok((await p.locator("#obVerify").innerText()).trim() === "確認のメールを送りました。メールの中のリンクを押してください。" && (await signedIn(p)) === "u1" && srv.users.u1.email === "taro@example.com" && srv.users.u1.mails === 1, "2. the mail to confirm the address went (once), and is said", srv.users.u1);

  // ---- 3. 記録するもの
  await next(p);
  s = await st(p);
  const kinds = await p.evaluate(() => [...document.querySelectorAll("#obMain .ob-kind")].map((x) => [x.textContent.trim(), x.getAttribute("aria-pressed")]));
  ok(s.title === "記録するもの" && J(kinds.map((k) => k[0])) === J(KINDS) && kinds.every((k) => k[1] === "false"), "3. 次へ: 記録するもの, the eight kinds, none picked yet", kinds);
  await p.click("#obKind_journal"); await p.click("#obKind_journal"); // (in, and out again)
  for (const k of MINE) await p.click("#obKind_" + k);
  const pressed = await p.evaluate(() => [...document.querySelectorAll('#obMain .ob-kind[aria-pressed="true"]')].map((x) => x.id.slice(7)));
  ok(J(pressed) === J(MINE), "3. からだ, 勉強, ルーティーン, 家計簿 and バイト picked (日記 in and out again)", pressed);
  await next(p);
  s = await st(p);
  ok(s.title === "からだ" && J((await setting(p, "recRemind"))?.kinds) === J(["weight", "study", "routine", "money"]), "3. 次へ: からだ; the kinds are 毎日記録するもの's (バイト is not one of those)", { title: s.title, kinds: (await setting(p, "recRemind"))?.kinds });

  // ---- 4. からだ
  await p.fill("#obHeight", "50");
  await next(p);
  s = await st(p);
  ok(s.title === "からだ" && s.say === "身長は 100〜250 の範囲で入力してください" && (await setting(p, "body")) === null, "4. 身長 out of its range: said, still on the step, nothing kept", s.say);
  await p.fill("#obHeight", "170"); await p.fill("#obAge", "20"); await pick(p, "obSex", "m"); await pick(p, "obPal", "mid"); await p.fill("#obKg", "65.5");
  await next(p);
  s = await st(p);
  const body = await setting(p, "body"), w = ((await ls(p, "weights")) || [])[0];
  ok(s.title === "からだの目標" && body && body.height === 170 && body.age === 20 && body.sex === "m" && (await setting(p, "activity"))?.level === "mid", "4. 次へ: からだの目標; 身長・年齢・性別 and 活動レベル kept as からだ's settings", { title: s.title, body });
  ok(w && w.id === DAY && w.kg === 65.5 && w.bmr > 0, "4. いまの体重 is きょう's 体重 (with its 基礎代謝)", w);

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
  ok(none === "未設定" && wheels === 3 && by === "2027/12/20" && await seen(p, "#obByClear"), "5. 目標の期限: 未設定, its year, month and day on wheels; a year on: 2027/12/20 (期限なしにする there)", { none, wheels, by });
  await p.fill("#obKcal", "2200");
  await next(p);
  s = await st(p);
  ok(s.title === "勉強" && (await setting(p, "weight"))?.target === 62 && (await setting(p, "weightBy"))?.date === "2027-12-20" && (await setting(p, "kcalGoal"))?.target === 2200, "5. 次へ: 勉強; 目標体重, its 期限 and 摂取カロリーの目安 kept", { title: s.title, by: await setting(p, "weightBy") });

  // ---- 6. 勉強
  await p.fill("#obSubject", "英語"); await p.click("#obSubjectAdd");
  await p.fill("#obSubject", "数学"); await p.press("#obSubject", "Enter");
  await p.fill("#obSubject", "歴史"); await p.click("#obSubjectAdd");
  await p.click('#obSubjectList button[aria-label="「歴史」を消す"]');
  await p.fill("#obMat", "単語帳"); // (left in the field)
  const chips = await p.evaluate(() => [...document.querySelectorAll("#obSubjectList .ob-name")].map((x) => x.textContent.trim()));
  ok(J(chips) === J(["英語", "数学"]), "6. 科目: 英語 (追加), 数学 (the return key), 歴史 added and taken back with its ×", chips);
  await next(p);
  s = await st(p);
  const subs = (await ls(p, "subjects")) || [], mats = (await setting(p, "studyMats"))?.list || [];
  ok(s.title === "ルーティーン" && J(subs.map((x) => x.name)) === J(["英語", "数学"]) && subs[0].color && subs[1].color && subs[0].color !== subs[1].color && J(mats.map((m) => [m.name, m.unit])) === J([["単語帳", "ページ"]]), "6. 次へ: ルーティーン; the 科目 kept, each its own colour, and the 教材 still in the field (ページ)", { subs, mats });

  // ---- 7. ルーティーン
  await p.fill("#obRoutine", "ストレッチ"); await p.click("#obRoutineAdd");
  await p.fill("#obRoutine", "読書"); await p.click("#obRoutineAdd");
  await next(p);
  s = await st(p);
  ok(s.title === "家計簿" && J(await names(p, "routines")) === J(["ストレッチ", "読書"]), "7. 次へ: 家計簿; ルーティーン's 項目 kept", await names(p, "routines"));

  // ---- 8. 家計簿
  await p.fill("#obBudget", "0");
  await next(p);
  ok((await st(p)).say === "月の予算は 1 円以上で入力してください", "8. 月の予算 0: said", (await st(p)).say);
  await p.fill("#obBudget", "50000");
  await next(p);
  s = await st(p);
  ok(s.title === "バイト" && (await setting(p, "budget"))?.monthly === 50000, "8. 次へ: バイト; 月の予算 kept", await setting(p, "budget"));

  // ---- 9. バイト
  await p.fill("#obJobName", "例のバイト先"); await p.fill("#obJobWage", "1000"); await p.fill("#obJobFare", "500"); await p.selectOption("#obJobCut", "10"); await p.selectOption("#obJobPay", "25");
  await next(p);
  s = await st(p);
  const jobs = (await setting(p, "jobs"))?.items || [];
  ok(s.title === "天気の場所" && jobs.length === 1 && jobs[0].name === "例のバイト先" && jobs[0].wage === 1000 && jobs[0].fare === 500 && jobs[0].cutoff === 10 && jobs[0].payday === 25 && jobs[0].night === true && !!jobs[0].id, "9. 次へ: 天気の場所; the バイト先 kept (名前・時給・交通費・締め日・給料日)", jobs);

  // ---- 10. 天気の場所
  await p.fill("#obPlaceQ", "例の場所"); await p.click("#obPlaceGo"); await wait(p, 700);
  const found = await p.evaluate(() => [...document.querySelectorAll("#obPlaceFound li")].map((x) => x.textContent.trim()));
  ok(found.length === 2 && found[0].startsWith("例の場所A") && found[1].startsWith("例の場所B") && p.geo.length === 1, "10. a place looked for by its name: what was found, listed", found);
  await p.click("#obPlaceFound li:first-child button"); await wait(p, 500);
  const place = await ls(p, "wxPlace");
  ok((await p.locator("#obPlaceNow").innerText()).trim() === "いまの場所：例の場所A" && place && place.name === "例の場所A" && place.lat === 35.6 && place.lon === 139.7 && !(await seen(p, "#obPlaceFound")), "10. one pressed: いまの場所：例の場所A, 天気's place on this device", place);

  // ---- 11. お知らせ
  await next(p);
  s = await st(p);
  ok(s.title === "お知らせ" && !(await p.isChecked("#obRemindOn")) && await p.isDisabled("#obRemindAt") && (await p.inputValue("#obRemindAt")) === "21:00", "11. 次へ: お知らせ (毎日の記録のお知らせ off, its 時刻 21:00 not to be set yet)", s);
  await p.check("#obRemindOn", { force: true });
  await p.fill("#obRemindAt", "20:30");
  await next(p, 2500);
  s = await st(p);
  let r = await setting(p, "recRemind");
  ok(s.title === "お知らせ" && s.say === "通知をオンにできませんでした。インターネットにつながっているか確かめて、もう一度ためしてください。" && (await p.evaluate(() => window.__asked)) === 1 && !s.toast, "11. on, 次へ: the phone asked in the press; this device not let get them (no notification server): said at its foot, still on the step", s);
  ok(r.on === true && J(r.times) === J(["20:30"]) && J(r.kinds) === J(["weight", "study", "routine", "money"]), "11. the switch and its 時刻 kept (the kinds as picked)", r);
  await next(p, 2500);
  s = await st(p);
  ok(s.title === "準備ができました" && s.next === "使い方を見る" && s.alt === "あとで見る" && !s.say && !s.toast, "11. 次へ once more: 準備ができました (使い方を見る, あとで見る)", s);
  ok(J(await flag(p)) === J({ step: "done", kinds: MINE }) && s.dots === 12 && s.at === 12, "11. twelve steps in all, this the last; where it is, kept", { flag: await flag(p), dots: s.dots, at: s.at });

  // ---- 12. 戻る
  await p.click("#obBack"); await wait(p);
  const t1 = (await st(p)).title, on1 = await p.isChecked("#obRemindOn"), at1 = await p.inputValue("#obRemindAt");
  await p.click("#obBack"); await wait(p);
  const t2 = (await st(p)).title, now2 = (await p.locator("#obPlaceNow").innerText()).trim();
  await p.click("#obBack"); await wait(p);
  const t3 = (await st(p)).title, job3 = [await p.inputValue("#obJobName"), await p.inputValue("#obJobWage"), await p.inputValue("#obJobFare"), await p.inputValue("#obJobCut"), await p.inputValue("#obJobPay")];
  ok(t1 === "お知らせ" && on1 && at1 === "20:30" && t2 === "天気の場所" && now2 === "いまの場所：例の場所A" && t3 === "バイト" && J(job3) === J(["例のバイト先", "1000", "500", "10", "25"]), "12. 戻る, three times: お知らせ (on, 20:30), 天気の場所 (its place), バイト (as typed)", { t1, on1, at1, t2, now2, t3, job3 });
  await next(p); await next(p); await next(p, 2500);
  s = await st(p);
  ok(s.title === "準備ができました" && ((await setting(p, "jobs"))?.items || []).length === 1 && (await p.evaluate(() => window.__asked)) === 1, "12. 次へ back to the end: nothing kept twice, the phone not asked again", s);

  // ---- 13. 使い方
  await next(p, 700);
  s = await st(p);
  const f = await flag(p);
  ok(!s.open && s.tour && f && typeof f.done === "number" && !f.step, "13. 使い方を見る: the setup shut, the tour open; the setup marked as seen", f);
  for (const [i, [name, tab, sel]] of STOPS.entries()) {
    await wait(p, 700);
    const t = await tip(p), l = await lit(p, sel), last = i === STOPS.length - 1;
    ok(t.title === name && t.count === `${i + 1} / 7` && t.tab === tab && t.text.length > 0 && t.back === (i > 0) && t.skip === !last && t.next === (last ? "おわる" : "次へ"), `13. stop ${i + 1}: ${name}, on its page (${tab}), ${last ? "おわる and no スキップ" : i ? "戻る, 次へ, スキップ" : "次へ, スキップ; no 戻る"}`, t);
    ok(l.okay, `13. stop ${i + 1}: its place lit (the rest dimmed), its words clear of it`, l);
    if (i === 2) { // (back one, and on again)
      await p.click("#obTourBack"); await wait(p, 600);
      const bk = await tip(p);
      ok(bk.title === "メニュー" && bk.tab === "home" && bk.count === "2 / 7", "13. 戻る: the stop before, its page again", bk);
      await p.click("#obTourNext"); await wait(p, 600);
    }
    await p.click("#obTourNext");
  }
  await wait(p, 700);
  s = await st(p);
  ok(!s.tour && !s.open && s.tab === "home" && (await p.evaluate(() => Math.round(scrollY))) === 0 && await seen(p, "#homeTiles"), "13. おわる: the tour gone, つみあげる at its top", s);

  // ---- 14. not by itself again; again from 記録's 設定
  await again(p);
  s = await st(p);
  ok(!s.open && !s.tour && typeof (await flag(p))?.done === "number", "14. the app opened again: no setup by itself");
  await again(p, "tsumi");
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator("#obOpen").scrollIntoViewIfNeeded(); await wait(p, 300);
  const before = (await ls(p, "settings")) || []; // (つみかさね's page seen by now: its own mark is not the setup's)
  const row = await p.evaluate(() => { const b = document.getElementById("obOpen"), head = b.closest("ul").previousElementSibling; return { text: b.textContent.trim(), head: head.textContent.trim(), shown: b.getClientRects().length > 0 }; });
  ok(row.shown && row.text === "はじめての設定と使い方" && row.head === "はじめに", "14. バックアップと記録の設定: はじめに, はじめての設定と使い方", row);
  await p.click("#obOpen"); await wait(p, 600);
  s = await st(p);
  ok(s.open && s.title === "つみかさねへようこそ" && !(await p.evaluate(() => document.getElementById("daySheet").open)), "14. pressed: the setup again, from its start (the sheet gone)", s);
  await next(p);
  ok((await st(p)).next === "次へ" && (await p.locator("#obWho").innerText()).trim() === "taro@example.com でログインしています。", "14. アカウント: who is signed in", await st(p));
  await next(p);
  const again2 = await p.evaluate(() => [...document.querySelectorAll('#obMain .ob-kind[aria-pressed="true"]')].map((x) => x.id.slice(7)));
  ok(J(again2) === J(MINE), "14. 記録するもの: the kinds in use picked", again2);
  await next(p);
  const filled = await p.evaluate(() => { const v = (id) => document.getElementById(id).value, c = (n) => document.querySelector(`#obDlg input[name="${n}"]:checked`)?.value || ""; return [v("obHeight"), v("obAge"), c("obSex"), c("obPal"), v("obKg")]; });
  ok(J(filled) === J(["170", "20", "m", "mid", "65.5"]), "14. からだ: what is set, filled in", filled);
  await p.click("#obShut"); await wait(p, 500);
  s = await st(p);
  const after = (await ls(p, "settings")) || [], changed = [...new Set([...before, ...after].map((x) => x.id))].filter((id) => J(before.find((x) => x.id === id)) !== J(after.find((x) => x.id === id)));
  ok(!s.open && !s.tour && !s.toast && changed.length === 0 && typeof (await flag(p))?.done === "number", "14. とじる: gone without a word, every setting as it was", { s, changed: changed.map((id) => [id, before.find((x) => x.id === id), after.find((x) => x.id === id)]) });
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator("#obOpen").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.click("#obOpen"); await wait(p, 600);
  await p.click("#obAlt"); await wait(p, 800);
  let t = await tip(p);
  ok(t.open && t.title === "つみあげる" && t.tab === "home" && !(await st(p)).open, "14. 使い方だけ見る: straight to the tour", t);
  await p.click("#obTourEnd"); await wait(p, 600);
  s = await st(p);
  ok(!s.tour && s.tab === "home", "14. スキップ: the tour gone, つみあげる", s);

  ok(p.errs.length === 0, "no errors", p.errs);
  ok(p.real.length === 0, "the real notification server never asked", p.real);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
