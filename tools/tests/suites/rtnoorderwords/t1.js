// ルーティーン (the user's call, 2026-12-12): 「「≡ を上下にドラッグすると、順番を変えられます。つみあげるのページのタイルに
// は、上の3つが出ます。」の文言を削除して」 — the words under 並べ替え in the gear. Gone, with nothing left in their place
// (できた項目を下へ right under the list, at the distance between two switches; the hidden 「ふだんやる時刻の順に並べる」
// still between them); the order kept working: ≡ moved by the keyboard and dragged, kept with the account, the ≡'s words
// for VoiceOver kept. After a reload, 320 wide and dark the same; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-01") },
  { id: "r3", name: "夜ふかし", order: 2, createdAt: T("2026-12-01") }];
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS }, "routine"); await wait(p, 900);
  return p;
}
const WORDS = /上下にドラッグすると|順番を変えられます|上の3つが出ます|つみあげるのページのタイルには/;
const order = (p) => p.evaluate(() => [...document.querySelectorAll("#rtOrderList li")].map((li) => li.dataset.key).join(","));
const kept = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "routines") || "[]").slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((r) => r.id).join(","), P);
// the gear, open, at 並べ替え
const look = (p) => p.evaluate(() => {
  const grp = document.getElementById("rtGroup"), ul = document.getElementById("rtOrderList"), down = document.getElementById("rt2DownOn")?.closest("form");
  const shown = (e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0;
  const nextOf = (e) => { let n = e?.nextElementSibling; while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const next = nextOf(ul), ub = ul.getBoundingClientRect(), nb = next?.getBoundingClientRect();
  // two switches one under the other elsewhere in the gear (週のまとめ, 連続を守る): the distance between them
  const wk = document.getElementById("rt3WeekForm"), gd = document.getElementById("rt4GuardForm");
  const usual = wk && gd && nextOf(wk) === gd ? Math.round(gd.getBoundingClientRect().top - wk.getBoundingClientRect().bottom) : null;
  const bt = document.getElementById("rt6ByTime");
  return { text: grp.innerText, head: ul.previousElementSibling?.textContent.trim(), rows: ul.children.length, shownList: shown(ul),
    grips: [...ul.querySelectorAll(".grip")].map((g) => g.getAttribute("aria-label")),
    next: next ? { down: next === down, gap: Math.round(nb.top - ub.bottom) } : null, usual,
    byTime: !!bt && ul.nextElementSibling === bt && bt.nextElementSibling === down,
    empty: [...grp.children].filter((k) => shown(k) && k.getBoundingClientRect().height > 0 && !k.textContent.trim() && !k.querySelector("input,select,button,svg,img,li")).map((k) => k.tagName + "#" + k.id + "." + k.className),
    wide: document.documentElement.scrollWidth > innerWidth };
});
// the words gone; 並べ替え and its list kept, with ≡'s words for VoiceOver; できた項目を下へ right under it, as between two switches
const good = (g) => !WORDS.test(g.text) && g.head === "並べ替え" && g.shownList && g.rows === 3 && g.grips.length === 3 && g.grips.every((x) => /^「.+」を動かす（\d 番目）$/.test(x))
  && g.next && g.next.down && g.usual !== null && g.next.gap === g.usual && g.byTime && !g.empty.length && !g.wide;
const gear = async (p) => { await p.click("#rtSettings"); await wait(p, 500); await p.locator("#rtOrderList").scrollIntoViewIfNeeded(); await wait(p, 200); return look(p); };
const shut = async (p) => { await p.keyboard.press("Escape"); await wait(p, 400); };

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  const g1 = await gear(p);
  // 1. no 「≡ を上下に…」; the list kept; できた項目を下へ right under it
  ok(!WORDS.test(g1.text), "1. no 「≡ を上下にドラッグすると、…上の3つが出ます。」 in the gear", g1);
  ok(good(g1), "1. 並べ替え and its list kept (≡'s words for VoiceOver too); できた項目を下へ right under it, as between two switches (no gap, nothing empty)", g1);
  // 2. the order still works: 夜ふかし up by the keyboard, ストレッチ dragged down; kept with the account
  await p.locator('#rtOrderList li[data-key="r3"] .grip').focus(); await p.keyboard.press("ArrowUp"); await wait(p, 400);
  const o2 = await order(p);
  ok(o2 === "r1,r3,r2", "2. ↑ by the keyboard (夜ふかし over 読書)", o2);
  const gb = await p.locator('#rtOrderList li[data-key="r1"] .grip').boundingBox(), hb = await p.locator('#rtOrderList li[data-key="r2"]').boundingBox();
  const x = gb.x + gb.width / 2, y0 = gb.y + gb.height / 2, y1 = hb.y + hb.height / 2 + 4;
  await p.mouse.move(x, y0); await p.mouse.down();
  for (let i = 1; i <= 10; i++) { await p.mouse.move(x, y0 + ((y1 - y0) * i) / 10); await wait(p, 30); }
  await p.mouse.up(); await wait(p, 600);
  const o3 = { list: await order(p), kept: await kept(p) };
  ok(o3.list === "r3,r2,r1" && o3.kept === "r3,r2,r1", "2. ≡ dragged down (ストレッチ to the bottom), kept with the account", o3);
  const g2 = await look(p);
  ok(good(g2), "2. still no words, no gap", g2);
  await shut(p);
  const page = await p.evaluate(() => [...document.querySelectorAll("#rtList .rt-name")].map((i) => i.value).join(","));
  ok(page === "夜ふかし,読書,ストレッチ", "2. the page's list in the new order", page);
  // 3. after a reload: the same
  await p.reload(); await wait(p, 900);
  const g3 = await gear(p), o4 = await order(p);
  ok(good(g3) && o4 === "r3,r2,r1", "3. after a reload: the order kept; no words, no gap", { g3, o4 });
  await shut(p);
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. 320 wide, dark: no words, no gap, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const g4 = await gear(q);
  ok(good(g4), "4. 320 wide, dark: no words, no gap; no sideways scroll", g4);
  await shut(q);
  ok(!q.errs.length && !q.real.length, "4. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
