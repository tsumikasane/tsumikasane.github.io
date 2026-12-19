// バイト, four taken out at the user's call, 2026-12-19 (「73、74,75、76をお願い」):
// 73. 次のバイト: no 「地図」 (the job's 住所 on the map); 電話, シフトのアプリ and 持ち物 as they were; the 住所 kept, in the
//     settings too; a job with a 住所 alone leaves no empty row of links.
// 74. no 「代わりの貸し借り（この1年）」; the names a shift was worked for, and who did one for us, kept.
// 75. the month: no 「行かなかった勤務 ○ 回：○/○ …」 and no もどす; the shifts not gone to kept, still out of the pay and the
//     shifts; 休業手当 for one the shop called off still said.
// 76. no 「いっしょに入った人（この3か月）」; the names on the shifts kept; これから届くお知らせ still there and opening.
// After a reload too; dark and 320 wide; no errors; the real notification server never asked. (Made-up job, names and times)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-19";
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, more = {}) => ({ id, date, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0, ...more });
const JOB = { id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25, commute: 30, tel: "03-0000-0000", addr: "例の場所A", bring: "エプロン", app: "https://example.com/shift" };
const OFFS = [
  { id: "f1", why: "swap", at: T0, by: "例の人B", shift: S("n9", "2026-12-06") },
  { id: "f2", why: "cancel", at: T0, shift: S("n8", "2026-12-08") },
];
const DATA = {
  shifts: [
    S("n1", "2026-12-20", { with: ["例の人A"], coverFor: "例の人B" }),
    S("n2", "2026-12-12", { with: ["例の人A", "例の人C"] }),
    S("n3", "2026-12-05", { coverFor: "例の人A" }),
    S("n4", "2026-11-14"), S("n5", "2026-11-21"),
  ],
  settings: [{ id: "jobs", items: [JOB], updatedAt: T0 }, { id: "bt5Off", items: OFFS, updatedAt: T0 }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id) || {};
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
async function device(b, data = DATA, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// what the バイト page shows of the four
const page = (p) => p.evaluate(() => {
  const job = document.getElementById("moneyJob"), sum = document.getElementById("jobSum"), nx = document.getElementById("bt3Next");
  const t = (e) => (e?.innerText || "").replace(/\s+/g, " ").trim();
  return {
    next: t(nx), tel: nx?.querySelector("a[href^='tel:']")?.getAttribute("href") ?? null, app: nx?.querySelector("a.bt17-app")?.getAttribute("href") ?? null,
    map: !!nx?.querySelector("a[href*='maps']") || t(nx).includes("地図"),
    swap: !!document.getElementById("bt13Swap") || /代わりの貸し借り|代わりに入った|おあいこ/.test(t(job)),
    offs: /行かなかった勤務|もどす|代わってもらった/.test(t(sum)) || !!sum?.querySelector(".bt5-off-back, .bt5-offs"),
    with: !!document.getElementById("bt10With") || /いっしょに入った人/.test(t(job)),
    est: (/12月分[^]*?見込み\s*([\d,]+)\s*円/.exec(t(sum)) || [])[1] || null,
    kyugyo: t(sum).includes("休業手当が出ることがあります"),
    alarms: !!document.getElementById("bt10AlarmsCard") && !document.getElementById("bt10AlarmsCard").hidden,
  };
});
async function data(p) {
  const sh = await ls(p, "shifts"), j = ((await setting(p, "jobs")).items || [])[0] || {}, off = (await setting(p, "bt5Off")).items || [];
  const by = (id) => sh.find((x) => x.id === id) || {};
  return {
    addr: j.addr, n1: [by("n1").coverFor, (by("n1").with || []).join("・")], n2: (by("n2").with || []).join("・"), n3: by("n3").coverFor,
    offs: off.map((o) => [o.id, o.why, o.by || "", o.shift && o.shift.id]), outOfShifts: !sh.some((x) => x.id === "n8" || x.id === "n9"), count: sh.length,
  };
}
const KEPT = JSON.stringify({ addr: "例の場所A", n1: ["例の人B", "例の人A"], n2: "例の人A・例の人C", n3: "例の人A", offs: [["f1", "swap", "例の人B", "n9"], ["f2", "cancel", "", "n8"]], outOfShifts: true, count: 5 });
async function check(p, when) {
  const g = await page(p);
  ok(!g.map, `73. ${when}：次のバイトに「地図」がない`, g.next);
  ok(g.tel === "tel:0300000000" && g.app === "https://example.com/shift" && g.next.includes("持ち物：エプロン"), `73. ${when}：電話・シフトのアプリ・持ち物は残る`, g);
  ok(!g.swap, `74. ${when}：「代わりの貸し借り（この1年）」がない`);
  ok(!g.offs, `75. ${when}：月の「行かなかった勤務 ○ 回：…」と「もどす」がない`);
  ok(g.est === "15,000" && g.kyugyo, `75. ${when}：行かなかった勤務は給料の見込みからはずれたまま（15,000 円）、休業手当のめやすは残る`, g);
  ok(!g.with, `76. ${when}：「いっしょに入った人（この3か月）」がない`);
  ok(g.alarms, `76. ${when}：「これから届くお知らせ」は残る`);
  const d = await data(p);
  ok(JSON.stringify(d) === KEPT, `73〜76. ${when}：住所・代わりの名前・いっしょの名前・行かなかった勤務のデータは残る`, d);
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  await check(p, "はじめ");
  // これから届くお知らせ opens (its build no longer behind いっしょに入った人)
  await p.click("#bt10AlarmsCard > summary"); await wait(p, 600);
  const al = await p.evaluate(() => ({ open: document.getElementById("bt10AlarmsCard").open, body: (document.getElementById("bt10AlarmsBody")?.innerText || "").trim().length }));
  ok(al.open && al.body > 0, "76. 「これから届くお知らせ」は開いて中身が出る", al);
  // 73. the settings: 住所 as it was
  await p.click("#moneySettings"); await wait(p, 700);
  const addr = await p.inputValue('#jobForms [data-job="j1"] [data-f="addr"]');
  ok(addr === "例の場所A", "73. バイトの設定の「住所」はそのまま", addr);
  ok(!(await wide(p)), "バイトの設定：横にはみ出さない");
  await p.keyboard.press("Escape"); await wait(p, 500);
  // after a reload: the same
  await p.reload(); await wait(p, 900);
  await check(p, "読み込み直したあと");
  ok(!p.errs.length && !p.real.length, "エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();

  // 73. a job with its 住所 alone: no 地図, no empty row of links
  const only = { ...DATA, settings: [{ id: "jobs", items: [{ ...JOB, tel: undefined, app: undefined }], updatedAt: T0 }, { id: "bt5Off", items: OFFS, updatedAt: T0 }] };
  p = await device(b, only);
  const one = await p.evaluate(() => { const nx = document.getElementById("bt3Next"); return { links: nx.querySelectorAll(".bt5-links").length, a: nx.querySelectorAll("a").length, text: nx.innerText.replace(/\s+/g, " ").trim() }; });
  ok(one.links === 0 && one.a === 0 && !one.text.includes("地図") && one.text.includes("持ち物：エプロン"), "73. 住所だけのバイト先：地図も、空のリンクの行も出ない", one);
  ok(!p.errs.length && !p.real.length, "住所だけ：エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();

  // 320 wide, dark
  p = await device(b, DATA, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const g = await page(p);
  ok(!g.map && !g.swap && !g.offs && !g.with && g.tel && g.alarms, "320幅・ダーク：4つともなく、電話とお知らせは残る", g);
  ok(!(await wide(p)), "320幅・ダーク：バイトのページは横にはみ出さない");
  await p.click("#moneySettings"); await wait(p, 700);
  ok(!(await wide(p)), "320幅・ダーク：バイトの設定は横にはみ出さない");
  ok(!p.errs.length && !p.real.length, "320幅・ダーク：エラーなし・本物の通知サーバーに聞いていない", [p.errs, p.real]);
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
