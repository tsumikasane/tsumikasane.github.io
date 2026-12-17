// 運動's 「部位ごとのセット数（7日間）」 (the user's call, 2026-12-17, 保留中の修正案の109, tools/REMOVED.md): under each 部位's
// bar, the day it was last done, 「最後はこの日」「最後は○日前」 and 「・しばらくやっていません」, taken out (one never done
// said nothing already, 2026-12-02). Here 脚 done today, 胸 3 days ago, 背中 16 days ago, 腕 27 days ago, 肩 9 days ago and
// one move not in the menu (その他) yesterday: on today and on the 14th picked on the wheels, no words under any bar, each
// row ending at its bar, the card ending at the list. Kept: each row's sets against the menu's week, its bar, a 部位 not done
// marked; the records as they were. 393 light and 320 dark: no sideways scroll; no errors; the real notification server never
// asked. (All here made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const DAY = "2026-12-17", D14 = "2026-12-14";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const st = (id, d, ex, kg, reps, sets) => ({ id, date: d, type: "筋トレ", exercise: ex, kg, reps, sets, createdAt: T(d, "20:00") });
const WO = [st("a", DAY, "レッグプレス", 40, 20, 3), st("b", "2026-12-14", "チェストプレス", 30, 20, 3), st("c", "2026-12-01", "ラットプルダウン", 35, 20, 3),
  st("d", "2026-11-20", "アームカール", 8, 20, 3), st("e", "2026-12-08", "ショルダープレス", 20, 20, 3), st("f", "2026-12-16", "例の種目", 10, 10, 3)];
const WORDS = /最後は|しばらくやっていません|まだやっていません/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const errs = [], real = [];
async function device(b, data, o = {}) {
  const p = await phone(b, at("19:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [], ...data }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1500);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the card (shown), its words, each row (its words, class, what it ends at, any words under its bar), what the card ends at,
// how far the page sticks out
const look = (p) => p.evaluate(() => {
  const card = document.getElementById("woPartsCard");
  if (!card) return null;
  const lis = [...card.querySelectorAll("#woPartsList li")];
  return { shown: !card.hidden && card.offsetHeight > 0, text: card.innerText.replace(/\s+/g, " ").trim(), cardLast: card.lastElementChild?.id ?? null,
    rows: Object.fromEntries(lis.map((li) => [li.querySelector(".wo-part-name").textContent, { t: li.innerText.replace(/\s+/g, " ").trim(), cls: li.className, last: li.lastElementChild?.className ?? null, subs: li.querySelectorAll(".sub").length }])),
    page: document.body.innerText.replace(/\s+/g, " "), side: document.documentElement.scrollWidth - innerWidth };
});
const rowsAre = (s, want) => Object.entries(want).every(([k, v]) => s?.rows[k]?.t === v) && Object.keys(s.rows).length === Object.keys(want).length;
const bare = (s) => Object.values(s?.rows || {}).every((r) => !r.subs && r.last === "bar-track");

async function run(b, tag, o) {
  const p = await device(b, { workouts: WO }, o);
  // 1. today
  let s = await look(p);
  ok(s?.shown && !WORDS.test(s.text) && !/しばらくやっていません/.test(s.page), `${tag}: today: no 「最後はこの日」「最後は○日前」「・しばらくやっていません」 in the card, nor しばらくやっていません anywhere`, s && (s.text.match(WORDS) || [])[0]);
  ok(bare(s) && s.cardLast === "woPartsList", `${tag}: today: nothing under any bar (each row ends at its bar), the card ending at the list`, s && { rows: s.rows, cardLast: s.cardLast });
  ok(rowsAre(s, { 脚: "脚 3 / 18 セット", 胸: "胸 3 / 6 セット", 背中: "背中 0 / 12 セット", 肩: "肩 0 / 6 セット", 腕: "腕 0 / 6 セット", 体幹: "体幹 0 / 15 セット", その他: "その他 3 セット" }),
    `${tag}: today: each 部位's sets against the menu's week as before (その他 too)`, s?.rows);
  ok(s?.rows["背中"]?.cls.includes("none") && !s.rows["脚"].cls.includes("none"), `${tag}: today: a 部位 not done in the 7 days still marked`, s?.rows);
  ok(s?.side <= 0, `${tag}: today: nothing out sideways`, s?.side);
  // 2. the 14th, picked on the wheels (12/8〜12/14)
  await goDay(p, D14, "#sec-diet");
  s = await look(p);
  ok(s?.shown && !WORDS.test(s.text) && bare(s) && s.cardLast === "woPartsList" && rowsAre(s, { 脚: "脚 0 / 18 セット", 胸: "胸 3 / 6 セット", 背中: "背中 0 / 12 セット", 肩: "肩 3 / 6 セット", 腕: "腕 0 / 6 セット", 体幹: "体幹 0 / 15 セット" }),
    `${tag}: the 14th: no words under any bar, the sets of its 7 days`, s && { rows: s.rows, cardLast: s.cardLast, said: (s.text.match(WORDS) || [])[0] });
  ok(J(await ls(p, "workouts")) === J(WO), `${tag}: the records as they were`);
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
