// からだ (the user's call, 2027-01-01, IMG_2234: 「このタイルの左下に「きょうは記録しない」ボタンを実装して欲しい。そのボタンを
// 押したらなぜ記録しないのかの理由を記入できる欄も実装して」): カロリー's card with きょうは記録しない at its bottom left, on the
// line of 記録する. Pressed, the card gives way to 「きょうはカロリーを記録しません」 with a field for why (任意, lines kept),
// 保存する and やっぱり記録する. Kept with the day through a reload, the day's 睡眠 beside it untouched; another day its own
// (この日は記録しない); やっぱり記録する brings the fields back, what was written kept for another press; what is typed and not
// saved kept as the field is left, or as another day is shown. A day with its カロリー recorded has no such button. No block
// of つみかさね's for it. 44px to press, 320 wide no sideways scroll, no errors, the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-05", Y1 = "2026-12-04", Y2 = "2026-12-03", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  weights: [{ id: Y2, date: Y2, kg: 62.4, maint: 2300, createdAt: T(Y2, "07:30") }],
  bodyDays: [{ id: DAY, date: DAY, bed: "23:00", wake: "06:30", createdAt: T(DAY, "07:00") }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const bd = async (p, d) => (await ls(p, "bodyDays")).find((r) => r.id === d) || null;
const look = (p) => p.evaluate(() => {
  const $ = (id) => document.getElementById(id), on = (id) => !!$(id)?.offsetParent, box = (id) => { const r = $(id).getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, h: r.height, m: (r.top + r.bottom) / 2 }; };
  return { form: on("wtKcalForm"), skip: on("recSkip_kcal"), btn: on("recSkipBtn_kcal") ? $("recSkipBtn_kcal").textContent : null, head: on("recSkip_kcal") ? $("recSkipHead_kcal").textContent : null, why: $("recSkipWhy_kcal")?.value, save: $("recSkipSave_kcal")?.textContent,
    a: on("recSkipBtn_kcal") ? { card: box("wtKcalForm"), skip: box("recSkipBtn_kcal"), rec: box("wtKcalSubmit") } : null, side: document.documentElement.scrollWidth - innerWidth, focus: document.activeElement?.id || "" };
});
// another day, on the page's own wheels
const goDay = async (p, d) => {
  await p.locator("#sec-diet .datenav .dp-btn").tap(); await p.waitForTimeout(600);
  await p.evaluate((d) => { const it = document.getElementById("dpD-" + d), c = it.parentElement; c.scrollTop = it.offsetTop - c.firstElementChild.offsetTop; }, d); await p.waitForTimeout(450);
  await p.evaluate(() => { const v = document.getElementById("dayPickView"); [...v.closest("dialog").querySelectorAll("button")].find((x) => x.textContent.trim() === "完了" && x.offsetParent).click(); }); await p.waitForTimeout(400);
};
const wait = (p, ms = 250) => p.waitForTimeout(ms);
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.setDefaultTimeout(8000); p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1000);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  let s = await look(p);
  ok(s.form && !s.skip && s.btn === "きょうは記録しない", "1 カロリー's card has きょうは記録しない, the 理由 not showing", s);
  if (s.btn === null) { console.log("FAIL " + fails); await b.close(); process.exit(1); }
  ok(s.a.skip.l - s.a.card.l < 24 && Math.abs(s.a.skip.m - s.a.rec.m) < 2 && s.a.skip.r + 8 <= s.a.rec.l, "1 at the card's bottom left, on 記録する's line", s.a);
  ok(s.a.skip.h >= 40 && (await p.evaluate(() => { const x = document.getElementById("recSkipBtn_kcal"); x.scrollIntoView({ block: "center" }); const r = x.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top - 1.5)?.id; })) === "recSkipBtn_kcal", "1 44px to press", s.a.skip);

  // 2. pressed: the card gives way to why; no keyboard by itself
  await p.locator("#recSkipBtn_kcal").tap(); await wait(p); s = await look(p);
  ok(!s.form && s.skip && s.head === "きょうはカロリーを記録しません" && s.why === "" && s.save === "保存する" && s.focus !== "recSkipWhy_kcal", "2 pressed: きょうはカロリーを記録しません, with a field for why", s);
  let r = await bd(p, DAY);
  ok(r?.noKcal?.on === true && r.bed === "23:00" && r.wake === "06:30", "2 kept with the day, its 睡眠 untouched", r);
  ok(!(await ls(p, "weights")).some((x) => x.id === DAY), "2 no からだ's record made for it");
  await p.locator("#recSkipSave_kcal").tap(); await wait(p); s = await look(p);
  ok(s.focus === "recSkipWhy_kcal" && s.skip, "2 保存する with nothing written: to the field", s);

  // 3. why written and saved, its lines kept, through a reload
  const WHY = "外で食べて\n量がわからないため";
  await p.locator("#recSkipWhy_kcal").fill(WHY); const h = await p.evaluate(() => { const t = document.getElementById("recSkipWhy_kcal"); return t.scrollHeight - t.clientHeight; });
  ok(h <= 1, "3 the field as tall as what is written", h);
  await p.locator("#recSkipSave_kcal").tap(); await wait(p); s = await look(p); r = await bd(p, DAY);
  ok(r?.noKcal?.why === WHY && s.save === "更新する" && s.why === WHY && s.focus !== "recSkipWhy_kcal", "3 why saved with the day", { r, s });
  await p.reload(); await wait(p, 1000); s = await look(p);
  ok(s.skip && !s.form && s.why === WHY && s.save === "更新する", "3 there after the app is opened again", s);

  // 4. another day its own; one typed and left for another day kept
  await goDay(p, Y1); await wait(p); s = await look(p);
  ok(s.form && !s.skip && s.btn === "この日は記録しない", "4 another day: the fields, この日は記録しない", s);
  await p.locator("#recSkipBtn_kcal").tap(); await wait(p); s = await look(p);
  ok(s.skip && s.why === "" && s.head === "この日はカロリーを記録しません", "4 its own field, empty", s);
  await p.locator("#recSkipWhy_kcal").focus(); await p.keyboard.type("例の理由"); await goDay(p, DAY); await wait(p); s = await look(p);
  ok(s.skip && s.why === WHY && (await bd(p, Y1))?.noKcal?.why === "例の理由" && (await bd(p, DAY)).noKcal.why === WHY, "4 typed and left for another day: kept with its own day", { s, y: await bd(p, Y1) });
  await goDay(p, Y2); await wait(p); s = await look(p);
  ok(s.form && !s.skip && s.btn === null, "4 a day with its カロリー recorded: no such button", s);

  // 5. やっぱり記録する: the fields again, and recorded; what was written there for another press
  await goDay(p, DAY); await wait(p);
  await p.locator("#recSkipBack_kcal").tap(); await wait(p); s = await look(p); r = await bd(p, DAY);
  ok(s.form && !s.skip && s.btn === "きょうは記録しない" && r?.noKcal?.on === false && r.noKcal.why === WHY && r.bed === "23:00", "5 やっぱり記録する: the fields again", { s, r });
  await p.locator("#recSkipBtn_kcal").tap(); await wait(p); s = await look(p);
  ok(s.skip && s.why === WHY, "5 pressed again: what was written still there", s);
  await p.locator("#recSkipBack_kcal").tap(); await wait(p);
  await p.locator("#wtMaint").fill("2100"); await p.locator("#wtKcalSubmit").tap(); await wait(p, 400); s = await look(p);
  ok((await ls(p, "weights")).find((x) => x.id === DAY)?.maint === 2100 && s.form && s.btn === null, "5 then recorded as ever, the button gone", s);
  ok(p.errs.length === 0 && p.real.length === 0, "5 no errors, the real server never asked", { e: p.errs, r: p.real });
  await p.context().close();

  // 6. narrow and dark: on one line, nothing past the sides; no block for it in つみかさね
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  s = await look(q);
  ok(s.side <= 0 && Math.abs(s.a.skip.m - s.a.rec.m) < 2 && s.a.skip.r <= s.a.rec.l, "6 320 wide: the two on one line", s);
  const blocks = () => q.evaluate(() => (typeof tsumiBlocks === "function" ? tsumiBlocks(false, "tally").today : null)), n = await blocks();
  await q.locator("#recSkipBtn_kcal").tap(); await wait(q); s = await look(q);
  const t = await q.evaluate(() => { const a = document.getElementById("recSkipBack_kcal").getBoundingClientRect(), c = document.getElementById("recSkipSave_kcal").getBoundingClientRect(); return [(a.top + a.bottom) / 2 - (c.top + c.bottom) / 2, c.left - a.right]; });
  ok(s.side <= 0 && s.skip && Math.abs(t[0]) < 2 && t[1] >= 8, "6 why, with its two buttons on one line", { s, t });
  ok((await blocks()) === n, "6 no block for it", n);
  ok(q.errs.length === 0 && q.real.length === 0, "6 no errors, the real server never asked", { e: q.errs, r: q.real });
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + e.message.split("\n")[0]); process.exit(1); });
