// バイト (the user's call, 2026-12-12: 「「シフト希望の締め切り お知らせ 毎月 時刻」機能を削除して」): バイトの設定 has no
// シフト希望の締め切り (its heading, お知らせ switch, 毎月, 時刻, and its words), and no gap where it was: 出勤前のお知らせ (1年の目安 since that was taken out too, 2026-12-12), then
// 1週間の上限, spaced as another group (1週間の上限's field, then 月の目標). What was set (settings bt2Ask: on, day, at) stays
// saved when another setting is changed, after a reload too. Kept: the バイト page's 「○月のシフト希望」 and its 出した (その16 ④,
// still from bt2Ask's day). 320 wide and dark too; no errors; the real notification server never asked. (What it sent,
// シフト希望の締め切りです: none, in baito16.)
// (2026-12-12: 出勤前のお知らせ taken out too, at the user's call: the other setting changed is 1週間の上限's 上限 (typed 25) now.)
// (2026-12-19: 1週間の上限 taken out too, at the user's call (「79をお願い」): the other setting changed is 月の目標 (typed 45000) now.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-27", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const ASK = { id: "bt2Ask", on: true, day: 28, at: "21:00", updatedAt: T0 };
const WORDS = /シフト希望の締め切り|毎月 \d+日の .* に、この端末に届きます|毎月決めた日に/;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const setWeek = (p, v) => p.$eval("#bt3Aim", (e, v) => { e.value = String(v); e.dispatchEvent(new Event("change", { bubbles: true })); }, v);
const same = (v) => !!v && v.on === true && v.day === 28 && v.at === "21:00";
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }, ASK] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the settings (バイトの設定 only)
const look = (p) => p.evaluate((src) => {
  const dlg = document.querySelector("dialog[open]"), g = document.getElementById("jobGroup"), heads = g ? [...g.querySelectorAll("h3.group-head")] : [];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), week = h("月の目標") /* (1週間の上限, till it was taken out, 2026-12-19) */;
  const last = document.getElementById("jobWallForm") /* (1年の目安's; 出勤前のお知らせ's bt2BeforeForm and bt2BeforeFoot, till it was taken out, 2026-12-12) */;
  const shown = g ? [...g.children].filter((e) => e.getClientRects().length) : [];
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  return { open: !!dlg, ids: ["bt2AskForm", "bt2AskOn", "bt2AskDay", "bt2AskAt", "bt2AskFoot"].filter((id) => document.getElementById(id)),
    head: heads.some((x) => x.textContent.includes("シフト希望")), words: !!g && new RegExp(src).test(g.innerText),
    kept: !!h("1年の目安") && !!last && !!week,
    after: !!last && !!week && shown[shown.indexOf(last) + 1] === week, gap: gap(last, week), other: gap(document.getElementById("bt14PeopleBody"), h("1年の目安")) /* (1週間の上限's field, then 月の目標, till it was taken out, 2026-12-19) */,
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);
const card = (p) => p.evaluate(() => { const x = document.getElementById("bt16Asked"); return x && !x.hidden ? x.innerText.replace(/\s+/g, " ").trim() : ""; });

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. the バイト page: 「12月のシフト希望：まだ出していません（締め切り 11月28日（土））」 and 出した, kept (from bt2Ask's day)
  const c1 = await card(p);
  ok(c1 === "12月のシフト希望：まだ出していません（締め切り 11月28日（土）） 出した", "1. the バイト page's 12月のシフト希望 kept", c1);
  // 2. バイトの設定: no シフト希望の締め切り (heading, お知らせ, 毎月, 時刻, words); 1年の目安 and 月の目標 kept
  await p.click("#moneySettings"); await wait(p, 600);
  const s2 = await look(p);
  ok(s2.open && !s2.ids.length && !s2.head && !s2.words, "2. no シフト希望の締め切り (heading, お知らせ, 毎月, 時刻, words)", s2);
  ok(s2.kept, "2. 1年の目安 and 月の目標 kept", s2);
  // 3. no gap: 1年の目安, then 月の目標, spaced as the others (出勤前のお知らせ between, till it was taken out, 2026-12-12)
  ok(s2.after && s2.gap !== null && s2.other !== null && Math.abs(s2.gap - s2.other) <= 1, "3. 1年の目安, then 月の目標: spaced as the others", s2);
  // 4. another setting changed (月の目標 typed (1週間の上限's 上限 till it was taken out, 2026-12-19); 出勤前のお知らせ's お知らせ till it was taken out, 2026-12-12): bt2Ask stays saved, after a reload too; still no gap
  await setWeek(p, 45000); await wait(p, 600);
  const c4 = await setting(p, "bt3"), a4 = await setting(p, "bt2Ask"), s4 = await look(p);
  ok(c4 && c4.aim === 45000, "4. 月の目標 saved (1週間の上限: taken out, 2026-12-19)", c4);
  ok(same(a4), "4. シフト希望の締め切り's values (on, 28日, 21:00) stay saved", a4);
  ok(!s4.ids.length && !s4.words && s4.after && Math.abs(s4.gap - s4.other) <= 1, "4. 1年の目安, then 月の目標: still no gap", s4);
  await p.keyboard.press("Escape"); await wait(p, 400);
  await p.reload(); await wait(p, 900);
  ok(same(await setting(p, "bt2Ask")), "4. after a reload: still saved", await setting(p, "bt2Ask"));
  // 5. the card's 出した: saved, said on the card
  await p.click("#bt16AskBtn"); await wait(p, 500);
  const g5 = await setting(p, "bt16"), c5 = await card(p);
  ok(g5 && g5.asked && g5.asked["2026-12"] === today && c5.startsWith("12月のシフト希望：出しました（11/26）"), "5. 出した: saved, on the card", { g5, c5 });
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const s6 = await look(q);
  ok(s6.open && !s6.ids.length && !s6.head && !s6.words && s6.kept && s6.after && Math.abs(s6.gap - s6.other) <= 1 && !s6.wide, "6. 320 wide, dark: none, no gap, no sideways scroll", s6);
  ok(!q.errs.length && !q.real.length, "6. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
