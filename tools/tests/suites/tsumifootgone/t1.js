// つみかさね's card, under the stairs (the user's call, 2026-12-23): 「先月の同じころより ○ こ多い（少ない）ペースです」・「先月の同じ
// ころと同じペースです」 (その6 ③) and 「おかえりなさい！ ○ 日ぶりのブロックです。また積んでいこうね」 (その8 ①) taken out, the words said once
// at the day's first look (and つみねこ's gladness with them) too; no empty line left for them: the card's other
// lines (1か月前のきょうは…, 1か月前から…, 「○年のつみかさねをふりかえる」) right under the words of the block. Kept: きょうのめあて's line and what it says. More than last
// month, fewer, as many; 393 and 320 wide, no sideways scroll; no errors; the real notification server never asked. Made-up records
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-23", T = (d, hm = "08:00") => Date.parse(`${d}T${hm}:00+09:00`);
const meals = (days) => days.map((d, i) => ({ id: "m" + i, date: d, type: "breakfast", slot: "朝食", text: "例のごはん", kcal: 300, createdAt: T(d), updatedAt: T(d) }));
const GONE = /先月の同じころ|おかえりなさい|日ぶりのブロック|また積んでいこうね/;
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test"; window.__said = [];
    addEventListener("DOMContentLoaded", () => new MutationObserver(() => { for (const t of document.querySelectorAll(".toast.show")) window.__said.push(t.textContent); }).observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true }));
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "tsumi"); await p.waitForTimeout(2300); // (the day's words are said 0.9 s after the page)
  return p;
}
const look = (p) => p.evaluate(() => {
  const sec = document.getElementById("sec-tsumi"), said = document.querySelector(".tsumi-said"), card = document.getElementById("tsumiYearLine").closest(".card"), vis = (e) => e.getClientRects().length > 0, lines = [...card.querySelectorAll(".tsumi-past")].filter(vis);
  return { text: sec.innerText.replace(/\s+/g, " "), lines: lines.map((x) => x.textContent.trim()), gap: lines.length ? Math.round(lines[0].getBoundingClientRect().top - said.getBoundingClientRect().bottom) : null,
    stairs: vis(document.querySelector("#sec-tsumi canvas, #sec-tsumi svg")), said: window.__said.join(" / "), side: document.documentElement.scrollWidth - innerWidth };
});
const YEAR = "2026年のつみかさねをふりかえる";
(async () => {
  const b = await chromium.launch();
  const cases = [
    ["more than last month, 8 days with none before today", { meals: meals(["2026-11-30", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15", DAY]) }, []],
    ["fewer than last month, 8 days with none before today", { meals: meals(["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-12-15", DAY]) }, ["1か月前から 2 こ積みました"]],
    ["as many as last month", { meals: meals(["2026-11-22", "2026-11-23", "2026-12-22", DAY]) }, ["1か月前のきょうは 1 こ積んでいました", "1か月前から 2 こ積みました"]],
  ];
  for (const w of [393, 320]) for (const [name, data, kept] of w === 393 ? cases : cases.slice(0, 1)) {
    const p = await device(b, data, w === 393 ? {} : { viewport: { width: 320, height: 700 } }), n = `${w} wide, ${name}:`, s = await look(p);
    ok(!GONE.test(s.text) && s.stairs, `${n} neither line under the stairs`, s.lines);
    ok(!GONE.test(s.said), `${n} nothing of them said at the first look`, s.said);
    ok(JSON.stringify(s.lines) === JSON.stringify([...kept, YEAR]) && s.gap >= 0 && s.gap <= 24, `${n} the other lines as before (1か月前…, ${YEAR}), the first right under the words of the block`, [s.lines, s.gap]);
    ok(s.side <= 0, `${n} no sideways scroll`, s.side);
    ok(!p.errs.length && !p.real.length, `${n} no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  // きょうのめあて: its line, and what it says once all are on, after days with none
  const p = await device(b, { ...cases[0][1], settings: [{ id: "tsumiAims", days: { [DAY]: ["meal"] }, updatedAt: 1 }] }), s = await look(p);
  ok(s.lines.some((x) => x.startsWith("きょうのめあてを、ぜんぶ果たしました！")) && s.said.includes("きょうのめあてを、ぜんぶ果たしました！") && !GONE.test(s.text + s.said), "きょうのめあて: its line and its words as before, without the others", [s.lines, s.said.slice(0, 200)]);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
