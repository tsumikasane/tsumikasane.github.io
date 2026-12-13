// ルーティーン (the user's call, 2026-12-12: 「「この月のチェック表を印刷この月を表（CSV）で書き出すすべての期間を書き出す」この3つの機能を削除して」):
// under 達成カレンダー, その4 ⑦ この月のチェック表を印刷 and その7 ⑨ この月を表（CSV）で書き出す・すべての期間を書き出す, taken out with what they did:
// no buttons, no words, nothing printed, no file written; the card ends with the key (no gap).
// Kept: the calendar's days and the key's swatches, 項目ごとの記録, the records. The month before, after a reload, 320 wide and dark the same;
// no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-11-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-11-01") }];
const day = (d, done, extra = {}) => ({ id: d, date: d, done, at: Object.fromEntries(done.map((id) => [id, T(d, "07:10")])), updatedAt: T(d, "07:10"), ...extra });
const DAYS = [day("2026-11-20", ["r1", "r2"]), day("2026-11-21", [], { rest: true }), day("2026-12-10", ["r1"]), day(today, ["r1", "r2"])];
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = []; p.dl = [];
  p.on("download", (d) => p.dl.push(d.suggestedFilename()));
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; window.__printed = 0; window.print = () => { window.__printed++; }; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}
// the card and the page: the three buttons and their words, the card's end, its days and key, 項目ごとの記録
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("rtCalCard"), key = document.getElementById("rtCalKey"), cs = getComputedStyle(card), sec = document.getElementById("sec-routine");
  const words = (t) => /チェック表を印刷|表（CSV）で書き出す|すべての期間を書き出す|期間を書き出す/.test(t);
  return { mo: document.querySelector("#rtCalNav .rt-cal-mo")?.textContent,
    btns: ["rt4PrintBtn", "rt4Print", "rt7CsvBtn", "rt7CsvAll"].filter((id) => document.getElementById(id)),
    rows: document.querySelectorAll(".rt4-print-row").length + [...card.querySelectorAll("button")].filter((x) => !x.closest("#rtCal, #rtCalNav")).length,
    words: words(sec.textContent) || words(document.body.innerText),
    end: Math.round(card.getBoundingClientRect().bottom - key.getBoundingClientRect().bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth)),
    lastKey: card.lastElementChild === key, kids: card.children.length,
    days: document.querySelectorAll("#rtCal .rtc-d .dn").length,
    zenbu: [...document.querySelectorAll("#rtCal .rtc-d.lv4 .dn")].map((x) => x.textContent).join(","),
    steps: key.querySelectorAll(".excal-step").length,
    stats: [...document.querySelectorAll("#rtStats > li")].length, statsShown: !document.getElementById("rtStatsCard").hidden,
    printed: window.__printed, wide: document.documentElement.scrollWidth > innerWidth };
});
const gone = (l) => !l.btns.length && !l.rows && !l.words && l.printed === 0;
const noGap = (l) => Math.abs(l.end) <= 1 && l.lastKey && l.kids === 3;
const kept = (l, mo, n, z) => l.mo === mo && l.days === n && l.zenbu === z && l.steps === 1 && l.statsShown && l.stats === 2;

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await p.locator("#rtCalCard").scrollIntoViewIfNeeded(); await wait(p, 300);
  // 1. December: none of the three, as buttons or words; nothing printed
  const l1 = await look(p);
  ok(gone(l1), "1. 12月: no 印刷, no 表（CSV）で書き出す, no すべての期間を書き出す (buttons and words); nothing printed", l1);
  // 2. no gap: the card ends with the key
  ok(noGap(l1), "2. no gap: the card ends with the key", l1);
  // 3. kept: the days, 12日's ぜんぶ, the key's swatches, 項目ごとの記録
  ok(kept(l1, "2026年12月", 31, "10,12"), "3. kept: 31 days, 10日 and 12日 達成, the key's swatch, 項目ごとの記録 (2 items)", l1); // (a day 達成 when one item or more was done: the user's call, 2026-12-13)
  // 4. pressing about the card (its title, the key, a day) prints nothing and writes no file
  await p.locator("#rtCalCard .card-head > span").first().click(); await wait(p, 200);
  await p.locator("#rtCalKey").click(); await wait(p, 200);
  await p.keyboard.press("Escape"); await wait(p, 200);
  ok((await p.evaluate(() => window.__printed)) === 0 && !p.dl.length, "4. nothing printed, no file written", { printed: await p.evaluate(() => window.__printed), dl: p.dl });
  // 5. the month before (11月): the same
  await p.locator('#rtCalNav button[aria-label="前の月"]').click(); await wait(p, 400);
  const l5 = await look(p);
  ok(gone(l5) && noGap(l5) && kept(l5, "2026年11月", 30, "20"), "5. 11月: none of the three, no gap; 30 days, 20日's ぜんぶ kept", l5);
  await p.locator('#rtCalNav button[aria-label="次の月"]').click(); await wait(p, 400);
  const l5b = await look(p);
  ok(gone(l5b) && noGap(l5b) && kept(l5b, "2026年12月", 31, "10,12"), "5. back to 12月: the same", l5b);
  // 6. after a reload: the same; the records kept
  await p.reload(); await wait(p, 900);
  const l6 = await look(p);
  ok(gone(l6) && noGap(l6) && kept(l6, "2026年12月", 31, "10,12"), "6. after a reload: the same", l6);
  ok(!p.dl.length && !p.errs.length && !p.real.length, "6. no file written; no errors; the real notification server never asked", { dl: p.dl, errs: p.errs, real: p.real });
  await p.context().close();

  // 7. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.locator("#rtCalCard").scrollIntoViewIfNeeded(); await wait(q, 300);
  const l7 = await look(q);
  ok(gone(l7) && noGap(l7) && kept(l7, "2026年12月", 31, "10,12") && !l7.wide, "7. 320 wide, dark: the same, no sideways scroll", l7);
  ok(!q.dl.length && !q.errs.length && !q.real.length, "7. no file written; no errors; the real notification server never asked", { dl: q.dl, errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
