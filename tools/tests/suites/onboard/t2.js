// 全体：はじめての設定と使い方 (the user's call, 2026-12-20), when it comes and how it is left. A browser driven by a
// program gets no setup by itself without asking (window.__onboard: the other suites are as they were), though the row
// in 記録's 設定 still opens it. Asked for: a device with records gets none, and is marked as having seen it without a
// word. Left half-way (the app shut on 月の予算): the next launch carries on at that step with the kinds picked, what was
// typed and not yet left not kept. とじる, or the Esc key: gone, said once where it can be had again, not opened by
// itself after. Every step passed with nothing typed (2026-12-20: sixteen of them with every kind picked): nothing kept
// but the kinds picked (no バイト先, 固定費, 目標, ラベル made, no 体重, no 科目, the tiles as they were), and とじる at its end
// ends it without the tour. お知らせ: the phone saying no is said once (its own words), the press after
// goes on, and the step is no longer one to go back to. すべてのデータを削除: the setup comes as on a first launch, saying
// what was done; signed in to 同期 (本番: the account stays signed in, shown on アカウント; テスト版: signed out, its
// form). 同期's この端末の記録を消す: no setup. On a computer's width: a card in the middle, not the whole screen. No
// errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, DAY, J, wait, device, open, again, ls, flag, setting, signedIn, st, next, seen, rect, T } = require("./kit");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + J(x) : "")); if (!c) fails++; };
const TODO = [{ id: "t1", text: "例のToDoA", createdAt: T("2026-12-19", "09:00") }];
const OWN = ["todoLabelSplit", "todoListSplit"]; // (the settings the app makes for itself as it starts)
const AGAIN = "はじめての設定と使い方は、つみかさねの「バックアップと記録の設定」からもう一度できます。";
const ids = async (p, k) => ((await ls(p, k)) || []).map((x) => x.id);
const doc = (s, x, n) => ({ s, i: x.id, j: J(x), t: x.updatedAt || x.createdAt, from: "devX", st: 1e12 + n * 10000 });
async function wipe(p) {
  await again(p, "tsumi");
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator("#wipeBtn").scrollIntoViewIfNeeded(); await wait(p, 200);
  await p.click("#wipeBtn"); await wait(p, 300);
  await p.locator("#wipeGo").scrollIntoViewIfNeeded(); await wait(p, 200);
  await Promise.all([p.waitForEvent("load", { timeout: 20000 }), p.click("#wipeGo")]); await wait(p, 1500);
}

(async () => {
  const b = await chromium.launch();
  const all = [];
  const dev = async (o) => { const p = await device(b, o); all.push(p); return p; };

  // ---- 1. not asked for: none by itself
  let p = await dev({ onboard: false });
  await open(p, {});
  let s = await st(p);
  ok(!s.open && !s.tour && (await flag(p)) === null && await seen(p, "#homeTiles"), "1. a browser driven by a program, not asking: no setup by itself, nothing kept about it, つみあげる as ever", s);
  await again(p, "tsumi");
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator("#obOpen").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.click("#obOpen"); await wait(p, 600);
  s = await st(p);
  ok(s.open && s.title === "つみかさねへようこそ", "1. its row in 記録's 設定 still opens it", s);
  await p.click("#obShut"); await wait(p);

  // ---- 2. a device in use
  p = await dev();
  await open(p, { todos: TODO });
  s = await st(p);
  ok(!s.open && !s.tour && !s.toast && typeof (await flag(p))?.done === "number" && J(await ids(p, "todos")) === J(["t1"]), "2. asked for, a device with a record: no setup, marked as seen without a word", { s, flag: await flag(p) });

  // ---- 3. left half-way
  p = await dev();
  await open(p, {});
  await next(p); // (はじめる)
  await next(p); // (あとで)
  await p.click("#obKind_money");
  await next(p);
  s = await st(p);
  ok(s.title === "月の予算" && s.group === "家計簿" && J(await flag(p)) === J({ step: "money", kinds: ["money"] }), "3. はじめる, あとで, 家計簿 picked, 次へ: 月の予算 (under 家計簿); where it is, kept", { s, flag: await flag(p) });
  await p.fill("#obBudget", "30000"); // (typed, the step not left)
  await again(p);
  s = await st(p);
  ok(s.open && s.title === "月の予算" && s.back && (await p.inputValue("#obBudget")) === "" && (await setting(p, "budget")) === null, "3. the app opened again: the setup at 月の予算; what was typed and not left, not kept", s);
  await p.click("#obBack"); await wait(p);
  const pressed = await p.evaluate(() => [...document.querySelectorAll('#obMain .ob-kind[aria-pressed="true"]')].map((x) => x.id.slice(7)));
  ok((await st(p)).title === "記録するもの" && J(pressed) === J(["money"]), "3. 戻る: 記録するもの, 家計簿 still picked", pressed);
  await p.click("#obShut"); await wait(p, 500);
  s = await st(p);
  ok(!s.open && !s.tour && s.toast === AGAIN && typeof (await flag(p))?.done === "number", "3. とじる: gone, where it can be had again said once", s);
  await again(p);
  ok(!(await st(p)).open, "3. the app opened again: no setup by itself");

  // ---- 4. the Esc key
  p = await dev();
  await open(p, {});
  await p.keyboard.press("Escape"); await wait(p, 500);
  s = await st(p);
  ok(!s.open && s.toast === AGAIN && typeof (await flag(p))?.done === "number", "4. the Esc key: as とじる", s);

  // ---- 5. every step passed with nothing typed
  p = await dev();
  await open(p, {});
  await next(p); await next(p);
  for (const k of ["journal", "weight", "meal", "workout", "study", "routine", "money", "job"]) await p.click("#obKind_" + k);
  const seenSteps = [];
  for (let i = 0; i < 20; i++) { await next(p); const x = await st(p); seenSteps.push(x.title); if (x.title === "準備ができました" || x.say) break; }
  ok(J(seenSteps) === J(["からだ", "からだの目標", "運動の目標", "日記のテンプレート", "科目・教材・試験", "毎日の項目", "月の予算", "固定費と貯金", "バイト先", "カレンダー", "ToDo", "目標", "タイル", "天気の場所", "お知らせ", "準備ができました"]), "5. every kind picked, 次へ with nothing typed: each step in turn to 準備ができました, none of them stopping it", seenSteps);
  const set = await ids(p, "settings"), rr = await setting(p, "recRemind");
  ok(J(set.filter((id) => !OWN.includes(id))) === J(["recRemind"]) && J(rr.kinds) === J(["journal", "weight", "meal", "workout", "study", "routine", "money"]) && rr.on === false, "5. nothing kept but the kinds picked (no からだ, 目標, 運動の目標, テンプレート, 予算, 固定費, バイト先, 週のはじまり, 1日の目標, タイル; お知らせ off)", { set, rr });
  ok(!(await ids(p, "weights")).length && !(await ids(p, "subjects")).length && !(await ids(p, "routines")).length && !(await ids(p, "goals")).length && !(await ids(p, "labels")).length && !(await ids(p, "todoLabels")).length && !(await ids(p, "todoLists")).length && !(await ids(p, "expenses")).length && (await ls(p, "wxPlace")) === null && (await p.evaluate(() => window.__asked)) === 0, "5. no 体重, 科目, 項目, 目標, ラベル, リスト nor 支出, no place; the phone not asked about notifications");
  s = await st(p);
  const unset = await p.evaluate(() => [...document.querySelectorAll("#obSum .ob-sum-v.muted")].map((x) => x.textContent.trim() === "未設定" && x.parentElement.querySelector(".ob-sum-t").textContent.trim()));
  ok(s.next === "次へ" && !s.alt && J(unset) === J(["アカウント", "からだ", "からだの目標", "日記のテンプレート", "科目・教材・試験", "毎日の項目", "月の予算", "固定費と貯金", "バイト先", "ToDo", "目標", "天気の場所", "お知らせ"]), "5. 準備ができました: 次へ only; the steps left empty said as 未設定 (運動の目標, カレンダー and タイル: as they are)", { s, unset });
  await p.click("#obShut"); await wait(p, 500);
  s = await st(p);
  ok(!s.open && !s.tour && s.toast === AGAIN && s.tab === "home", "5. とじる there: gone without the tour, where it can be had again said", s);

  // ---- 6. お知らせ, the phone saying no
  p = await dev({ grant: "denied" });
  await open(p, {});
  for (let i = 0; i < 8; i++) await next(p);
  s = await st(p);
  ok(s.title === "お知らせ" && s.dots === 10 && s.at === 9, "6. no kind picked: アカウント, 記録するもの, カレンダー, ToDo, 目標, タイル, 天気の場所, then お知らせ (ten steps in all)", s);
  await p.check("#obRemindOn", { force: true });
  await next(p, 1200);
  s = await st(p);
  ok(s.title === "お知らせ" && s.say === "通知が許可されていません。ブラウザの設定で、このサイトの通知を許可してください。" && !s.toast && (await p.evaluate(() => window.__asked)) === 1, "6. on, 次へ, the phone saying no: its own words at the foot, still on the step", s);
  await next(p, 800);
  s = await st(p);
  ok(s.title === "準備ができました" && s.dots === 9 && s.at === 9 && (await p.evaluate(() => window.__asked)) === 1, "6. 次へ once more: 準備ができました, 9 / 9 (the phone not asked again)", s);
  await p.click("#obBack"); await wait(p);
  ok((await st(p)).title === "天気の場所", "6. 戻る: 天気の場所 (お知らせ is no longer a step here)", await st(p));

  // ---- 7. すべてのデータを削除
  p = await dev();
  await open(p, { todos: TODO });
  ok(!(await st(p)).open && typeof (await flag(p))?.done === "number", "7. a device in use: no setup");
  await wipe(p);
  s = await st(p);
  ok(s.open && s.title === "つみかさねへようこそ" && s.say === "すべてのデータを削除しました。" && s.quiet && !s.toast && J(await flag(p)) === J({ step: "hello" }) && !(await ids(p, "todos")).length, "7. すべてのデータを削除: the setup as on a first launch, saying what was done", s);
  // signed in to 同期
  p = await dev();
  await p.goto(URL0);
  const TEST = await p.evaluate(() => document.title.includes("テスト版"));
  const body = { id: "body", height: 160, age: 30, sex: "f", updatedAt: T("2026-12-19", "10:00") };
  await open(p, { todos: TODO, settings: [body] }, { "__fake:server": { users: { u1: { email: "hanako@example.com", pw: "secret12", verified: true, docs: { "todos~t1": doc("todos", TODO[0], 1), "settings~body": doc("settings", body, 2) } } }, seq: 1e12 + 20000 }, "__fake:auth": "u1" });
  await wait(p, 1200);
  ok(!(await st(p)).open && (await ls(p, "sync"))?.uid === "u1", "7. signed in to 同期, a device in use: no setup", await ls(p, "sync"));
  await wipe(p); await wait(p, 800);
  s = await st(p);
  ok(s.open && s.title === "つみかさねへようこそ" && s.say === "すべてのデータを削除しました。" && !(await ids(p, "todos")).length, "7. すべてのデータを削除, signed in: the setup all the same", s);
  await next(p); await wait(p, 600);
  s = await st(p);
  if (TEST) ok(s.title === "アカウント" && (await signedIn(p)) === null && await seen(p, "#obEmail") && s.next === "あとで", "7. テスト版 (signed out by it): アカウント's form", s);
  else ok(s.title === "アカウント" && (await signedIn(p)) === "u1" && (await p.locator("#obWho").innerText()).trim() === "hanako@example.com でログインしています。" && s.next === "次へ" && !(await seen(p, "#obEmail")), "7. the account stays signed in: アカウント says who", s);

  // ---- 8. 同期's この端末の記録を消す
  p = await dev();
  await open(p, { todos: TODO }, { [P + "wipe"]: "1" });
  s = await st(p);
  ok(!s.open && !s.tour && s.toast === "この端末の記録を消しました。" && typeof (await flag(p))?.done === "number" && !(await ids(p, "todos")).length, "8. 同期's この端末の記録を消す: no setup (its own words stay)", s);

  // ---- 9. a computer's width
  p = await dev({ viewport: { width: 1180, height: 820 }, isMobile: false, hasTouch: false });
  await open(p, {});
  s = await st(p);
  const box = await rect(p, "#obDlg");
  ok(s.open && box && box.w <= 520 && box.w >= 400 && Math.abs(box.x - (1180 - box.w) / 2) <= 2 && box.h < 820 && box.y > 0, "9. a computer's width: a card in the middle, not the whole screen", box);

  ok(all.every((x) => x.errs.length === 0), "no errors", all.map((x) => x.errs));
  ok(all.every((x) => x.real.length === 0), "the real notification server never asked", all.map((x) => x.real));
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
