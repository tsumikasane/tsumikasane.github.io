// ルーティーン (the user's call, 2026-12-19: 「101,102、103をお願い」): three sets of words taken out (words alone):
// 101 a 節目: 「「○○」が○日連続になりました」 no more at the foot of the screen (the confetti kept, the check kept);
// 102 バッジ: under each badge no day (○/○), 「もらった」, 「あと ○日」「あと ○回」「ひと月ぜんぶ」 (its icon and name kept,
// the count ○ / 19 kept, what a screen reader hears kept); 103 ルーティーンの設定's お知らせ, on (and this device taking them):
// no 「毎日 ○:○○ になっても、まだの項目があれば、この端末に届きます。ぜんぶできた日と、お休みの日は届きません。」, the line
// hidden; its switch and 時刻 kept. (週のまとめ's 「毎週○曜日の ○:○○ に、この端末に届きます。」: taken out too, at the user's call,
// 2026-12-19, 「104,105,106をお願い」: its line hidden as well.)
// After a reload, 320 wide and dark the same; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-11-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-11-01") }];
// ストレッチ: 11/1〜11/10 (10 days running), then 12/13〜12/18 (6 days running; today makes 7, a 節目); 読書 never
const DAYS = [];
for (let d = "2026-11-01"; d <= "2026-11-10"; d = add(d, 1)) DAYS.push({ id: d, date: d, done: ["r1"], at: { r1: T(d, "07:00") }, updatedAt: T(d, "07:00") });
for (let d = "2026-12-13"; d < today; d = add(d, 1)) DAYS.push({ id: d, date: d, done: ["r1"], at: { r1: T(d, "07:00") }, updatedAt: T(d, "07:00") });
// those got: 3日連続, 7日連続, チェック10回 (with their days); nothing new today (best 10, checks 17)
const GOT = { s3: "2026-11-03", s7: "2026-11-07", c10: "2026-11-10" };
const SETTINGS = [{ id: "rtBadges", got: GOT, updatedAt: T("2026-11-10") }, { id: "rtRemind", on: true, at: "20:30", updatedAt: T("2026-12-01") },
  { id: "rtWeekSum", on: true, at: "21:00", updatedAt: T("2026-12-01") }];
const NAMES = "3日連続|7日連続|14日連続|30日連続|66日連続|100日連続|365日連続|はじめてのぜんぶ|ぜんぶ10日|ぜんぶ30日|ぜんぶ100日|チェック10回|チェック100回|チェック500回|チェック1000回|やめて7日|やめて30日|やめて100日|パーフェクトな月";
const wait = (p, ms) => p.waitForTimeout(ms);
// here: this device takes notifications (pushState "on")
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS, settings: SETTINGS }, "routine"); await wait(p, 900);
  // (this device's subscription put in once the page is up, as the app keeps it: a reload would look for the browser's own)
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  return p;
}
const flat = (s) => (s || "").replace(/\s+/g, " ").trim();
const ls = (p, k) => p.evaluate(({ k, P }) => JSON.parse(localStorage.getItem(P + k) || "null"), { k, P });
const row = (p, id) => p.locator(`#rtList li[data-rt="${id}"]`);
const OLD = /もらった|あと\s*\d|ひと月ぜんぶ|\d+\s*\/\s*\d+/;
// the バッジ card
const badges = (p) => p.evaluate(() => {
  const f = (s) => (s || "").replace(/\s+/g, "").trim(), card = document.getElementById("rt7BadgesCard");
  const lis = [...document.querySelectorAll("#rt7Badges li")], cb = card?.getBoundingClientRect();
  return { shown: !!card && !card.hidden, sum: f(document.getElementById("rt7BadgesSum")?.textContent),
    text: f(document.getElementById("rt7Badges")?.innerText),
    tiles: lis.map((li) => { const r = li.getBoundingClientRect(); return { on: !li.classList.contains("off"), text: f(li.innerText), label: li.getAttribute("aria-label"),
      icon: !!li.querySelector(".e svg use"), name: f(li.querySelector(".n")?.textContent), s: !!li.querySelector(".s"), inside: r.left >= cb.left - 1 && r.right <= cb.right + 1 }; }),
    wide: document.documentElement.scrollWidth > innerWidth };
});
const badgesOk = (l) => l.shown && l.tiles.length === 19 && l.sum === "3/19" && l.tiles.map((t) => t.text).join("|") === NAMES && l.tiles.every((t) => t.name === t.text && t.icon && !t.s && t.inside)
  && !OLD.test(l.text) && l.tiles.filter((t) => t.on).map((t) => t.text).join() === "3日連続,7日連続,チェック10回" && !l.wide;
// ルーティーンの設定, at お知らせ
const look = (p) => p.evaluate(() => {
  const grp = document.getElementById("rtGroup"), foot = document.getElementById("rtRemindFoot"), wf = document.getElementById("rt3WeekFoot");
  const shown = (e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0;
  return { text: grp.innerText, on: document.getElementById("rtRemindOn").checked, sw: shown(document.getElementById("rtRemindOn")),
    at: document.getElementById("rtRemindAt").value, atOff: document.getElementById("rtRemindAt").disabled, time: shown(document.getElementById("rtRemindAt")),
    foot: { hidden: foot.hidden, shown: shown(foot), text: foot.textContent }, week: shown(wf) ? wf.textContent.trim() : null,
    wide: document.documentElement.scrollWidth > innerWidth };
});
const GONE = /になっても、まだの項目があれば|ぜんぶできた日と、お休みの日は届きません/;
const remindOk = (g, on = true) => !GONE.test(g.text) && g.foot.hidden && !g.foot.shown && !g.foot.text && g.sw && g.time && g.on === on && g.at === "20:30" && g.atOff === !on
  && g.week === null && !g.wide; // (週のまとめ's line: taken out, 2026-12-19, 「104,105,106をお願い」)
const gear = async (p) => { await p.click("#rtSettings"); await wait(p, 500); await p.locator("#rtRemindForm").scrollIntoViewIfNeeded(); await wait(p, 200); return look(p); };
const shut = async (p) => { await p.keyboard.press("Escape"); await wait(p, 400); };

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 101: ストレッチ checked today, its 7th day running: no words at the foot; the confetti and the check kept
  ok(!flat(await p.locator("#status").textContent()), "1. nothing at the foot before");
  await row(p, "r1").locator(".check").click(); await wait(p, 250);
  const confetti = await p.evaluate(() => !!document.querySelector("canvas.confetti"));
  await wait(p, 400);
  const st = flat(await p.locator("#status").textContent()), d1 = (await ls(p, "routineDays")).find((x) => x.id === today);
  ok(!/連続になりました|日連続/.test(st), "1. 101: no 「「ストレッチ」が7日連続になりました」 at the foot", st);
  ok(confetti && d1 && d1.done.includes("r1") && !d1.done.includes("r2"), "1. kept: the confetti, the check (ストレッチ done today, 読書 not)", { confetti, d1 });
  const got1 = (await ls(p, "settings")).find((x) => x.id === "rtBadges")?.got;
  ok(JSON.stringify(got1) === JSON.stringify(GOT), "1. the badges got as they were (nothing new)", got1);

  // 2. 102: the バッジ card: icon and name alone; no day, もらった, あと ○日／回, ひと月ぜんぶ; 3 / 19; what VoiceOver reads kept
  const l2 = await badges(p);
  ok(badgesOk(l2), "2. 102: each badge its icon and name, no words under it (no day, もらった, あと ○日／回, ひと月ぜんぶ); 3 / 19 kept", l2);
  ok(l2.tiles[1].label === "7日連続：11/7にもらった" && l2.tiles[2].label === "14日連続：まだ（あと 4日）" && l2.tiles[12].label === "チェック100回：まだ（あと 83回）"
    && l2.tiles[18].label === "パーフェクトな月：まだ（ひと月ぜんぶ）", "2. what VoiceOver reads, kept (its day, あと ○日／回)", [1, 2, 12, 18].map((i) => l2.tiles[i]?.label));

  // 3. 103: お知らせ on, this device taking them: no 「毎日 20:30 になっても、…」, the line hidden; switch, 時刻, 週のまとめ's line kept
  const g3 = await gear(p);
  ok(!GONE.test(g3.text) && g3.foot.hidden && !g3.foot.text, "3. 103: no 「毎日 20:30 になっても、まだの項目があれば、この端末に届きます。ぜんぶできた日と、お休みの日は届きません。」, the line hidden", g3);
  ok(remindOk(g3), "3. kept: お知らせ's switch (on) and 時刻 20:30; 週のまとめ's line hidden (its words taken out, 「104,105,106をお願い」)", g3);
  // off and on again: kept with the account; the line stays hidden
  await p.locator("#rtRemindOn").click(); await wait(p, 600);
  const g4 = await look(p), s4 = (await ls(p, "settings")).find((x) => x.id === "rtRemind");
  ok(remindOk(g4, false) && s4.on === false, "3. turned off: kept; nothing under it", { g4, s4 });
  await p.locator("#rtRemindOn").click(); await wait(p, 600);
  const g5 = await look(p), s5 = (await ls(p, "settings")).find((x) => x.id === "rtRemind");
  ok(remindOk(g5) && s5.on === true && s5.at === "20:30", "3. on again: kept; still no words under it", { g5, s5 });
  await shut(p);
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });

  // 4. after a reload: the バッジ card the same; the check kept
  await p.reload(); await wait(p, 1000);
  const l6 = await badges(p), d6 = (await ls(p, "routineDays")).find((x) => x.id === today);
  ok(badgesOk(l6) && d6 && d6.done.includes("r1"), "4. after a reload: the badges the same; ストレッチ still done today", { l6, d6 });
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await row(q, "r1").locator(".check").click(); await wait(q, 650);
  const st7 = flat(await q.locator("#status").textContent());
  ok(!/連続になりました/.test(st7) && (await ls(q, "routineDays")).find((x) => x.id === today)?.done.includes("r1"), "5. 320 wide, dark: no words at the foot; the check kept", st7);
  const l7 = await badges(q);
  ok(badgesOk(l7), "5. the badges: icon and name alone, inside the card, no sideways scroll", l7);
  const g7 = await gear(q);
  ok(remindOk(g7), "5. お知らせ on: no words under it; switch, 時刻 kept; 週のまとめ's line hidden; no sideways scroll", g7);
  await shut(q);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
