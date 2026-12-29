// つみかさね (the user's call, 2026-12-13): つみねこのほめことば taken out, the feature with its switch in 見え方と音.
// 1. Blocks stacked today come in since the last look and drop in: once they are down, no word from つみねこ (before, it
// said 「2 こも積んだね！」 in its bubble); the steps are said as before (「前に見たときから 1 段上がって、2 段になりました」).
// 2. With less motion: no word from つみねこ either. 3. The gear's 見え方と音: no つみねこのほめことば, its four other switches kept; the setting
// kept in the data ({ praise: true } as it was) when another switch is turned. 4. No errors, the real notification server
// never asked. 5. 320 wide and dark: no sideways scroll, no errors
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-13";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const wait = (p, ms) => p.waitForTimeout(ms);
const lsGet = (p, k) => p.evaluate(({ P, k }) => localStorage.getItem(P + k), { P, k });
// the words つみねこ had for it
const PRAISE = ["こも積んだね", "こ目だよ", "ToDoをひとつ終えたね", "完了、おつかれさま", "日記を書いたんだね", "きょうのこと、残せたね", "ごはんの記録、えらい",
  "食べたもの、ちゃんと残したね", "運動おつかれさま", "体を動かしたね", "勉強えらい", "コツコツ勉強", "ルーティーンできたね", "いつものこと、きょうもできたね",
  "からだの記録、ありがとう", "はかるのも、えらいよ", "家計簿えらい", "お金の記録、ばっちり", "目標のマス、達成", "目標にまた近づいたね", "えらい！"];
const LOOK = ["模様", "高さで変わる景色", "時間と季節の空"] /* (再生の音楽 taken out at the user's call, 2026-12-29) */;
// a meal yesterday; a meal and a 日記 today (a block each: a day's meals are one); つみねこのほめことば on as it was kept
const meals = [["2026-12-12", 12, "昼食", "うどん"], [DAY, 7, "朝食", "パン"]].map(([d, h, slot, text], i) => ({ id: "m" + i, date: d, slot, text, createdAt: T(d, h) }));
const journal = [{ id: DAY, date: DAY, text: "きょうの日記", createdAt: T(DAY, 11) }];
const settings = [{ id: "tsumiLook", praise: true, updatedAt: 1 }];
// no real notification server; what つみねこ said (#nekoSaySr) and what was flashed (#status), as they came
async function guard(p) {
  const c = p.context(); p.real = [];
  await c.addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    window.__said = []; window.__flashed = [];
    const hook = () => {
      const sr = document.getElementById("nekoSaySr"), st = document.getElementById("status");
      if (!sr || !st) return false;
      new MutationObserver(() => window.__said.push(sr.textContent)).observe(sr, { childList: true, characterData: true, subtree: true });
      new MutationObserver(() => window.__flashed.push(st.textContent)).observe(st, { childList: true, characterData: true, subtree: true });
      return true;
    };
    if (!hook()) document.addEventListener("DOMContentLoaded", hook);
  });
  await c.route("https://push.example.test/**", (x) => x.fulfill({ status: 404, body: "" }));
  await c.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); x.abort(); });
}
// the stairs last looked at yesterday after its meal: today's two drop in on opening
async function open(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  await guard(p);
  await seed(p, { meals, journal, settings }, "home");
  await p.evaluate(({ P, seen }) => localStorage.setItem(P + "tsumiSeen", String(seen)), { P, seen: T("2026-12-12", 13) });
  await p.goto(URL0 + "#tsumi"); await p.reload(); await wait(p, 4000);
  return p;
}
const heard = (p) => p.evaluate(() => ({ said: window.__said.slice(), flashed: window.__flashed.slice(), bubble: !document.getElementById("nekoSay")?.hidden }));
const STEP = "前に見たときから 1 段上がって、2 段になりました";
(async () => {
  const b = await chromium.launch();
  // 1. today's two drop in: no word from つみねこ; the steps said as before
  const p = await open(b);
  let h = await heard(p);
  ok(Number(await lsGet(p, "tsumiSeen")) === T(DAY, 11), "1. today's two blocks dropped in (the last look moved on to 11:00)", await lsGet(p, "tsumiSeen"));
  ok(!h.said.some((w) => PRAISE.some((x) => w.includes(x))) && !h.bubble, "1. once down: no word from つみねこ, no bubble", h);
  ok(h.flashed.some((w) => w.includes(STEP)), "1. the steps said as before", h.flashed);
  // 2. less motion: the same
  const r = await open(b, { reducedMotion: "reduce" });
  h = await heard(r);
  ok(Number(await lsGet(r, "tsumiSeen")) === T(DAY, 11) && !h.said.some((w) => PRAISE.some((x) => w.includes(x))) && !h.bubble, "2. less motion: no word from つみねこ, no bubble", h);
  ok(!r.errs.length && !r.real.length, "2. no page errors, the real notification server never asked", { errs: r.errs, real: r.real });
  await r.context().close();
  // 3. the gear: no つみねこのほめことば; the others kept; the setting kept in the data
  await p.click("#tsumiSettings"); await wait(p, 800);
  const g = await p.evaluate(() => ({ labels: [...document.querySelectorAll("#tsumiLookForm label.flabel")].map((x) => x.textContent),
    sw: !!document.getElementById("tsumiPraiseOn"), text: document.querySelector("dialog[open]")?.innerText || document.body.innerText }));
  ok(JSON.stringify(g.labels) === JSON.stringify(LOOK) && !g.sw && !g.text.includes("つみねこのほめことば") && !g.text.includes("ほめことば"), "3. 見え方と音: no つみねこのほめことば; 模様・景色・空 kept", g.labels);
  await p.locator("#tsumiPattern").click({ force: true }); await wait(p, 400);
  const set = JSON.parse((await lsGet(p, "settings")) || "[]").find((x) => x.id === "tsumiLook");
  ok(set?.pattern === true && set.praise === true, "3. 模様 turned on: kept, and ほめことば's setting kept in the data as it was", set);
  // 4. no errors, no real server
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 5. 320 wide and dark
  const q = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await guard(q);
  await seed(q, { meals, journal, settings }, "tsumi"); await wait(q, 1200);
  await q.click("#tsumiSettings"); await wait(q, 800);
  await q.locator("#tsumiLookForm").scrollIntoViewIfNeeded(); await wait(q, 300);
  const w = await q.evaluate(() => {
    const d = document.querySelector("dialog[open]"), e = document.documentElement;
    return { doc: e.scrollWidth - e.clientWidth, sheet: d ? d.scrollWidth - d.clientWidth : 0, labels: [...document.querySelectorAll("#tsumiLookForm label.flabel")].map((x) => x.textContent) };
  });
  ok(w.doc <= 0 && w.sheet <= 0 && JSON.stringify(w.labels) === JSON.stringify(LOOK) && !q.errs.length && !q.real.length, "5. 320 wide: no sideways scroll, no errors", { w, errs: q.errs });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0); })().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
