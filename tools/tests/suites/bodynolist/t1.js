// からだ (the user's call, 2026-12-08: 「からだページの設定にある「からだの記録 きょう ○ kg」これを削除して」, 数字は○にして
// います, tools/REMOVED.md): the gear's からだの記録 taken out, its head and the list of every record (the day, its kg, its
// 体脂肪率, the change from the one before, ×; 「まだ記録がありません。」 with none; 「ほか … 件（つみかさねタブで見られます）」
// past 120): none of it with three records, with none, with 125; light, dark, 320 wide. The settings ending at 活動レベル
// (its field, chosen or not: the words under it with none chosen taken out, 2026-12-10), no gap; nothing out sideways. Kept: the records as they were;
// the からだ page showing the day's (its kg, its 体脂肪率; its この日の記録を削除 there: taken out at the user's call, 2026-12-17,
// tools/REMOVED.md); 記録's からだの記録を編集 opening a day
// (12/6) and この日の記録を削除 there, pressed twice, deleting it, the others kept. No errors; the real notification server
// never asked. (The records here are made up)
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-08", T = (d, hm = "07:30") => Date.parse(`${d}T${hm}:00+09:00`);
const rec = (d, kg, fat) => ({ id: d, date: d, kg, ...(fat ? { fat } : {}), createdAt: T(d) });
// three: 12/6 (a 体脂肪率), 12/7, today (a 体脂肪率)
const THREE = [rec("2026-12-06", 64.0, 22.0), rec("2026-12-07", 63.8), rec(DAY, 63.6, 21.8)];
// 125, a day each up to yesterday (past the list's 120)
const MANY = Array.from({ length: 125 }, (_, i) => { const d = new Date(Date.parse("2026-08-05T00:00:00Z") + i * 864e5).toISOString().slice(0, 10); return rec(d, Math.round((70 - i * 0.05) * 10) / 10); });
const PROF = { id: "body", height: 170, age: 30, sex: "m", updatedAt: T("2026-11-01", "09:00") };
const MID = { id: "activity", level: "mid", updatedAt: T("2026-11-01", "09:00") };
// what the list said, any of it: its head, none, past 120, a day (きょう; 12/7（月） below), a kg and a 体脂肪 … % (below; the
// gear's own 目標体脂肪率 not one)
const SAID = ["からだの記録", "まだ記録がありません", "つみかさねタブで見られます", "きょう"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show, .show[role=status]")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
// the gear's からだ: the sheet open, its heads, the list there or not, its rows, × or days anywhere in the group, what of the
// list's words it says (a kg, a day too), what's shown last and how far the group goes past it, how far the page sticks out
const gear = (p) => p.evaluate((SAID) => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none" && n.getClientRects().length > 0;
  const g = document.getElementById("bodyGroup"), kids = [...g.children].filter(shown), last = kids[kids.length - 1], all = g.innerText.replace(/\s+/g, "");
  return { open: !!document.getElementById("daySheet")?.open, heads: [...g.querySelectorAll(".group-head")].filter(shown).map((h) => h.textContent.trim()),
    list: !!document.getElementById("wtList"), rows: g.querySelectorAll("li.clickable, .datecell, button.del").length,
    said: SAID.filter((w) => all.includes(w)).concat(/\d+\.\dkg/.test(all) ? ["… kg"] : [], /体脂肪\d/.test(all) ? ["体脂肪 … %"] : [], /\d+\/\d+（.）/.test(all) ? ["…/…（…）"] : []),
    last: last?.id || null, end: last ? Math.round(g.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null,
    side: document.documentElement.scrollWidth - innerWidth };
}, SAID);
// none of the list; the settings ending at 活動レベル (its field, chosen or not: the words under it with none chosen taken out,
// 2026-12-10), no gap
const gone = (g, last) => g.open && !g.list && !g.rows && !g.said.length && !g.heads.includes("からだの記録") && g.heads[g.heads.length - 1] === "メンテナンスカロリーの計算"
  && g.last === last && g.end === 0 && g.side <= 0;
const errs = [], real = [];
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
async function openGear(p) { await p.click("#wtSettings"); await wait(p, 900); await p.locator("#bodyPal").scrollIntoViewIfNeeded(); await wait(p, 300); return gear(p); }
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };

(async () => {
  const b = await chromium.launch();

  // 1. three records, light: none of からだの記録 (its head, the list, a row, a day, a kg, 体脂肪, ×); the settings ending at
  // 活動レベル's field (none chosen; the words under it taken out, 2026-12-10), no gap
  let p = await device(b, { weights: THREE, settings: [PROF] });
  let g = await openGear(p);
  ok(gone(g, "bodyPalForm"), "1. three records: no からだの記録 (its head, the list, its rows, their words); the settings ending at 活動レベル's field, no gap", g);
  await p.click("#sheetDone"); await wait(p, 900);

  // 2. kept: the records as they were; the からだ page showing the day's (63.6 kg, 21.8%); no この日の記録を削除 there (taken
  // out, 2026-12-17)
  ok(J(await ls(p, "weights")) === J(THREE), "2. the records kept as they were", await ls(p, "weights"));
  const page = await p.evaluate(() => ({ kg: document.getElementById("wtInput").value, fat: document.getElementById("wtFat").value, del: !!document.getElementById("wtDelete") || !!document.getElementById("wtKcalDelete") || ["wtForm", "wtKcalForm"].some((id) => document.getElementById(id).innerText.includes("この日の記録を削除")) }));
  ok(page.kg === "63.6" && page.fat === "21.8" && !page.del, "2. the からだ page: the day's 63.6 kg, 21.8%, no この日の記録を削除 there", page);

  // 3. kept: 記録's からだの記録を編集: 12/6 opened (64.0 kg, 22.0%); この日の記録を削除 pressed twice: deleted, the others kept
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1200);
  await p.locator('#sumCards .sum-open[data-kind="weight"]').click(); await wait(p, 800);
  await p.locator('#recList [data-edit="2026-12-06"]').first().click(); await wait(p, 900);
  const sh = await p.evaluate(() => ({ title: document.getElementById("sheetTitle")?.textContent.trim(), name: document.getElementById("sheetTitle")?.getAttribute("aria-label"), kg: document.getElementById("reKg")?.value, fat: document.getElementById("reFat")?.value, del: document.getElementById("recDelete")?.textContent.trim() }));
  ok(sh.title === "" && sh.name === "からだの記録を編集" && sh.kg === "64.0" && sh.fat === "22.0" && sh.del === "この日の記録を削除", "3. 記録's からだの記録を編集: 12/6 open (64.0 kg, 22.0%), この日の記録を削除 there", sh);
  await p.locator("#recDelete").click(); await wait(p, 300); await p.locator("#recDelete").click(); await wait(p, 900);
  const left = await ls(p, "weights"), said = await toast(p);
  ok(J(left) === J(THREE.slice(1)) && said.includes("からだの記録を削除しました"), "3. pressed twice: 12/6 deleted (said), 12/7 and today kept as they were", { left, said });
  await done(p);

  // 4. no record at all, dark: no 「まだ記録がありません。」, nothing of the list; 活動レベル chosen (ふつう): its field the last, no gap
  p = await device(b, { settings: [PROF, MID] }, { colorScheme: "dark" });
  g = await openGear(p);
  ok(gone(g, "bodyPalForm"), "4. dark, no record: no 「まだ記録がありません。」, nothing of the list; the settings ending at 活動レベル's field, no gap", g);
  await done(p);

  // 5. 125 records: no 「ほか … 件（つみかさねタブで見られます）」, nothing of the list; kept as they were
  p = await device(b, { weights: MANY, settings: [PROF] });
  g = await openGear(p);
  ok(gone(g, "bodyPalForm"), "5. 125 records: no 「ほか … 件（つみかさねタブで見られます）」, nothing of the list; the settings ending at 活動レベル's field, no gap", g);
  ok(J(await ls(p, "weights")) === J(MANY), "5. the 125 kept as they were", (await ls(p, "weights")).length);
  await done(p);

  // 6. 320 wide (three records, ふつう): nothing of the list, the settings ending at 活動レベル's field, no gap, nothing out sideways
  p = await device(b, { weights: THREE, settings: [PROF, MID] }, { viewport: { width: 320, height: 700 } });
  g = await openGear(p);
  ok(gone(g, "bodyPalForm"), "6. 320 wide: nothing of the list; the settings ending at 活動レベル's field, no gap, nothing out sideways", g);
  await done(p);

  // 7. no errors; the real notification server never asked
  ok(!errs.length && !real.length, "7. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
