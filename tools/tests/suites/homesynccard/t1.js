// つみあげる：記録が1つもないときのカード (the user's call, 2026-12-07: 「つみあげるページの記録を戻すにはタイルの「同期を
// 使っていたなら、ログインすると記録がそろいます。前に「記録を書き出す」で作ったファイルがあれば、読み込んで記録を戻せます。
// はじめて使うなら、このまま下から記録していけば大丈夫です。」の文言を削除して」, the words alone, and 「つみあげるページの記録を
// 戻すタイルのタイトルを「同期する・読み込む」に修正して」): with no records at all, the card's name 同期する・読み込む, 記録を
// 戻すには and the words nowhere; its two buttons kept, 同期でログインする opening 同期's page and ファイルから読み込む the
// file picker (in 記録's settings), as before; with a record, no card, as before. 320 wide: the same, no sideways scroll.
// 同期 the tests' own fake (sync1/fake.js), never Firebase; no errors; the real notification server never asked
// (the card on つみかさね's page since the user's call, 2026-12-09: 「同期する・読み込むタイルをつみかさねページのほうに移して」;
// looked at there)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const FAKE = require("../sync1/fake");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const NAME = "同期する・読み込む", OLD = "記録を戻すには";
const GONE = ["ログインすると記録がそろいます", "で作ったファイルがあれば", "読み込んで記録を戻せます", "はじめて使うなら", "記録していけば大丈夫です"];
const T = (d) => Date.parse(`${d}T09:00:00+09:00`);
async function device(b, data = {}, o = {}, hash = "tsumi") {
  const p = await phone(b, at("10:00", "2026-12-07"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(FAKE);
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.context().route(/firebase|googleapis|gstatic/, (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, hash); await wait(p, 1000); // (つみかさね's page, where the card is since 2026-12-09)
  return p;
}
// the card: shown, what is in it (its parts), its name, the buttons showing; the words and the old name anywhere on the
// page; sideways scroll
const card = (p) => p.evaluate(({ GONE, OLD }) => {
  const x = document.getElementById("emptyHint"), page = document.body.innerText;
  return { shown: !!x && !x.hidden && x.offsetParent !== null, kids: x ? [...x.children].map((c) => c.tagName.toLowerCase() + (c.className ? "." + c.className : "")) : null,
    name: x?.querySelector("strong")?.textContent ?? null, text: !!x?.querySelector(".nudge-text"),
    btns: x ? [...x.querySelectorAll("button")].filter((b) => !b.hidden).map((b) => b.textContent.trim()) : null,
    said: GONE.filter((w) => page.includes(w) || (x?.textContent || "").includes(w)), old: page.includes(OLD) || (x?.textContent || "").includes(OLD),
    side: document.documentElement.scrollWidth - innerWidth };
}, { GONE, OLD });
const bare = (c) => c.shown && J(c.kids) === J(["strong", "div.notice-actions"]) && c.name === NAME && !c.text && J(c.btns) === J(["同期でログインする", "ファイルから読み込む"])
  && !c.said.length && !c.old && c.side <= 0;

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, no records: 同期する・読み込む, its two buttons under it, no words; 記録を戻すには nowhere
  const p = await device(b);
  let c = await card(p);
  ok(bare(c), "1. no records: 同期する・読み込む and its two buttons alone (no 「同期を使っていたなら、…大丈夫です。」)", c);

  // 2. 同期でログインする: 同期's page, its form to sign in
  await p.click("#emptySync"); await wait(p, 900);
  const sync = await p.evaluate(() => ({ tab: document.documentElement.dataset.tab, form: !!document.getElementById("syncOut") && !document.getElementById("syncOut").hidden }));
  ok(sync.tab === "sync" && sync.form, "2. 同期でログインする: 同期's page, its form to sign in", sync);

  // 3. ファイルから読み込む: the file picker, from 記録's settings
  const q = await device(b);
  const [fc] = await Promise.all([q.waitForEvent("filechooser", { timeout: 5000 }).catch(() => null), q.click("#emptyImport")]);
  await wait(q, 600);
  const tab = await q.evaluate(() => document.documentElement.dataset.tab);
  ok(!!fc && tab === "tsumi", "3. ファイルから読み込む: the file picker, from 記録's settings", { picker: !!fc, tab });

  // 4. a record kept (a ToDo): no card, as before
  const r = await device(b, { todos: [{ id: "t1", text: "レポートを出す", done: false, createdAt: T("2026-12-06"), updatedAt: T("2026-12-06") }] });
  c = await card(r);
  ok(!c.shown && !c.said.length && !c.old, "4. a record kept: no card, as before", c);

  // 5. 320 wide, no records: as at 1, no sideways scroll
  const s = await device(b, {}, { viewport: { width: 320, height: 700 } });
  c = await card(s);
  ok(bare(c), "5. 320 wide: 同期する・読み込む and its two buttons alone; no sideways scroll", c);

  // 6. no errors; neither Firebase nor the real notification server asked
  const all = [p, q, r, s];
  ok(all.every((x) => !x.errs.length && !x.real.length), "6. no page errors, neither Firebase nor the real notification server asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
