// 運動 (the user's call, 2026-12-04, asked twice: 「運動ページの「ストレッチ 8種類・全部で 4:00 首・肩・…・ふくらはぎ 20秒ずつ
// 30秒ずつ 45秒ずつ スタート 運動のあとや寝る前に。1つおわるごとに音と振動で知らせます。」機能を削除して」): ダイエット その10
// ⑥'s ストレッチ gone from the 運動 page: no card, nor its name, its 8 parts, its 秒ずつ, its スタート or its words. What was
// kept stays: its 秒 (settings stretchSec), a ストレッチ put in before (その他, ストレッチ 8種類; the day's list it showed in
// taken out at the user's call, 2026-12-10, wolistgone), the
// もくじ's 上に and かくす of it (dietPin, dietHide: nothing shown, not counted among かくしたカード). (休憩タイマー's setting
// stayed then; taken out itself at the user's call, 2026-12-04, worestgone.) The page hidden and shown again: no errors. 320
// wide, no sideways scroll; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
// a count picked on a move's wheel (すきま運動's 回数, on a wheel since the user's call, 2026-12-05: 「すきま運動の運動回数入力は
// ドラムロール式に修正して」; typed in till then): its capsule pressed (unless its wheel is open), the wheel turned by the
// keys from its first row (Home, then 5 rows at a time, then one)
const pickQuick = async (p, name, n) => {
  const pill = `#dt13Quick .dt13-quick-pill[aria-label^="${name}の回数、"]`;
  if ((await p.getAttribute(pill, "aria-expanded")) !== "true") await p.click(pill);
  await p.focus(`#${await p.getAttribute(pill, "aria-controls")} .wheel-col`); await p.keyboard.press("Home");
  for (let k = 0; k < Math.floor((n - 1) / 5); k++) await p.keyboard.press("PageDown");
  for (let k = 0; k < (n - 1) % 5; k++) await p.keyboard.press("ArrowDown");
};
const today = "2026-12-04";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const ST = { id: "s1", date: today, type: "その他", minutes: 4, note: "ストレッチ 8種類", createdAt: T(today, 7) };
const SETS = [{ id: "stretchSec", sec: 45, updatedAt: 1 }, { id: "dietPin", list: [{ id: "dt10Stretch", name: "ストレッチ", part: "workout" }], updatedAt: 1 }, { id: "dietHide", list: [{ id: "dt10Stretch", name: "ストレッチ" }], updatedAt: 1 }];
const DATA = { weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }], workouts: [ST], settings: SETS };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
// the 運動 page as it shows: the card, the words, the buttons and pickers of the stretch; what comes after the card it was
// put after; the もくじ's line
const look = (p) => p.evaluate(() => {
  const part = document.getElementById("part-workout"), text = part.textContent.replace(/\s+/g, " "); // (a card hidden by かくす too)
  const opts = [...part.querySelectorAll("select option")].map((o) => o.textContent.trim());
  return { card: !!document.getElementById("dt10Stretch"), heads: [...part.querySelectorAll(".card-head")].map((h) => h.textContent.replace(/\s+/g, " ").trim()).filter((t) => /^ストレッチ/.test(t)),
    words: ["運動のあとや寝る前に", "1つおわるごとに音と振動で知らせます", "8種類・全部で", "首・肩・胸・背中・腰・もも前・もも裏・ふくらはぎ", "ストレッチ、できました", "運動に記録する"].filter((w) => text.includes(w)),
    secs: opts.filter((o) => /秒ずつ$/.test(o)), start: [...part.querySelectorAll("button")].filter((b) => /^(スタート|次へ|やめる)$/.test(b.textContent.trim()) && b.closest(".card")?.id !== "workoutForm").map((b) => b.textContent.trim()),
    next: document.getElementById("woWeekCard")?.nextElementSibling?.id ?? null, toc: document.querySelector("#dt16Toc-workout summary")?.textContent ?? null,
    side: document.documentElement.scrollWidth - innerWidth };
});
async function device(b, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. no card, nor any of it
  let c = await look(p);
  ok(!c.card && !c.heads.length && !c.words.length && !c.secs.length && !c.start.length, "1. no ストレッチ: no card, its name, its words, its 秒ずつ, its スタート", c);
  ok(c.next !== "dt10Stretch", "1. the card after 今週の運動 another", c.next);
  ok(!c.toc || !/かくしたカード/.test(c.toc), "1. もくじ: the hidden ストレッチ not counted", c.toc);

  // 2. what was kept, as it was: its 秒, the ストレッチ put in before (no day's list since 2026-12-10), 上に and かくす
  const before = await ls(p, "workouts");
  ok(before.some((w) => J(w) === J(ST)) && !(await p.$("#workoutList")), "2. the ストレッチ put in before: kept (no list under the form)", before);
  // (something put in, so the settings and records are saved again)
  // (its 回数 picked on its wheel, then 記録: the set figure and the row pressed taken out at the user's call, 2026-12-05)
  await pickQuick(p, "スクワット", 20); await p.click('#dt13Quick button[aria-label="スクワットを記録する"]'); await wait(p, 700);
  const ws = await ls(p, "workouts"), sets = await ls(p, "settings");
  ok(J(ws.find((w) => w.id === "s1")) === J(ST) && ws.length === 2, "2. the ストレッチ put in before kept as it was", ws);
  ok(SETS.every((x) => J(sets.find((y) => y.id === x.id)) === J(x)), "2. its 秒 (stretchSec), 上に (dietPin) and かくす (dietHide) kept as they were", sets.filter((x) => SETS.some((y) => y.id === x.id)));
  // (休憩タイマー, a timer of 運動 too, stayed then: taken out itself at the user's call, 2026-12-04, tools/REMOVED.md; its
  // test is worestgone)

  // 3. the page hidden and shown again (the timer's catching up went with it): no errors
  await p.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); document.dispatchEvent(new Event("visibilitychange")); });
  await wait(p, 200);
  await p.evaluate(() => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" }); document.dispatchEvent(new Event("visibilitychange")); });
  await wait(p, 400);
  c = await look(p);
  ok(!c.card && !c.start.length && !p.errs.length, "3. hidden and shown again: no card, no errors", { c, errs: p.errs });

  // 4. 320 wide: none of it, no sideways scroll
  await p.setViewportSize({ width: 320, height: 700 }); await wait(p, 600);
  c = await look(p);
  ok(!c.card && !c.words.length && !c.secs.length && !c.start.length && c.side <= 0, "4. 320 wide: none of it, no sideways scroll", c);

  // 5. no errors; the real notification server never asked
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
