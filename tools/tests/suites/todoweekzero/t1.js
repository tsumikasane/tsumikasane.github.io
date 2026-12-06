// ToDo (the user's call, 2026-12-06, asked twice: 「Todoの週の見通しのTodoがない時に表示される「なし」を「0件」に修正して」):
// 週の見通し's days without a ToDo say 「0 件」, as the others say theirs (a day with only one done too), 「なし」 nowhere. The other
// days as before (○ 件・its time, 期限切れ ○ 件をふくむ, the names), a day without one looking as it did (no bar, no names). A
// list without a ToDo: 0 件 all 7 days. Back from 1か月, the same. At 320 wide each day and its count on one line, no sideways
// scroll. The ToDos as they were; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-06", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
// きょう: レポートを出す (60 分) and 申込書を出す (gone by); 12/7 牛乳を買う (買い物); 12/8 プレゼン準備; 12/9 本を返す, done;
// 期限なし 部屋の掃除; the list 旅行 without any
const DATA = () => ({
  todos: [
    { id: "a", text: "レポートを出す", done: false, due: DAY, mins: 60, createdAt: T0 },
    { id: "c", text: "申込書を出す", done: false, due: "2026-12-04", createdAt: T0 + 1 },
    { id: "g", text: "牛乳を買う", done: false, due: "2026-12-07", listId: "l1", createdAt: T0 + 2 },
    { id: "b", text: "プレゼン準備", done: false, due: "2026-12-08", createdAt: T0 + 3 },
    { id: "h", text: "本を返す", done: true, doneAt: T0 + 3600e3, due: "2026-12-09", createdAt: T0 + 4 },
    { id: "e", text: "部屋の掃除", done: false, due: "", createdAt: T0 + 5 },
  ],
  todoLists: [{ id: "l1", name: "買い物", createdAt: T0 }, { id: "l2", name: "旅行", createdAt: T0 + 1 }],
});
// the 7 days: each one's count, its whole line, its class, a bar, names; the count's right edge and its top against the day's;
// the sheet's words; sideways
const look = (p) => p.evaluate(() => {
  const body = document.getElementById("tdPanelBody"), lis = [...body.querySelectorAll("ul.td-week > li")];
  return { title: document.getElementById("sheetTitle").textContent,
    days: lis.map((li) => { const n = li.querySelector(".td-week-n"), d = li.querySelector(".td-week-head strong"), rn = n.getBoundingClientRect(), rd = d.getBoundingClientRect();
      return { n: n.textContent.replace(/ /g, " "), line: li.innerText.replace(/\s+/g, " ").trim(), cls: li.className, bar: !!li.querySelector(".bar-track"), names: li.querySelectorAll(".chip-btn").length,
        right: Math.round(rn.right), mid: Math.round(rn.top + rn.height / 2), dayMid: Math.round(rd.top + rd.height / 2) }; }),
    text: body.innerText, side: document.documentElement.scrollWidth - innerWidth };
});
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
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const counts = (s) => s.days.map((d) => d.n);
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 週の見通し (ぜんぶ): 12/9 to 12/12 (12/9 with only one done) 「0 件」, as the others say theirs; 「なし」 nowhere
  await week(p);
  let s = await look(p);
  ok(s.title === "週の見通し" && s.days.length === 7 && J(counts(s).slice(3)) === J(["0 件", "0 件", "0 件", "0 件"]), "1. the days without a ToDo: 「0 件」", counts(s));
  ok(!s.text.includes("なし") && s.days.every((d) => /^\d+ 件/.test(d.n)), "1. 「なし」 nowhere, every day ○ 件", { counts: counts(s) });
  ok(/^2 件・1\s?時間$/.test(s.days[0].n) && s.days[0].line.includes("期限切れ 1 件をふくむ") && s.days[0].names === 2 && s.days[1].n === "1 件" && s.days[1].line.includes("牛乳を買う") && s.days[2].n === "1 件" && s.days[2].line.includes("プレゼン準備"),
    "1. the other days as before (2 件・1時間 with 期限切れ 1 件, 1 件, 1 件)", s.days.slice(0, 3).map((d) => d.line));
  ok(s.days.slice(3).every((d) => d.cls === "none" && !d.bar && d.names === 0) && s.days.slice(0, 3).every((d) => d.cls !== "none" && d.bar), "1. a day without a ToDo looks as it did (no bar, no names)", s.days.map((d) => [d.cls, d.bar, d.names]));
  ok(new Set(s.days.map((d) => d.right)).size === 1 && s.days.every((d) => Math.abs(d.mid - d.dayMid) <= 3), "1. the counts lined up on the right, each on its day's line", s.days.map((d) => [d.right, d.mid, d.dayMid]));
  await shut(p);

  // 2. the list 旅行, without any ToDo: 0 件 all 7 days, no なし
  await p.locator("#todoTabs button", { hasText: "旅行" }).click(); await wait(p, 500);
  await week(p);
  s = await look(p);
  ok(J(counts(s)) === J(Array(7).fill("0 件")) && !s.text.includes("なし") && s.days.every((d) => d.cls === "none" && !d.bar), "2. a list without a ToDo: 0 件 all 7 days", counts(s));
  await shut(p);

  // 3. 買い物: あした 1 件, the rest 0 件; 1か月 and back to 1週間: the same
  await p.locator("#todoTabs button", { hasText: "買い物" }).click(); await wait(p, 500);
  await week(p);
  s = await look(p);
  ok(J(counts(s)) === J(["0 件", "1 件", "0 件", "0 件", "0 件", "0 件", "0 件"]) && s.days[1].line.includes("牛乳を買う"), "3. 買い物: あした 1 件, the rest 0 件", counts(s));
  await p.locator(".td5-week-seg button", { hasText: "1か月" }).click(); await wait(p, 400);
  await p.locator(".td5-week-seg button", { hasText: "1週間" }).click(); await wait(p, 400);
  s = await look(p);
  ok(J(counts(s)) === J(["0 件", "1 件", "0 件", "0 件", "0 件", "0 件", "0 件"]) && !s.text.includes("なし"), "3. back from 1か月: the same", counts(s));
  await shut(p);

  // 4. the ToDos as they were; no errors
  ok(J(await ls(p, "todos")) === J(DATA().todos), "4. the ToDos as they were");
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. 320 wide: 0 件 on each of those days' line, the counts lined up; no sideways scroll (きょう's 「2 件・1時間」 a little
  // over its line there, as before)
  const q = await device(b, 320);
  await week(q);
  s = await look(q);
  ok(J(counts(s).slice(3)) === J(["0 件", "0 件", "0 件", "0 件"]) && s.days.slice(3).every((d) => Math.abs(d.mid - d.dayMid) <= 3) && new Set(s.days.map((d) => d.right)).size === 1 && s.side <= 0, "5. 320 wide: 0 件 on each day's line, no sideways scroll", { days: s.days.map((d) => [d.n, d.mid, d.dayMid, d.right]), side: s.side });
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
