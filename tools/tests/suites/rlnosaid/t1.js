// 運動's ランレベル page (the user's call, 2026-12-17, 保留中の修正案の116, tools/REMOVED.md): under the bar, 「あと ○ km で…」
// and 「走った距離 ○ km」, taken out, and under the list, the map's source (「地図：地球地図日本（国土地理院）を加工して作成」).
// Here runs of 10 km three times (30 km, ハーフマラソン reached): the page's top its medal and the bar (with the next medal)
// alone, nothing under the bar; the list (its 10 rows, 箱根駅伝's with its map) the page's last, nothing under it. Kept: 運動's
// card still 「あと 12.20 km でフルマラソン（42.195 km）」. At 220 km (箱根駅伝 reached): the top its course on the map and the
// bar, nothing under it either. The runs as they were. 393 light and 320 dark: no sideways scroll; no errors; the real
// notification server never asked. (All here made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const SAID = /あと\s*[\d.,]+\s*km|走った距離/;
const CREDIT = /地球地図日本|国土地理院|加工して作成|地図：/;
const day = (i) => new Date(Date.UTC(2026, 11, 17) - i * 864e5).toISOString().slice(0, 10);
const runs = (k) => Array.from({ length: k }, (_, i) => ({ id: "w" + i, date: day(i), type: "ランニング", km: 10, minutes: 60, createdAt: Date.parse(`${day(i)}T07:00:00+09:00`) + i }));
const errs = [], real = [];
async function open(b, workouts, o = {}) {
  const p = await phone(b, new Date("2026-12-17T18:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], workouts }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(1200);
  const card = await p.evaluate(() => document.querySelector("#runLevelCard .rl-card-sub")?.textContent.replace(/\u00a0/g, " ") ?? null);
  await p.click("#runLevelCard"); await p.waitForTimeout(900);
  return { p, card };
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the page: its top (what it holds, its words), the list (its rows, the 箱根駅伝 row's map, what is after it), its words
const look = (p) => p.evaluate(() => {
  const sec = document.getElementById("sec-runlevel"), hero = document.getElementById("runLevelHero"), list = document.getElementById("runLevelList");
  const hk = list.querySelector('li[data-medal="hakone"]');
  return { shown: !sec.hidden, kids: [...hero.children].map((k) => k.className.split(" ")[0]), hero: hero.innerText.replace(/\s+/g, " "),
    said: hero.querySelectorAll(".rl-said, .rl-total").length, rows: list.children.length, map: !!hk?.querySelector(".rl-map"),
    after: list.nextElementSibling ? list.nextElementSibling.className || list.nextElementSibling.tagName : null,
    last: sec.lastElementChild === list || sec.lastElementChild.contains(list), credit: sec.querySelectorAll(".rl-credit, .group-foot").length,
    text: sec.innerText, side: document.documentElement.scrollWidth - innerWidth };
});

async function run(b, tag, o) {
  // 1. 30 km: the top its medal and the bar alone
  let { p, card } = await open(b, runs(3), o);
  ok(card === "あと 12.20 km でフルマラソン（42.195 km）", `${tag}: 運動's card still 「あと 12.20 km でフルマラソン（42.195 km）」`, card);
  let s = await look(p);
  ok(s.shown && J(s.kids) === J(["rl-stage", "rl-goal"]) && s.said === 0 && !SAID.test(s.hero), `${tag}: 30 km: the top its medal and the bar, nothing under it (no あと ○ km で…, no 走った距離)`, s);
  ok(s.rows === 10 && s.map && s.after === null && s.last, `${tag}: the list (10 rows, 箱根駅伝's map) the page's last`, s);
  ok(s.credit === 0 && !CREDIT.test(s.text) && !SAID.test(s.text), `${tag}: no map's source under it, none of the words on the page`, s.text.slice(-160));
  ok(s.side <= 0, `${tag}: no sideways scroll`, s.side);
  ok(J(await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "workouts") || "[]"), P)) === J(runs(3)), `${tag}: the runs as they were`);
  await done(p);
  // 2. 220 km: the top 箱根駅伝's course and the bar alone
  ({ p, card } = await open(b, runs(22), o));
  ok(/^あと [\d.,]+ km で東海道五十三次/.test(card || ""), `${tag}: 220 km: 運動's card still 「あと ○ km で東海道五十三次…」`, card);
  s = await look(p);
  ok(J(s.kids) === J(["rl-route-stage", "rl-goal"]) && s.said === 0 && !SAID.test(s.hero), `${tag}: 220 km: the top 箱根駅伝's course and the bar, nothing under it`, s);
  ok(s.rows === 10 && s.after === null && s.last && s.credit === 0 && !CREDIT.test(s.text), `${tag}: 220 km: the list the page's last, no map's source`, s);
  ok(s.side <= 0, `${tag}: 220 km: no sideways scroll`, s.side);
  await done(p);
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
