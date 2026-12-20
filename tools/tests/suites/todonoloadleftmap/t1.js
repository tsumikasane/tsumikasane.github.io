// ToDo (the user's call, 2026-12-17: 保留中の修正案の55・56・57): taken out, the whole of each, tools/REMOVED.md —
// 55 under 期限 of a new ToDo and of a ToDo's sheet, how full the day is (「あしたは ToDo ○ 件（○分）・予定 ○ 件」);
// 56 by a time today, how long till it or since (「あと ○ 分」「まもなく」「○ 分過ぎ」) on a ToDo's row, and 「あと ○ 分」 on
// つみかさね's きょうのタイムライン (「いま」 and 「○:○○まで」 kept); 57 a ToDo's place opening the map from its row, and
// その他's 「寄るところを地図で」. The time on the row kept (red when gone by), the place kept as words, the ToDos as they
// were. 320 wide and dark: no sideways scroll. No errors; the real notification server never asked. (All made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17", NEXT = "2026-12-18", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const TODOS = [
  { id: "a", text: "例のToDo1", done: false, due: DAY, time: "15:00", place: "例の場所A", mins: 30, createdAt: T0 },
  { id: "b", text: "例のToDo2", done: false, due: DAY, time: "13:00", place: "例の場所B", createdAt: T0 + 1 },
  { id: "c", text: "例のToDo3", done: false, due: NEXT, mins: 30, createdAt: T0 + 2 },
  { id: "d", text: "例のレポート", done: false, due: NEXT, createdAt: T0 + 3 },
];
const EVENTS = [
  { id: "e1", date: DAY, title: "例の予定A", time: "14:40", endTime: "15:30", createdAt: T0 },
  { id: "e2", date: NEXT, title: "例の予定B", time: "10:00", endTime: "11:00", createdAt: T0 },
];
const DATA = () => ({ todos: TODOS, events: EVENTS });
const LEFT = /あと\s*\d+\s*(分|時間)|まもなく|\d+\s*(分|時間)過ぎ/;
async function device(b, hm, o = {}, hash = "todo") {
  const p = await phone(b, new Date(`${DAY}T${hm}:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), hash); await wait(p, 900);
  return p;
}
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// a row of the list: its words, its time (red or not), its place (the tag, a link or not)
const row = (p, id) => p.evaluate((id) => {
  const li = document.querySelector(`#todoList [data-edit="${id}"]`)?.closest("li");
  if (!li) return null;
  const tm = li.querySelector(".td-time"), pl = li.querySelector(".td5-place");
  return { text: li.innerText.replace(/\s+/g, " ").trim(), time: tm?.textContent.trim() ?? null, past: !!tm?.classList.contains("past"), left: li.querySelectorAll(".td11-left").length,
    place: pl ? { text: pl.textContent.trim(), tag: pl.tagName, href: pl.getAttribute("href"), inLink: !!pl.closest("a") } : null,
    maps: [...li.querySelectorAll("a[href]")].map((a) => a.href).filter((h) => /maps\.(google|apple)|google\.[a-z.]+\/maps/.test(h)) };
}, id);
// under 期限 (the new ToDo's form or a ToDo's sheet): a line there, and any count of ToDos or plans in the field
const under = (p, sel) => p.evaluate((sel) => {
  const due = document.querySelector(sel), f = due?.closest(".ffield");
  return { due: due?.value ?? null, line: !!f?.querySelector(".td10-load"), count: /ToDo\s*\d+\s*件|予定\s*\d+\s*件|ほかのToDo/.test(f?.innerText || "") };
}, sel);
const menu = async (p) => { await p.click("#todoMore"); await wait(p, 400); const xs = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.innerText.replace(/\s+/g, "").trim())); await p.keyboard.press("Escape"); await wait(p, 400); return xs; };
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const line = (p) => p.evaluate(() => {
  const t = document.querySelector('#tsTiles > .tile[data-tile="h3line"]'), f = (e) => e ? e.innerText.replace(/\s+/g, "").trim() : null;
  return t ? { big: f(t.querySelector(".h3-next-big")), sub: f(t.querySelector(".h3-next-sub")), text: f(t) } : null;
});
const kept = async (p) => J((await ls(p, "todos")).map((t) => [t.id, t.text, t.due || "", t.time || "", t.place || ""])) === J(TODOS.map((t) => [t.id, t.text, t.due || "", t.time || "", t.place || ""]));
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await device(b, "14:20"); all.push(p);

  // 1. 56: a time today on a row — the time kept, no あと ○ 分; gone by: red, no ○ 分過ぎ
  let r = await row(p, "a");
  ok(r && r.time === "15:00" && !r.past && !r.left && !LEFT.test(r.text), "1. 15:00 today (40 minutes on): its time, no 「あと 40 分」", r);
  r = await row(p, "b");
  ok(r && r.time === "13:00" && r.past && !r.left && !LEFT.test(r.text), "1. 13:00 (gone by): its time red as before, no 「1 時間 20 分過ぎ」", r);
  // 2. 57: the place as words with its icon, no link, no map
  r = await row(p, "a");
  ok(r.place && r.place.text === "例の場所A" && r.place.tag === "SPAN" && r.place.href === null && !r.place.inLink && !r.maps.length, "2. the place as words, no map to open", r.place);
  ok(!(await p.evaluate(() => [...document.querySelectorAll("#todoList a[href]")].some((a) => /maps/.test(a.href)))), "2. no map link anywhere on the list");
  // 3. 57: その他: no 寄るところを地図で (two places on the ToDos still to do)
  const xs = await menu(p);
  ok(xs.length > 0 && !xs.some((x) => x.includes("寄るところ") || x.includes("地図")), "3. その他: no 「寄るところを地図で」", xs);

  // 4. 55: a new ToDo, あした (two ToDos of that day, one plan): nothing under 期限
  await p.click("#td23Fab:visible, #todoAdd:visible"); await wait(p, 800);
  await p.fill("#todoDue", NEXT); await p.dispatchEvent("#todoDue", "change"); await wait(p, 500);
  let u = await under(p, "#todoDue");
  ok(u.due === NEXT && !u.line && !u.count, "4. a new ToDo due あした: no 「あしたは ToDo 2 件（30 分）・予定 1 件」", u);
  await p.fill("#todoDue", DAY); await p.dispatchEvent("#todoDue", "change"); await wait(p, 500);
  u = await under(p, "#todoDue");
  ok(u.due === DAY && !u.line && !u.count, "4. きょう: nothing either", u);
  await shut(p);
  // 5. 55: a ToDo's sheet: its day with another ToDo and a plan, nothing under 期限
  await p.click('#todoList [data-edit="c"]'); await wait(p, 900);
  u = await under(p, "#recForm input[type=date]");
  ok(u.due === NEXT && !u.line && !u.count, "5. a ToDo's sheet: nothing under 期限", u);
  await shut(p);
  ok(await kept(p), "5. the ToDos kept as they were (places too)", await ls(p, "todos"));

  // 6. 56: きょうのタイムライン at 14:20: 例の予定A big, 「15:30まで」 alone, no あと20分
  await p.goto(p.url().replace(/#.*$/, "#tsumi")); await p.reload(); await wait(p, 1000);
  let g = await line(p);
  ok(g && g.big === "14:40例の予定A" && g.sub === "15:30まで" && !LEFT.test(g.text), "6. the timeline: the next big, 「15:30まで」, no 「あと20分」", g);
  // 7. at 14:50, while it goes on: 「15:30まで」 alone (its 「いま」: taken out at the user's call, 2026-12-18)
  const q = await device(b, "14:50", {}, "tsumi"); all.push(q);
  g = await line(q);
  ok(g && g.big === "14:40例の予定A" && g.sub === "15:30まで" && !LEFT.test(g.text) && !g.text.includes("いま"), "7. going on: 「15:30まで」 alone, no 「いま」", g);
  // 8. at 14:45 with no plans, a ToDo next (no end): nothing under it, no あと ○ 分
  const s = await device(b, "14:45", {}, "tsumi"); all.push(s);
  await s.evaluate(({ P }) => { localStorage.setItem(P + "events", "[]"); }, { P }); await s.reload(); await wait(s, 1000);
  g = await line(s);
  ok(g && g.big === "15:00例のToDo1" && g.sub === null && !LEFT.test(g.text), "8. a ToDo next: no 「あと15分」, nothing under it", g);

  // 9. 320 wide and dark: the same, no sideways scroll
  const d = await device(b, "14:20", { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(d);
  r = await row(d, "a");
  ok(r && r.time === "15:00" && !LEFT.test(r.text) && r.place?.tag === "SPAN" && (await side(d)) <= 0, "9. 320 wide and dark: the row the same, no sideways scroll", r);
  await d.click("#td23Fab:visible, #todoAdd:visible"); await wait(d, 800);
  await d.fill("#todoDue", NEXT); await d.dispatchEvent("#todoDue", "change"); await wait(d, 500);
  u = await under(d, "#todoDue");
  ok(!u.line && !u.count && (await side(d)) <= 0, "9. 320 wide and dark: nothing under 期限, no sideways scroll", u);
  await shut(d);
  await d.goto(d.url().replace(/#.*$/, "#tsumi")); await d.reload(); await wait(d, 1000);
  g = await line(d);
  ok(g && g.sub === "15:30まで" && !LEFT.test(g.text) && (await side(d)) <= 0, "9. 320 wide and dark: the timeline, no sideways scroll", g);

  for (const x of all) {
    ok(!x.errs.length, "no page errors", x.errs);
    ok(!x.real.length, "the real notification server never asked", x.real);
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
