// 家計簿, at the user's calls, 2026-12-20:
//  - 家計簿's 収入・支出・収支: the words under each, 「0 件」「0 件」「黒字」 (「…の文言を表示する機能を削除して」), gone, and
//    赤字 too when 収支 is below 0; each sum as it was, 収支 green above 0 and red below
//  - 明細, a month with none: 「○年○月の記録はまだありません。上の欄から追加できます。」 gone (「…の文言を削除して」);
//    見つかりませんでした。, for a look that finds none, kept
//  - 費目's last tile: 「追加 ›」, 「編集・追加 ›」 till then (「「編集・追加」を「追加」に修正して」); pressed, the settings'
//    費目, its name ready to type, as before; 収入's the same
//  - まとめ's 1年のまとめ, a year with none: 「○年の記録はまだありません。」 gone (「…の文言を削除して」); its head 「○年の
//    まとめ」 as it was, and a year with records its sums alone (「○ 件」 and 「黒字」/「赤字」 beside them, as they were till
//    2026-12-29: taken out at the user's call, 「1、2、3をお願い」), 収支 green above 0 and red below
//  - まとめ's ムダづかいチェック, none spent in the 30 days: 「支出を記録すると、ここで1つずつ「よかった」か「ムダだった」か
//    をふりかえれます。」 gone (「…の文言を削除して」); its head as it was; the 支出 to look back on as before, and
//    この30日の支出は、ぜんぶふりかえりました。 when all are, kept
//  - まとめ's 大きな支出, a month with none: 「○年○月の支出はまだありません。」 gone (「…の文言を削除して」); its head as it
//    was, and a month with 支出 its biggest as before
//  - まとめ's 収入と支出のカレンダー, a month with none: 「○年○月の記録はまだありません。」 under the days gone (「…の文言を
//    削除して」); the days as they were, and a month with records its 収入・支出・収支 under them as before
//  - まとめ's 月ごとの推移: 「収支」 at the right of the months' 収支 row gone (「「収支」の文言を削除して」); the months, each
//    month's 収支 under its name, and the line under the chart (○月 支出・収入・収支) as they were
//  - its 数字で見る table: 「単位：円」 over it gone (「「単位：円」の文言を削除して」); its heads and the months' rows as they were
// No errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).first().screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const DAY = "2026-12-20";
const X = (id, date, kind, category, amount, memo) => ({ id, date, kind, category, amount, memo, createdAt: T0 });
async function device(b, data, o = {}) {
  const p = await phone(b, new Date(`${DAY}T07:30:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "money"); await wait(p, 800);
  return p;
}
const sums = (p) => p.evaluate(() => {
  const box = document.getElementById("moneySum");
  return { text: box.innerText.replace(/\s+/g, " ").trim(), d: box.querySelectorAll(".d").length, cards: box.querySelectorAll(".stat").length,
    net: box.querySelector(".stat:last-child .v span")?.className ?? null, side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const list = (p) => p.evaluate(() => {
  const l = document.getElementById("exList");
  return { rows: l.querySelectorAll("li[data-ex]").length, empties: [...l.querySelectorAll("li.empty")].map((x) => x.innerText.trim()), page: document.getElementById("sec-money").innerText };
});
const tile = (p) => p.evaluate(() => { const t = document.querySelector("#exTiles .ex2-more"); return { words: t?.innerText.replace(/\s+/g, " ").trim(), last: t === document.querySelector("#exTiles").lastElementChild }; });
const year = (p) => p.evaluate(() => ({ head: document.getElementById("mo2YearHead").textContent.trim(), text: document.getElementById("mo2Year").innerText.replace(/\s+/g, " ").trim(),
  d: document.querySelectorAll("#mo2Year .stat .d").length, net: document.querySelector("#mo2Year .money-sum .stat:last-child .v span")?.className || "",
  shown: !!document.getElementById("mo2YearCard").getClientRects().length, page: document.getElementById("sec-money").innerText }));
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
const NOMONTH = /記録はまだありません。上の欄から追加できます|上の欄から追加できます/;

(async () => {
  const b = await chromium.launch();
  // 1. no records at all, 393 wide, light
  let p = await device(b, {});
  const s0 = await sums(p);
  ok(s0.text === "収入 0 円 支出 0 円 収支 0 円" && s0.d === 0 && s0.cards === 3 && s0.side <= 0, "1. 収入・支出・収支: each 0 円, no 「0 件」「0 件」「黒字」 under them", s0);
  const l0 = await list(p);
  ok(l0.rows === 0 && l0.empties.length === 0 && !NOMONTH.test(l0.page), "1. 明細, none this month: no 「2026年12月の記録はまだありません。上の欄から追加できます。」", l0.empties);
  const t0 = await tile(p);
  ok(t0.words === "追加 ›" && t0.last && !/編集・追加/.test(l0.page), "1. 費目's last tile: 「追加 ›」, no 編集・追加", t0);
  await shot(p, ".mo-sum-card", "moneyemptynowords-sum"); await shot(p, ".card:has(#exList)", "moneyemptynowords-list"); await shot(p, "#exTiles", "moneyemptynowords-tiles");
  // 追加 › pressed: the settings' 費目, its name ready to type
  await p.click("#exTiles .ex2-more"); await wait(p, 700);
  ok(await p.evaluate(() => document.activeElement?.id === "catAddName" && document.querySelector('#catKinds [data-kind="out"]')?.getAttribute("aria-pressed") === "true"), "1. 追加 › pressed: the 費目 settings, a name to type, 支出's");
  await p.keyboard.press("Escape"); await wait(p, 500);
  // まとめ: 2026年のまとめ, none: its head alone
  await p.click('#moneyParts button[data-part="stats"]'); await wait(p, 700);
  const y0 = await year(p);
  ok(y0.head === "2026年のまとめ" && y0.text === "" && y0.shown && !/2026年の記録はまだありません/.test(y0.page), "1. まとめ: 「2026年のまとめ」, no 「2026年の記録はまだありません。」 under it", { head: y0.head, text: y0.text });
  await p.evaluate(() => document.getElementById("mo2YearCard").scrollIntoView({ block: "center" })); await wait(p, 200);
  await shot(p, "#mo2YearCard", "moneyemptynowords-year");
  const f0 = await p.evaluate(() => ({ head: document.getElementById("mo2FeelCard").innerText.includes("ムダづかいチェック"), text: document.getElementById("mo2Feel").innerText.trim(), page: document.getElementById("sec-money").innerText }));
  ok(f0.head && f0.text === "" && !/ここで1つずつ|をふりかえれます/.test(f0.page), "1. まとめ: ムダづかいチェック, no 「支出を記録すると、ここで1つずつ…ふりかえれます。」", f0.text);
  await p.evaluate(() => document.getElementById("mo2FeelCard").scrollIntoView({ block: "center" })); await wait(p, 200);
  await shot(p, "#mo2FeelCard", "moneyemptynowords-feel");
  const g0 = await p.evaluate(() => ({ head: document.getElementById("mo3Big").closest(".card").innerText.includes("大きな支出"), text: document.getElementById("mo3Big").innerText.trim(), page: document.getElementById("sec-money").innerText }));
  ok(g0.head && g0.text === "" && !/12月の支出はまだありません/.test(g0.page), "1. まとめ: 大きな支出, no 「2026年12月の支出はまだありません。」", g0.text);
  await shot(p, "#mo3Big", "moneyemptynowords-big");
  const c0 = await p.evaluate(() => ({ days: document.querySelectorAll("#exCal .excal-d").length, key: document.getElementById("exCalKey").innerText.trim(), page: document.getElementById("sec-money").innerText }));
  ok(c0.days === 31 && c0.key === "" && !/12月の記録はまだありません/.test(c0.page), "1. まとめ: 収入と支出のカレンダー, its 31 days, no 「2026年12月の記録はまだありません。」 under them", { days: c0.days, key: c0.key });
  await p.evaluate(() => document.getElementById("exCal").scrollIntoView({ block: "center" })); await wait(p, 200);
  await shot(p, ".card:has(#exCal)", "moneyemptynowords-cal");
  const r0 = await p.evaluate(() => ({ texts: [...document.querySelectorAll("#trendChart text")].map((t) => t.textContent), notes: document.getElementById("trendNotes").innerText.replace(/\s+/g, " ").trim() }));
  ok(!r0.texts.includes("収支") && r0.texts.filter((t) => /^\d+月$/.test(t)).length === 6 && r0.notes.startsWith("12月 支出 0 円・収入 0 円・収支 0 円"), "1. 月ごとの推移: no 「収支」 by the chart, its 6 months, 「12月 支出 0 円・収入 0 円・収支 0 円」 under it", r0);
  await p.evaluate(() => document.getElementById("trendChart").scrollIntoView({ block: "center" })); await wait(p, 200);
  await shot(p, "#trendWrap", "moneyemptynowords-trend");
  await p.click("#trendTableBtn"); await wait(p, 400);
  const tb = await p.evaluate(() => { const t = document.getElementById("trendTable"); return { cap: !!t.querySelector("caption"), text: t.closest("details").innerText,
    heads: [...t.querySelectorAll("thead th")].map((h) => h.textContent).join(" "), rows: t.querySelectorAll("tbody tr").length, shown: t.getClientRects().length > 0 }; });
  ok(tb.shown && !tb.cap && !/単位/.test(tb.text) && tb.heads === "月 支出 収入 収支" && tb.rows === 6, "1. 数字で見る: the table, no 「単位：円」 over it, 月・支出・収入・収支 and the 6 months", { cap: tb.cap, heads: tb.heads, rows: tb.rows });
  await shot(p, ".ch-table", "moneyemptynowords-table");
  clean(p, "1");
  await p.context().close();

  // 2. records this month, 収支 above 0: the sums, green; 明細's rows; nothing found: 見つかりませんでした。; 1年のまとめ as it was
  p = await device(b, { expenses: [X("i1", "2026-12-05", "in", "給与", 5000, "例のメモ"), X("o1", "2026-12-12", "out", "食費", 1500, "パン")] });
  const s1 = await sums(p);
  ok(s1.text === "収入 5,000 円 支出 1,500 円 収支 +3,500 円" && s1.d === 0 && s1.net === "good", "2. 収入 5,000 円・支出 1,500 円・収支 +3,500 円 in green, no 「1 件」「黒字」", s1);
  const l1 = await list(p);
  ok(l1.rows === 2 && l1.empties.length === 0, "2. 明細: the 2 rows as before", l1.rows);
  await p.fill("#exFind", "例の日"); await wait(p, 600);
  const l2 = await list(p);
  ok(l2.rows === 0 && JSON.stringify(l2.empties) === '["見つかりませんでした。"]', "2. a look that finds none: 見つかりませんでした。 as before", l2.empties);
  await p.fill("#exFind", ""); await wait(p, 500);
  await p.check('input[name="exKind"][value="in"]', { force: true }); await wait(p, 300);
  ok((await tile(p)).words === "追加 ›", "2. 収入's last tile: 「追加 ›」 too");
  await p.click('#moneyParts button[data-part="stats"]'); await wait(p, 700);
  const y1 = await year(p);
  ok(y1.head === "2026年のまとめ" && /収入 5,000 円 支出 1,500 円 収支 \+3,500 円(?! 黒字)/.test(y1.text) && y1.d === 0 && y1.net === "good", "2. 1年のまとめ, a year with records: its sums alone, 収支 in green, no 「1 件」「黒字」 beside them (taken out at the user's call, 2026-12-29)", y1.text.slice(0, 120));
  const f1 = await p.evaluate(() => document.getElementById("mo2Feel").innerText);
  ok(f1.includes("「パン」") && f1.includes("よかった") && f1.includes("ムダだった"), "2. ムダづかいチェック: the パン 支出 to look back on, as before", f1.slice(0, 80));
  const g1 = await p.evaluate(() => document.getElementById("mo3Big").innerText.replace(/\s+/g, " ").trim());
  ok(/パン/.test(g1) && /1,500 円/.test(g1), "2. 大きな支出: the パン 1,500 円, as before", g1.slice(0, 80));
  const c1 = await p.evaluate(() => document.getElementById("exCalKey").innerText.replace(/\s+/g, " ").trim());
  ok(/収入 \+5,000 円/.test(c1) && /支出 1,500 円/.test(c1) && /収支 \+3,500 円/.test(c1), "2. 収入と支出のカレンダー: 収入・支出・収支 under the days, as before", c1);
  const r1 = await p.evaluate(() => ({ texts: [...document.querySelectorAll("#trendChart text")].map((t) => t.textContent), nets: [...document.querySelectorAll("#trendChart .ch-net")].map((t) => t.textContent) }));
  ok(!r1.texts.includes("収支") && JSON.stringify(r1.nets) === '["+3,500"]', "2. 月ごとの推移: 12月's 収支 +3,500 under its name as before, no 「収支」 beside it", r1);
  clean(p, "2");
  await p.context().close();

  // 3. 収支 below 0, 320 wide, dark: red, no 赤字; nothing out sideways
  p = await device(b, { expenses: [{ ...X("o2", "2026-12-08", "out", "日用品", 800, "例のメモ"), feel: "good" }] }, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const s3 = await sums(p);
  ok(s3.text === "収入 0 円 支出 800 円 収支 -800 円" || s3.text === "収入 0 円 支出 800 円 収支 −800 円", "3. 収支 below 0: 収入 0 円・支出 800 円・収支 −800 円", s3);
  ok(s3.d === 0 && s3.net === "warn" && !/赤字|件/.test(s3.text) && s3.side <= 0, "3. 320 wide, dark: 収支 in red, no 「赤字」 or 「件」, nothing out sideways", s3);
  await shot(p, ".mo-sum-card", "moneyemptynowords-dark");
  await p.click('#moneyParts button[data-part="stats"]'); await wait(p, 700);
  const y3 = await year(p);
  ok(/^収入 0 円 支出 800 円 収支 [-−]800 円(?! 赤字)/.test(y3.text) && y3.d === 0 && y3.net === "warn", "3. 320 wide, dark: 1年のまとめ, below 0: 収支 in red, no 「1 件」「赤字」 beside them", y3.text.slice(0, 120));
  await p.click('#moneyParts button[data-part="stats"]'); await wait(p, 700);
  const f3 = await p.evaluate(() => document.getElementById("mo2Feel").innerText.trim());
  ok(f3.startsWith("この30日の支出は、ぜんぶふりかえりました。"), "3. ムダづかいチェック, all looked back on: この30日の支出は、ぜんぶふりかえりました。 as before", f3.slice(0, 80));
  clean(p, "3");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
