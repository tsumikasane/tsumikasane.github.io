// つみかさね's gear: 「きょうの思い出」 taken out at the user's call, 2026-12-20 (「「きょうの思い出 30日より前のブロックができると、
// ここに毎日ひとつ、思い出が出ます。」機能を削除して」): its heading, its card (a block of 30 days ago or before, one a day, with
// ほかの思い出) and the words said while there was none. The values are made up: a diary each day for 40 days, four lunches
// 10 to 13 days ago. 1. with blocks of more than 30 days ago: no heading, no card, no ほかの思い出; after ふりかえり, the next
// heading 1日のタイムライン; 思い出クイズ and the blocks themselves as they were. 2. nothing recorded: no 「30日より前のブロックが
// できると…」 either. 3. 320 wide, dark: the same, nothing out sideways. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const today = "2026-12-20", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00+09:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }); };
const journal = [...Array(40)].map((_, i) => { const d = add(today, -(39 - i)); return { id: d, date: d, text: "例の日記", createdAt: T(d, "22:00") }; });
const meals = ["パン", "うどん", "例のごはん", "トースト"].map((t, i) => { const d = add(today, -(10 + i)); return { id: "m" + i, date: d, slot: "昼食", text: t, createdAt: T(d, "12:10") }; });
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, data, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "tsumi"); await wait(p, 1500);
  await p.click("#tsumiSettings"); await wait(p, 900);
  return p;
}
// the gear: the memory's card, heading, pieces and words; the shown headings in their order; the quiz; sideways scroll
const look = (p) => p.evaluate(() => {
  const shown = (x) => !!x && x.getClientRects().length > 0;
  const heads = [...document.querySelectorAll("h3.group-head")].filter(shown).map((h) => h.textContent.trim());
  const body = document.body.innerText;
  return { box: !!document.getElementById("tsumiMemory"), head: !!document.getElementById("tsumiMemoryHead") || heads.includes("きょうの思い出"),
    bits: document.querySelectorAll(".ts-memory, [class*='ts-mem-']").length, other: [...document.querySelectorAll("button")].some((x) => x.textContent.trim() === "ほかの思い出"),
    empty: body.includes("30日より前のブロックができると"), heads, quiz: shown(document.getElementById("ts7Quiz")),
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const gone = (v) => !v.box && !v.head && !v.bits && !v.other && !v.empty && v.side <= 0;
const next = (v, h) => v.heads[v.heads.indexOf(h) + 1];
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  // 1. blocks of more than 30 days ago
  let p = await device(b, { journal, meals });
  const v = await look(p);
  ok(gone(v), "1. きょうの思い出: no heading, no card, no ほかの思い出, no words", v);
  ok(v.heads.includes("ふりかえり") && next(v, "ふりかえり") === "1日のタイムライン", "1. after ふりかえり, the next heading 1日のタイムライン", v.heads);
  ok(v.quiz, "1. 思い出クイズ: as it was", v);
  const blocks = await p.evaluate(() => document.querySelectorAll("#ts6DayList li").length);
  ok(blocks > 0, "1. 1日のタイムライン: the day's blocks, as they were", blocks);
  await p.locator("#tsumiYearsHead").scrollIntoViewIfNeeded().catch(() => {}); await wait(p, 300);
  await shot(p, "body", "tsuminomemory");
  clean(p, "1");
  await p.context().close();

  // 2. nothing recorded: no words for an empty card either
  p = await device(b, {});
  const e = await look(p);
  ok(gone(e), "2. nothing recorded: no 「30日より前のブロックができると、ここに毎日ひとつ、思い出が出ます。」, no heading, no card", e);
  clean(p, "2");
  await p.context().close();

  // 3. 320 wide, dark
  p = await device(b, { journal, meals }, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const d = await look(p);
  ok(gone(d) && next(d, "ふりかえり") === "1日のタイムライン" && d.quiz, "3. 320 wide, dark: the same, nothing out sideways", d);
  clean(p, "3");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
