// バイト (the user's call, 2026-12-12: 「「バイトのお知らせを休む から まで テスト期間や旅行のあいだ、バイトのお知らせをまとめて止め
// られます。」機能を削除して」): バイトの設定 has no バイトのお知らせを休む (its heading, から・まで, 休むのをやめる and words), and no
// gap where it was: 来週のシフトの入れ忘れ's words, then 年の目安のお知らせ, spaced as the other groups. Kept: 来週のシフトの入れ忘れ
// as it was; the days put in before (muteFrom, muteTo) stay saved when the settings are saved again. 320 wide too; no errors;
// the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-28", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const BT13 = { id: "bt13", nextOn: true, nextWd: 5, nextAt: "20:00", muteFrom: "2026-11-27", muteTo: "2026-11-29", updatedAt: T0 };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }, BT13] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the settings around where it was
const look = (p) => p.evaluate(() => {
  const dlg = document.querySelector("dialog[open]"), heads = [...document.querySelectorAll("h3.group-head")];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), nf = document.getElementById("bt13NextFoot"), wall = h("年の目安のお知らせ");
  const cf = document.getElementById("bt12CutFoot"), next = h("来週のシフトの入れ忘れ");
  const gap = (a, b) => a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null;
  return { open: !!dlg, ids: ["bt13MuteForm", "bt13MuteFrom", "bt13MuteTo", "bt13MuteOff", "bt13MuteFoot"].filter((id) => document.getElementById(id)),
    head: heads.some((x) => x.textContent.includes("お知らせを休む")),
    words: !!dlg && /テスト期間や旅行|まとめて止められます|休むのをやめる|を送りません/.test(dlg.innerText),
    nextKept: !!next && !!document.getElementById("bt13NextOn") && !!document.getElementById("bt13NextWd") && !!document.getElementById("bt13NextAt") && !!nf && nf.textContent.length > 0,
    after: nf && nf.nextElementSibling === wall, gap: gap(nf, wall), other: gap(cf, next),
    wide: document.documentElement.scrollWidth > innerWidth };
});

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. バイトの設定: no バイトのお知らせを休む; 来週のシフトの入れ忘れ kept
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await look(p);
  ok(s1.open && !s1.ids.length && !s1.head && !s1.words, "1. no バイトのお知らせを休む (heading, から・まで, 休むのをやめる, words)", s1);
  ok(s1.nextKept, "1. 来週のシフトの入れ忘れ kept", s1);
  // 2. no gap: 来週のシフトの入れ忘れ's words, then 年の目安のお知らせ, spaced as the others
  ok(s1.after && s1.gap !== null && s1.other !== null && Math.abs(s1.gap - s1.other) <= 1, "2. 来週のシフトの入れ忘れ, then 年の目安のお知らせ: spaced as the others", s1);
  // 3. settings saved again (来週のシフトの入れ忘れ's 時刻): the days put in stay saved
  await p.evaluate(() => { const i = document.getElementById("bt13NextAt"); i.value = "21:00"; i.dispatchEvent(new Event("change", { bubbles: true })); });
  await wait(p, 500);
  const s3 = await setting(p, "bt13");
  ok(s3 && s3.nextAt === "21:00" && s3.nextOn === true && s3.muteFrom === "2026-11-27" && s3.muteTo === "2026-11-29", "3. 時刻 saved, the days put in stay saved", s3);
  ok(!p.errs.length && !p.real.length, "3. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const s4 = await look(q);
  ok(s4.open && !s4.ids.length && !s4.head && !s4.words && s4.nextKept && s4.after && Math.abs(s4.gap - s4.other) <= 1 && !s4.wide, "4. 320 wide, dark: none, no gap, no sideways scroll", s4);
  ok(!q.errs.length && !q.real.length, "4. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
