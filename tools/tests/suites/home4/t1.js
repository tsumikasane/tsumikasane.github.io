// きょう その4 ①〜⑩, through the hook build at 8802 and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8802/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const { part, toTile } = require("../homeparts/parts");
const D = require("./data");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const flat = (s) => (s ?? "").replace(/[\s  ]+/g, "");
const tileTxt = (p, k) => p.evaluate((k) => document.querySelector(`.tile[data-tile="${k}"]`)?.innerText ?? null, k).then(flat);
const sleepOf = (p) => p.evaluate(() => document.querySelector('.tile[data-tile="diet"] .dt-col[data-part="sleep"]')?.innerText ?? null).then(flat); // (last night's hours: on ダイエット's tile; 睡眠's tile: taken out at the user's call, 2026-12-29)
const H = (p, f, ...a) => p.evaluate(({ f, a }) => window.__h4[f](...a), { f, a });
const lsOf = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setOf = async (p, id) => (await lsOf(p, "settings")).find((x) => x.id === id);
async function open(b, when) {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  // (the phone's voice: what it would say, kept)
  await p.addInitScript(() => {
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: { speaking: false, cancel() {}, getVoices: () => [], speak(u) { window.__spoken = u.text; } } });
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  });
  await seed(p, D.all(), "home"); await p.waitForTimeout(1000);
  return p;
}
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
(async () => {
  const b = await chromium.launch();
  let p = await open(b, "2026-11-14T07:30:00+09:00");
  const keys = await p.$$eval("#homeTiles > .tile", (l) => l.map((t) => t.dataset.tile));
  ok(!["h4sleep", "h4memo", "h4mood", "h4watch", "h4breath", "h4week"].some((k) => keys.includes(k)), "the tiles on きょう (気分・時間をはかる・ひと息 taken out, and これから1週間, 2026-11-27; メモ on つみかさね's page, 2026-12-09; 睡眠, 2026-12-29)", keys);

  // ①② すぐに記録 (its line and its buttons) was taken out (the user's call, 2026-11-19): no tile, nothing for it in the gear's sheet
  ok(!keys.includes("quick") && !(await p.$("#h4LineIn")), "①② no すぐに記録 (taken out)", keys);
  await p.click("#homeSettings"); await p.waitForTimeout(700);
  ok(!(await p.$("#h4QkPick")) && !!(await p.$("#h4Set")) && !!(await p.$("#h5Set")), "② no すぐに記録のボタン (taken out), その5's part still after its place");
  // ⑤ the season was taken out (the user's call, 2026-11-16): no switch for it
  ok(!(await p.$("#h4KoyomiOn")) && !(await p.textContent("#h4Set")).includes("暦"), "⑤ no 暦 switch (taken out)");
  await p.screenshot({ path: out + "/h4-settings.png" });
  await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await p.waitForTimeout(600);

  // ③ the mood was taken out (the user's call, 2026-11-19)
  ok(!(await p.$(".h4-face")), "③ no きょうの気分 (taken out)");

  // ④ memo (on つみかさね's page)
  await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(800); // (メモ・リンク on つみかさね's page since the user's call, 2026-12-09)
  await p.click(".h4-memo-write"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.activeElement?.id) === "h4MemoIn", "④ the field ready to type in");
  await p.fill("#h4MemoIn", "牛乳\nたまご"); await p.click(".h4-memo-save"); await p.waitForTimeout(400);
  ok((await setOf(p, "h4memo"))?.text === "牛乳\nたまご" && (await tileTxt(p, "h4memo")).startsWith("メモ牛乳たまご"), "④ kept and shown", await tileTxt(p, "h4memo"));
  await p.click(".h4-memo-clear"); await p.waitForTimeout(300);
  ok(!(await setOf(p, "h4memo")), "④ cleared");
  ok(await noUndo(p), "④ said, with no 元に戻す"); // (the message's 元に戻す: taken out at the user's call, 2026-12-02)
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(800);

  // ⑤ the season was taken out (the user's call, 2026-11-16): nothing of it under the date
  ok(!(await p.$("#h4Koyomi")) && !(await p.evaluate(() => document.getElementById("sec-home").innerText.includes("二十四節気"))), "⑤ no 暦 under the date (taken out)");

  // ⑥ 時間をはかる was taken out (the user's call, 2026-11-19; ToDo's はかる stays)
  ok(!(await p.$(".h4-start")), "⑥ no 時間をはかる (taken out)");

  // ⑦ ひと息 was taken out (the user's call, 2026-11-19); the clock where the steps after it had it
  ok(!(await p.$(".h4-breathe")) && !(await p.$("#h4Breath")), "⑦ no ひと息 (taken out)");
  await p.clock.setFixedTime(new Date("2026-11-14T08:01:01+09:00")); await p.waitForTimeout(500);

  // ⑧ これから1週間 (the week ahead): taken out at the user's call (2026-11-27, tools/REMOVED.md); the plans, ToDos and
  // shifts stay, in カレンダー and ToDo
  ok(!(await p.$('.tile[data-tile="h4week"]')) && !(await p.$(".h4-day")) && !(await p.evaluate(() => document.getElementById("sec-home").innerText.includes("これから1週間"))), "⑧ これから1週間: gone");

  // ⑨ read aloud was taken out (the user's call, 2026-11-16): no button, nor its switch
  ok(!(await p.$("#h4Speak")) && !(await p.evaluate(() => document.getElementById("sec-home").innerText.includes("読み上げる"))), "⑨ no きょうを読み上げる (taken out)");

  // ⑩ the morning: おはよう (the wake recorded at a press) and the night's 寝た → 起きた under the hours taken out at the
  // user's call (2026-11-25, tools/REMOVED.md): last night's 23:30 alone, まだ, with no button and no times
  await toTile(p, "diet"); ok((await sleepOf(p)) === "睡眠未記録" && !(await p.$('.h4-wake, .tile[data-tile="h4sleep"]')), "⑩ the morning: 未記録 on ダイエット's tile, no おはよう, no 23:30", await sleepOf(p));
  // the wake put in in からだ's 睡眠 (ダイエット's 睡眠 opens it): the hours alone on the tile, in 完了 now (opened, and its record put in)
  await p.clock.setFixedTime(new Date("2026-11-14T07:45:00+09:00"));
  await p.click('.tile[data-tile="diet"] .dt-col[data-part="sleep"]'); await p.waitForTimeout(2200);
  await p.fill("#bd2Wake", "07:45"); await p.dispatchEvent("#bd2Wake", "change"); await p.waitForTimeout(400);
  const bd = (await lsOf(p, "bodyDays")).find((x) => x.id === D.DAY);
  ok(bd && bd.wake === "07:45" && bd.bed === "23:30", "⑩ the wake in からだ's record, the bed kept", bd);
  await p.click('.menu button[data-tab="home"]'); await p.waitForTimeout(800);
  await toTile(p, "diet"); ok((await sleepOf(p)) === "睡眠8時間15分", "⑩ last night's hours, they alone (no 23:30 → 07:45)", await sleepOf(p));
  await part(p, "todo");
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  await p.screenshot({ path: out + "/h4-home.png", fullPage: true });
  ok(!p.errs.length, "no page errors", p.errs);
  await p.close();

  // the evening: no おやすみ (taken out at the user's call, 2026-11-26: the bed is put in in からだ's 睡眠)
  p = await open(b, "2026-11-14T22:40:00+09:00");
  await toTile(p, "diet"); ok(!(await p.$(".h4-bed")) && !(await sleepOf(p)).includes("おやすみ") && !(await lsOf(p, "bodyDays")).some((x) => x.id === "2026-11-15"), "⑩ no おやすみ at night, nothing put in", await sleepOf(p));
  ok(!(await p.$(".h4-wake")), "⑩ no おはよう at night (nor in the morning: taken out, 2026-11-25)");
  await p.emulateMedia({ colorScheme: "dark" }); await p.goto(process.env.URL0 + "#home"); await p.waitForTimeout(900);
  await p.screenshot({ path: out + "/h4-dark.png", fullPage: true });
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "no sideways scroll");
  ok(!p.errs.length, "no page errors (evening)", p.errs);

  // ⑩ nothing of last night: まだ alone (おはよう taken out at the user's call, 2026-11-25, and おやすみ with its words, 2026-11-26)
  const q = await phone(b, new Date("2026-11-14T13:00:00+09:00"), { deviceScaleFactor: 1 });
  q.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) q.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(q, { ...D.all(), bodyDays: [] }, "home"); await q.waitForTimeout(900);
  await toTile(q, "diet"); ok((await sleepOf(q)) === "睡眠未記録", "⑩ nothing yet: 未記録 alone", await sleepOf(q));
  ok(!q.errs.length, "no page errors (nothing yet)", q.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
