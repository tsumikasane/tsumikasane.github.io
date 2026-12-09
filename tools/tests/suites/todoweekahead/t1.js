// ToDo (the user's call, 2026-12-06, asked twice: 「Todoの週の見通しのの「期限なし ○ 件」「これから1週間のToDoです。期限を
// 動かす」を削除して」, its number ○ here): 週の見通し (1週間) without 「これから1週間の（「○」の）ToDoです。」 and its
// 「期限を動かす」 over the days, nor 「期限なし ○ 件」 under them; 1週間/1か月 then the days, nothing between (no gap); under
// them 「その先 ○ 件」 as before, and when there are none later, nothing (a list with only 期限なし ones besides). The days as
// before (how many, 期限切れ ○ 件をふくむ, their names opening them), 1か月 too. The ToDos as they were. No sideways scroll at
// 320 wide; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-06", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const GONE = ["これから1週間", "期限を動かす", "期限なし"];
// きょう: レポートを出す and 申込書を出す (gone by); 12/7 牛乳を買う (買い物); 12/8 プレゼン準備; その先 旅行の準備; 期限なし 部屋の
// 掃除, 本を読む and 洗剤 (買い物); one done today
const DATA = () => ({
  todos: [
    { id: "a", text: "レポートを出す", done: false, due: DAY, mins: 60, createdAt: T0 },
    { id: "b", text: "プレゼン準備", done: false, due: "2026-12-08", createdAt: T0 + 1 },
    { id: "c", text: "申込書を出す", done: false, due: "2026-12-04", createdAt: T0 + 2 },
    { id: "d", text: "旅行の準備", done: false, due: "2026-12-20", createdAt: T0 + 3 },
    { id: "e", text: "部屋の掃除", done: false, due: "", createdAt: T0 + 4 },
    { id: "f", text: "本を読む", done: false, due: "", createdAt: T0 + 5 },
    { id: "g", text: "牛乳を買う", done: false, due: "2026-12-07", listId: "l1", createdAt: T0 + 6 },
    { id: "i", text: "洗剤", done: false, due: "", listId: "l1", createdAt: T0 + 7 },
    { id: "h", text: "本を返す", done: true, doneAt: T0 + 3600e3, due: DAY, createdAt: T0 + 8 },
  ],
  todoLists: [{ id: "l1", name: "買い物", createdAt: T0 }],
});
// the sheet's body: its words, what's in it, the gap between 1週間/1か月 and the days (and the seg's own margin), what's under
// the days, each day's head, sideways
const look = (p) => p.evaluate(() => {
  const body = document.getElementById("tdPanelBody"), kids = [...body.children], seg = body.querySelector(".td5-week-seg"), week = body.querySelector("ul.td-week");
  return { title: document.getElementById("sheetTitle").textContent, text: body.innerText.replace(/\s+/g, ""), kids: kids.map((k) => k.className || k.tagName),
    lead: !!body.querySelector(".td-panel-lead"), btn: !!body.querySelector(".td7-week-move"), gap: seg && week ? Math.round(week.getBoundingClientRect().top - seg.getBoundingClientRect().bottom) : null,
    segMargin: seg ? parseFloat(getComputedStyle(seg).marginBottom) : null, foot: kids[kids.length - 1]?.matches("p.group-foot") ? kids[kids.length - 1].textContent : null,
    weekLast: kids[kids.length - 1] === week, days: [...body.querySelectorAll("ul.td-week > li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()),
    side: document.documentElement.scrollWidth - innerWidth };
});
const said = (s) => GONE.filter((w) => s.text.includes(w));
const sheetShut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
async function device(b, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 800);
  return p;
}
const week = async (p) => { await p.click("#todoWeek"); await wait(p, 700); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 週の見通し (ぜんぶ): no 「これから1週間のToDoです。」 nor 「期限を動かす」 over the days, no 「期限なし ○ 件」 under them;
  // 1週間/1か月 then the days, nothing between (no gap); 「その先 1 件」 as before, the last
  await week(p);
  let s = await look(p);
  ok(s.title === "週の見通し", "1. 週の見通し", s.title);
  ok(!said(s).length && !s.lead && !s.btn, "1. no 「これから1週間のToDoです。」, 「期限を動かす」 nor 「期限なし ○ 件」", { said: said(s), lead: s.lead, btn: s.btn });
  ok(J(s.kids) === J(["seg td5-week-seg", "list card td-week", "group-foot"]) && s.gap === s.segMargin, "1. 1週間/1か月 then the days, nothing between (no gap)", { kids: s.kids, gap: s.gap, segMargin: s.segMargin });
  ok(s.foot === "その先 1 件", "1. 「その先 1 件」 under them as before", s.foot);

  // 2. the days as before: 12/6 2 (期限切れ 1 件をふくむ), 12/7 1, 12/8 1; a name pressed opens it (each day by its date:
  // 「きょう」「あした」 over the first two till the user's call, 2026-12-09, suites/todoweekdates)
  ok(s.days.length === 7 && /^12月6日（日） 2 件/.test(s.days[0]) && s.days[0].includes("期限切れ 1 件をふくむ") && s.days[0].includes("レポートを出す") && /^12月7日（月） 1 件/.test(s.days[1]) && s.days[2].includes("プレゼン準備"), "2. the 7 days as before", s.days);
  await p.locator("#tdPanelBody .chip-btn", { hasText: "プレゼン準備" }).click(); await wait(p, 800);
  ok((await p.inputValue("#reText").catch(() => null)) === "プレゼン準備", "2. a name pressed: its own sheet");
  await sheetShut(p);

  // 3. 買い物 picked (牛乳を買う on 12/7, 洗剤 with no 期限, none later): no 「これから1週間の「買い物」のToDoです。」, nothing
  // under the days (no 「期限なし 1 件」), the days the last
  await p.locator("#todoTabs button", { hasText: "買い物" }).click(); await wait(p, 500);
  await week(p);
  s = await look(p);
  ok(!said(s).length && !s.text.includes("「買い物」の") && s.foot === null && s.weekLast && J(s.kids) === J(["seg td5-week-seg", "list card td-week"]), "3. a list: no words, nothing under the days", { said: said(s), kids: s.kids, foot: s.foot });
  ok(/^12月7日（月） 1 件/.test(s.days[1]) && s.days[1].includes("牛乳を買う"), "3. its own day as before", s.days[1]);
  await sheetShut(p);
  await p.locator("#todoTabs button", { hasText: "ぜんぶ" }).click(); await wait(p, 400);

  // 4. 1か月 and back: 期限カレンダー, then 週の見通し as before
  await week(p);
  await p.locator(".td5-week-seg button", { hasText: "1か月" }).click(); await wait(p, 400);
  ok((await look(p)).title === "期限カレンダー" && !!(await p.$(".td5-cal")), "4. 1か月: 期限カレンダー");
  await p.locator(".td5-week-seg button", { hasText: "1週間" }).click(); await wait(p, 400);
  s = await look(p);
  ok(s.title === "週の見通し" && !said(s).length && s.foot === "その先 1 件", "4. back to 1週間: as above", { title: s.title, said: said(s), foot: s.foot });
  await sheetShut(p);

  // 5. the ToDos as they were; no errors; the real notification server never asked
  const kept = (await ls(p, "todos")).map((t) => `${t.id}:${t.text}:${t.due || "-"}:${!!t.done}:${t.listId || "-"}`).sort();
  ok(J(kept) === J(DATA().todos.map((t) => `${t.id}:${t.text}:${t.due || "-"}:${!!t.done}:${t.listId || "-"}`).sort()), "5. the ToDos as they were", kept);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide: none of the words, no gap, no sideways scroll
  const q = await device(b, 320);
  await week(q);
  s = await look(q);
  ok(s.title === "週の見通し" && !said(s).length && !s.btn && s.gap === s.segMargin && s.foot === "その先 1 件" && s.side <= 0, "6. 320 wide: none of the words, no gap, no sideways scroll", { said: said(s), gap: s.gap, foot: s.foot, side: s.side });
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
