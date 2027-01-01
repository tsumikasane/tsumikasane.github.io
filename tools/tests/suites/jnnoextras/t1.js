// 日記 (the user's calls, 2026-12-24): under the field 「○ 字」, 「☆ お気に入り」 (its button alone: the days marked with ★ before keep it, in
// their list, the week and 月の日記を読む) and 縦書きで読む (whole); under the card 「○ 日続けて書いています・今月 ○ 日・これまで ○ 日」; in 今週の
// ふりかえり 今週をひとことで (its field, 「前の週：…」 under it; この週をひとことで on a week gone by); in the gear 「保存しました」 under テンプレート
// as it is kept. None there on a day written, one not, a day in another week, nor once typed; no gaps left: 今週のふりかえり the card
// right under, the days the last thing in it. Kept: テンプレート, カードにする, この日の記録を削除 (at the row's end), the week's days and
// 「○ 日・○ 字・★」, the 日記 saved as typed, the template kept, the weeks' words of before with the account. 320 wide, dark: the same,
// no wider than the page. No errors; the real notification server never asked. Made-up 日記
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-24", T = (d) => Date.parse(`${d}T20:00:00+09:00`), J = JSON.stringify;
const e = (d, more = {}) => ({ id: d, date: d, text: "例の日記A", createdAt: T(d), updatedAt: T(d), ...more });
const WEEKS = [{ id: "jnWeek:2026-12-20", text: "例のひとことA", updatedAt: 1 }, { id: "jnWeek:2026-12-13", text: "例のひとことB", updatedAt: 1 }];
const DATA = { journal: [e(DAY), e("2026-12-23", { fav: true }), e("2026-12-22"), e("2026-12-15")], settings: [...WEEKS, { id: "jnTemplate", text: "例のテンプレートA", updatedAt: 1 }] };
const GONE = /続けて書いて|きょうから、また続けましょう|今月 \d+ 日|これまで \d+ 日|最長|ひとことで|前の週|例のひとこと|縦書き|☆/;
const kept = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const look = (p) => p.evaluate(() => {
  const vis = (x) => !!x && x.getClientRects().length > 0 && x.getBoundingClientRect().height > 0, R = (x) => x.getBoundingClientRect(), pad = (x) => parseFloat(getComputedStyle(x).paddingBottom);
  const card = document.getElementById("jnCard"), week = document.getElementById("jn4WeekCard"), days = document.getElementById("jn4WeekDays"), del = document.getElementById("journalDelete"), year = [...document.querySelectorAll("#sec-journal > *")].filter(vis);
  const cards = year.filter((x) => R(x).top >= R(card).top - 1), gaps = cards.slice(1).map((x, i) => Math.round(R(x).top - R(cards[i]).bottom));
  return { text: document.getElementById("sec-journal").innerText, card: card.innerText.replace(/\s+/g, " ").trim(), ids: ["jnStreak", "jnCount", "jn2Fav", "jn5Read", "jn5Reader", "jn4WeekText", "jn4WeekPrev", "jn4WeekState"].filter((k) => document.getElementById(k)),
    weekNext: cards[1]?.id, gaps, week: vis(week) ? week.innerText.replace(/\s+/g, " ").trim() : "", weekEnd: vis(week) ? Math.round(R(week).bottom - Math.max(...[...days.children].map((x) => R(x).bottom)) - pad(week)) : null, last: [...week.children].filter(vis).pop()?.id,
    del: vis(del) ? Math.round(R(card).right - parseFloat(getComputedStyle(card).paddingRight) - R(del).right) : null, delL: vis(del) ? Math.round(R(del).left - R(card).left) : null,
    btns: [...card.querySelectorAll("button")].filter(vis).map((x) => x.textContent.trim()), side: document.documentElement.scrollWidth - innerWidth };
});
async function device(b, o = {}) {
  const p = await phone(b, at("21:30", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "journal"); await p.waitForTimeout(1100);
  return p;
}
const clean = (s) => !s.ids.length && !GONE.test(s.text) && !/\d\s*字/.test(s.card);
const even = (s) => s.weekNext === "jn4WeekCard" && s.gaps.every((g) => g === s.gaps[0]);
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  let s = await look(p);
  ok(clean(s), "1. a day written: no 「○ 字」, ☆ お気に入り, 縦書きで読む, 「○ 日続けて…」, 今週をひとことで", [s.ids, (s.text.match(GONE) || [])[0], s.card]);
  ok(J(s.btns) === '["テンプレート","カードにする","この日の記録を削除"]' && s.del <= 6 && s.delL > 120, "2. テンプレート, カードにする and この日の記録を削除 there, the last at the row's end", [s.btns, s.del, s.delL]);
  ok(even(s), "3. 今週のふりかえり the card right under, as far as the others are apart", [s.weekNext, s.gaps]);
  ok(/^今週のふりかえり 3 日・15 字・★ 1 /.test(s.week) && s.last === "jn4WeekDays" && s.weekEnd >= 10 && s.weekEnd <= 18, "4. the week: its days and 「○ 日・○ 字・★」, the days the last thing, a card's room under them", [s.week, s.last, s.weekEnd]);
  ok(/お気に入り\s*1 日/.test(s.text), "5. the list of the day marked before, as it was");
  // typed on: saved, none of them back
  await p.click("#journalText"); await p.keyboard.press("Control+End"); await p.keyboard.type("の続き"); await p.waitForTimeout(400);
  const mid = await look(p); await p.waitForTimeout(1500); s = await look(p);
  ok(clean(mid) && clean(s) && (await kept(p, "journal")).find((x) => x.id === DAY)?.text === "例の日記Aの続き" && (await p.textContent("#journalState")) === "保存済み", "6. typed on: saved, none of them back", [mid.ids, s.card]);
  await p.click("#jn5DayCard"); await p.waitForTimeout(700);
  ok(await p.evaluate(() => document.getElementById("jn5PicView")?.open), "7. カードにする as before"); await p.click("#jn5PicClose"); await p.waitForTimeout(300);
  // the gear: テンプレート kept, not said
  await p.click("#jnSettings"); await p.waitForTimeout(700);
  await p.fill("#jnTpl", "例のテンプレートB"); await p.dispatchEvent("#jnTpl", "change"); await p.waitForTimeout(400);
  const g = await p.evaluate(() => { const v = document.getElementById("jnSetGroup"), c = document.getElementById("jnTpl").closest(".card"), f = document.getElementById("jnTpl").getBoundingClientRect(), q = c.getBoundingClientRect(); return { text: v.innerText, state: !!document.getElementById("jnTplState"), top: Math.round(f.top - q.top), under: Math.round(q.bottom - f.bottom) }; });
  ok(!g.state && !g.text.includes("保存しました") && Math.abs(g.under - g.top) <= 8, "8. テンプレート written: no 「保存しました」, no gap under it", g);
  ok((await kept(p, "settings")).find((x) => x.id === "jnTemplate")?.text === "例のテンプレートB", "8. it is kept, as before");
  await p.click("#sheetDone"); await p.waitForTimeout(600);
  // a day of the week before, not written; then one written
  await goDay(p, "2026-12-16", "#sec-journal"); await p.waitForTimeout(700); s = await look(p);
  ok(clean(s) && even(s) && /のふりかえり 1 日・5 字/.test(s.week) && J(s.btns) === '["テンプレート","この日は記録しない"]', "9. a day not written, in the week before: none of them, no gap; the week's days", [s.ids, s.week, s.btns, s.gaps]);
  ok(J((await kept(p, "settings")).filter((x) => x.id.startsWith("jnWeek:"))) === J(WEEKS), "10. the weeks' words of before kept with the account", (await kept(p, "settings")).map((x) => x.id));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  s = await look(q);
  ok(clean(s) && even(s) && s.del <= 6 && s.side <= 0, "11. 320 wide, dark: the same, no wider than the page", [s.ids, s.gaps, s.del, s.side]);
  ok(!q.errs.length && !q.real.length, "no page errors at 320 dark, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
