// ToDo (the user's call, 2026-12-17, 保留中の修正案の47・48): 「きょうやるを選ぶ」's sheet no longer opens with 「きょうやるToDoを
// 選んでください。選んだものは一覧から「きょうやる」に移り、それだけを表示して集中できます。」 (its line gone, its buttons
// first); and a ToDo's own form, 予定から選ぶ with no class nor plan in the next 30 days, no longer says 「30日先までに、授業や
// 予定がありません。…ここから選べます。」: nothing opens there (no grey box, no room left), as on the new ToDo's form since
// 2026-12-09. Kept: the sheet's buttons and rows, picking one (the card with how far); 予定から選ぶ with a plan to pick (its
// day the 期限, saved with it). Dark at 320 wide the same, nothing going out sideways. No page errors; the real notification
// server never asked. (The ToDos and plans are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-16";
const flat = (s) => (s ?? "").replace(/\s+/g, "");
const LEAD = "きょうやるToDoを選んでください。選んだものは一覧から「きょうやる」に移り、それだけを表示して集中できます。";
const BITS = ["きょうやるToDoを選んでください", "選んだものは一覧から", "それだけを表示して集中できます"];
const NONE = "30日先までに、授業や予定がありません。カレンダーの「授業の時間割」や予定を入れると、ここから選べます。";
const TODOS = [
  { id: "a", text: "例のレポート", done: false, due: "2026-12-18", createdAt: T0 },
  { id: "b", text: "例のToDo1", done: false, due: today, createdAt: T0 + 1 },
  { id: "c", text: "例のToDo2", done: false, createdAt: T0 + 2 },
];
const EVENTS = [{ id: "e1", title: "例の予定A", date: "2026-12-20", time: "10:00", endTime: "11:00", createdAt: T0 }];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await wait(p, 700); };
// the words anywhere in the page, shown or not (its scripts and styles left out)
const inPage = (p, s) => p.evaluate((s) => {
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest("script, style, template") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  let t = "";
  for (let n = w.nextNode(); n; n = w.nextNode()) t += n.data;
  return t.replace(/\s+/g, "").includes(s.replace(/\s+/g, ""));
}, s);
// きょうやるを選ぶ's sheet: its title, the lead, its first part, its buttons and rows, anything going out sideways
const pickSheet = (p) => p.evaluate(() => {
  const body = document.getElementById("tdPanelBody"), kids = [...body.children].filter((x) => x.getClientRects().length > 0), br = body.getBoundingClientRect();
  return { title: document.getElementById("sheetTitle")?.textContent.trim() ?? null, lead: body.querySelectorAll(".td-panel-lead").length, text: body.innerText.replace(/\s+/g, ""),
    first: kids[0] ? kids[0].tagName.toLowerCase() + "." + kids[0].className : null,
    chips: [...body.querySelectorAll(".td-pick-quick button")].map((x) => x.textContent.trim()), rows: [...body.querySelectorAll("[data-pick]")].map((x) => x.dataset.pick),
    wide: document.documentElement.scrollWidth > innerWidth || [...body.querySelectorAll("*")].filter((x) => x.getClientRects().length > 0).some((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && (r.right > br.right + 0.5 || r.left < br.left - 0.5); }) };
});
// the picker in a ToDo's own form: its list (shown, words, parts), the button's aria-expanded, the room to the next row
const picker = (p) => p.evaluate(() => {
  const b = document.getElementById("reByBox"), l = document.getElementById("reByList");
  if (!b || !l) return null;
  const btn = [...b.querySelectorAll("button")].find((x) => /予定から選ぶ|選びなおす/.test(x.textContent));
  let next = l.nextElementSibling;
  while (next && (next.hidden || getComputedStyle(next).display === "none")) next = next.nextElementSibling;
  while (next && getComputedStyle(next).display === "contents") next = next.firstElementChild;
  return { shown: !l.hidden && getComputedStyle(l).display !== "none" && l.getClientRects().length > 0, words: l.innerText.replace(/\s+/g, ""), kids: l.children.length,
    expanded: btn?.getAttribute("aria-expanded") ?? null, now: b.querySelector(".td5-by-now")?.textContent || "",
    room: next ? Math.round(next.getBoundingClientRect().top - b.getBoundingClientRect().bottom) : null };
});
const press = async (p) => { await p.locator("#reByBox button", { hasText: /予定から選ぶ|選びなおす/ }).click(); await wait(p, 300); };
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "todo"); await wait(p, 900);
  return p;
}
const openPick = async (p) => { await p.locator("button.btn.tint", { hasText: "きょうやるを選ぶ" }).first().click(); await wait(p, 700); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b, { todos: TODOS });

  // 1. きょうやるを選ぶ: the sheet without its words at the top; its buttons first, its rows as they were
  await openPick(p);
  const s1 = await pickSheet(p);
  ok(s1.title === "きょうやるを選ぶ" && s1.lead === 0 && !BITS.some((x) => s1.text.includes(flat(x))), "1. きょうやるを選ぶ: 「きょうやるToDoを選んでください。…」 gone with its line", s1);
  ok(s1.first === "div.td-pick-quick" && s1.chips.some((x) => /期限がきょうまでの 1 件を選ぶ/.test(x)) && ["a", "b", "c"].every((x) => s1.rows.includes(x)) && s1.text.includes("まだ選んでいません"),
    "1. its buttons first, then its rows, as they were", s1);
  ok(!(await inPage(p, LEAD)), "1. the words not anywhere in the page");

  // 2. one picked there: as it was (the count, the ToDo's day of きょうやる)
  await p.click('#tdPanelBody [data-pick="a"]'); await wait(p, 400);
  const s2 = await pickSheet(p);
  ok(s2.text.includes("1件を選んでいます") && s2.lead === 0, "2. one picked: 1 件を選んでいます, still no words", s2.text.slice(0, 120));
  await closeSheet(p);
  ok((await ls(p, "todos")).find((t) => t.id === "a")?.today === today, "2. the ToDo picked for today, as it was");

  // 3. a ToDo's own form, no class nor plan to pick: 予定から選ぶ opens nothing, no words, no room
  await p.click('#todoList [data-edit="c"]'); await wait(p, 800);
  const r0 = await picker(p);
  ok(!!r0 && !r0.shown && r0.expanded === "false", "3. 予定から選ぶ there, shut", r0);
  await press(p);
  let r = await picker(p);
  ok(!r.shown && r.kids === 0 && r.words === "" && r.expanded === "false", "3. pressed with nothing to pick: nothing opens (no grey box), said shut", r);
  ok(!(await inPage(p, NONE)) && !(await inPage(p, "30日先までに")), "3. 「30日先までに、授業や予定がありません。…」 not anywhere");
  ok(r.room === r0.room && r.room !== null, "3. no room left: as before pressing", { before: r0.room, after: r.room });
  await press(p);
  r = await picker(p);
  ok(!r.shown && r.room === r0.room && !(await inPage(p, "30日先までに")), "3. pressed again: still nothing", r);
  await closeSheet(p);
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. a ToDo's own form with a plan: 予定から選ぶ as it was (opens, one picked is the 期限, saved with it)
  const q = await device(b, { todos: TODOS, events: EVENTS });
  await q.click('#todoList [data-edit="c"]'); await wait(q, 800);
  await press(q);
  r = await picker(q);
  ok(r.shown && r.words.includes("予定（30日先まで）") && r.words.includes("例の予定A") && !r.words.includes("30日先までに") && r.expanded === "true", "4. a plan to pick: the list opens with it", r);
  await q.locator("#reByList .td5-by-opt", { hasText: "例の予定A" }).click(); await wait(q, 300);
  r = await picker(q);
  ok((await q.inputValue("#reDue")) === "2026-12-20" && r.now.startsWith("予定「例の予定A」") && !r.shown, "4. picked: its day the 期限, said by the row", { due: await q.inputValue("#reDue"), r });
  await q.click("#recSave"); await wait(q, 700);
  const c = (await ls(q, "todos")).find((t) => t.id === "c");
  ok(c && c.due === "2026-12-20" && c.by?.n === "例の予定A" && c.by?.k === "ev", "4. saved with it", c);
  ok(!q.errs.length && !q.real.length, "4. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();

  // 5. dark at 320 wide: the same, nothing going out sideways
  const d = await device(b, { todos: TODOS }, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openPick(d);
  const s5 = await pickSheet(d);
  ok(s5.lead === 0 && !BITS.some((x) => s5.text.includes(flat(x))) && s5.first === "div.td-pick-quick" && !s5.wide, "5. dark at 320 wide: きょうやるを選ぶ the same, nothing going out sideways", s5);
  await closeSheet(d);
  await d.click('#todoList [data-edit="c"]'); await wait(d, 800);
  await press(d);
  r = await picker(d);
  ok(!r.shown && r.words === "" && !(await inPage(d, "30日先までに")), "5. dark at 320 wide: the ToDo's own form, nothing opens", r);
  ok(!d.errs.length && !d.real.length, "5. no errors; the real notification server never asked", { errs: d.errs, real: d.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
