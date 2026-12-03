// ToDo: 「○ 件を追加」 taken out at the user's call, 2026-12-03 (「全部やって」 to the offers, the 8th; with it the words under
// the name, 「○ 行を、それぞれ別のToDoとして追加します。」, and 1件にまとめる). A new ToDo's name pasted on several lines is one
// ToDo, its lines run into one name (the marks they begin with taken off); 追加 says 追加, the message its name; with a 期限,
// one as well; a line alone as before. 1行目を名前、残りをサブタスクにする and ほかのアプリから取り込む (a line a ToDo, its
// 「○ 件を追加」) kept. できることの一覧 without いつものセット (the 9th), 何件もまとめて pointing to 取り込む. No sideways scroll
// at 320 wide; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const byText = async (p, text) => (await ls(p, "todos")).filter((t) => t.text === text);
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-03", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = { todos: [{ id: "c", text: "メールに返信", done: false, createdAt: T0 }] };
const GONE = ["行を、それぞれ別のToDoとして追加します。", "1件にまとめる", "件を追加", "いつものセット"];
const menu = async (p, words) => { await p.click("#todoMore"); await wait(p, 300); await p.locator("#todoMenuGroup button", { hasText: words }).first().click(); await wait(p, 700); };
const closeSheet = async (p) => {
  for (let i = 0; i < 6 && (await p.evaluate(() => document.getElementById("daySheet")?.open || document.querySelectorAll("dialog[open]").length > 0)); i++) {
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) await p.click("#discardYes");
    else await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); if (b) b.click(); else document.querySelector("dialog[open]")?.close(); });
    await wait(p, 600);
  }
};
// as a list is pasted in (the field trims its lines as they come)
const paste = (p, v) => p.evaluate((v) => { const t = document.getElementById("todoText"); t.focus(); t.value = v; t.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" })); }, v);
const setDue = (p, d) => p.evaluate((d) => { const x = document.getElementById("todoDue"); x.value = d; x.dispatchEvent(new Event("input", { bubbles: true })); x.dispatchEvent(new Event("change", { bubbles: true })); }, d);
const form = (p) => p.evaluate((GONE) => {
  const f = document.getElementById("todoForm"), save = document.getElementById("todoSave"), note = document.getElementById("todoLinesText"), steps = document.getElementById("todoAsSteps");
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none" && n.getClientRects().length > 0;
  const box = f.closest("dialog") || document.body;
  return { save: save.textContent, off: save.disabled, note: shown(note) ? note.textContent : "", asSteps: shown(steps), join: !!document.getElementById("todoJoin"), pick: !!document.getElementById("todoSetPick"),
    gone: GONE.filter((w) => f.innerText.includes(w)), wide: document.documentElement.scrollWidth > innerWidth || box.scrollWidth > box.clientWidth + 1 };
}, GONE);
async function device(b, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); return x.abort(); });
  await seed(p, DATA, "todo"); await wait(p, 800);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. a list pasted in: 追加 as it is, no 「○ 行を、それぞれ別のToDoとして追加します。」 nor 1件にまとめる; one ToDo, its lines
  // run into one name (the ・ they begin with taken off), the message its name
  await p.click("#todoAdd"); await wait(p, 800);
  await paste(p, "・牛乳\n・卵\n・パン"); await wait(p, 300);
  let f = await form(p);
  ok(f.save === "追加" && !f.off && !f.note && !f.join && !f.gone.length, "1a. three lines pasted: 追加 as it is (no 「3 件を追加」), no words for a ToDo a line, no 1件にまとめる", f);
  ok(f.asSteps, "1b. 1行目を名前、残りをサブタスクにする still there", f);
  await p.screenshot({ path: out + "/todooffer.png" });
  await p.click("#todoSave"); await wait(p, 800);
  const st1 = await status(p);
  ok(st1.includes(flat("「牛乳 卵 パン」を追加しました")), "1c. said with its name", st1);
  await closeSheet(p);
  const milk = await byText(p, "牛乳 卵 パン");
  ok(milk.length === 1 && !(await byText(p, "牛乳")).length && !(await byText(p, "卵")).length && !(await byText(p, "パン")).length, "1d. one ToDo, 牛乳 卵 パン; none a line", (await ls(p, "todos")).map((t) => t.text));
  // 2. 1行目を名前、残りをサブタスクにする: as before
  await p.click("#todoAdd"); await wait(p, 800);
  await paste(p, "買い物\n・洗剤\n・電池"); await wait(p, 300);
  await p.click("#todoAsSteps"); await wait(p, 300);
  ok((await p.inputValue("#todoText")) === "買い物", "2a. 1行目を名前: the name its first line", await p.inputValue("#todoText"));
  await p.click("#todoSave"); await wait(p, 800);
  await closeSheet(p);
  const shop = (await byText(p, "買い物"))[0];
  ok(shop && JSON.stringify((shop.steps || []).map((s) => s.text)) === '["洗剤","電池"]' && !(await byText(p, "洗剤")).length, "2b. the rest its steps, as before", shop?.steps);
  // 3. with a 期限: one ToDo too
  await p.click("#todoAdd"); await wait(p, 800);
  await paste(p, "- 傘を返す\n- 本を返す"); await wait(p, 200);
  await setDue(p, "2026-12-05"); await wait(p, 300);
  f = await form(p);
  ok(f.save === "追加" && !f.gone.length, "3a. with a 期限: 追加 as it is", f);
  await p.click("#todoSave"); await wait(p, 800);
  await closeSheet(p);
  const ret = await byText(p, "傘を返す 本を返す");
  ok(ret.length === 1 && ret[0].due === "2026-12-05" && !(await byText(p, "傘を返す")).length, "3b. one ToDo with its 期限", ret);
  // 4. a line alone: as before (what it begins with kept)
  await p.click("#todoAdd"); await wait(p, 800);
  await paste(p, "・図書館に本を返す"); await wait(p, 300);
  f = await form(p);
  ok(f.save === "追加" && !f.asSteps && !f.note, "4a. a line alone: 追加, nothing under the name", f);
  await p.click("#todoSave"); await wait(p, 800);
  await closeSheet(p);
  ok((await byText(p, "・図書館に本を返す")).length === 1, "4b. a line alone: added as it was written", (await ls(p, "todos")).map((t) => t.text));
  // 5. ほかのアプリから取り込む: a line a ToDo, its 「○ 件を追加」, kept
  await menu(p, "ほかのアプリから取り込む");
  await p.fill(".td6-imp-ta", "郵便を出す\n電球を替える\n"); await wait(p, 400);
  const imp = p.locator(".td6-imp-out button", { hasText: "2 件を追加" });
  ok((await imp.count()) === 1, "5a. ほかのアプリから取り込む: 「2 件を追加」 there");
  await imp.click(); await wait(p, 800);
  ok((await byText(p, "郵便を出す")).length === 1 && (await byText(p, "電球を替える")).length === 1 && (await status(p)).includes("ToDoを2件取り込みました"), "5b. a ToDo a line, as before", await status(p));
  await closeSheet(p);
  // 6. できることの一覧: no いつものセット; 何件もまとめて points to 取り込む
  await menu(p, "できることの一覧");
  const guide = await p.evaluate(() => document.querySelector("dialog[open]")?.innerText || "");
  ok(guide.includes("ToDoでできること") && !guide.includes("いつものセット"), "6a. できることの一覧: no いつものセット", guide.slice(0, 200));
  ok(flat(guide).includes("何件もまとめて") && flat(guide).includes(flat("「その他」の「ほかのアプリから取り込む」に、1行に1件で貼り付け")) && !flat(guide).includes(flat("1行に1件で貼り付け。ほかのアプリからは")), "6b. 何件もまとめて: to ほかのアプリから取り込む (no 「1行に1件で貼り付け。」 for the new ToDo's name)");
  await closeSheet(p);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  // 7. at 320 wide: the new ToDo's sheet with a list pasted, without sideways scroll
  const q = await device(b, 320);
  await q.click("#todoAdd"); await wait(q, 800);
  await paste(q, "・とても長い名前の買い物リストの1行目\n・とても長い名前の買い物リストの2行目\n・3行目"); await wait(q, 300);
  const f7 = await form(q);
  ok(!f7.wide && f7.save === "追加" && f7.asSteps, "7. at 320 wide: no sideways scroll, 追加 as it is", f7);
  await q.screenshot({ path: out + "/todooffer-320.png" });
  ok(!q.errs.length && !q.real.length, "7. no page errors there", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
