// 全体：記録をまとめて削除 (the user's call, 2026-12-07: 「データ一斉削除機能を追加してほしい。あくまで記録した内容だけを削除
// する機能で、つみかさねアプリ側の仕組みを削除するようなものにはしないで」). At the end of 記録's settings, 記録の削除 and
// 記録をまとめて削除 (in red); pressed, each kind with records, its count, ticked; what stays said; ○ 件を削除 and やめる.
// やめる: nothing goes. A kind unticked stays. Deleted: those records alone; the settings, the labels, the lists, the
// 科目, ルーティーン's items, the timetable and its classes stay. They are in 最近削除した項目 as one group, and まとめて戻す
// brings all of them back. A done ToDo's block stays in つみかさね, as when deleted alone. 固定費 deleted isn't put in again
// on opening anew. Nothing to delete: said so. 320 wide: no sideways scroll. No errors; the real notification server never
// asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-07", Y1 = "2026-12-06", Y2 = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  todos: [
    { id: "t1", text: "部屋の片づけ", done: true, doneAt: T(Y1, "20:00"), createdAt: T(Y1, "09:00") },
    { id: "t2", text: "レポートを出す", due: "2026-12-10", labelId: "tl1", createdAt: T(Y1, "10:00") },
  ],
  journal: [{ id: Y1, date: Y1, text: "きのうの日記", createdAt: T(Y1, "21:00") }],
  meals: [{ id: "m1", date: DAY, slot: "昼食", text: "カレー", kcal: 700, createdAt: T(DAY, "12:15") }],
  workouts: [{ id: "w1", date: Y1, type: "ランニング", km: 5, minutes: 30, createdAt: T(Y1, "08:30") }],
  weights: [{ id: Y1, date: Y1, kg: 62.2, createdAt: T(Y1, "07:30") }],
  expenses: [{ id: "x1", date: DAY, kind: "out", category: "食費", amount: 900, memo: "ランチ", createdAt: T(DAY, "12:20") }],
  goals: [{ id: "g1", title: "TOEIC 800点", criterion: "TOEIC 800点", deadline: "2027-01-31", depth: 2, done: false, createdAt: T("2026-10-01", "09:00"),
    mandala: [{ t: "単語", c: [{ t: "単語帳1周", d: true, at: T(Y1, "20:00") }, null, null, null, null, null, null, null] }, null, null, null, null, null, null, null] }],
  events: [
    { id: "e1", title: "歯医者", date: "2026-12-09", time: "10:00", endTime: "11:00", labelId: "l1", createdAt: T(Y1, "11:00") },
    { id: "tt1", title: "英語", date: "2026-10-06", time: "09:00", endTime: "10:30", repeat: "weekly", repeatUntil: "2027-01-31", cls: "c1", createdAt: T("2026-10-01", "09:00") },
  ],
  study: [{ id: "s1", date: Y1, subjectId: "sub1", minutes: 60, createdAt: T(Y1, "19:00") }],
  routineDays: [{ id: Y1, date: Y1, done: ["r1"], createdAt: T(Y1, "07:00") }],
  shifts: [{ id: "sh1", date: Y2, start: "10:00", end: "15:00", rest: 0, jobId: "j1", createdAt: T(Y2, "09:00") }],
  bodyDays: [{ id: Y1, date: Y1, water: 1500, createdAt: T(Y1, "22:00") }],
  labels: [{ id: "l1", name: "病院", color: "red", createdAt: 1 }],
  todoLabels: [{ id: "tl1", name: "大学", color: "blue", createdAt: 1 }],
  todoLists: [{ id: "L1", name: "買い物", createdAt: 1 }],
  subjects: [{ id: "sub1", name: "英語", createdAt: 1 }],
  routines: [{ id: "r1", name: "ストレッチ", createdAt: T("2026-10-01", "09:00") }],
  settings: [
    { id: "timetable", items: [{ id: "c1", wd: 2, p: 1, name: "英語" }], from: "2026-10-01", to: "2027-01-31", updatedAt: T("2026-10-01", "09:00") },
    { id: "fixed", items: [{ id: "f1", name: "家賃", kind: "out", category: "住居費", amount: 50000, day: 1, method: "", since: "2026-11-01" }], updatedAt: T("2026-11-01", "09:00") },
    { id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 10 }], updatedAt: 1 },
    { id: "sizeGoals", waist: 76, updatedAt: 1 },
  ],
};
// the kinds that go, in turn, as the card has them; the ones that stay
const GO = [["todos", "ToDo"], ["journal", "日記"], ["meals", "食事"], ["workouts", "運動"], ["weights", "からだ"], ["expenses", "家計簿"], ["goals", "目標"], ["events", "予定"],
  ["study", "勉強"], ["routineDays", "ルーティーンのチェック"], ["shifts", "バイト"], ["bodyDays", "水分・睡眠"]];
const STAY = ["labels", "todoLabels", "todoLists", "subjects", "routines"];
const SAYS = "設定と、ラベル・リスト・科目・ルーティーンの項目は残ります。削除した記録は「最近削除した項目」から戻せます。";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const ids = (xs) => xs.map((x) => x.id).sort();
// every store as it is kept: ids by store, the settings but つみかさね's own (its keeping, which a deleted ToDo adds to, and
// the last look at the stairs, tsumiSeen, written as they are looked at)
async function kept(p) {
  const out = {};
  for (const [k] of GO) out[k] = ids(await ls(p, k));
  for (const k of STAY) out[k] = await ls(p, k);
  out.settings = (await ls(p, "settings")).filter((x) => x.id !== "tsumi" && x.id !== "tsumiSeen").sort((a, b) => a.id.localeCompare(b.id));
  return out;
}
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ").trim()).join(" / "));
// the sheet's end: the group's head, its row (words, colour, as 最近削除した項目's すべて完全に削除), where it is, the card
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none" && n.offsetHeight > 0;
  const b = document.getElementById("wipeBtn"), list = b.closest("ul"), card = document.getElementById("wipeAsk");
  const heads = [...document.querySelectorAll("#backupGroup > h3.group-head")].map((h) => h.textContent.trim());
  return { head: list.previousElementSibling?.textContent.trim() ?? null, row: b.textContent.trim(), red: getComputedStyle(b).color === getComputedStyle(document.getElementById("trashPurgeAll")).color,
    heads, card: shown(card), expanded: b.getAttribute("aria-expanded"),
    kinds: [...document.querySelectorAll("#wipeKinds label")].map((l) => [l.querySelector("input").checked, l.textContent.trim()]),
    says: document.getElementById("wipeAskText").textContent.trim(), go: document.getElementById("wipeGo").textContent.trim(), goOff: document.getElementById("wipeGo").disabled,
    focus: document.activeElement?.id || "", side: document.documentElement.scrollWidth - innerWidth,
    within: (() => { const r = card.getBoundingClientRect(); return [...card.querySelectorAll("label, button")].every((x) => { const q = x.getBoundingClientRect(); return q.left >= r.left - 0.5 && q.right <= r.right + 0.5; }); })() };
});
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "records"); await wait(p, 900);
  return p;
}
async function gear(p) { await p.click("#recSettings"); await wait(p, 800); await p.locator("#wipeBtn").scrollIntoViewIfNeeded(); await wait(p, 200); }
async function ask(p) { await p.click("#wipeBtn"); await wait(p, 300); await p.locator("#wipeAsk").scrollIntoViewIfNeeded(); await wait(p, 200); }
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  const before = await kept(p);
  // what each kind has as the app opens (固定費 put in for 11/1 and 12/1; the class's plan not counted)
  const counts = GO.map(([k]) => before[k].length - (k === "events" ? 1 : 0));
  const total = counts.reduce((a, n) => a + n, 0);
  ok(J(before.expenses) === J(["fx-f1-2026-11", "fx-f1-2026-12", "x1"]) && J(before.events) === J(["e1", "tt1"]) && counts.every((n) => n >= 1), "0. opened: each kind has records (固定費 put in for 11/1 and 12/1)", { expenses: before.expenses, events: before.events, counts });

  // 1. 記録's settings: at the end, 記録の削除 and 記録をまとめて削除 in red; nothing asked yet
  await gear(p);
  let s = await look(p);
  ok(s.head === "記録の削除" && s.row === "記録をまとめて削除" && s.red && s.heads.at(-1) === "記録の削除" && s.heads.at(-2) === "日記を1冊に", "1. the sheet's last group: 記録の削除, 記録をまとめて削除 in red (under 日記を1冊に)", { head: s.head, row: s.row, red: s.red, heads: s.heads.slice(-2) });
  ok(!s.card && s.expanded === "false", "1. nothing asked yet", { card: s.card, expanded: s.expanded });

  // 2. pressed: each kind, its count, ticked, in turn; what stays; ○ 件を削除 and やめる (やめる in focus)
  await ask(p);
  s = await look(p);
  const want = GO.map(([, w], i) => [true, `${w} ${counts[i]} 件`]);
  ok(s.card && s.expanded === "true" && J(s.kinds) === J(want), "2. asked: each kind with its count, all ticked", s.kinds);
  ok(s.says === SAYS && s.go === `${total} 件を削除` && !s.goOff && s.focus === "wipeCancel", "2. what stays said; ○ 件を削除; やめる in focus", { says: s.says, go: s.go, focus: s.focus });
  ok(s.side <= 0 && s.within, "2. no sideways scroll; all in the card", { side: s.side, within: s.within });

  // 3. やめる: the card goes, nothing deleted
  await p.click("#wipeCancel"); await wait(p, 300);
  s = await look(p);
  ok(!s.card && s.expanded === "false" && J(await kept(p)) === J(before) && (await ls(p, "deleted")).length === 0, "3. やめる: nothing deleted", { card: s.card });

  // 4. 目標 unticked: the count less its one; deleted: those records gone, 目標 kept, the class's plan and all the rest kept
  await ask(p);
  await p.locator("#wipeKinds label").filter({ hasText: "目標" }).locator("input").uncheck(); await wait(p, 200);
  s = await look(p);
  const goalN = counts[GO.findIndex(([k]) => k === "goals")], n4 = total - goalN;
  ok(s.go === `${n4} 件を削除` && s.kinds.find(([, w]) => w.startsWith("目標"))?.[0] === false, "4. 目標 unticked: ○ 件 less its one", s.go);
  await p.click("#wipeGo"); await wait(p, 900);
  const flashed = await toast(p), now = await kept(p);
  ok(flashed.includes(`記録 ${n4} 件を削除しました`), "4. said: 記録 ○ 件を削除しました", flashed);
  ok(GO.every(([k]) => k === "goals" ? J(now[k]) === J(before[k]) : k === "events" ? J(now[k]) === J(["tt1"]) : now[k].length === 0), "4. those records gone; 目標 kept; the class's plan (時間割) kept", GO.map(([k]) => [k, now[k].length]));
  ok(STAY.every((k) => J(now[k]) === J(before[k])) && J(now.settings) === J(before.settings), "4. the settings, labels, lists, 科目 and ルーティーン's items as they were", STAY.filter((k) => J(now[k]) !== J(before[k])));
  s = await look(p);
  ok(!s.card && s.focus === "wipeBtn", "4. the card gone, the row in focus", { card: s.card, focus: s.focus });
  // in 最近削除した項目 with what they held, at one moment; a done ToDo's block kept in つみかさね
  const del = (await ls(p, "deleted")).filter((t) => t.data), tsumi = (await ls(p, "settings")).find((x) => x.id === "tsumi");
  ok(del.length === n4 && new Set(del.map((t) => t.at)).size === 1 && !del.some((t) => t.store === "goals" || t.rid === "tt1"), "4. all of them in 最近削除した項目, at one moment", { n: del.length, at: new Set(del.map((t) => t.at)).size });
  ok((tsumi?.kept || []).some((x) => x.id === "t1" && x.text === "部屋の片づけ"), "4. the done ToDo's block kept in つみかさね (as when deleted alone)", tsumi?.kept);

  // 5. 最近削除した項目: one group of them; まとめて戻す: all back as they were
  await p.click("#sheetDone"); await wait(p, 700);
  await p.click("#trashBtn"); await wait(p, 800);
  const group = await p.evaluate(() => [...document.querySelectorAll("#trashList li.trash-group")].map((li) => li.querySelector(".text").textContent.trim() + " / " + li.querySelector(".sub").textContent.trim()));
  const kindsWords = GO.filter(([k]) => k !== "goals").map(([, w]) => w).join("・");
  ok(group.length === 1 && group[0] === `${kindsWords} ${n4} 件 / きょうまとめて削除`, "5. 最近削除した項目: one group of them", group);
  await p.locator("#trashList li.trash-group button").click(); await wait(p, 900);
  const back = await kept(p);
  ok(J(back) === J(before) && !(await ls(p, "deleted")).some((t) => t.data), "5. まとめて戻す: all back as they were", GO.filter(([k]) => J(back[k]) !== J(before[k])).map(([k]) => k));
  await p.click("#backBtn"); await wait(p, 700);

  // 6. all of them deleted (目標 too); opened anew: 固定費 not put in again, the timetable and its class there
  await gear(p); await ask(p);
  s = await look(p);
  ok(s.go === `${total} 件を削除` && s.kinds.every(([on]) => on), "6. asked anew: all ticked again", s.kinds);
  await p.click("#wipeGo"); await wait(p, 900);
  await p.reload(); await wait(p, 1500);
  const gone = await kept(p);
  ok(GO.every(([k]) => (k === "events" ? J(gone[k]) === J(["tt1"]) : gone[k].length === 0)), "6. opened anew: none back (固定費 not put in again)", GO.map(([k]) => [k, gone[k].length]));
  ok(STAY.every((k) => J(gone[k]) === J(before[k])) && J(gone.settings) === J(before.settings), "6. the settings (時間割, 固定費, バイト…), labels, lists, 科目 and items as they were", { stay: STAY.filter((k) => J(gone[k]) !== J(before[k])), settings: [...gone.settings.filter((x) => J(x) !== J(before.settings.find((y) => y.id === x.id))), ...before.settings.filter((x) => !gone.settings.some((y) => y.id === x.id)).map((x) => "gone:" + x.id)] });

  // 7. nothing left to delete (the class's plan not counted): said so, nothing asked
  await gear(p);
  await p.click("#wipeBtn"); await wait(p, 400);
  s = await look(p);
  ok(!s.card && (await toast(p)).includes("削除する記録はありません。"), "7. nothing to delete: 「削除する記録はありません。」", { card: s.card, toast: await toast(p) });

  // 8. 320 wide: the card in it; no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await gear(q); await ask(q);
  s = await look(q);
  ok(s.card && s.kinds.length === GO.length && s.side <= 0 && s.within, "8. 320 wide: all in the card, no sideways scroll", { kinds: s.kinds.length, side: s.side, within: s.within });

  // 9. no errors; the real notification server never asked
  ok(!p.errs.length && !q.errs.length && !p.real.length && !q.real.length, "9. no page errors, the real notification server never asked", { errs: [...p.errs, ...q.errs], real: [...p.real, ...q.real] });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
