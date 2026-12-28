// 日記: taken out at the user's call (2026-12-19: 「91、92をお願い」, tools/REMOVED.md) — 91 週のふりかえりのお知らせ in 日記の設定
// (its heading, お知らせ, 曜日 and 時刻, the words under them, and the notification once a week; journal6 sees none sent);
// 92 この日を送る under the 日記's field. Neither shows, nor a gap for them; the 設定 ends at テンプレート. Kept: the
// お知らせ's record (settings "jnWeekRemind") as it was, テンプレート (saved, put in by its chip), 縦書きで読む and カードにする,
// ☆, the 日記's words. 320 wide and dark: nothing wider than the page. Made-up days and words. No errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (d, hm = "21:00") => Date.parse(`${d}T${hm}:00+09:00`);
const REMIND = { id: "jnWeekRemind", on: true, wd: 6, at: "20:30", updatedAt: T("2026-12-01", "09:00") };
const DATA = {
  journal: [{ id: today, text: "例の日記A", updatedAt: T(today, "20:00") }, { id: "2026-12-17", text: "例の日記B", updatedAt: T("2026-12-17") }],
  settings: [REMIND, { id: "jnTemplate", text: "例のテンプレートA", updatedAt: T("2026-12-01", "09:00") }],
};
const wait = (p, ms) => p.waitForTimeout(ms);
const WORDS = /週のふりかえりのお知らせ|この日を送る|この端末に届きます/;
const words = (p) => p.evaluate((re) => { const r = new RegExp(re); return [...document.querySelectorAll("#sec-journal, #status, #jnSetGroup")].map((n) => n.innerText).filter((t) => r.test(t)).map((t) => t.match(r)[0]); }, WORDS.source);
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const remind = (p) => p.evaluate((P) => JSON.stringify((JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "jnWeekRemind")) || null), P);
const vis = `(e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0`;
const sheet = (p) => p.evaluate((vs) => {
  const vis = eval(vs), view = document.getElementById("jnSetGroup");
  const shown = [...view.children].filter(vis), last = shown[shown.length - 1];
  return { open: vis(view), heads: [...view.querySelectorAll("h3")].filter(vis).map((h) => h.textContent.trim()),
    ids: ["jn6WeekOn", "jn6WeekWd", "jn6WeekAt", "jn6WeekFoot"].filter((id) => document.getElementById(id)),
    forms: view.querySelectorAll("form").length, lastHasTpl: !!last && !!last.querySelector?.("#jnTpl"), lastTag: last ? last.outerHTML.slice(0, 60) : null,
    gap: last ? Math.round(view.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : -1 };
}, vis);
const tools = (p) => p.evaluate((vs) => {
  const vis = eval(vs), btns = [...document.querySelectorAll("#sec-journal button")].filter(vis).map((b) => b.textContent.trim());
  return { send: !!document.getElementById("jn3Send"), row: !!document.getElementById("jn2Tools"), btns,
    tpl: btns.some((t) => t.startsWith("テンプレート")), gone: btns.includes("縦書きで読む") || btns.some((t) => t.includes("☆")), card: btns.includes("カードにする") };
}, vis);
async function device(b, o = {}) {
  const p = await phone(b, at("21:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no errors, the real notification server never asked", { errs: p.errs, real: p.real });
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await seed(p, DATA, "journal"); await wait(p, 1000);
  const before = await remind(p);

  // 1. (92) the 日記's page: no この日を送る, nor its row; テンプレート and カードにする there (縦書きで読む and ☆: taken out, 2026-12-24)
  const t = await tools(p);
  ok((await p.inputValue("#journalText")) === "例の日記A" && !t.send && !t.row && !t.btns.includes("この日を送る"), "1. today's 日記, no この日を送る nor its row", t);
  ok(t.tpl && t.card && !t.gone, "1. kept: テンプレート, カードにする (縦書きで読む and ☆ taken out, 2026-12-24)", t);
  // typing (which showed it before) brings nothing back
  await p.fill("#journalText", "例の日記A。追記"); await p.dispatchEvent("#journalText", "input"); await wait(p, 400);
  const t2 = await tools(p);
  ok(!t2.send && !t2.btns.includes("この日を送る") && !t2.gone && t2.card, "1. typed: still none", t2);
  // back as it was (saved)
  await p.fill("#journalText", "例の日記A"); await p.dispatchEvent("#journalText", "input"); await wait(p, 1600);
  ok(!(await words(p)).length, "1. none of the words taken out on the page", await words(p));
  clean(p, "1");

  // 2. (91) 日記の設定: テンプレート alone, no 週のふりかえりのお知らせ, nothing after it
  await p.click("#jnSettings"); await wait(p, 800);
  await p.evaluate(() => document.getElementById("jnSetGroup").lastElementChild?.scrollIntoView({ block: "end" }));
  const s = await sheet(p);
  ok(s.open && JSON.stringify(s.heads) === '["始める日","テンプレート"]' && !s.ids.length && s.forms === 1, "2. 日記の設定: テンプレート alone; no お知らせ, 曜日, 時刻", s);
  ok(s.lastHasTpl, "2. nothing after テンプレート", s.lastTag);
  ok(!(await words(p)).length, "2. none of the words taken out", await words(p));
  ok((await wide(p)) <= 0, "2. nothing wider than the page", await wide(p));
  // テンプレート as before: shown, saved
  ok((await p.inputValue("#jnTpl")) === "例のテンプレートA", "2. テンプレート: the one saved", await p.inputValue("#jnTpl"));
  await p.fill("#jnTpl", "例のテンプレートB"); await p.dispatchEvent("#jnTpl", "change"); await wait(p, 500);
  const tplSaved = await p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "jnTemplate") || {}).text, P);
  ok(tplSaved === "例のテンプレートB", "2. テンプレート: saved", tplSaved);
  await p.click("#sheetDone"); await wait(p, 600);

  // 3. the お知らせ's record kept as it was (also after a reload)
  ok((await remind(p)) === JSON.stringify(REMIND) && before === JSON.stringify(REMIND), "3. the お知らせ's record (jnWeekRemind) kept as it was", { before, now: await remind(p) });
  await p.reload(); await wait(p, 1200);
  ok((await remind(p)) === JSON.stringify(REMIND), "3. after a reload too", await remind(p));

  // 4. テンプレート's chip puts the new one in, on a day not written
  await p.evaluate(() => { location.hash = "#journal"; }); await wait(p, 400);
  const dayBtn = await p.$("#sec-journal .datenav .dp-btn");
  ok(!!dayBtn, "4. the day's button there");
  await p.evaluate(() => { const ta = document.getElementById("journalText"); ta.value = ""; ta.dispatchEvent(new Event("input", { bubbles: true })); });
  await wait(p, 300);
  const chip = p.locator("#sec-journal button", { hasText: "テンプレート" }).first();
  await chip.click(); await wait(p, 500);
  ok((await p.inputValue("#journalText")).includes("例のテンプレートB"), "4. テンプレート's chip: put in", await p.inputValue("#journalText"));
  ok(!(await tools(p)).send, "4. still no この日を送る");
  clean(p, "2–4");
  await p.close();

  // 5. 320 wide and dark: the same, nothing wider than the page
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await seed(q, DATA, "journal"); await wait(q, 1000);
  const u = await tools(q);
  ok(!u.send && !u.row && !u.gone && u.card && !(await words(q)).length && (await wide(q)) <= 0, "5. 320 dark: no この日を送る, nothing wider than the page", { u, w: await wide(q) });
  await q.click("#jnSettings"); await wait(q, 800);
  const v = await sheet(q);
  ok(v.open && JSON.stringify(v.heads) === '["始める日","テンプレート"]' && !v.ids.length && v.lastHasTpl && !(await words(q)).length && (await wide(q)) <= 0, "5. 320 dark: 日記の設定 テンプレート alone, inside the page", v);
  clean(q, "5");
  await q.close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
