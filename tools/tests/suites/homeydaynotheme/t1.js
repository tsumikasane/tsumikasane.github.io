// つみあげる's きのうのまとめ (the user's call, 2026-12-05, to the two things told of it: its 「テーマ」 row, shown only on a
// day with a theme kept from before きょうのテーマ went (2026-11-20), and 「テーマ」 in its このタイルについて: 「これらを消して
// 修正して」). In the morning, yesterday with its theme kept in 設定 (h3theme): no テーマ row, nor the theme's words; the
// other rows as before (ToDo, 勉強, 運動, 支出, 体重); its このタイルについて 「朝だけ。きのうのToDo・勉強・運動・支出・体重」,
// no テーマ; the themes kept in 設定 as they were; 記録's day showing its theme still (テーマ「…」できた); a yesterday with
// the theme alone: 「…は、記録がありませんでした」, no rows; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
// the morning after the last day a theme could be put in (きょうのテーマ went 2026-11-20): yesterday's theme kept in 設定
const DAY = "2026-11-20", Y = "2026-11-19", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const THEME = { id: "h3theme", days: { [Y]: { text: "早く寝る", done: true }, "2026-11-18": { text: "部屋の片づけ", done: false } }, updatedAt: T(Y, "21:00") };
const RECS = {
  todos: [{ id: "t1", text: "請求書を送る", done: true, doneAt: T(Y, "20:00"), createdAt: T("2026-11-15", "09:00") }],
  study: [{ id: "s1", date: Y, minutes: 45, createdAt: T(Y, "19:00") }],
  workouts: [{ id: "w1", date: Y, type: "ランニング", km: 3, minutes: 20, createdAt: T(Y, "07:00") }],
  expenses: [{ id: "x1", date: Y, kind: "out", category: "食費", amount: 1200, createdAt: T(Y, "12:00") }],
  weights: [{ id: Y, date: Y, kg: 60, createdAt: T(Y, "07:30") }],
};
// きのうのまとめ: the line over its rows, its rows (name:value) and all its words
const look = (p) => p.evaluate(() => {
  const t = document.querySelector('#homeTiles > .tile[data-tile="h5yday"]'), w = (e) => (e?.innerText ?? "").replace(/\s+/g, "");
  return t ? { sub: w(t.querySelector(":scope > .sub")), rows: [...t.querySelectorAll(".rv-list li")].map((li) => w(li.querySelector(".rv-k")) + ":" + w(li.querySelector(".rv-v"))), text: w(t) } : null;
});
const themes = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "h3theme") || null), P);
async function device(b, data) {
  const p = await phone(b, at("07:30", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "home"); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b, { ...RECS, settings: [THEME] });

  // 1. the morning: きのうのまとめ there, its rows ToDo・勉強・運動・支出・体重 as before, no テーマ row nor yesterday's theme
  ok((await toTile(p, "h5yday")) !== null, "1. きのうのまとめ on つみあげる in the morning");
  let s = await look(p);
  ok(s && JSON.stringify(s.rows) === JSON.stringify(["ToDo:1件完了", "勉強:45分", "運動:ラン3km", "支出:1,200円", "体重:60.0kg"]), "1. its rows: ToDo・勉強・運動・支出・体重, as before", s && s.rows);
  ok(s && !s.text.includes("テーマ") && !s.text.includes("早く寝る"), "1. no テーマ row, nor yesterday's theme (「早く寝る」)", s && s.text);
  ok(s && s.sub === "11月19日（木）", "1. yesterday's date over the rows, as before", s && s.sub);

  // 2. このタイルについて: 「朝だけ。きのうのToDo・勉強・運動・支出・体重」, no テーマ
  await p.evaluate(() => document.querySelector('.tile[data-tile="h5yday"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await wait(p, 400);
  await p.locator("#h2TileGroup button", { hasText: "このタイルについて" }).click(); await wait(p, 400);
  const about = await p.evaluate(() => { const d = document.getElementById("h6Guide"); return d ? { open: d.open, head: d.querySelector("h2")?.textContent, words: d.querySelector(".h6-about")?.textContent } : null; });
  ok(about && about.open && about.head === "きのうのまとめ" && about.words === "朝だけ。きのうのToDo・勉強・運動・支出・体重", "2. このタイルについて: 「朝だけ。きのうのToDo・勉強・運動・支出・体重」, no テーマ", about);
  await p.keyboard.press("Escape"); await wait(p, 400);

  // 3. the themes kept in 設定 as they were (yesterday's and the day before's)
  ok(JSON.stringify((await themes(p))?.days) === JSON.stringify(THEME.days), "3. the themes kept in 設定 (h3theme) as they were", await themes(p));

  // 4. 記録's day (yesterday's, from 記録's list of 勉強): its theme there still, テーマ「早く寝る」できた
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1200);
  await p.locator('#sumCards .sum-open[data-kind="study"]').click(); await wait(p, 800);
  await p.locator("#recList .rec-day-open").first().click(); await wait(p, 900);
  const day = await p.evaluate(() => ({ title: document.getElementById("recDayTitle")?.innerText.trim() ?? null, note: document.getElementById("recDayNote")?.innerText.trim() ?? null }));
  ok(day.title === "11月19日（木）" && !!day.note && day.note.includes("テーマ「早く寝る」できた"), "4. 記録's day: its theme there still, テーマ「早く寝る」できた", day);
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. yesterday with its theme alone (a weight two days before, nothing yesterday): 「11月19日（木）は、記録がありませんでした」,
  // no rows, no テーマ; the themes kept
  const q = await device(b, { weights: [{ id: "2026-11-18", date: "2026-11-18", kg: 60.4, createdAt: T("2026-11-18", "07:30") }], settings: [THEME] });
  ok((await toTile(q, "h5yday")) !== null, "5. きのうのまとめ there, with yesterday's theme alone");
  s = await look(q);
  ok(s && s.sub === "11月19日（木）は、記録がありませんでした" && !s.rows.length && !s.text.includes("テーマ") && !s.text.includes("早く寝る"), "5. its theme alone: 「…は、記録がありませんでした」, no rows, no テーマ", s);
  ok(JSON.stringify((await themes(q))?.days) === JSON.stringify(THEME.days) && !q.errs.length && !q.real.length, "5. the themes kept; no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
