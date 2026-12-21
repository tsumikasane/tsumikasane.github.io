// バイト (the user's calls, 2026-12-21): six rows of バイトの設定 taken out with what they did —
//   シフトのアプリ (its button beside 電話 on 次のバイト and in the month's block), 担当 (the pick in a shift's sheet and
//   「担当ごとの時間（この3か月）」), 時給アップまで and 上がる額 (the 「時給アップまで」 card), 働き方（消費の目安） (「消費の目安：約 ○ kcal」),
//   お店から駅まで (its minutes added to a shift's end for the 終電 check, and 「（駅まで ○ 分）」).
// None on the page or in the settings; what was set stays with the job, and a shift's 担当 on it, as the form and the sheet
// are saved; 終電 still said, by the shift's end alone; the rows around them with no gap. 320 wide and dark too; no errors;
// the real notification server never asked. (The job, its numbers and the shifts are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { openShift, addShift } = require("../baito17/lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-10", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const S = (id, date, more = {}) => ({ id, date, start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T0, ...more });
const JOB = { id: "j1", name: "例のバイト先", wage: 1000, fare: 0, night: true, cutoff: 10, payday: 25, tel: "03-0000-0000", lastTrain: "23:40",
  toStation: 15, app: "https://example.com/shift", roles: "レジ、キッチン", raiseH: 100, raisePlus: 30, move: "move" };
const KEEP = ["app", "roles", "raiseH", "raisePlus", "move", "toStation"];
const DATA = {
  shifts: [S("s1", "2026-12-01", { role: "レジ" }), S("s2", "2026-12-05", { role: "キッチン" }), S("s3", "2026-12-12")],
  settings: [{ id: "jobs", items: [JOB], updatedAt: T0 }],
  weights: [{ id: "2026-12-01", kg: 50, createdAt: 1 }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const job = async (p) => (await ls(p, "settings")).find((s) => s.id === "jobs").items.find((j) => j.id === "j1");
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const shot = async (p, name) => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/baitojobrowsgone-${name}.png` }).catch(() => {}); };
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// what the バイト page shows of them
const page = (p) => p.evaluate(() => {
  const job = document.getElementById("moneyJob"), nx = document.getElementById("bt3Next"), t = (e) => (e?.innerText || "").replace(/\s+/g, " ").trim();
  return { shown: !!job && !job.hidden, tel: nx?.querySelector("a[href^='tel:']")?.getAttribute("href") ?? null,
    app: !!document.querySelector("a.bt17-app, a[href='https://example.com/shift']"), cards: ["bt17Raise", "bt17Roles"].filter((id) => document.getElementById(id)),
    notes: document.querySelectorAll(".bt17-notes").length, words: (t(job).match(/シフトのアプリ|担当ごとの時間|担当なし|時給アップまで|で時給アップ|消費の目安|kcal|駅まで/) || [null])[0],
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
// the job's form in バイトの設定: the six fields and their words, the rows kept, and the space between rows
const form = (p) => p.evaluate((keep) => {
  const box = document.querySelector('#jobForms [data-job="j1"]');
  if (!box) return { box: false };
  const g = (k) => box.querySelector(`[data-f="${k}"]`);
  const row = (k) => { const f = g(k), ff = f.closest(".ffield"), lb = box.querySelector(`label[for="${f.id}"]`), a = ff.getBoundingClientRect(), c = lb.getBoundingClientRect();
    return { top: Math.min(a.top, c.top), bottom: Math.max(a.bottom, c.bottom), ff }; };
  const tr = row("lastTrain"), rd = row("round"), next = rd.ff.nextElementSibling, nr = next.getBoundingClientRect(), nf = next.nextElementSibling.getBoundingClientRect();
  return { box: true, fields: [...keep, "move"].filter((k) => g(k)), words: (box.innerText.match(/シフトのアプリ|担当|時給アップまで|上がる額|働き方|消費の目安|お店から駅まで|駅まで/) || [null])[0],
    kept: ["lastTrain", "round", "cutoff", "payday", "wage", "tel"].filter((k) => g(k)), train: g("lastTrain").value,
    next: next.textContent.replace(/\s+/g, ""), gap: Math.round(Math.min(nr.top, nf.top) - rd.bottom), usual: Math.round(rd.top - tr.bottom),
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
}, KEEP);
(async () => {
  const b = await chromium.launch();
  const all = [];
  let p = await device(b); all.push(p);
  // 1. the page: 次のバイト with 電話 alone; no 時給アップまで or 担当ごとの時間 card, no 消費の目安, no シフトのアプリ anywhere
  const g = await page(p);
  ok(g.shown && g.tel === "tel:0300000000" && !g.app && !g.cards.length && !g.notes && !g.words && g.side <= 0,
    "1. バイト: 電話 kept on 次のバイト; no シフトのアプリ, 時給アップまで, 担当ごとの時間 or 消費の目安", g);
  await shot(p, "1-page");
  // 2. バイトの設定: none of the six rows or their words; 終電, 時間の数え方, 締め日 … kept; 締め日 right under 時間の数え方, no gap
  await p.click("#moneySettings"); await wait(p, 600);
  let f = await form(p);
  ok(f.box && !f.fields.length && !f.words, "2. バイトの設定: no シフトのアプリ, 担当, 時給アップまで, 上がる額, 働き方（消費の目安）, お店から駅まで", f);
  ok(f.kept.length === 6 && f.train === "23:40" && /^締め日/.test(f.next) && Math.abs(f.gap - f.usual) <= 1 && f.side <= 0,
    "2. 終電・時間の数え方・締め日・給料日・時給・電話 kept; 締め日 right under 時間の数え方, spaced as 終電 and 時間の数え方", f);
  await p.locator('#jobForms [data-job="j1"] [data-f="lastTrain"]').scrollIntoViewIfNeeded(); await shot(p, "2-settings");
  // 3. the form saved (時給 changed): what the six had stays with the job
  await p.fill('#jobForms [data-job="j1"] [data-f="wage"]', "1100"); await p.dispatchEvent('#jobForms [data-job="j1"] [data-f="wage"]', "change"); await wait(p, 900);
  let j = await job(p);
  ok(j.wage === 1100 && KEEP.every((k) => j[k] === JOB[k]), "3. 時給 1,100 円 saved; シフトのアプリ・担当・時給アップ・上がる額・働き方・お店から駅まで kept as they were", j);
  await p.keyboard.press("Escape"); await wait(p, 500);
  // 4. a shift with a 担当 opened: no 担当 to pick; saved with a メモ, its 担当 kept
  await openShift(p, "s2");
  const sh = await p.evaluate(() => ({ role: !!document.getElementById("reShiftRole"), words: /担当/.test(document.getElementById("reShiftMemo")?.closest("dialog")?.innerText || "x担当") }));
  ok(!sh.role && !sh.words, "4. 勤務を編集: no 担当", sh);
  await p.fill("#reShiftMemo", "例のメモ"); await p.click("#recSave"); await wait(p, 700);
  const s2 = (await ls(p, "shifts")).find((x) => x.id === "s2");
  ok(s2 && s2.memo === "例のメモ" && s2.role === "キッチン", "4. saved with a メモ: its 担当 (キッチン) kept", s2);
  // 5. 終電 by the shift's end alone: to 23:30 (10 minutes before it) nothing said; to 23:45 said, with no 「（駅まで ○ 分）」
  await p.clock.setFixedTime(at("12:01", today));
  await addShift(p, "2026-12-14", { start: "18:00", end: "23:30", rest: 0 });
  const w1 = await txt(p, "#status");
  ok(!w1.includes("終電") && !w1.includes("駅まで"), "5. a shift to 23:30: no 終電 said (with お店から駅まで's 15 分, it was)", w1);
  await p.clock.setFixedTime(at("12:02", today));
  await addShift(p, "2026-12-15", { start: "18:00", end: "23:45", rest: 0 });
  const w2 = await txt(p, "#status");
  ok(w2.includes("終電（23:40）に間に合わないかもしれません") && !w2.includes("駅まで"), "5. a shift to 23:45: 終電 said, no 駅まで", w2);
  j = await job(p);
  ok(KEEP.every((k) => j[k] === JOB[k]), "5. what the six had still kept", j);
  // 6. after a reload: the same
  await p.reload(); await wait(p, 900);
  const g6 = await page(p);
  ok(!g6.app && !g6.cards.length && !g6.notes && !g6.words, "6. after a reload: none on the page", g6);
  await p.context().close();
  // 7. 320 wide and dark: the page and the settings, the same, nothing out sideways
  p = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(p);
  const g7 = await page(p);
  ok(g7.tel && !g7.app && !g7.cards.length && !g7.notes && !g7.words && g7.side <= 0, "7. 320 dark: the page, none of them, nothing out sideways", g7);
  await p.click("#moneySettings"); await wait(p, 600);
  f = await form(p);
  ok(f.box && !f.fields.length && !f.words && /^締め日/.test(f.next) && Math.abs(f.gap - f.usual) <= 1 && f.side <= 0, "7. 320 dark: the settings, none of the six, no gap, nothing out sideways", f);
  await p.locator('#jobForms [data-job="j1"] [data-f="lastTrain"]').scrollIntoViewIfNeeded(); await shot(p, "7-320-dark-settings");
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
