// 運動's 歩数 card (the user's call, 2026-12-02): with no 歩数 in the 7 days, 「スマホのヘルスケアなどに出る歩数を、ここに
// 入れておけます。」 is not said, and its line takes no room (the card's rows as close as anywhere else in it). The 歩数, the
// 目標, the bar, the field and the 7 days are as they were; a number put in brings no line (「この7日の平均 ○ 歩（記録した
// ○ 日）・目標に届いた日 ○ 日」, said in it before, taken out 2026-12-08: test wostepavgnote), one out of range
// 「歩数は 0〜100,000 の範囲で入力してください」, and emptied the line is gone again. The settings' ヘルスケア part stays, its
// head and 連携をはじめる (its words, and 歩数's 「運動のページで、その日の歩数を入れられます。」, taken out after, 2026-12-08)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-02", NOW = new Date(`${today}T19:40:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const T = (d, h = 12) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const GONE = /スマホのヘルスケアなどに出る歩数|ここに入れておけます/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p, d) => (await ls(p, "bodyDays")).find((x) => (x.date || x.id) === d) || null;
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// the card's rows: each one's top and bottom (null when it takes no room), and the note's words and display
const rows = (p) => p.evaluate(() => {
  const box = document.querySelector("#dt4Steps");
  const r = (sel) => { const e = box.querySelector(sel), b = e && e.getBoundingClientRect(); return b && b.height ? [Math.round(b.top), Math.round(b.bottom)] : null; };
  const note = box.querySelector(".dt4-step-note"), week = box.querySelector(".dt4-step-week");
  return { bar: r(".dt4-step-bar"), field: r(".dt4-step-row"), note: r(".dt4-step-note"), week: r(".dt4-step-week"), weekMt: Math.round(parseFloat(getComputedStyle(week).marginTop) || 0),
    noteText: note.textContent, noteShown: getComputedStyle(note).display !== "none" };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  // the notification server stood in for (nothing is to be asked of it here: no 連携); the real one never reached
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  const asked = [];
  await p.context().route("https://push.example.test/**", (route) => { asked.push(route.request().url()); return route.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (route) => { asked.push(route.request().url()); return route.abort(); });
  // 歩数 ten days ago only: none in the 7 days
  const old = addDays(today, -10);
  await seed(p, { bodyDays: [{ id: old, date: old, steps: 7000, createdAt: T(old), updatedAt: T(old) }], settings: [] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await p.waitForTimeout(1200);
  await p.$eval("#dt4Steps", (e) => e.scrollIntoView({ block: "center" })); await p.waitForTimeout(300);
  await p.screenshot({ path: (process.argv[2] || ".") + "/wostepnote-empty.png" }).catch(() => {});

  // 1. none in the 7 days: the words not said, their line not there
  let r = await rows(p), card = await txt(p, "#dt4Steps");
  ok(!GONE.test(card) && !GONE.test(await p.evaluate(() => document.body.innerText)), "1. 「スマホのヘルスケアなどに出る歩数を、ここに入れておけます。」: not said", card);
  ok(r.noteText === "" && !r.noteShown && r.note === null, "1. its line: not there", r);
  // 2. the rest of the card as it was
  ok(/^歩数 0 \/ 8,000 歩/.test(card), "2. 歩数 0 / 8,000 歩", card);
  ok(await p.isVisible("#dt4StepIn") && (await p.inputValue("#dt4StepIn")) === "" && (await p.$$("#dt4Steps .dt4-step-week .bd3-day")).length === 7, "2. the field and the 7 days");
  const week = await p.$eval("#dt4Steps .dt4-step-week", (e) => e.innerText.replace(/\s+/g, " ").trim());
  ok(week.split(" ").filter((x) => x === "—").length === 7, "2. the 7 days: none (—)", week);
  // 3. no room left: the field to the 7 days as close as the bar to the field (the card's one gap), and the 7 days' own
  // margin over them (.bd3-week, 4px)
  const gap1 = r.field[0] - r.bar[1], gap2 = r.week[0] - r.field[1];
  ok(gap1 > 0 && gap2 === gap1 + r.weekMt, "3. no room left where the line was", { gap1, gap2, r });

  // 4. a number put in: no line (「この7日の平均…」, said in it before, taken out 2026-12-08), the 7 days as far under the
  // field as with none
  await p.fill("#dt4StepIn", "6000"); await p.press("#dt4StepIn", "Tab"); await p.waitForTimeout(600);
  r = await rows(p);
  ok((await day(p, today))?.steps === 6000, "4. 6,000 kept for today", await day(p, today));
  ok(r.noteText === "" && !r.noteShown && r.note === null, "4. no 「この7日の平均…」 (taken out, 2026-12-08), no line", r);
  ok(r.week[0] - r.field[1] === gap2, "4. the 7 days as far under the field as with none put in", { gap1, gap2, r });
  // 5. out of range: said in the same line, nothing kept
  await p.fill("#dt4StepIn", "200000"); await p.$eval("#dt4StepIn", (e) => e.dispatchEvent(new Event("change"))); await p.waitForTimeout(400);
  r = await rows(p);
  ok(r.noteText === "歩数は 0〜100,000 の範囲で入力してください" && r.noteShown, "5. 0〜100,000 の範囲", r);
  ok((await day(p, today))?.steps === 6000, "5. still 6,000", await day(p, today));
  // 6. emptied: none in the 7 days again, the line gone
  await p.fill("#dt4StepIn", ""); await p.press("#dt4StepIn", "Tab"); await p.waitForTimeout(600);
  r = await rows(p); card = await txt(p, "#dt4Steps");
  ok(!num((await day(p, today))?.steps), "6. today's 歩数 taken away", await day(p, today));
  ok(r.noteText === "" && !r.noteShown && !GONE.test(card), "6. the line gone again, the words not said", { r, card });
  ok(/^歩数 0 \/ 8,000 歩/.test(card), "6. 歩数 0 / 8,000 歩", card);

  // 7. the settings on 歩数: 「運動のページで、その日の歩数を入れられます。」 and ヘルスケア's words taken out (2026-12-08); 1日の目標,
  // ヘルスケア's head and 連携をはじめる kept
  await p.click("#wtSettings"); await p.waitForTimeout(700);
  const set = await p.evaluate(() => document.body.innerText.replace(/\s+/g, " "));
  ok(!set.includes("運動のページで、その日の歩数を入れられます。") && set.includes("1日の目標"), "7. 運動のページで、その日の歩数を入れられます。: taken out (2026-12-08); 1日の目標 kept");
  ok(!set.includes("ヘルスケアの歩数を、その日の歩数に自動で入れます") && set.includes("ヘルスケアから自動で入れる（iPhone）") && set.includes("連携をはじめる"), "7. ヘルスケアから自動で入れる: its head and 連携をはじめる kept (its words taken out, 2026-12-08)");
  ok(!GONE.test(set), "7. the words not in the settings either");
  await p.click("#sheetDone").catch(() => {}); await p.waitForTimeout(400);

  // 8. the days kept, nothing asked of the notification server
  ok((await day(p, old))?.steps === 7000, "8. ten days ago: 7,000 kept", await day(p, old));
  ok(!asked.length, "8. nothing asked of the notification server", asked);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 393, "no sideways scroll", wide);
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
