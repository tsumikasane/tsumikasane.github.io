// カレンダー (the user's call, 2026-12-13): in the gear's 家計簿のバイト once linked, its pay to come,
// 「○月分（○/○〜○/○）の見込み ○ 円 ○回・○ 時間」, taken out, the words alone. 1. Linked: none of it in the box, the box
// its buttons alone (no gap where it was); つなぐのをやめる, 家計簿のバイトを開く kept (its say, ラベル「…」の予定は、…の勤務に
// なります。: taken out 2026-12-18, looked for not there). 2. The gear shut and opened again: the same. 3. 家計簿のバイトを開く: the pay to come there as before.
// 4. No errors, the real notification server never asked. 5. Dark, 320 wide: the same, no sideways scroll.
// (The plans and the バイト先 here are made up; labels 遊び and ゼミ only)
const { chromium } = require("playwright");
const { at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10";
const LABELS = [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", labelId: "l2", createdAt: 1 },
  { id: "e2", title: "カフェ", date: "2026-12-11", time: "17:00", endTime: "21:00", labelId: "l1", createdAt: 2 },
];
const GONE = /の見込み|円|\d+回・/;
const wait = (p, ms) => p.waitForTimeout(ms);
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const look = (p) => p.evaluate((src) => {
  const GONE = new RegExp(src), box = document.getElementById("cjBox"), sheet = document.getElementById("daySheet");
  const shown = (x) => !!x && x.getClientRects().length > 0, form = box?.querySelector(".cj-form");
  return { text: box?.innerText.replace(/\s+/g, " ").trim() || "", gone: (box?.innerText.match(GONE) || [null])[0], pay: !!box?.querySelector(".cj-pay"),
    say: box?.querySelector(".cj-say")?.innerText.replace(/\s+/g, "") || null,
    kids: form ? [...form.children].filter(shown).map((k) => k.className.replace(/\bfull\b/, "").trim()) : null,
    off: shown(document.getElementById("cjOff")), open: shown(document.getElementById("cjOpenJob")),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, GONE.source);
async function device(b, o = {}) {
  const p = await phone(b, at("13:10", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", updatedAt: T0 }] }, "calendar"); await wait(p, 900);
  return p;
}
// in the gear: カフェ made (1000 円), linked to the label 遊び
async function link(p) {
  await p.click("#calSettings"); await wait(p, 900);
  await p.fill("#cjNewName", "カフェ"); await p.fill("#cjNewWage", "1000"); await p.click("#cjNewMake"); await wait(p, 700);
  await p.selectOption("#cjBy", "label:l1"); await wait(p, 500);
  await p.click("#cjOn"); await wait(p, 900);
  await p.locator("#cjBox").scrollIntoViewIfNeeded(); await wait(p, 300);
}
const boxOk = (g) => g.gone === null && !g.pay && g.say === null && JSON.stringify(g.kids) === JSON.stringify(["actions"]) && g.off && g.open;
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. linked
  await link(p);
  let g = await look(p);
  ok(boxOk(g) && !g.wide, "1. linked: no 「○月分（○/○〜○/○）の見込み ○ 円 ○回・○ 時間」, no 「ラベル「遊び」の予定は、…」 (2026-12-18), the box its buttons alone", g);
  // 2. the gear shut and opened again
  await closeSheet(p);
  await p.click("#calSettings"); await wait(p, 900);
  await p.locator("#cjBox").scrollIntoViewIfNeeded(); await wait(p, 300);
  g = await look(p);
  ok(boxOk(g), "2. the gear opened again: the same", g);
  // 3. 家計簿のバイトを開く: the pay to come there as before
  await p.click("#cjOpenJob"); await wait(p, 1200);
  const job = await p.evaluate(() => { const b = document.querySelector("#jobSum .job-block"); return b ? { period: b.querySelector(".job-period")?.textContent || "", pay: b.querySelector(".job-pay")?.textContent || "" } : null; });
  ok(job && job.period.startsWith("12月分") && job.period.endsWith("の見込み") && job.pay.replace(/\s/g, "") === "4,000円", "3. 家計簿のバイト: 12月分 の見込み 4,000 円, as before", job);
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  // 5. dark, 320 wide
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await link(q);
  g = await look(q);
  ok(boxOk(g) && !g.wide && !q.errs.length && !q.real.length, "5. dark, 320 wide: the same, no sideways scroll, no errors", { g, errs: q.errs });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0); })().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
