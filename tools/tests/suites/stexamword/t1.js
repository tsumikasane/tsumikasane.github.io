// 勉強's settings, 試験: with none, 「試験はまだありません。」 alone, 「下の「試験を追加」から入れられます。」 taken out (the user's call,
// 2026-12-13); read by VoiceOver; 試験を追加 kept, pressed: a row, the words gone; one kept: its row, no words; 320 dark, no
// sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const W = "試験はまだありません。";
async function open(b, settings, o = {}) {
  const p = await phone(b, at("2026-12-13T13:00:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings, study: [] }, "study"); await p.waitForTimeout(900);
  await p.click("#studySettings"); await p.waitForTimeout(800);
  return p;
}
// the 試験 card: its rows, the empty row's words, how it is read, the 試験を追加 button
const exam = (p) => p.evaluate(() => {
  const l = document.getElementById("stExamRows"), li = [...l.children], e = li.find((x) => x.classList.contains("empty"));
  const add = document.getElementById("stExamAdd"), ar = add.getBoundingClientRect();
  const sheet = add.closest(".sheet, dialog, [role=dialog]") || document.body;
  return { n: li.length, empty: e ? e.innerText.replace(/\s+/g, " ").trim() : null, hidden: e ? e.getAttribute("aria-hidden") : null,
    rows: li.filter((x) => x.classList.contains("st-ed-row")).length, names: li.map((x) => x.querySelector("input")?.value || null),
    add: ar.width > 0 && ar.height > 0, addText: add.innerText.trim(), r: Math.round(l.getBoundingClientRect().right),
    words: /試験を追加」から|入れられます/.test(sheet.innerText), sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
});
const saved = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "studyExams")?.list || []).map((e) => e.name), P);
(async () => {
  const b = await chromium.launch();
  // 1. no 試験: 「試験はまだありません。」 alone, read by VoiceOver; 試験を追加 kept
  let p = await open(b, []);
  let c = await exam(p);
  ok(c.n === 1 && c.empty === W, "1. no 試験: 「試験はまだありません。」 alone", c);
  ok(!c.words, "1. 「下の「試験を追加」から入れられます。」: gone", c);
  ok(c.hidden === null, "1. read by VoiceOver (not hidden)", c.hidden);
  ok(c.add && c.addText === "試験を追加", "1. 試験を追加 kept", c);
  // 2. 試験を追加 pressed: a row, the words gone, kept
  await p.click("#stExamAdd"); await p.waitForTimeout(700);
  c = await exam(p);
  ok(c.rows === 1 && c.empty === null && !c.words, "2. 試験を追加: a row, the words gone", c);
  ok((await saved(p)).length === 1, "2. the 試験 kept", await saved(p));
  ok(p.errs.length === 0 && p.real.length === 0, "2. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 3. one kept: its row, no words
  p = await open(b, [{ id: "studyExams", list: [{ id: "ex1", name: "例の試験", date: "2027-01-20" }], updatedAt: 1 }]);
  c = await exam(p);
  ok(c.rows === 1 && c.names[0] === "例の試験" && c.empty === null && !c.words, "3. one kept: its row, no words", c);
  ok(p.errs.length === 0 && p.real.length === 0, "3. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 4. 320 dark: the words within the page, no sideways scroll
  p = await open(b, [], { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  c = await exam(p);
  ok(c.empty === W && !c.words && c.r <= 320 && c.sw <= c.cw && c.add, "4. 320 dark: 「試験はまだありません。」, no sideways scroll", c);
  ok(p.errs.length === 0 && p.real.length === 0, "4. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
