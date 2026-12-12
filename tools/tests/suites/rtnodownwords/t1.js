// ルーティーン (the user's call, 2026-12-12): 「「チェックした項目を、一覧の下にまとめます。まだの項目が上に来ます。」の文言を
// 削除して」 — the words under できた項目を下へ in the gear. Gone, with nothing left in their place (コンパクト表示 right
// after it, at the distance between two switches); できた項目を下へ's switch kept, and it still sends the checked items
// below and back, kept with the account; the other words under the ふるえ switch kept. After a reload, 320 wide and dark
// the same; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-01") }];
// today: ストレッチ done, 読書 not yet
const DAYS = [{ id: today, date: today, done: ["r1"], at: { r1: T(today, "07:10") }, updatedAt: T(today, "07:10") }];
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
const WORDS = /チェックした項目を、一覧の下にまとめます|まだの項目が上に来ます/;
const downOn = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "rtDoneDown") || {}).on === true, P);
const names = (p) => p.evaluate(() => [...document.querySelectorAll("#rtList .rt-name")].map((i) => i.value).join(","));
// the gear, open, at できた項目を下へ
const look = (p) => p.evaluate(() => {
  const grp = document.getElementById("rtGroup"), sw = document.getElementById("rt2DownOn"), form = sw?.closest("form");
  const shown = (e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0;
  const nextOf = (e) => { let n = e?.nextElementSibling; while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const next = nextOf(form), fb = form?.getBoundingClientRect(), nb = next?.getBoundingClientRect();
  // two switches one under the other elsewhere in the gear (週のまとめ, 連続を守る): the distance between them
  const wk = document.getElementById("rt3WeekForm"), gd = document.getElementById("rt4GuardForm");
  const usual = wk && gd && nextOf(wk) === gd ? Math.round(gd.getBoundingClientRect().top - wk.getBoundingClientRect().bottom) : null;
  return { text: grp.innerText, switch: shown(sw), label: form?.querySelector("label")?.textContent.trim(),
    next: next ? { compact: !!next.querySelector("#rt4CompactOn"), gap: Math.round(nb.top - fb.bottom) } : null, usual,
    vib: [...grp.querySelectorAll("p.group-foot")].some((x) => shown(x) && /ふるえ|ふるわせ|振動/.test(x.previousElementSibling?.textContent || "")),
    empty: [...grp.children].filter((k) => shown(k) && k.getBoundingClientRect().height > 0 && !k.textContent.trim() && !k.querySelector("input,select,button,svg,img,li")).map((k) => k.tagName + "#" + k.id + "." + k.className),
    wide: document.documentElement.scrollWidth > innerWidth };
});
// the words gone; できた項目を下へ kept; コンパクト表示 right after it, at the distance between two switches; ふるえ's words kept; nothing empty
const good = (g) => !WORDS.test(g.text) && g.switch && g.label === "できた項目を下へ" && g.next && g.next.compact
  && g.usual !== null && g.next.gap === g.usual && g.vib && !g.empty.length && !g.wide;
const gear = async (p) => { await p.click("#rtSettings"); await wait(p, 500); await p.locator("#rt2DownOn").scrollIntoViewIfNeeded(); await wait(p, 200); return look(p); };
const shut = async (p) => { await p.keyboard.press("Escape"); await wait(p, 400); };

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  ok((await names(p)) === "ストレッチ,読書", "0. (the list as it was put: ストレッチ done first, 読書 not yet)", await names(p));
  const g1 = await gear(p);
  // 1. no 「チェックした項目を、…」; the switch kept; コンパクト表示 right after it
  ok(!WORDS.test(g1.text), "1. no 「チェックした項目を、一覧の下にまとめます。まだの項目が上に来ます。」 in the gear", g1);
  ok(good(g1), "1. できた項目を下へ's switch kept; コンパクト表示 right after it, as between two switches (no gap, nothing empty)", g1);
  // 2. it still works: on sends ストレッチ (done) below, kept with the account; off brings it back
  await p.locator("#rt2DownOn").click(); await wait(p, 500);
  await shut(p);
  const on2 = { kept: await downOn(p), names: await names(p) };
  ok(on2.kept && on2.names === "読書,ストレッチ", "2. turned on: the done item goes below, kept with the account", on2);
  const g2 = await gear(p);
  ok(good(g2), "2. still no words, no gap", g2);
  await p.locator("#rt2DownOn").click(); await wait(p, 500);
  await shut(p);
  const off2 = { kept: await downOn(p), names: await names(p) };
  ok(!off2.kept && off2.names === "ストレッチ,読書", "2. turned off: the list back", off2);
  // 3. after a reload: the same
  await p.reload(); await wait(p, 900);
  const g3 = await gear(p);
  ok(good(g3), "3. after a reload: the same", g3);
  await shut(p);
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. on from before, 320 wide, dark: the done item below; no words, no gap, no sideways scroll
  const q = await device(b, [{ id: "rtDoneDown", on: true, updatedAt: T("2026-12-01") }], { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const n4 = await names(q), g4 = await gear(q);
  ok(n4 === "読書,ストレッチ" && good(g4), "4. 320 wide, dark, on from before: the done item below; no words, no gap; no sideways scroll", { n4, g4 });
  await shut(q);
  ok(!q.errs.length && !q.real.length, "4. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
