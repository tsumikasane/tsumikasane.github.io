// ToDo (the user's call, 2026-12-13: 「「ToDoのお知らせを止める（休みの日など）」機能を削除して」): その他 has no
// 「ToDoのお知らせを止める（休みの日など）」 nor 「ToDoのお知らせを再開する」, with ぜんぶ showing or on a list's tab. A mute kept
// from before (td15) no longer holds anything back: no 「…まで止めています」 over the list, and これから届くお知らせ lists the
// ToDo's お知らせ. できることの一覧 has no お知らせを止める row; the like リストのお知らせを止める (a list's その他) is kept. The mute
// kept with the account and the ToDos as they were. No sideways scroll at 320 wide; no errors; the real notification server
// never asked. The ToDos and list are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-13", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const MUTE = { id: "td15", mute: { until: "2026-12-20" }, updatedAt: T0 };
const DATA = () => ({
  todos: [
    { id: "a", text: "単語", done: false, due: DAY, time: "20:00", remind: true, createdAt: T0 },
    { id: "b", text: "例のレポート", done: false, due: "2026-12-15", listId: "l1", createdAt: T0 + 1 },
  ],
  todoLists: [{ id: "l1", name: "ゼミ", createdAt: T0 }],
  settings: [MUTE],
});
async function menu(p) {
  await p.click("#todoMore"); await wait(p, 400);
  const m = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
  await p.keyboard.press("Escape"); await wait(p, 400);
  return m;
}
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const openItem = async (p, words) => { await p.click("#todoMore"); await wait(p, 400); await p.locator("#todoMenuGroup button", { hasText: words }).first().click(); await wait(p, 900); };
const pageText = (p) => p.evaluate(() => document.getElementById("todo")?.innerText || document.body.innerText);
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const noMute = (m) => m.length > 0 && !m.some((t) => t.startsWith("ToDoのお知らせを"));
async function device(b, width = 393, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 }, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. ぜんぶ's その他: no ToDoのお知らせを止める / 再開する, even with a mute kept from before; no 「止めています」 over the list
  let m = await menu(p);
  ok(noMute(m), "1. その他 (ぜんぶ): no ToDoのお知らせを止める・再開する", m);
  ok(m.includes("リストの成績") && m.includes("これから届くお知らせ") && m.includes("できることの一覧"), "1. その他's others kept", m);
  ok(!(await p.locator("#td15MuteBar").count()) && !(await pageText(p)).includes("止めています"), "1. no 「…まで止めています」 over the list");

  // 2. これから届くお知らせ: the ToDo's お知らせ there, no word of a mute
  await openItem(p, "これから届くお知らせ");
  const bell = await p.evaluate(() => ({ titles: [...document.querySelectorAll("#tdPanelBody .td10-bell-title")].map((x) => x.textContent), text: document.getElementById("tdPanelBody")?.textContent || "" }));
  ok(bell.titles.includes("単語") && !bell.text.includes("止めています"), "2. これから届くお知らせ: 単語's お知らせ there, no mute", bell);
  await shut(p);

  // 3. a list's tab: no ToDoのお知らせを止める; the list's own お知らせを止める kept
  await p.click('#todoTabs .td-tab[data-list="l1"]'); await wait(p, 600);
  m = await menu(p);
  ok(noMute(m) && m.includes("「ゼミ」のお知らせを止める"), "3. ゼミ's その他: no ToDoのお知らせを止める; 「ゼミ」のお知らせを止める kept", m);
  await p.click('#todoTabs .td-tab:not([data-list]):not(.add), #todoTabs [data-list=""]'); await wait(p, 600);

  // 4. できることの一覧: no お知らせを止める row; リストのお知らせを止める there
  await openItem(p, "できることの一覧");
  const rows = await p.evaluate(() => [...document.querySelectorAll("#tdPanelBody .td9-guide li strong, #tdPanelBody li strong")].map((x) => x.textContent.trim()));
  const gtext = await p.evaluate(() => document.getElementById("tdPanelBody")?.textContent || "");
  ok(rows.length > 0 && !rows.includes("お知らせを止める") && !gtext.includes("休みの日やテスト期間"), "4. できることの一覧: no お知らせを止める", rows.filter((r) => r.includes("止める")));
  ok(rows.includes("リストのお知らせを止める"), "4. リストのお知らせを止める kept", rows.filter((r) => r.includes("お知らせ")));
  await shut(p);

  // 5. kept: the mute from before and the ToDos; no errors, the real notification server never asked
  const st = (await ls(p, "settings")).find((x) => x.id === "td15"), todos = await ls(p, "todos");
  ok(st && st.mute && st.mute.until === "2026-12-20", "5. the mute kept with the account as it was", st);
  ok(todos.length === 2 && todos.find((t) => t.id === "a")?.remind === true && todos.every((t) => !t.done), "5. the ToDos as they were", todos);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide and dark: その他 without it, no line over the list, no sideways scroll
  const q = await device(b, 320, { colorScheme: "dark" });
  m = await menu(q);
  ok(noMute(m) && !(await pageText(q)).includes("止めています"), "6. 320 wide: no ToDoのお知らせを止める, no 止めています", m);
  ok((await side(q)) <= 0 && !q.errs.length && !q.real.length, "6. 320 wide: no sideways scroll, no errors", { side: await side(q), errs: q.errs });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
