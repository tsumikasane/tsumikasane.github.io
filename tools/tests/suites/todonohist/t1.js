// ToDo (the user's call, 2026-12-06: 「Todoのその他の「さっきの操作（○）」機能を削除して」 (数字は○にしています), asked twice): その他 has no
// 「さっきの操作（…）」 however many things were just done on ToDo's page (a sheet saved, one checked off, one deleted), nor
// できることの一覧 its row under 整理する (売り場ごと and 繰り返しのToDo, either side of it, kept). What was done stays done,
// its message showing as before (alone, no 元に戻す); the one deleted kept in 最近削除した項目. その他's others kept
// (完了のふりかえり, できることの一覧). No sideways scroll at 320 wide; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const todo = async (p, id) => (await ls(p, "todos")).find((t) => t.id === id) || null;
const DAY = "2026-12-06", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = () => ({ todos: [
  { id: "a", text: "レポートを出す", done: false, due: DAY, createdAt: T0 },
  { id: "b", text: "部屋の掃除", done: false, due: DAY, createdAt: T0 + 1 },
  { id: "c", text: "本を返す", done: false, due: "", createdAt: T0 + 2 },
] });
// the message showing: its words and buttons
const msg = (p) => p.evaluate(() => { const t = document.querySelector("#status.show, #sheetStatus.show"); return t ? { text: t.textContent, buttons: t.querySelectorAll("button").length } : null; });
// その他's items (the menu opened, then closed)
async function menuItems(p) {
  await p.click("#todoMore"); await wait(p, 400);
  const items = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent.trim()));
  await p.keyboard.press("Escape"); await wait(p, 400);
  return items;
}
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
async function device(b, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 800);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. three things done on ToDo's page: a sheet saved, one checked off, one deleted; each said, alone, and kept
  await p.click('#todoList [data-edit="a"]'); await wait(p, 800);
  await p.fill("#reText", "レポートを出す（第3章）");
  await p.click("#recSave"); await wait(p, 700);
  let m = await msg(p);
  ok(!!m && m.text.includes("保存しました") && !m.buttons && (await todo(p, "a"))?.text === "レポートを出す（第3章）", "1. saved: said, alone; kept", { m, a: await todo(p, "a") });
  await wait(p, 600);
  await p.click('#todoList [data-check="b"]'); await wait(p, 900);
  ok((await todo(p, "b"))?.done === true, "1. checked off: done", await todo(p, "b"));
  await p.click('#todoList [data-edit="c"]'); await wait(p, 800);
  await p.click("#recDelete"); await wait(p, 250); await p.click("#recDelete"); await wait(p, 800);
  m = await msg(p);
  const del = (await ls(p, "deleted")).find((x) => x.store === "todos" && x.rid === "c");
  ok(!!m && m.text.includes("削除しました") && !m.buttons && !(await todo(p, "c")) && !!del, "1. deleted: said, alone; gone, kept in 最近削除した項目", { m, del });

  // 2. その他: no さっきの操作; 完了のふりかえり and できることの一覧 there
  let items = await menuItems(p);
  ok(items.length > 0 && !items.some((t) => t.includes("さっきの操作")), "2. その他: no さっきの操作", items);
  ok(items.includes("完了のふりかえり") && items.includes("できることの一覧"), "2. 完了のふりかえり and できることの一覧 kept", items);
  ok(!(await p.evaluate(() => document.getElementById("todoMenu").open)), "2. その他 closed again");

  // 3. できることの一覧: no さっきの操作 under 整理する; 売り場ごと and 繰り返しのToDo there
  await p.click("#todoMore"); await wait(p, 400);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await wait(p, 900);
  const guide = await p.evaluate(() => document.getElementById("tdPanelBody")?.innerText || "");
  const all = await p.evaluate(() => document.getElementById("tdPanelBody")?.textContent || ""); // hidden parts too
  ok(guide.includes("整理する") && guide.includes("売り場ごと") && guide.includes("繰り返しのToDo"), "3. できることの一覧: 整理する's 売り場ごと and 繰り返しのToDo kept", guide.slice(0, 160));
  ok(!all.includes("さっきの操作") && !all.includes("最近の操作を、あとからでも元に戻せます"), "3. できることの一覧: no さっきの操作");
  for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); }
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 4. 320 wide: done again (a sheet saved), その他 has no さっきの操作; no sideways scroll
  const z = await device(b, 320);
  await z.click('#todoList [data-edit="b"]'); await wait(z, 800);
  await z.fill("#reText", "部屋の掃除（机まわり）");
  await z.click("#recSave"); await wait(z, 700);
  items = await menuItems(z);
  ok((await todo(z, "b"))?.text === "部屋の掃除（机まわり）" && items.length > 0 && !items.some((t) => t.includes("さっきの操作")) && (await side(z)) <= 0, "4. 320 wide: saved, no さっきの操作, no sideways scroll", { items, side: await side(z), b: await todo(z, "b") });
  ok(!z.errs.length && !z.real.length, "4. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
