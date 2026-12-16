// つみかさね (the user's call, 2026-12-16, 「最近削除した項目の機能は消さず、バックアップと記録の設定の中に移して」): the
// row of 最近削除した項目, at the foot of the つみかさね page, moved into バックアップと記録の設定, the first row under
// データの削除 (above すべてのデータを削除). A ToDo deleted (made up): on the page no such row, バックアップと記録の設定
// alone in its card; in the sheet the row with its count; pressed: the sheet closed, 最近削除した項目 open with the ToDo,
// back to つみかさね; 戻す brings it back to the ToDos, the count gone. Light, dark, 320 wide; nothing out sideways. No
// errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-16", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const TODO = { id: "x1", text: "例のレポート", createdAt: T("2026-12-14", "09:00") };
const DATA = () => ({ todos: [], deleted: [{ id: "todos/x1", store: "todos", rid: "x1", at: T(today, "11:00"), data: TODO }] });
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const sheet = (p) => p.evaluate(() => {
  const vis = (e) => !!e && !e.hidden && e.getClientRects().length > 0, btn = document.getElementById("trashBtn"), ul = btn.closest("ul"), head = ul.previousElementSibling;
  return { shown: vis(btn), inBackup: !!btn.closest("#backupGroup"), head: head?.matches("h3.group-head") ? head.textContent.trim() : null,
    rows: [...ul.children].map((li) => li.querySelector("button")?.id), label: btn.getAttribute("aria-label"), open: !!document.querySelector("dialog[open]") };
});
async function run(b, name, opts) {
  const p = await device(b, opts);
  await seed(p, DATA(), "tsumi"); await wait(p, 1500);
  // the page: no 最近削除した項目, バックアップと記録の設定 alone in its card
  const pg = await p.evaluate(() => {
    const vis = (e) => !!e && !e.hidden && e.getClientRects().length > 0, sec = document.getElementById("sec-tsumi"), set = document.getElementById("recSettings");
    return { trash: !!sec.querySelector("#trashBtn") || vis(document.getElementById("trashBtn")), text: sec.innerText.includes("最近削除した項目"),
      card: [...set.closest("ul").children].map((li) => li.querySelector("button")?.id), set: vis(set) };
  });
  ok(!pg.trash && !pg.text && pg.set && pg.card.join() === "recSettings", `${name}: the page: no 最近削除した項目; バックアップと記録の設定 alone in its card`, pg);
  const w1 = await wide(p);
  // バックアップと記録の設定: the row, first under データの削除, with its count
  await p.click("#recSettings"); await wait(p, 900);
  const s = await sheet(p);
  ok(s.open && s.shown && s.inBackup && s.head === "データの削除" && s.rows.join() === "trashBtn,wipeBtn" && s.label === "最近削除した項目、1 件",
    `${name}: in バックアップと記録の設定, first under データの削除 (above すべてのデータを削除), 1 件`, s);
  await p.locator("#trashBtn").scrollIntoViewIfNeeded(); const w2 = await wide(p);
  // pressed: the sheet closed, 最近削除した項目 with the ToDo, back to つみかさね
  await p.click("#trashBtn"); await wait(p, 900);
  const bin = await p.evaluate(() => ({ open: !!document.querySelector("dialog[open]"), shown: !document.getElementById("sec-trash").hidden,
    rows: [...document.querySelectorAll("#trashList li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()), back: document.getElementById("backBtn")?.getAttribute("aria-label") }));
  ok(!bin.open && bin.shown && bin.rows.some((r) => r.includes("例のレポート")) && bin.back === "つみかさねに戻る", `${name}: pressed: the sheet closed, 最近削除した項目 with the ToDo, back to つみかさね`, bin);
  const w3 = await wide(p);
  // 戻す: back with the ToDos
  await p.click('#trashList button[aria-label="「例のレポート」を戻す"]'); await wait(p, 800);
  const del = (await ls(p, "deleted")).length, todos = (await ls(p, "todos")).map((x) => x.text);
  ok(del === 0 && todos.includes("例のレポート"), `${name}: 戻す: the ToDo back`, { del, todos });
  await p.click("#backBtn"); await wait(p, 800);
  ok(await p.evaluate(() => !document.getElementById("sec-tsumi").hidden), `${name}: back: つみかさね`);
  await p.click("#recSettings"); await wait(p, 900);
  ok((await sheet(p)).label === "最近削除した項目", `${name}: the count gone`, (await sheet(p)).label);
  ok(!w1 && !w2 && !w3, `${name}: nothing out sideways`);
  ok(!p.errs.length && !p.real.length, `${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await run(b, "light", {});
  await run(b, "dark", { colorScheme: "dark" });
  await run(b, "320", { viewport: { width: 320, height: 700 } });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
