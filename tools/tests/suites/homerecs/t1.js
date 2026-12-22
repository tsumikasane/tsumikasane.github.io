// きょうの記録 as a checklist of 毎日記録するもの (the user's call, 2026-11-23: as からだ's はじめにやること has them,
// an empty circle till it is in, then a check). Those picked in つみかさね's settings, in their order; with none picked,
// as before (the kinds kept in the last 14 days, as chips). The tile on つみかさね's page since 2026-11-26 (the user's call:
// from きょう's)
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const day = "2026-11-23", T = Date.parse(`${day}T08:00:00+09:00`);
const ALL = ["journal", "weight", "meal", "workout", "study", "routine", "money"];
// (the tile where it is: つみかさね's page, since 2026-11-26)
const toTs = async (p) => { if (await p.evaluate(() => document.documentElement.dataset.tab !== "tsumi")) { await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(500); } };
// つみかさね's settings by its gear, down to 毎日記録するもの
const gear = async (p) => { await p.evaluate(() => document.getElementById("tsumiSettings").scrollIntoView({ block: "center" })); await p.click("#tsumiSettings"); await p.waitForTimeout(700); await p.evaluate(() => document.getElementById("recRemindKindsHead").scrollIntoView()); await p.waitForTimeout(300); };
const rows = async (p) => (await toTs(p), p.evaluate(() => [...document.querySelectorAll('[data-tile="h3recs"] .h3-checks li')].map((li) => ({
  k: li.dataset.k, ok: li.classList.contains("ok"), name: li.querySelector(".h3-check-w")?.firstChild?.textContent,
  note: li.querySelector(".h3-check-note")?.textContent || null, go: !!li.querySelector(".h3-check-go"), mark: !!li.querySelector(".h3-check-mark svg") }))));
const big = async (p) => (await toTs(p), p.evaluate(() => document.querySelector('[data-tile="h3recs"] .big')?.textContent.replace(/\s+/g, "") ?? null));
const put = (p, k, v) => p.evaluate(({ P, k, v }) => localStorage.setItem(P + k, JSON.stringify(v)), { P, k, v });
const reload = async (p) => { await p.reload(); await p.waitForTimeout(800); };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${day}T13:00:00+09:00`), { deviceScaleFactor: 1 });
  const R = (id, name) => ({ id, name, createdAt: T - 30 * 864e5 });
  await seed(p, {
    settings: [{ id: "recRemind", on: true, kinds: ALL, times: ["21:00"], updatedAt: 1 }],
    weights: [{ id: day, date: day, kg: 89.2, createdAt: T }], meals: [{ id: "m1", date: day, slot: "朝食", text: "パン", kcal: 300, createdAt: T }],
    routines: [R("r1", "ストレッチ"), R("r2", "読書")], routineDays: [{ id: day, date: day, done: ["r1"], at: { r1: T }, updatedAt: T }],
  }, "home");
  await p.waitForTimeout(400);
  let r = await rows(p);
  ok(r.map((x) => x.name).join("・") === "日記・からだ・食事・運動・勉強・ルーティーン・家計簿", "毎日記録するもの, in their order", r.map((x) => x.name));
  ok(r.filter((x) => x.ok).map((x) => x.k).join() === "weight,meal" && r.filter((x) => x.ok).every((x) => x.note === "記録しました" && x.mark && !x.go), "in: からだ and 食事, checked, 記録しました", r);
  ok(r.filter((x) => !x.ok).every((x) => x.go && !x.mark && !x.note), "not yet: an empty circle and 記録する (ルーティーン: one of two not done)", r);
  ok((await big(p)) === "2/7" && await p.evaluate(() => document.querySelector('[data-tile="h3recs"] .h3-checks-bar')?.getAttribute("aria-label")) === "7 のうち 2 記録しました", "2 / 7 and the bar", await big(p));
  ok(!(await p.$('[data-tile="h3recs"] .h3-rec')), "not the chips of before");
  // 記録する: 勉強's sheet; 日記 opens its page
  await toTs(p); await p.click('.h3-check-go[data-k="study"]'); await p.waitForTimeout(700);
  ok((await p.evaluate(() => document.getElementById("sheetTitle")?.textContent)) === "勉強を記録", "勉強's 記録する: its sheet");
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  await toTs(p); await p.click('.h3-check-go[data-k="journal"]'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => location.hash) === "#journal", "日記's 記録する: 日記");
  // recorded elsewhere: checked; ルーティーン all done; 家計簿 said to be きょうは使っていない
  await put(p, "journal", [{ id: day, date: day, text: "きょうは晴れ", createdAt: T }]);
  await put(p, "study", [{ id: "s1", date: day, minutes: 30, createdAt: T }]);
  await put(p, "workouts", [{ id: "w1", date: day, type: "ラン", minutes: 20, createdAt: T }]);
  await put(p, "routineDays", [{ id: day, date: day, done: ["r1", "r2"], at: { r1: T, r2: T }, updatedAt: T }]);
  await p.evaluate(({ P, day }) => { const s = JSON.parse(localStorage.getItem(P + "settings")); s.push({ id: "moZero", days: [day], updatedAt: 1 }); localStorage.setItem(P + "settings", JSON.stringify(s)); }, { P, day });
  await p.goto(URL0 + "#home"); await reload(p);
  r = await rows(p);
  ok(r.every((x) => x.ok) && r.find((x) => x.k === "routine").note === "完了" && r.find((x) => x.k === "money").note === "使っていない日" && (await big(p)) === "7/7", "all in: 完了 (ぜんぶできました before 2026-12-19), 使っていない日, 7 / 7", r);
  ok((await p.evaluate(() => document.querySelector('[data-tile="h3recs"] .sub')?.textContent)) === "きょうの記録はぜんぶ済みました", "all in: said");
  // no ルーティーン asked of today: 「完了」 (「きょうはありません」 before, the user's call, 2026-12-10)
  await put(p, "routines", []); await put(p, "routineDays", []);
  await reload(p);
  r = await rows(p);
  ok((({ ok, note, go, mark }) => ok && note === "完了" && !go && mark)(r.find((x) => x.k === "routine") || {}), "no ルーティーン today: checked, 「完了」, no button", r.find((x) => x.k === "routine"));
  ok(!p.errs.length, "no page errors (1)", p.errs);

  // 毎日記録するものを変える, under the checklist, moved to the settings (the user's call, 2026-12-23): not on the tile; the
  // gear, 毎日記録するもの there; one off, gone from the tile
  await toTs(p);
  ok(await p.evaluate(() => !document.querySelector('[data-tile="h3recs"] .h3-recs-set') && !document.querySelector('[data-tile="h3recs"]').innerText.includes("毎日記録するもの")), "毎日記録するものを変える: not on the tile");
  await gear(p);
  ok(await p.evaluate(() => { const h = document.getElementById("recRemindKindsHead"), r = h?.getBoundingClientRect(), s = document.getElementById("daySheet"), l = document.getElementById("recRemindKinds")?.getBoundingClientRect(); return !!h && r.top > 0 && (r.top < 320 || (s.scrollTop + s.clientHeight >= s.scrollHeight - 1 && l.bottom <= innerHeight)); }), "the gear: the settings, 毎日記録するもの with its list");
  await p.click("label[for=recKind_money]"); await p.waitForTimeout(300);
  await p.click("#sheetDone"); await p.waitForTimeout(600);
  r = await rows(p);
  ok(r.length === 6 && !r.some((x) => x.k === "money"), "家計簿 off there: 6 here", r.map((x) => x.k));

  // none picked: as before (the kinds kept lately, as chips) and 毎日記録するものを選ぶ
  await seed(p, { settings: [{ id: "recRemind", on: false, kinds: [], times: ["21:00"], updatedAt: 1 }], weights: [{ id: day, date: day, kg: 89.2, createdAt: T }], study: [{ id: "s0", date: "2026-11-20", minutes: 30, createdAt: T }] }, "home");
  ok(!(await p.$('[data-tile="h3recs"] .h3-checks')) && JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('[data-tile="h3recs"] .h3-rec')].map((x) => x.dataset.k + (x.classList.contains("done") ? "+" : "")))) === '["weight+","study"]'
    && (await p.evaluate(() => document.querySelector('[data-tile="h3recs"] .h3-recs-set')?.textContent)) === "毎日記録するものを選ぶ", "none picked: as before, and 毎日記録するものを選ぶ");
  // not set yet, the 日記 お知らせ of before on: started from it (日記)
  await seed(p, { settings: [{ id: "jnRemind", on: true, at: "21:30", updatedAt: 1 }] }, "home");
  r = await rows(p);
  ok(r.length === 1 && r[0].k === "journal" && !r[0].ok, "not set yet: from the お知らせ of before (日記)", r);
  ok(!p.errs.length, "no page errors (2)", p.errs);

  // ---- ToDo (the user's call, 2026-12-22, in the place of きょうやるToDo, 2026-11-23): in the list while a ToDo was finished
  // in the last 14 days, till the list is set again; 開く, to ToDo's page, till one is finished that day, then 「完了」,
  // whatever is still left of those picked as きょうやる; やめた doesn't count ----
  const small = () => p.evaluate(() => document.querySelector('li[data-k="todo"] .h3-check-w small')?.textContent ?? null);
  const TD = (m) => ["例のToDo1", "例のToDo2", "例のToDo3"].map((text, i) => ({ id: "t" + i, text, ...(i < 2 ? { today: day } : {}), createdAt: T - 5 * 864e5 + i, ...(m[i] || {}) }));
  const BEFORE = { done: true, doneAt: T - 3 * 864e5 }, NOW = { done: true, doneAt: T + 3600e3 };
  await seed(p, { settings: [{ id: "recRemind", on: true, kinds: ALL, times: ["21:00"], updatedAt: 1 }], todos: TD({ 2: BEFORE }) }, "home");
  r = await rows(p);
  const td = r.find((x) => x.k === "todo");
  ok(r.length === 8 && r[7].k === "todo" && td.name === "ToDo" && !td.ok && td.go && !r.some((x) => x.name === "きょうやるToDo"), "set before it came, a ToDo finished lately: ToDo at the end, not yet (none finished today)", r.map((x) => x.name));
  ok((await small()) === null && (await p.evaluate(() => { const x = document.querySelector('.h3-check-go[data-k="todo"]'); return x && [x.textContent, x.getAttribute("aria-label")].join(); })) === "開く,ToDoを開く", "開く, no count under it", await small());
  await toTs(p); await p.click('.h3-check-go[data-k="todo"]'); await p.waitForTimeout(900);
  ok(await p.evaluate(() => location.hash === "#todo" && !document.querySelector("dialog[open]") && !document.getElementById("sec-todo")?.classList.contains("td-focus")), "開く: ToDo's page, no sheet, all of them shown");
  await put(p, "todos", TD({ 0: { done: true, cancelled: true, doneAt: T + 3600e3 }, 2: BEFORE }));
  await p.goto(URL0 + "#home"); await reload(p);
  ok((await rows(p)).find((x) => x.k === "todo")?.ok === false, "one やめた today: not counted");
  await put(p, "todos", TD({ 2: NOW }));
  await reload(p);
  ok((({ ok, note, go, mark }) => ok && note === "完了" && !go && mark)((await rows(p)).find((x) => x.k === "todo") || {}), "one finished today, not one of those picked: checked, 完了", (await rows(p)).find((x) => x.k === "todo"));
  // turned off: kept so
  await toTs(p); await gear(p);
  await p.evaluate(() => document.getElementById("recKind_todo").scrollIntoView({ block: "center" })); await p.waitForTimeout(300);
  ok((await p.evaluate(() => document.querySelector("label[for=recKind_todo]").textContent)) === "ToDo" && !(await p.$("#recKind_goal")), "the settings: ToDo in the list, no 目標");
  await p.click("label[for=recKind_todo]"); await p.waitForTimeout(300);
  await p.click("#sheetDone"); await p.waitForTimeout(600);
  await reload(p);
  ok(!(await rows(p)).some((x) => x.k === "todo"), "turned off there: gone, and stays gone");
  // not in use (none finished in the last 14 days, one picked as きょうやる today): not put in
  await seed(p, { settings: [{ id: "recRemind", on: true, kinds: ["journal"], times: ["21:00"], updatedAt: 1 }], todos: [{ id: "x", text: "例のToDo1", today: day, createdAt: T }, { id: "y", text: "例のToDo2", createdAt: T - 60 * 864e5, done: true, doneAt: Date.parse("2026-10-01T09:00:00+09:00") }] }, "home");
  ok(JSON.stringify((await rows(p)).map((x) => x.k)) === '["journal"]', "none finished lately: not put in");
  // きょうやるToDo's switch of before, on: ToDo on
  await seed(p, { settings: [{ id: "recRemind", on: true, kinds: ["journal", "todo", "goal"], times: ["21:00"], known: [...ALL, "todo", "goal", "sleep"], updatedAt: 1 }] }, "home");
  ok(JSON.stringify((await rows(p)).map((x) => x.k + ":" + x.name)) === '["journal:日記","todo:ToDo"]', "きょうやるToDo and 目標 on before: ToDo on, 目標 gone", (await rows(p)).map((x) => x.k));
  ok(!p.errs.length, "no page errors (3)", p.errs);

  // ---- 睡眠 (the user's call, 2026-11-23): in the list while in use lately; 記録する: からだ's day at the time still to put
  // in; 記録しました. 目標 (with it till 2026-12-22, the user's call): not in the list, a goal moved lately or not ----
  const G = (mandala) => [{ id: "g1", title: "英語", depth: 1, mandala, createdAt: T - 30 * 864e5 }];
  await seed(p, { settings: [{ id: "recRemind", on: true, kinds: ["journal"], times: ["21:00"], updatedAt: 1 }], goals: G([{ t: "単語", d: true, at: T - 864e5 }, { t: "音読", d: true, at: T + 3600e3 }]),
    bodyDays: [{ id: day, date: day, bed: "23:30", createdAt: T - 864e5 }] }, "home");
  r = await rows(p);
  ok(JSON.stringify(r.map((x) => x.k)) === '["journal","sleep"]' && !r[1].ok, "in use lately: 睡眠 put in, not yet; 目標 not", r.map((x) => x.k));
  ok((await p.evaluate(() => document.querySelector('li[data-k="sleep"] .h3-check-w small')?.textContent)) === "起きた時刻がまだです", "睡眠: 起きた時刻がまだです");
  await toTs(p); await p.click('.h3-check-go[data-k="sleep"]'); await p.waitForTimeout(900);
  ok(await p.evaluate(() => location.hash === "#diet" && document.activeElement?.id === "bd2Wake"), "睡眠's 記録する: からだ, at 起きた時刻");
  await put(p, "bodyDays", [{ id: day, date: day, bed: "23:30", wake: "07:00", createdAt: T - 864e5 }]);
  await p.goto(URL0 + "#home"); await reload(p);
  r = await rows(p);
  ok(r.find((x) => x.k === "sleep")?.note === "記録しました", "in: 記録しました", r);
  // not in use lately: not put in
  await seed(p, { settings: [{ id: "recRemind", on: true, kinds: ["journal"], times: ["21:00"], updatedAt: 1 }],
    bodyDays: [{ id: "2026-10-01", date: "2026-10-01", bed: "23:00", wake: "07:00", createdAt: T }] }, "home");
  ok(JSON.stringify((await rows(p)).map((x) => x.k)) === '["journal"]', "睡眠 not in use lately: not put in");
  ok(!p.errs.length, "no page errors (4)", p.errs);
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
