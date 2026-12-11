// 運動's ランレベル (the user's call, 2026-12-11: 「「ランニングの記録の距離を、これまでの分すべて足したものです。距離を入れて
// いない記録は数えません。」この文言を削除して」, the words alone). On its page: none of those words; the map's source
// (地図：地球地図日本（国土地理院）を加工して作成) right under the list, nothing between them and no gap but a foot's; the
// distance so far as before (runs of 10 km three times and one with no distance: 30.00 km). The runs as they were. 320
// wide and dark: the same, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const GONE = /これまでの分すべて足した|距離を入れていない記録は数えません|ランニングの記録の距離を/;
const CREDIT = "地図：地球地図日本（国土地理院）を加工して作成";
const day = (i) => new Date(Date.UTC(2026, 11, 10) - i * 864e5).toISOString().slice(0, 10);
const WORKOUTS = [
  ...[0, 1, 2].map((i) => ({ id: "w" + i, date: day(i), type: "ランニング", km: 10, minutes: 60, createdAt: Date.parse(`${day(i)}T07:00:00+09:00`) + i })),
  { id: "w3", date: day(3), type: "ランニング", km: "", minutes: 30, createdAt: Date.parse(`${day(3)}T07:00:00+09:00`) },
];
async function open(b, o = {}) {
  const p = await phone(b, new Date("2026-12-11T18:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { workouts: WORKOUTS }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(900);
  await p.click("#runLevelCard"); await p.waitForTimeout(800);
  return p;
}
// the page: shown, its words, the distance so far, what comes after the list, the map's source and the space over it
const look = (p) => p.evaluate(() => {
  const sec = document.getElementById("sec-runlevel"), list = document.getElementById("runLevelList"), cr = sec.querySelector(".rl-credit");
  const after = list.nextElementSibling, lb = list.getBoundingClientRect().bottom, ct = cr?.getBoundingClientRect().top;
  return { shown: !sec.hidden, text: sec.innerText, total: document.querySelector("#runLevelHero .rl-total")?.textContent ?? null,
    next: after ? after.className : null, credit: cr?.textContent ?? null, space: cr ? Math.round(ct - lb) : null,
    foots: sec.querySelectorAll(".group-foot").length };
});
// a foot's space under a card, as the page's CSS has it (a group-foot right after a card)
const footSpace = (p) => p.evaluate(() => {
  const sec = document.getElementById("sec-runlevel"), c = document.createElement("div"), f = document.createElement("p");
  c.className = "card"; c.style.height = "40px"; f.className = "group-foot"; f.textContent = "x";
  sec.append(c, f); const s = Math.round(f.getBoundingClientRect().top - c.getBoundingClientRect().bottom); c.remove(); f.remove();
  return s;
});
(async () => {
  const b = await chromium.launch();
  const p = await open(b);

  // 1. none of the words; the map's source right under the list, the space a foot's alone
  const s = await look(p), ref = await footSpace(p);
  ok(s.shown && !GONE.test(s.text), "1. ランレベル: none of 「ランニングの記録の距離を、…数えません。」", s.text.slice(-200));
  ok(s.credit === CREDIT && s.next === "group-foot rl-credit" && s.foots === 1, "1. the map's source kept, right after the list, the one foot", s);
  ok(s.space !== null && Math.abs(s.space - ref) <= 1, "1. no gap: the space over the map's source a foot's alone", { space: s.space, ref });

  // 2. the distance so far as before: the runs with a distance added up, the one with none not counted
  ok(s.total === "走った距離 30.00 km", "2. the distance so far: 30.00 km (the run with no distance not counted)", s.total);
  const kept = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "workouts") || "[]").map((w) => w.id).sort(), P);
  ok(JSON.stringify(kept) === JSON.stringify(["w0", "w1", "w2", "w3"]), "2. the runs kept as they were", kept);
  ok(!p.errs.length && !p.real.length, "2. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();

  // 3. 320 wide, dark: the same, no sideways scroll
  const q = await open(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const d = await look(q), ref3 = await footSpace(q);
  ok(d.shown && !GONE.test(d.text) && d.credit === CREDIT && Math.abs(d.space - ref3) <= 1, "3. 320 dark: none of the words, the map's source right under the list", { space: d.space, ref3 });
  ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "3. 320 dark: no sideways scroll");
  ok(!q.errs.length && !q.real.length, "3. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
