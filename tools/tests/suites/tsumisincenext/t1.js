// つみかさね's あの日から (the user's call, 2026-12-28, IMG_2171, tools/REMOVED.md): 「「あと○日で○日」の文言を表示する機能を
// 削除して」. 1 beside each day's number, no 「あと ○ 日で ○ 日」 nor 「… ○ 年」, no empty words left there; 2 its name, its days and
// 編集 as before; on the very day 「きょうで100日」 and 「きょうで1年」 as before; 3 the form: one put in with ＋, one taken away with
// ×, 完了, the tile right after; what is kept as it was; 4 dark, 320 wide: nothing out sideways, a long name cut. No page
// errors, no real push. Every day and name is made up
process.env.URL0 = process.env.URL0 || "http://localhost:8765/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-28";
// 44 days (next 100日), 359 days (next 1年), 100 days today, a year today
const ITEMS = [{ id: "s1", name: "例の日A", date: "2026-11-14" }, { id: "s2", name: "例の日B", date: "2026-01-03" }, { id: "s3", name: "例の日C", date: "2026-09-19" }, { id: "s4", name: "例の日D", date: "2025-12-28" }];
const wait = (p, ms) => p.waitForTimeout(ms);
const kept = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "h5since")?.items, P);
const look = (p) => p.evaluate(() => {
  const t = document.querySelector('#tsTiles .tile[data-tile="h5since"]'), r = t.getBoundingClientRect(), flat = (s) => s.replace(/[\s\u2060\u00a0]+/g, "");
  return { text: flat(t.innerText), rows: [...t.querySelectorAll(".h5-rows li")].map((li) => [...li.children].map((x) => flat(x.textContent))), out: [...t.querySelectorAll("*")].some((x) => { const q = x.getBoundingClientRect(); return q.width && (q.right > r.right + 1 || q.left < r.left - 1); }),
    page: document.documentElement.scrollWidth - innerWidth, edit: t.querySelector(".h5-edit-btn")?.textContent };
});
async function device(b, items, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.setDefaultTimeout(8000); p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [{ id: "h5since", items, updatedAt: 5 }] }, "tsumi"); await wait(p, 1000);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b, ITEMS);
  let s = await look(p);
  ok(!s.text.includes("あと") && !/日で/.test(s.text), "1. no 「あと ○ 日で ○ 日」 nor 「あと ○ 日で ○ 年」", s);
  ok(JSON.stringify(s.rows) === JSON.stringify([["例の日A", "44日"], ["例の日B", "359日"], ["例の日C", "100日", "きょうで100日"], ["例の日D", "365日", "きょうで1年"]]) && s.edit === "編集", "2. each name and its days, 編集; 「きょうで…」 on the very day", s);
  ok(!s.out && s.page <= 0, "2. nothing out sideways", s);
  // 3. the form
  await p.click('.tile[data-tile="h5since"] .h5-edit-btn'); await wait(p, 400);
  await p.fill("#h5SinceName", "例の日E"); await p.fill("#h5SinceDate", "2026-12-18"); await p.click('.tile[data-tile="h5since"] .h5-add-go'); await wait(p, 400);
  await p.locator('.tile[data-tile="h5since"] .h5-del').first().click(); await wait(p, 600);
  await p.click('.tile[data-tile="h5since"] .h5-done'); await wait(p, 400);
  s = await look(p);
  ok(JSON.stringify(s.rows.map((x) => x[0])) === JSON.stringify(["例の日B", "例の日C", "例の日D", "例の日E"]) && s.rows[3].join() === "例の日E,10日" && !s.text.includes("あと"), "3. one put in, one taken away: the tile right after, none of the words", s);
  const k = await kept(p);
  ok(k?.length === 4 && JSON.stringify(k.slice(0, 3)) === JSON.stringify(ITEMS.slice(1)) && k[3].date === "2026-12-18", "3. what is kept: as put in", k);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  // 4. dark, 320 wide
  const q = await device(b, [{ id: "s1", name: "例の長い名前をつけた日のこと", date: "2016-11-14" }, ...ITEMS.slice(1)], { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  s = await look(q);
  ok(!s.text.includes("あと") && s.rows[0].length === 2 && !s.out && s.page <= 0, "4. dark 320: nothing out sideways, none of the words", s);
  ok(!q.errs.length && !q.real.length, "4. no page errors", { errs: q.errs, real: q.real });
  if (process.env.SHOTS) { const v = await device(b, ITEMS.slice(0, 2), { deviceScaleFactor: 2 }); await v.evaluate(() => document.querySelector(`.tile[data-tile="h5since"]`).scrollIntoView({ block: "center" })); await wait(v, 400); await v.locator('.tile[data-tile="h5since"]').screenshot({ path: process.env.SHOTS + "/since.png" }); }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
