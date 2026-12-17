// 目標 (the user's call, 2026-12-04, asked twice: 「目標ページの新しい目標の「達成基準に数字を入れると、達成したか分かりやすくなります
// （例：800点、5kg、10回）。 分割は、マンダラチャートのマスをさらに8つずつに分ける回数で、1〜9回にできます。2回で本家と同じ形
// （9×9マス）。あとから変えられます。 期限の1週間前と前日の朝9時に、この端末に通知が届きます。 」の文言を削除して」): the words
// alone. This device getting the notifications: the new goal's sheet (＋) without its 期限の通知 line; 分割's words not under
// the form, 分割 and its − ＋ there as before; a 達成基準 without a number: 「達成基準に数字を入れると、…」 not said, 「「がんばる」
// より、…」 and 「期限を決めましょう」 still (the number alone missing: nothing said); a goal added as typed. A goal's 目標の立て方
// チェック under its chart still with 「達成基準に数字を入れると、…」. Not getting them here: 「期限の1週間前と前日の朝9時に、通知で
// お知らせします。この端末に届けるには、…」 kept till it was taken out too (the user's call, 2026-12-11, goalalarmgone): the
// line hidden then. 320 wide, no sideways scroll; no errors; the real notification server never asked. 2026-12-17 (the user's
// call, 「79、80、81をお願い」, tools/REMOVED.md): 期限の通知 taken out, and the line with it: no line now
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-04";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const NUM = "達成基準に数字を入れると、達成したか分かりやすくなります（例：800点、5kg、10回）";
const SPLIT = ["8つずつに分ける回数", "本家と同じ形", "1〜9回にできます"];
const ON = "この端末に通知が届きます";
const OFF = "期限の1週間前と前日の朝9時に、通知でお知らせします。この端末に届けるには、カレンダーの設定（歯車）で「この端末で通知を受け取る」を押してください。";
// a goal whose 達成基準 has no number, for its 立て方チェック
const G1 = { id: "g1", title: "英語で日常会話ができるようになる", criterion: "外国の人と困らずに話せる", deadline: "2027-06-30", depth: 2, done: false, createdAt: T("2026-11-20", 9), mandala: [] };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the new goal's sheet as it shows: its words, the 期限の通知 line, 分割 and its − ＋, what is said of the goal as typed
const sheet = (p) => p.evaluate(() => {
  const v = document.getElementById("goalView"), vis = (x) => !!x && x.getClientRects().length > 0, foot = document.getElementById("goalAlarmFoot"), c = document.getElementById("goalCheckNew");
  return { text: v.innerText, foot: foot ? { shown: vis(foot), hidden: foot.hidden, text: foot.textContent } : null,
    split: ["goalSplitLabel", "goalSplitMinus", "goalSplitPlus"].every((id) => vis(document.getElementById(id))) ? document.getElementById("goalSplitValue").textContent : null,
    check: vis(c) ? c.innerText.replace(/\s+/g, " ").trim() : "", form: vis(document.getElementById("goalTitle")) && vis(document.getElementById("goalSave")) };
});
const side = (p) => p.evaluate(() => { const d = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, d.open ? d.scrollWidth - d.clientWidth : 0); });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// a phone; on: this device getting the notifications (the test's own server), drawn so as a new plan's 通知アラーム opens, as
// calnopushfoot does. Then 目標
async function device(b, on, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: [G1] }, "calendar"); await wait(p, 900);
  if (on) await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#calAdd"); await wait(p, 700);
  await p.click("#planAlarmBtn"); await wait(p, 700);
  await closeSheet(p);
  await p.click('.menu button[data-tab="goal"]'); await wait(p, 800);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b, true);
  ok(await p.evaluate(() => document.documentElement.dataset.tab === "goal"), "0. on 目標");

  // 1. ＋, this device getting them: no 「期限の1週間前と前日の朝9時に、この端末に通知が届きます。」, the line hidden; 分割's words
  // gone, 分割 2回 and its − ＋ there
  await p.click("#goalAdd"); await wait(p, 800);
  let s = await sheet(p);
  ok(!s.text.includes(ON) && !s.text.includes("期限の1週間前") && s.foot === null, "1. on: no 「期限の1週間前と前日の朝9時に、この端末に通知が届きます。」, no line (taken out, 2026-12-17)", s.foot);
  ok(SPLIT.every((w) => !s.text.includes(w)) && s.split === "2回" && s.form, "1. no 「分割は、…あとから変えられます。」; 分割 2回 and its − ＋, the name's field and 追加 there", { split: s.split, form: s.form, text: s.text });

  // 2. a 達成基準 without a number: 「達成基準に数字を入れると、…」 not said; 「「がんばる」より、…」 still. Then put right, 期限を
  // 決めましょう as before; the number alone missing: nothing said
  await p.fill("#goalTitle", "英語をがんばる"); await p.press("#goalTitle", "Tab");
  await p.fill("#goalCriterion", "毎日やる"); await p.press("#goalCriterion", "Tab"); await wait(p, 300);
  s = await sheet(p);
  ok(s.check === "「がんばる」より、「何を・どれだけ」にすると進めやすくなります。" && !s.text.includes("達成基準に数字を入れると"), "2. no 「達成基準に数字を入れると、…」; 「「がんばる」より、…」 still said, nothing put up in its place", s.check);
  await p.fill("#goalTitle", "TOEICで800点をとる"); await wait(p, 300);
  s = await sheet(p);
  ok(s.check === "期限を決めましょう。", "2. put right as it is typed: 「期限を決めましょう。」 as before", s.check);
  await p.fill("#goalDeadline", "2027-03-31"); await p.dispatchEvent("#goalDeadline", "change"); await wait(p, 300);
  s = await sheet(p);
  ok(s.check === "" && !s.text.includes("達成基準に数字を入れると"), "2. the number alone missing: nothing said", s.check);

  // 3. 追加: added as typed, as before; its chart opened
  await p.fill("#goalCriterion", "TOEIC 800点"); await wait(p, 200);
  await p.click("#goalSave"); await wait(p, 1200);
  let gs = await ls(p, "goals");
  const ng = gs.find((g) => g.title === "TOEICで800点をとる");
  ok(gs.length === 2 && ng?.criterion === "TOEIC 800点" && ng.deadline === "2027-03-31", "3. 追加: added as typed", ng);
  ok(await p.evaluate(() => document.getElementById("daySheet").open && !document.getElementById("mandalaView").hidden), "3. its chart opened");
  await closeSheet(p); await wait(p, 300);

  // 4. a goal's 目標の立て方チェック under its chart: 「達成基準に数字を入れると、…」 still there
  await p.locator(".goal-open", { hasText: "英語で日常会話ができるようになる" }).first().click(); await wait(p, 900);
  const chk = await p.evaluate(() => document.getElementById("mCheck").innerText.replace(/\s+/g, " ").trim());
  ok(chk.includes("測れる：まだ") && chk.includes(NUM), "4. 目標の立て方チェック: 測れる：まだ, 「達成基準に数字を入れると、…」 still there", chk);
  await closeSheet(p);
  gs = await ls(p, "goals");
  ok(JSON.stringify(gs.find((g) => g.id === "g1")) === JSON.stringify(G1), "4. the goal as it was", gs.find((g) => g.id === "g1"));
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 5. not getting them here: 「期限の1週間前と前日の朝9時に、通知でお知らせします。この端末に届けるには、…」 taken out too
  // (the user's call, 2026-12-11, goalalarmgone): the line hidden
  const q = await device(b, false);
  await q.click("#goalAdd"); await wait(q, 800);
  s = await sheet(q);
  ok(s.foot === null && !s.text.includes(OFF) && !s.text.includes("期限の1週間前") && !s.text.includes(ON), "5. off: no 「期限の1週間前と前日の朝9時に、通知でお知らせします。この端末に届けるには、…」 (taken out), no line (taken out, 2026-12-17)", s.foot);
  ok(!q.errs.length && !q.real.length, "5. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  // 6. 320 wide, getting them: the ＋ sheet without the three, no sideways scroll
  const r = await device(b, true, { viewport: { width: 320, height: 700 } });
  await r.click("#goalAdd"); await wait(r, 800);
  await r.fill("#goalTitle", "英語をがんばる"); await r.press("#goalTitle", "Tab");
  await r.fill("#goalCriterion", "毎日やる"); await r.press("#goalCriterion", "Tab"); await wait(r, 300);
  s = await sheet(r);
  ok(!s.text.includes(ON) && SPLIT.every((w) => !s.text.includes(w)) && !s.text.includes("達成基準に数字を入れると") && s.check.includes("「がんばる」より") && s.split === "2回" && (await side(r)) <= 0,
    "6. 320 wide: none of the three, no sideways scroll", { s, side: await side(r) });
  ok(!r.errs.length && !r.real.length, "6. no page errors, the real notification server never asked", { errs: r.errs, real: r.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
