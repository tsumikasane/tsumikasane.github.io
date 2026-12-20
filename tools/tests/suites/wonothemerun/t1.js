// 運動 (the user's call, 2026-12-10: 「運動の「テーマ」と「走り方」の入力機能を削除して」; the user's own values not written,
// made-up ones here): 運動のメニューを編集 has no テーマ and no 走り方, a day its ラン (km) alone, no gap where they were (月 and
// 金 alike); the day's メニュー has no テーマ by its name and no 走り方 (from the notes) under ラン; 今週のメニュー's rows no
// テーマ (nor read out), a day as ラン ○ km・○種目. Kept: what was put in before (テーマ, 走り方, the notes), as it was, when
// the km is changed and saved. 320 wide and dark: no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const REST = { theme: "", km: 0, run: "", moves: [] }; // (as 運動のメニューを編集 keeps a day, saveWoMenu)
const MON = { theme: "例のテーマ", km: 3, run: "ジョグ", moves: [["脚", "スクワット", 2, "15回"], ["胸", "腕立て伏せ", 2, "10回"]] };
const FRI = { theme: "例の休み", km: 0, run: "", moves: [] };
const NOTES = [["ジョグ", ["例の走り方"]], ["メモ", ["例のメモ"]]];
const MENU = { id: "woMenu", updatedAt: T("2026-12-01", "09:00"), notes: NOTES, days: [REST, MON, REST, REST, REST, FRI, REST] };
const GONE = ["テーマ", "例のテーマ", "例の休み", "走り方", "ジョグ", "例の走り方"];
const has = (text) => GONE.filter((w) => (text || "").includes(w));
// the day's メニュー
const menu = (p) => p.evaluate(() => {
  const c = document.getElementById("woMenu");
  if (!c) return null;
  const lis = [...c.querySelectorAll("ul.list > li")], last = lis[lis.length - 1];
  return { head: c.querySelector(".card-head")?.innerText.replace(/\s+/g, "") ?? null, chips: c.querySelectorAll(".card-head .chip").length,
    rows: lis.map((li) => li.innerText.replace(/\s+/g, "")), runSub: !!lis[0]?.querySelector(".body .sub"), text: c.innerText,
    gap: last ? Math.round(c.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null, side: document.documentElement.scrollWidth - innerWidth };
});
// 今週のメニュー
const week = (p) => p.evaluate(() => {
  const lis = [...document.querySelectorAll("#woWeekList > li")];
  return { rows: lis.map((li) => li.innerText.replace(/\s+/g, " ").trim()), labels: lis.map((li) => li.querySelector(".wo-week-row")?.getAttribute("aria-label") || ""),
    subs: document.querySelectorAll("#woWeekList .body .sub").length, text: document.getElementById("woWeekCard")?.innerText || "" };
});
// 運動のメニューを編集: the day's form (a row its label and its field: rows, the labels)
const editor = (p) => p.evaluate(() => {
  const d = document.getElementById("woEditDay"), f = d?.querySelector("form.add");
  const fr = f?.getBoundingClientRect(), bs = f ? [...f.children].map((k) => k.getBoundingClientRect()) : [];
  const first = bs.length ? { top: Math.min(...bs.map((x) => x.top)) } : null, last = bs.length ? { bottom: Math.max(...bs.map((x) => x.bottom)) } : null;
  return { shown: !document.getElementById("woMenuGroup")?.hidden, day: d?.querySelector("h3")?.textContent ?? null, rows: f ? f.querySelectorAll(".flabel").length : null, kids: f ? f.children.length : null,
    text: f?.innerText.replace(/\s+/g, " ").trim() ?? null, theme: !!document.getElementById("woEdTheme"), run: !!document.getElementById("woEdRun"), km: document.getElementById("woEdKm")?.value ?? null,
    pad: fr && first && last ? [Math.round(first.top - fr.top), Math.round(fr.bottom - last.bottom)] : null, heads: [...d.querySelectorAll("h3")].map((h) => h.textContent),
    notes: document.getElementById("woEditNotes") ? "shown" : null, // (its メモ taken out at the user's call, 2026-12-17)
    side: document.documentElement.scrollWidth - innerWidth };
});
const menuNow = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "woMenu") || null, P);
async function device(b, day, o = {}) {
  const p = await phone(b, new Date(`${day}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [MENU] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const all = [];

  // 1. 月 12/7: the day's メニュー, no テーマ by its name, no 走り方 under ラン; the last row at its bottom
  const p = await device(b, "2026-12-07"); all.push(p);
  let m = await menu(p);
  ok(!!m && m.head === "月曜日のメニュー編集" && m.chips === 0, "1. its head: 月曜日のメニュー and 編集, no テーマ", m && { head: m.head, chips: m.chips });
  ok(!!m && J(m.rows) === J(["ラン3km", "脚スクワット15回×2セット＋1", "胸腕立て伏せ10回×2セット＋1"]) && !m.runSub, "1. its rows: ラン 3 km with nothing under it, each move as before", m && { rows: m.rows, runSub: m.runSub });
  ok(!!m && !has(m.text).length && Math.abs(m.gap) <= 1, "1. no テーマ, no 走り方 (nor its words from the notes) anywhere in it; no gap", m && { gone: has(m.text), gap: m.gap });

  // 2. 今週のメニュー: no テーマ on a row, nor read out; 月 as ラン 3 km・2種目, 金 (a テーマ and nothing else) as メニューなし
  let w = await week(p);
  ok(w.rows[1] === "月 12/7 ラン 3 km・2種目" /* (「まだ」: taken out, 2026-12-20) */ && w.rows[5] === "金 12/11 メニューなし" && w.subs === 0, "2. 今週のメニュー: 月 ラン 3 km・2種目, 金 メニューなし, a line a day", w.rows);
  ok(!has(w.text).length && !w.labels.some((l) => has(l).length) && w.labels[1] === "12月7日（月）：ラン 3 km・2種目。", "2. no テーマ on the rows nor in what is read out", { gone: has(w.text), labels: w.labels });

  // 3. 運動のメニューを編集 (月): its ラン alone, no テーマ and no 走り方, no gap where they were; the メモ as made
  await p.click("#woMenu .wo-edit"); await wait(p, 900);
  let e = await editor(p);
  ok(e.shown && e.day === "月曜日" && !e.theme && !e.run && e.rows === 1 && e.kids === 2 && e.km === "3", "3. 月: ラン (3 km) alone, no テーマ, no 走り方", e);
  ok(!!e.text && e.text.startsWith("ラン") && !/テーマ|走り方/.test(e.text) && J(e.heads) === J(["月曜日", "筋トレ"]), "3. no テーマ or 走り方 in its words; 筋トレ next", { text: e.text, heads: e.heads });
  ok(!!e.pad && e.pad[0] === e.pad[1], "3. no gap: as much room under ラン as over it", e.pad);
  ok(e.notes === null, "3. no メモ in it (taken out 2026-12-17); the notes kept in settings (4.)", e.notes);
  // 金 (a テーマ put in before): the same
  await p.click('#woEditDays button[aria-label="金曜日"]'); await wait(p, 400);
  e = await editor(p);
  ok(e.day === "金曜日" && !e.theme && !e.run && e.rows === 1 && e.kids === 2 && e.km === "" && !/テーマ|走り方|例の休み/.test(e.text) && e.pad && e.pad[0] === e.pad[1], "3. 金: the same, ラン alone (empty), no テーマ", e);

  // 4. 月's km changed: saved, the テーマ, 走り方 and メモ put in before kept as they were
  await p.click('#woEditDays button[aria-label="月曜日"]'); await wait(p, 400);
  await p.fill("#woEdKm", "4"); await wait(p, 1200);
  const now = await menuNow(p);
  ok(!!now && J(now.days[1]) === J({ ...MON, km: 4 }) && J(now.days[5]) === J(FRI) && J(now.notes) === J(NOTES), "4. km saved (4); the テーマ, 走り方 and メモ kept as they were", now && { mon: now.days[1], fri: now.days[5], notes: now.notes });
  await p.keyboard.press("Escape"); await wait(p, 700);
  m = await menu(p);
  ok(!!m && m.rows[0] === "ラン4km" && !has(m.text).length, "4. the メニュー: ラン 4 km, still no テーマ, no 走り方", m && { rows: m.rows, gone: has(m.text) });

  // 5. 320 wide and dark: the same, no sideways scroll
  const q = await device(b, "2026-12-07", { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(q);
  m = await menu(q);
  ok(!!m && J(m.rows) === J(["ラン3km", "脚スクワット15回×2セット＋1", "胸腕立て伏せ10回×2セット＋1"]) && !has(m.text).length && m.side <= 0, "5. 320 wide and dark: the メニュー the same, no sideways scroll", m);
  await q.click("#woMenu .wo-edit"); await wait(q, 900);
  e = await editor(q);
  // (at 320 its label over its field, the room over and under it as the form had before: 20 and 14)
  ok(e.shown && !e.theme && !e.run && e.rows === 1 && e.kids === 2 && J(e.pad) === J([20, 14]) && e.side <= 0, "5. 320 wide and dark: the editor, ラン alone, no gap, no sideways scroll", e);

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
