// 目標 (the user's calls): 見直しのお知らせ in 目標's 設定, first its words under it, off (2026-12-01, asked as 天気's:
// 「週に1回、進行中の目標とその進み具合を、1つの通知でお知らせします。」), then the whole of it taken out (2026-12-09: 「目標
// ページの設定の「見直しのお知らせ お知らせ 曜日 時刻」機能を削除して」): in the gear no 見直しのお知らせ, nor its お知らせ, 曜日
// and 時刻, nor 「毎週○曜日の ○ に、この端末に届きます。」. With its record on (kept with the account, as one who had it on
// left it: 水曜日 21:00, tonight), no 見直し in the list sent to the notification server (one of the test's own here), nor in
// これから届くお知らせ (its words without 見直し now); the record left as it was. The sheet starts at マスの期限のお知らせ,
// nothing above it, as high as 日記's 設定 starts at its first heading. Kept, working as before: マスの期限のお知らせ (turned
// off and on again, kept), 期限のお知らせを増やす (3日前 picked and taken off again, kept), 目標の期限のお知らせ in the list
// sent. Dark and 320 wide: the same, no sideways scroll. The goal as it was; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, URL0, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09"; // (a Wednesday)
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const rest = (n) => Array(n).fill(null);
// a goal going on, its 期限 in 11 days (目標の期限のお知らせ: a week before and the day before)
const G1 = { id: "g1", title: "TOEIC 800点をとる", criterion: "TOEIC 800点", deadline: "2026-12-20", depth: 2, done: false, createdAt: T("2026-11-01", 9),
  mandala: [{ t: "単語", c: [{ t: "単語帳1周", d: true, at: T("2026-11-20", 9) }, ...rest(7)] }, { t: "模試", n: 3, v: 1 }, { t: "文法" }, ...rest(5)] };
// 見直しのお知らせ's record, on: 水曜日 21:00 (tonight, had it stayed)
const REVIEW = { id: "goalReview", on: true, wd: 3, at: "21:00", updatedAt: T("2026-11-20", 9) };
const GONE = ["見直し", "毎週", "進行中の目標とその進み具合を"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id);
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const side = (p) => p.evaluate(() => { const d = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, d.open ? d.scrollWidth - d.clientWidth : 0); });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// the open 設定: what shows first in its group, how far under the sheet's head it starts; for 目標's, anything of 見直しのお知らせ
const look = (p, group, gone) => p.evaluate(({ group, gone }) => {
  const g = document.getElementById(group), d = document.getElementById("daySheet"), body = d.querySelector(".sheet-body"), vis = (x) => !!x && x.getClientRects().length > 0;
  const first = [...g.children].find(vis);
  return { open: d.open && vis(g), first: first ? `${first.tagName.toLowerCase()}.${first.className}｜${first.textContent.trim()}` : null,
    above: first ? Math.round(first.getBoundingClientRect().top - g.getBoundingClientRect().top - parseFloat(getComputedStyle(first).marginTop)) : null,
    from: first ? Math.round(first.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop) : null,
    heads: [...g.querySelectorAll("h3.group-head")].map((h) => h.textContent.trim()),
    els: document.querySelectorAll("#goalReviewForm, #goalReviewOn, #goalReviewWd, #goalReviewAt, #goalReviewFoot").length,
    words: gone.filter((w) => g.textContent.includes(w) || d.innerText.includes(w)),
    color: first ? [getComputedStyle(first).color, getComputedStyle(d).backgroundColor] : null };
}, { group, gone });
// this device getting notifications, the server one of the test's own (what is sent to it, kept); the real one never asked
async function device(b, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = []; p.sent = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (r) => { try { const x = JSON.parse(r.request().postData() || "null"); if (x && Array.isArray(x.alarms)) p.sent.push(x.alarms); } catch {} return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: [G1], settings: [REVIEW] }, "goal"); await wait(p, 600);
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  return p;
}
// another page, opened as the app opens at it (as seed does)
const go = async (p, hash) => { await p.goto(URL0 + "#" + hash); await p.reload(); await wait(p, 900); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. its record on: the list sent (back to the app, as from another one) has no 見直し; 目標の期限のお知らせ in it
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  for (let i = 0; i < 32 && !p.sent.length; i++) await wait(p, 250);
  const all = p.sent.flat().filter(Boolean), rev = all.filter((a) => String(a.tag || "").startsWith("goal-review") || String(a.title || "").includes("見直し"));
  ok(p.sent.length > 0 && !rev.length && all.some((a) => /^goal:g1:/.test(String(a.tag || ""))), "1. its record on (水曜日 21:00): the list sent has no 見直し; 目標の期限のお知らせ in it", { sends: p.sent.length, tags: all.map((a) => a.tag).slice(0, 8), rev });

  // 2. 目標's 設定: no 見直しのお知らせ, nor its お知らせ, 曜日, 時刻 and words; マスの期限のお知らせ first, nothing above it
  await p.click("#goalSettings"); await wait(p, 800);
  const g = await look(p, "goalSetGroup", GONE);
  ok(g.open && !g.els && !g.heads.includes("見直しのお知らせ") && !g.words.length, "2a. 目標's 設定: no 見直しのお知らせ (お知らせ, 曜日, 時刻), nothing of 見直し", g);
  ok(g.first === "h3.group-head｜マスの期限のお知らせ" && g.above === 0 && g.heads[0] === "マスの期限のお知らせ", "2b. マスの期限のお知らせ first, nothing above it", g);
  const kept = await setting(p, "goalReview");
  ok(kept?.on === true && kept.wd === 3 && kept.at === "21:00" && kept.updatedAt === REVIEW.updatedAt, "2c. its record left as it was", kept);

  // 3. これから届くお知らせ: no 見直し in it, nor in its words
  const up = await p.evaluate(() => ({ items: [...document.querySelectorAll("#goalUpcoming li")].map((x) => x.innerText.replace(/\s+/g, " ").trim()), foot: document.getElementById("goalUpcomingFoot").textContent }));
  ok(up.items.length >= 1 && up.items.every((x) => !x.includes("見直し")) && up.foot === "期限・マスの期限など、オンにしている目標のお知らせが、この順に届きます。", "3. これから届くお知らせ: no 見直し, its words without it", up);

  // 4. マスの期限のお知らせ, as before: off, then on again, kept
  await p.locator("#goalDueForm").scrollIntoViewIfNeeded(); await wait(p, 200);
  await p.locator("#goalDueOn").click({ force: true }); await wait(p, 400);
  const d1 = await setting(p, "goalCellDue");
  await p.locator("#goalDueOn").click({ force: true }); await wait(p, 400);
  const d2 = await setting(p, "goalCellDue");
  ok(d1?.on === false && d2?.on === true && (await p.isChecked("#goalDueOn")), "4. マスの期限のお知らせ: off, then on again, kept", { d1, d2 });

  // 5. 期限のお知らせを増やす, as before: 3日前 picked, then taken off again, kept
  const three = p.locator("#goalDueMore button", { hasText: "3日前" });
  await three.scrollIntoViewIfNeeded(); await wait(p, 200);
  const foot = () => p.evaluate(() => { const f = document.getElementById("goalDueMoreFoot"); return { hidden: f.hidden, text: f.textContent }; });
  await three.click(); await wait(p, 400);
  const m1 = await setting(p, "goalDueMore"), f1 = await foot();
  await three.click(); await wait(p, 400);
  const m2 = await setting(p, "goalDueMore"), f2 = await foot();
  ok(J(m1?.days) === J([3]) && !f1.hidden && f1.text === "いま：3日前" && J(m2?.days) === J([]) && f2.hidden, "5. 期限のお知らせを増やす: 3日前 picked, then taken off again, kept", { m1, f1, m2, f2 });
  await closeSheet(p);

  // 6. as high as 日記's 設定, which starts at its first heading too
  await go(p, "journal");
  await p.click("#jnSettings"); await wait(p, 700);
  const jn = await look(p, "jnSetGroup", []);
  ok(jn.open && jn.first?.startsWith("h3.group-head｜") && jn.above === 0 && jn.from === g.from, "6. 目標's 設定 starts as high as 日記's", { goal: g.from, journal: jn });
  await closeSheet(p);

  // 7. the goal as it was; no errors; the real notification server never asked
  const gs = await ls(p, "goals");
  ok(gs.length === 1 && J(gs[0]) === J(G1), "7. the goal: as it was", gs);
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 8. dark and 320 wide: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await q.click("#goalSettings"); await wait(q, 800);
  const d = await look(q, "goalSetGroup", GONE);
  const dark = await q.evaluate(() => matchMedia("(prefers-color-scheme: dark)").matches);
  ok(dark && d.open && !d.els && !d.words.length && d.first === "h3.group-head｜マスの期限のお知らせ" && d.above === 0 && d.color[0] !== d.color[1], "8. dark, 320 wide: the same", d);
  ok((await side(q)) <= 0, "8. no sideways scroll", await side(q));
  ok(!q.errs.length && !q.real.length, "8. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
