// ToDo (the user's calls, 2026-12-28, IMG_2158 to IMG_2170, tools/REMOVED.md): out of ToDoを編集, one request each —
// 完了基準; 時刻 with 時刻なしにする; 開始日; 数える; 進み具合; 金額 (費目 with it); 運動に記録; 返事待ち; きょうやる; 「追加した日 ○」;
// 経過メモ; サブタスクの「候補から選ぶ」; 「期限を ○ 回動かしました：…」. And in 経過メモ's place, a メモ with line breaks for each ToDo.
// 1–2 none of them in the sheet, 3 the other rows kept there; 4 saved: every value put in before kept as it was; 5 none on its
// row nor 6 in the new ToDo's form, 7 nor in 編集; 8 a row's menu: no 進み具合; 返事待ち and きょうやる kept there; 9 このToDoの歩み
// still says the 経過メモ and the 期限 moved; 10–12 メモ: a heading, some lines high, line breaks kept from the new form, in the
// sheet and in a done one's; 13 the return key in it a new line, not 保存; 14 done: nothing put in 家計簿 nor 運動; 15 a repeat's
// next turn: its メモ and time, none of the others; 16 dark, 320 wide: nothing out sideways. No page errors, no real push.
// Every ToDo and value is made up
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-28", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const MEMO = "1行目のメモ\n2行目のメモ\n\n4行目のメモ";
// what was put in with the fields that went
const OLD = { finish: "例の基準", time: "18:00", goalN: 8, cnt: 3, pct: 40, amount: 1200, cat: "雑費", move: "ランニング", wait: { since: "2026-12-26", who: "例の返事", days: 3 },
  log: [{ text: "例の経過", at: T("2026-12-27") }], dueLog: [{ at: T("2026-12-27", "10:00"), from: "2026-12-29", to: "2026-12-30" }], start: "2026-12-26" };
const DATA = () => ({
  todos: [
    { id: "a", text: "例のToDo1", due: "2026-12-30", createdAt: T("2026-12-25"), ...OLD },
    { id: "b", text: "例のToDo2", createdAt: T("2026-12-26") },
    { id: "c", text: "例のToDo3", due: DAY, amount: 500, cat: "雑費", move: "ランニング", mins: 30, createdAt: T("2026-12-26") },
    { id: "r", text: "例のToDo4", due: DAY, repeat: "weekly", time: "07:30", memo: MEMO, finish: "例の基準", amount: 300, cat: "雑費", move: "ランニング", pct: 20, start: "2026-12-27", createdAt: T("2026-12-20") },
    { id: "t", text: "例のToDo6", due: DAY, today: DAY, createdAt: T("2026-12-26") },
    { id: "z", text: "例の終えたToDo", done: true, doneAt: T(DAY, "08:00"), createdAt: T("2026-12-20") },
  ],
  settings: [{ id: "td8Ideas", sets: [{ id: "s1", title: "例の準備", words: ["例の"], steps: ["例の手順1"] }], updatedAt: 5 }],
});
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const todo = async (p, f) => (await ls(p, "todos")).find(typeof f === "string" ? (t) => t.id === f : f);
const IDS = ["reFin25", "reStart", "reGoal12", "reCnt12", "reProg", "reAmount", "reCat", "reMove23", "reWait", "reWaitWho", "reWaitDays", "reToday", "reMade", "reLog", "reLogText", "reLog16",
  "todoStart", "todoAmount", "todoCat", "td23Move", "td23MoveRow", "td8IdeasHead", "td8IdeasSet", "td11Field_start"];
const WORDS = ["完了基準", "時刻", "開始日", "数える", "進み具合", "金額", "費目", "運動に記録", "返事待ち", "きょうやる", "追加した日", "経過メモ", "書き足す", "候補から選ぶ", "候補を編集", "動かしました", "例の基準", "例の経過"];
// what of them a box shows: the fields, their words
const gone = (p, box) => p.evaluate(({ box, IDS, WORDS }) => {
  const e = document.querySelector(box), text = e ? e.innerText : "(no box)";
  return { box: !!e && e.getClientRects().length > 0, ids: IDS.filter((x) => document.getElementById(x)?.getClientRects().length), words: WORDS.filter((w) => text.includes(w)),
    ideas: e ? [...e.querySelectorAll('[class*="td8-idea"]')].length : 0, time: !!document.querySelector(`${box} input[type="time"]`)?.getClientRects().length };
}, { box, IDS, WORDS });
const none = (g) => g.box && !g.ids.length && !g.words.length && !g.ideas && !g.time;
const row = (p, id) => p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`)?.closest("li")?.innerText.replace(/[ \t]+/g, " ") ?? null, id);
const edit = async (p, id) => { await p.click(`#todoList [data-edit="${id}"]`); await wait(p, 900); };
const save = async (p) => { await p.click("#recSave"); await wait(p, 900); };
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 600); await p.evaluate(() => { const d = document.getElementById("discardAsk"); if (d?.open) document.getElementById("discardYes").click(); }); await wait(p, 400); } };
const add = (p) => p.click("#td23Fab:visible, #todoAdd:visible").then(() => wait(p, 900));
const memoBox = (p, id) => p.evaluate((id) => { const m = document.getElementById(id), h = document.querySelector(`label[for="${id}"]`), r = m?.getBoundingClientRect(), d = m?.closest("dialog")?.getBoundingClientRect();
  return m ? { tag: m.tagName, head: h?.textContent.trim(), over: h ? h.getBoundingClientRect().bottom <= r.top + 1 : false, h: Math.round(r.height), inside: r.left >= d.left && r.right <= d.right, value: m.value } : null; }, id);
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.setDefaultTimeout(8000); p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await device(b); all.push(p);

  // 1–2. the sheet of one with every one of them put in before, and of one with none
  await edit(p, "b");
  let g = await gone(p, "#recForm");
  ok(none(g), "1. ToDoを編集 (nothing put in): none of the thirteen", g);
  await shut(p);
  await edit(p, "a");
  g = await gone(p, "#recForm");
  ok(none(g), "2. ToDoを編集 (all put in before): none of them", g);
  // 3. the other rows
  const kept = await p.evaluate(() => { const t = document.getElementById("recForm").innerText; return ["期限", "予定", "繰り返し", "かかる時間", "場所", "リスト", "ラベル", "サブタスクを追加", "メモ"].filter((w) => !t.includes(w)); });
  ok(!kept.length && (await p.inputValue("#reDue")) === "2026-12-30", "3. 期限・予定・繰り返し・かかる時間・場所・リスト・ラベル・サブタスク・メモ there", kept);
  // 4. saved with its name and a メモ: what was put in before as it was
  await p.fill("#reText", "例のToDo1の続き"); await p.fill("#reMemo", MEMO); await save(p);
  const a = await todo(p, "a"), diff = Object.keys(OLD).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(OLD[k]));
  ok(a.text === "例のToDo1の続き" && a.memo === MEMO && !diff.length, "4. saved: every value from before kept", { diff, a });
  // 5. its row (返事待ち and its time said as before: put on from the row's menu, written in the name)
  const ra = await row(p, "a");
  ok(!!ra && !["例の基準", "3/8", "＋1", "40%", "1,200", "ランニング", "例の経過"].some((w) => ra.includes(w)) && ra.includes("例の返事") && ra.includes("18:00") && ra.includes("1行目のメモ\n2行目のメモ"), "5. its row: none of them; its メモ in its lines, 返事待ち and 18:00 as before", ra);

  // 5. one in きょうやる: no switch for it in its sheet, still in it as it is saved
  await p.locator("#tdFocusCard button", { hasText: "きょうやるだけ表示" }).click(); await wait(p, 900);
  await edit(p, "t");
  g = await gone(p, "#recForm");
  await p.fill("#reMemo", "例のメモ"); await save(p);
  const t = await todo(p, "t");
  ok(none(g) && t.today === DAY && t.memo === "例のメモ", "5. one in きょうやる: no switch in its sheet, still in it once saved", { g, t });
  await p.locator("#tdFocusCard button", { hasText: "すべてのToDoに戻る" }).click(); await wait(p, 900);

  // 6. the new ToDo's form
  await add(p);
  g = await gone(p, "#todoForm");
  ok(none(g), "6. 新しいToDo: none of them", g);
  // 10. メモ: under a heading, some lines high; its line breaks kept
  let m = await memoBox(p, "todoMemo");
  ok(m?.tag === "TEXTAREA" && m.head === "メモ" && m.over && m.h >= 100 && m.inside, "10. 新しいToDo: メモ under its heading, some lines high", m);
  await p.fill("#todoText", "例のToDo5"); await p.click("#todoMemo"); await p.keyboard.type("例の1行目"); await p.keyboard.press("Enter"); await p.keyboard.type("例の2行目"); await wait(p, 200);
  ok((await p.inputValue("#todoMemo")) === "例の1行目\n例の2行目" && !(await todo(p, (t) => t.text === "例のToDo5")), "13. the return key in it: a new line, nothing saved yet", await p.inputValue("#todoMemo"));
  await p.click("#todoSave"); await wait(p, 700); await shut(p);
  const n5 = await todo(p, (t) => t.text === "例のToDo5");
  ok(n5?.memo === "例の1行目\n例の2行目" && ((await row(p, n5.id)) || "").includes("例の1行目\n例の2行目"), "10. added with its line breaks, on its row so", n5);

  // 11. in the sheet; grows with what is in it
  await edit(p, "b");
  m = await memoBox(p, "reMemo");
  await p.fill("#reMemo", Array.from({ length: 12 }, (_, i) => `例の${i + 1}行目`).join("\n")); await wait(p, 300);
  const m2 = await memoBox(p, "reMemo");
  ok(m?.tag === "TEXTAREA" && m.head === "メモ" && m.over && m.h >= 100 && m.inside && m2.h > m.h + 60, "11. ToDoを編集: メモ under its heading, some lines high, higher with more", [m, m2?.h]);
  await save(p); await edit(p, "b");
  ok((await p.inputValue("#reMemo")).split("\n").length === 12, "11. saved and opened again: its twelve lines");
  await shut(p);

  // 7. 編集: no サブタスクの候補, no 開始日 nor 経過メモ among the switches; the 候補 the account keeps as they were
  await p.click("#todoSettings"); await wait(p, 900);
  g = await p.evaluate(() => ({ text: ["サブタスクの候補", "候補を編集", "開始日"].filter((w) => document.getElementById("daySheet").innerText.includes(w)), fields: [...document.querySelectorAll("#td11FieldList li")].map((x) => x.innerText.trim()).join(), ids: !!document.querySelector("#td8IdeasSet, #td8IdeasHead") }));
  ok(!g.text.length && !g.ids && g.fields === "予定,繰り返し,リスト,ラベル,サブタスク", "7. 編集: no サブタスクの候補, no 開始日 switch", g);
  await shut(p);
  const ideas = (await ls(p, "settings")).find((x) => x.id === "td8Ideas");
  ok(ideas?.sets?.[0]?.title === "例の準備", "7. the 候補 the account keeps: as they were", ideas);

  // 8. a row's menu; 9. このToDoの歩み
  const hold = async (id) => { await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id); await wait(p, 400); return p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim())); };
  const items = await hold("b");
  ok(items.length > 3 && !items.some((x) => x.includes("進み具合")) && !items.includes("返事待ちにする") && items.includes("きょうやるに入れる"), "8. a row's menu: no 進み具合, no 返事待ちにする (taken out, 2026-12-29); きょうやるに入れる kept", items);
  await p.keyboard.press("Escape"); await wait(p, 500);
  await hold("a"); await p.locator("#todoMenuGroup button", { hasText: "このToDoの歩み" }).first().click(); await wait(p, 800);
  const story = await p.evaluate(() => document.getElementById("tdPanelBody").innerText);
  ok(story.includes("経過メモ「例の経過」") && /期限を.*12\/29.*12\/30/.test(story), "9. このToDoの歩み: the 経過メモ and the 期限 moved, read there", story);
  await shut(p);

  // 14. done: nothing in 家計簿 nor 運動
  await p.click('#todoList button.check[data-check="c"]'); await wait(p, 1200);
  const c = await todo(p, "c");
  ok(c.done && !(await ls(p, "expenses")).length && !(await ls(p, "workouts")).length && c.amount === 500 && c.move === "ランニング", "14. done: nothing put in 家計簿 nor 運動, its values kept", c);
  // 15. a repeat's next turn
  await p.click('#todoList button.check[data-check="r"]'); await wait(p, 1200);
  const r = await todo(p, (t) => t.text === "例のToDo4" && !t.done);
  ok(r?.due === "2027-01-04" && r.memo === MEMO && r.time === "07:30" && ["finish", "amount", "cat", "move", "pct", "start"].every((k) => r[k] === undefined), "15. a repeat's next turn: its メモ and time; none of the others", r);

  // 12. a done one's メモ
  await p.click('#todoParts button[data-part="done"]'); await wait(p, 500);
  await edit(p, "z");
  g = await gone(p, "#recForm"); m = await memoBox(p, "reMemo");
  await p.fill("#reMemo", "例の終えたメモ\n2行目"); await save(p);
  ok(none(g) && m?.head === "メモ" && (await todo(p, "z")).memo === "例の終えたメモ\n2行目", "12. one done: メモ with line breaks too, none of the others", { g, m });
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 16. dark, 320 wide
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(q);
  const side = () => q.evaluate(() => { const s = document.getElementById("daySheet"); return [document.documentElement.scrollWidth - innerWidth, s.scrollWidth - s.clientWidth]; });
  await edit(q, "a"); await q.fill("#reMemo", "例".repeat(80) + "\n" + MEMO); await wait(q, 300);
  g = await gone(q, "#recForm"); m = await memoBox(q, "reMemo"); let s = await side();
  ok(none(g) && m?.inside && s.every((x) => x <= 0), "16. dark 320, ToDoを編集: nothing out sideways", { g, m, s });
  await shut(q); await add(q);
  g = await gone(q, "#todoForm"); m = await memoBox(q, "todoMemo"); s = await side();
  ok(none(g) && m?.inside && s.every((x) => x <= 0), "16. dark 320, 新しいToDo: the same", { g, m, s });
  ok(!q.errs.length && !q.real.length, "16. no page errors, no real push", { errs: q.errs, real: q.real });

  for (const x of all) await x.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
