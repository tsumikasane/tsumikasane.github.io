// ToDo (the user's call, 2026-12-09: 「Todoの「混んでいる日をならす（これからの7日）」機能を削除して」): その他 has no 混んでいる日を
// ならす（これからの7日）, with すべて showing or a list's tab; three ToDos of 2 hours on one day keep their 期限; できることの
// 一覧's きょうの計画 has no row for it. Kept: その他's 予定の準備を足す (リストの成績: taken out, 2026-12-17) and, on a list's tab,
// 「…」をほかのリストにまとめる; the guide's 見積もりのくせ and 空いている日に入れる (the like 空いている日に入れる of a row held:
// taken out at the user's call, 2026-12-17)
// (残りの推移: taken out too, at the user's call of the same day).
// No sideways scroll at 320 wide; no errors; the real notification server never asked
// (2026-12-13: できることの一覧 taken out at the user's call, tools/REMOVED.md: its checks here are gone)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const GONE = /混んでいる日|ならす/;
const DAY = "2026-12-09", BUSY = "2026-12-12", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const todo = (id, text, o = {}) => ({ id, text, done: false, createdAt: T0 - 86400e3, ...o });
const DATA = () => ({
  todoLists: [{ id: "l-hw", name: "課題", createdAt: T0 - 3e6 }, { id: "l-shop", name: "買い物", createdAt: T0 - 2e6 }],
  settings: [{ id: "todoListSplit", at: T0 - 9e6, updatedAt: T0 - 9e6 }], // (the labels made lists once, long since: not again)
  todos: [todo("a", "レポートを出す", { due: BUSY, mins: 120, listId: "l-hw" }), todo("b", "英単語 50語", { due: BUSY, mins: 120, listId: "l-hw" }),
    todo("c", "図書館の本を返す", { due: BUSY, mins: 120 }), todo("d", "洗濯")],
});
const dues = async (p) => (await ls(p, "todos")).filter((t) => ["a", "b", "c"].includes(t.id)).map((t) => t.due).join(" ");
const items = (p) => p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
const more = async (p) => { await p.click("#todoMore"); await wait(p, 400); const xs = await items(p); return xs; };
const shut = async (p) => {
  for (let i = 0; i < 5 && (await p.evaluate(() => document.getElementById("daySheet").open || !!document.querySelector("dialog[open]"))); i++) {
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) await p.click("#discardYes"); else await p.keyboard.press("Escape");
    await wait(p, 500);
  }
};
const hold = async (p, id) => { await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id); await wait(p, 400); };
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function device(b, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 900);
  return p;
}
const BUSY3 = `${BUSY} ${BUSY} ${BUSY}`;
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. その他 with すべて showing: no 混んでいる日をならす; the rows round it kept
  let xs = await more(p);
  ok(xs.length > 0 && !xs.some((x) => GONE.test(x)), "1. その他 (すべて): no 混んでいる日をならす（これからの7日）", xs);
  ok(xs.includes("予定の準備を足す") && !xs.includes("リストの成績"), "1. 予定の準備を足す kept (ToDoのお知らせを止める: taken out too, 2026-12-13; リストの成績, 2026-12-17)", xs);
  await shut(p);
  ok((await dues(p)) === BUSY3, "1. the three of 2 hours on 12/12 left there", await dues(p));

  // 2. 課題's tab: その他 the same; its ほかのリストにまとめる kept
  await p.click('#todoTabs .td-tab[data-list="l-hw"]'); await wait(p, 600);
  xs = await more(p);
  ok(xs.length > 0 && !xs.some((x) => GONE.test(x)), "2. その他 (課題's tab): no 混んでいる日をならす", xs);
  ok(xs.includes("「課題」をほかのリストにまとめる"), "2. 「課題」をほかのリストにまとめる kept", xs);
  await shut(p);
  await p.click('#todoTabs .td-tab:not([data-list]):not(.add)'); await wait(p, 600);

  // 3. a row held: 空いている日に入れる taken out too (the user's call, 2026-12-17, tools/REMOVED.md); やった時間を足す kept
  await hold(p, "a");
  xs = await items(p);
  ok(!xs.includes("空いている日に入れる") && xs.includes("やった時間を足す"), "3. レポートを出す held: no 空いている日に入れる; やった時間を足す kept", xs);
  await shut(p);

  // 4. (できることの一覧: taken out at the user's call, 2026-12-13, tools/REMOVED.md)
  ok((await dues(p)) === BUSY3 && !p.errs.length && !p.real.length, "4. the 期限 as they were; no page errors, the real notification server never asked", { dues: await dues(p), errs: p.errs, real: p.real });

  // 5. 320 wide: その他 the same; no sideways scroll
  const z = await device(b, 320);
  xs = await more(z);
  const w = await side(z);
  ok(xs.length > 0 && !xs.some((x) => GONE.test(x)) && w <= 0, "5. 320 wide: その他 without 混んでいる日をならす; no sideways scroll", { xs, w });
  await shut(z);
  ok(!z.errs.length && !z.real.length, "5. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
