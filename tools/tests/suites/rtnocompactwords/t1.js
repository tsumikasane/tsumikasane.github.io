// ルーティーン (the user's call, 2026-12-12): 「「一覧を名前だけにして、たくさんの項目が一度に見えるようにします。」の文言を
// 削除して」 — the words under コンパクト表示 in the gear. Gone, with nothing left in their place (the お知らせ heading
// follows the switch at an ordinary distance; コンパクト表示 right after できた項目を下へ, whose words are gone too); the switch kept, and it still
// turns the list compact and back, kept with the account. After a reload, 320 wide and dark the same; no errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-01") }];
const DAYS = ["2026-12-10", "2026-12-11"].map((d) => ({ id: d, date: d, done: ["r1"], at: { r1: T(d, "07:10") }, updatedAt: T(d, "21:30") }));
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, settings = [], o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS, settings }, "routine"); await wait(p, 900);
  return p;
}
const WORDS = /一覧を名前だけにして|たくさんの項目が一度に見える/;
const compactOn = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "rtCompact") || {}).on === true, P);
const listCompact = (p) => p.evaluate(() => document.getElementById("rtList").classList.contains("rt4-compact"));
// the gear, open, at コンパクト表示
const look = (p) => p.evaluate(() => {
  const grp = document.getElementById("rtGroup"), sw = document.getElementById("rt4CompactOn"), form = sw?.closest("form");
  const shown = (e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0;
  const nextOf = (e) => { let n = e?.nextElementSibling; while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const next = nextOf(form), fb = form?.getBoundingClientRect(), nb = next?.getBoundingClientRect();
  // what comes right after できた項目を下へ (its words under it: taken out too, 2026-12-12)
  const down = document.getElementById("rt2DownOn")?.closest("form"), dnext = nextOf(down);
  return { text: grp.innerText, switch: shown(sw), label: form?.querySelector("label")?.textContent.trim(),
    next: next ? { tag: next.tagName, text: next.textContent.trim().slice(0, 8), gap: Math.round(nb.top - fb.bottom) } : null,
    downNext: dnext === form, downGap: dnext ? Math.round(dnext.getBoundingClientRect().top - down.getBoundingClientRect().bottom) : null,
    empty: [...grp.children].filter((k) => shown(k) && k.getBoundingClientRect().height > 0 && !k.textContent.trim() && !k.querySelector("input,select,button,svg,img,li")).map((k) => k.tagName + "#" + k.id + "." + k.className),
    wide: document.documentElement.scrollWidth > innerWidth };
});
// the words gone; コンパクト表示 kept; the お知らせ heading right after it, at an ordinary distance; nothing empty
const good = (g) => !WORDS.test(g.text) && g.switch && g.label === "コンパクト表示" && g.next && g.next.tag === "H3" && g.next.text === "お知らせ"
  && g.next.gap >= 0 && g.next.gap <= 48 && g.downNext && g.downGap >= 4 && g.downGap <= 40 && !g.empty.length && !g.wide;
const gear = async (p) => { await p.click("#rtSettings"); await wait(p, 500); await p.locator("#rt4CompactOn").scrollIntoViewIfNeeded(); await wait(p, 200); return look(p); };
const shut = async (p) => { await p.keyboard.press("Escape"); await wait(p, 400); };

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  const g1 = await gear(p);
  // 1. no 「一覧を名前だけにして、…」; the switch kept; お知らせ next, no gap
  ok(!WORDS.test(g1.text), "1. no 「一覧を名前だけにして、たくさんの項目が一度に見えるようにします。」 in the gear", g1);
  ok(good(g1), "1. コンパクト表示's switch kept; the お知らせ heading right after it (no gap, nothing empty); right after できた項目を下へ", g1);
  // 2. it still works: on makes the list compact, kept with the account; off brings it back
  await p.locator("#rt4CompactOn").click(); await wait(p, 500);
  const on2 = { kept: await compactOn(p), list: await listCompact(p), g: await look(p) };
  ok(on2.kept && on2.list && good(on2.g), "2. turned on: the list compact, kept with the account; still no words", on2);
  await p.locator("#rt4CompactOn").click(); await wait(p, 500);
  const off2 = { kept: await compactOn(p), list: await listCompact(p) };
  ok(!off2.kept && !off2.list, "2. turned off: the list back", off2);
  await shut(p);
  // 3. after a reload: the same
  await p.reload(); await wait(p, 900);
  const g3 = await gear(p);
  ok(good(g3), "3. after a reload: the same", g3);
  await shut(p);
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. on from before, 320 wide, dark: the list compact, no words, no gap, no sideways scroll
  const q = await device(b, [{ id: "rtCompact", on: true, updatedAt: T("2026-12-01") }], { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const list4 = await listCompact(q), g4 = await gear(q);
  ok(list4 && good(g4), "4. 320 wide, dark, on from before: the list compact; no words, no gap; no sideways scroll", { list4, g4 });
  await shut(q);
  ok(!q.errs.length && !q.real.length, "4. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
