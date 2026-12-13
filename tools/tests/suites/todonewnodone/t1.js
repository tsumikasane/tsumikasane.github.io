// ToDo (the user's call, 2026-12-09: 「Todoの「やったこととして記録」機能を削除して」): the new ToDo's sheet has no
// 「やったこととして記録」 under the name, before a name is typed or after, opened by ＋ or by その他's 「やったことを記録」
// (kept: it opens the new ToDo). 追加 puts the ToDo in to do, as ever: said so, in すべて, not in 完了. Kept: the ToDos
// done before (those it put in were done ToDos like these), in 完了. できることの一覧 has no やったこととして記録 row, the
// rows beside it kept. No sideways scroll at 320 wide; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const GONE = "やったこととして記録";
const DAY = "2026-12-09", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const todo = (id, text, o = {}) => ({ id, text, done: false, createdAt: T0 - 86400e3, ...o });
const DATA = () => ({
  todos: [todo("a", "レポートを出す", { due: DAY }), todo("b", "英単語 50語"),
    todo("d", "母に電話", { done: true, doneAt: T0 - 3600e3, createdAt: T0 - 3600e3 })], // (done before, as one it put in was)
});
// the new ToDo's sheet: up, the name typed, its 追加, and やったこととして記録 anywhere there (or its code: the row, its style)
const sheet = (p) => p.evaluate((GONE) => {
  const shown = (x) => !!x && !x.hidden && getComputedStyle(x).display !== "none" && x.getClientRects().length > 0;
  const t = document.getElementById("todoText"), save = document.getElementById("todoSave");
  const css = [...document.styleSheets].some((ss) => { try { return [...ss.cssRules].some((r) => (r.selectorText || "").includes("td4-done-row")); } catch { return false; } });
  return { up: shown(t), name: t.value, save: shown(save) ? save.textContent.trim() : null,
    row: !!document.getElementById("todoDoneRow") || !!document.getElementById("todoDoneNow") || css,
    said: document.getElementById("todoForm").innerText.includes(GONE) || [...document.querySelectorAll("button")].some((x) => shown(x) && x.textContent.includes(GONE)) };
}, GONE);
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜"));
const ids = (p) => p.evaluate(() => [...document.querySelectorAll("#todoList [data-check]")].map((c) => c.dataset.check).sort().join(" "));
const part = async (p, k) => { await p.click(`#todoParts [data-part="${k}"]`); await wait(p, 600); };
const close = async (p) => { await p.evaluate(() => ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden)?.click()); await wait(p, 700); };
const items = async (p) => { await p.click("#todoMore"); await wait(p, 400); return p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim())); };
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
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. ＋'s new ToDo, nothing typed: no やったこととして記録 (nor its row and style)
  await p.click("#todoAdd"); await wait(p, 800);
  let s = await sheet(p);
  ok(s.up && s.name === "" && !s.row && !s.said, "1. ＋'s new ToDo, nothing typed: no やったこととして記録", s);

  // 2. a name typed: none still; 追加 there
  await p.fill("#todoText", "切符を買う"); await wait(p, 300);
  s = await sheet(p);
  ok(s.up && !s.row && !s.said && s.save === "追加", "2. a name typed: still no やったこととして記録; 追加 there", s);

  // 3. 追加: put in to do (not done), said so; the sheet left for the next one, none there
  await p.click("#todoSave"); await wait(p, 800);
  const x = (await ls(p, "todos")).filter((t) => t.text === "切符を買う"), said = await status(p);
  ok(x.length === 1 && x[0].done === false && !x[0].doneAt && said.includes("「切符を買う」を追加しました") && !said.includes(GONE), "3. 追加: put in to do, not done; said so", { x, said });
  s = await sheet(p);
  ok(s.up && s.name === "" && !s.row && !s.said, "3. the sheet left for the next one: none there", s);
  await close(p);

  // 4. すべて: it is there to do; 完了: the one done before kept, not it
  const want = ["a", "b", x[0]?.id].sort().join(" ");
  ok((await ids(p)) === want, "4. すべて: 切符を買う there to do, with the others", { ids: await ids(p), want });
  await part(p, "done");
  ok((await ids(p)) === "d" && (await ls(p, "todos")).find((t) => t.id === "d")?.done === true, "4. 完了: 母に電話 (done before) kept there; 切符を買う not", await ids(p));
  await part(p, "open");

  // 5. その他's 「やったことを記録」 kept: it opens the new ToDo, none there before or after a name is typed
  const m = await items(p);
  ok(m.includes("やったことを記録") && !m.some((t) => t.includes(GONE)), "5. その他: 「やったことを記録」 kept", m);
  await p.locator("#todoMenuGroup button", { hasText: "やったことを記録" }).first().click(); await wait(p, 800);
  s = await sheet(p);
  ok(s.up && s.name === "" && !s.row && !s.said, "5. it opens the new ToDo: no やったこととして記録 there", s);
  await p.fill("#todoText", "保険証を用意する"); await wait(p, 300);
  s = await sheet(p);
  ok(s.up && !s.row && !s.said && s.save === "追加", "5. a name typed there: none either", s);
  await p.fill("#todoText", ""); await wait(p, 200);
  await close(p);

  // 6. できることの一覧: no やったこととして記録 row; those beside it kept
  await items(p);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await wait(p, 800);
  const g = await p.evaluate(() => [...document.querySelectorAll(".td9-guide li strong")].map((x) => x.textContent.trim()));
  const page = await p.evaluate(() => document.getElementById("tdPanelBody").innerText);
  ok(g.length > 10 && !g.includes(GONE) && !page.includes(GONE) && ["新しいToDo", "よく追加するToDo"].every((w) => g.includes(w)),
    "6. できることの一覧: no やったこととして記録; 新しいToDo・よく追加するToDo kept (何件もまとめて: gone with ほかのアプリから取り込む, 2026-12-13)", g);
  await close(p);
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. 320 wide: a name typed in the new ToDo, none there, no sideways scroll
  const z = await device(b, 320);
  await z.click("#todoAdd"); await wait(z, 800);
  await z.fill("#todoText", "図書館の本を返す"); await wait(z, 300);
  const s2 = await sheet(z), w = await side(z);
  ok(s2.up && !s2.row && !s2.said && w <= 0, "7. 320 wide: no やったこととして記録, no sideways scroll", { s2, w });
  ok(!z.errs.length && !z.real.length, "7. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
