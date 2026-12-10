// カレンダー (the user's call, 2026-12-03, asked twice): a plan's ふりかえり taken out, the whole of it, the ones written
// kept (tools/REMOVED.md). A plan over opened: no 「ふりかえり（○/○）」 (よかった・ふつう・いまいち and a word); nothing of
// those written under it in a day's list, found by their words in 予定を探す or in 記録's search, or on 日記's page for that
// day (予定のふりかえり); a repeat's other turns 「ほかの回のメモ」, those with a 回のメモ alone. The gear: no
// 1日のふりかえりのお知らせ, and none to come, though it was on (its setting kept); 過ぎた日 right under ゴミの日, as far from
// it as a heading is from what is over it elsewhere there. カレンダーでできること: 「この回のメモ」, 「ゴミの日・カウントダウン」,
// nothing found by 「ふりかえり」. A plan's change saved, those written kept; a plan still found by its name. 320 wide, no
// sideways scroll; no errors; the real notification server never asked
// (カレンダーでできること: taken out at the user's call, 2026-12-09, tools/REMOVED.md, calnohelp: where this looked into it,
// it now finds none of it in the gear)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
// what this device sends the notification server (the test's own) with its notifications on: its alarms (listed in the
// gear's これから届く予定のお知らせ till that was taken out at the user's call, 2026-12-10, calnoupcoming); its
// notifications put on for it and off again after
const upload = async (p) => {
  const n = p.put.length;
  await p.evaluate((P) => { localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })); document.dispatchEvent(new Event("visibilitychange")); }, P);
  for (let i = 0; i < 50 && !p.put.slice(n).some((x) => x.path === "/d/dev1"); i++) await p.waitForTimeout(200);
  await p.waitForTimeout(300); await p.evaluate((P) => localStorage.removeItem(P + "push"), P);
  const last = p.put.slice(n).filter((x) => x.path === "/d/dev1").pop();
  return last ? JSON.parse(last.body).alarms || [] : null;
};
const sentOf = (xs) => (xs || []).map((a) => `${a.title} ${a.body || ""}`).join(" / ");
const today = "2026-12-03"; // (a Thursday)
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const EVENTS = [
  { id: "e1", title: "面接", date: today, time: "10:00", endTime: "11:00", place: "本社", notes: { [today]: { mood: "good", text: "落ち着いて話せた", at: T(today, "11:30") } }, createdAt: 1 },
  { id: "e2", title: "英会話", date: "2026-11-12", time: "18:00", endTime: "19:00", repeat: "weekly", place: "駅前", turnNotes: { "2026-11-19": "第5課" },
    notes: { "2026-11-26": { mood: "bad", text: "発音がむずかしかった", at: T("2026-11-26", "19:30") } }, createdAt: 2 },
  { id: "e3", title: "歯医者", date: "2026-12-02", time: "15:00", endTime: "15:30", notes: { "2026-12-02": { mood: "ok", text: "次は2週間後", at: T("2026-12-02", "16:00") } }, createdAt: 3 },
  { id: "e4", title: "ゼミ", date: "2026-12-04", time: "10:00", endTime: "11:30", createdAt: 4 },
];
const SETTINGS = [{ id: "calendar", review14: { on: true, at: "20:30" }, updatedAt: 1 }];
const WORDS = /落ち着いて話せた|発音がむずかしかった|次は2週間後/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// the plan opened: a ふりかえり anywhere in it (its heading, how it went, the word), and what the sheet says
const opened = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), cards = document.getElementById("edCards");
  return { heads: [...cards.querySelectorAll("h3.group-head")].map((h) => h.textContent), note: !!document.getElementById("edNoteText"),
    moods: cards.querySelectorAll('[data-k^="mood-"], .cal-moods').length, text: sheet.innerText,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
async function device(b, { day = today, hm = "12:00", hash = "calendar", ...o } = {}) {
  const p = await phone(b, at(hm, day), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  p.put = []; await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") p.put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, settings: SETTINGS }, hash); await wait(p, 900);
  return p;
}
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–2. 面接 (today 10:00〜11:00, over at 12:00) opened: no ふりかえり to write; its day's list, nothing of the one written
  await openPlan(p, "12月3日", "面接");
  let o = await opened(p);
  ok((await p.inputValue("#edTitle")) === "面接" && !o.note && !o.moods && !o.heads.some((h) => /ふりかえり/.test(h)) && !/ふりかえり|どうだった|その日の日記のページにも出ます|「予定を探す」でも見つかります/.test(o.text),
    "1. 面接 over, opened: no 「ふりかえり（12/3）」 (no よかった・ふつう・いまいち, no word to write)", o.heads);
  ok(!WORDS.test(o.text) && !o.wide, "1a. the one written not shown in it; no sideways scroll", { wide: o.wide });
  await p.screenshot({ path: out + "/calnoreview.png" });
  await closeSheet(p);
  await openDay(p, "12月3日");
  const list3 = await txt(p, "#calDayList");
  ok(list3.includes("面接") && !WORDS.test(list3) && !/よかった|ふつう|いまいち/.test(list3) && !(await p.$("#calDayList .cal-note-line, #calDayList .cal-mood")), "2. the day's list: 面接 there, nothing of its ふりかえり under it", list3);
  await closeSheet(p);

  // 3. a repeat's other turns (英会話, 12/3's opened): 11/19's 回のメモ alone, 「ほかの回のメモ」; 11/26's ふりかえり not there
  await openPlan(p, "12月3日", "英会話");
  const past = (await p.evaluate(() => [...document.querySelectorAll(".cal17-past li")].map((x) => x.innerText))).map(nos);
  o = await opened(p);
  ok(JSON.stringify(past) === '["11/19第5課"]' && o.heads.includes("ほかの回のメモ") && !o.heads.some((h) => /ふりかえり/.test(h)) && !WORDS.test(o.text) && !/いまいち/.test(o.text),
    "3. 英会話: 「ほかの回のメモ」, 11/19 第5課 alone (11/26's ふりかえり not there)", { past, heads: o.heads });
  await closeSheet(p);

  // 4. 予定を探す: not by a ふりかえり's words; by its name, as before
  await p.click("#calFind"); await wait(p, 600);
  const found = {};
  for (const q of ["落ち着いて", "むずかしかった", "2週間後", "面接"]) { await p.fill("#findText", q); await wait(p, 500); found[q] = await txt(p, "#findList"); }
  ok(["落ち着いて", "むずかしかった", "2週間後"].every((q) => found[q].includes("見つかりませんでした。") && !/面接|英会話|歯医者/.test(found[q])), "4. 予定を探す: nothing found by a ふりかえり's words", found);
  ok(found["面接"].includes("面接"), "4a. by its name: found, as before", found["面接"]);
  await closeSheet(p);

  // 5–7. the gear: no 1日のふりかえりのお知らせ, none to come (it was on), its setting kept; 過ぎた日 right under ゴミの日
  await p.click("#calSettings"); await wait(p, 900);
  const g = await p.evaluate(() => {
    const sheet = document.getElementById("daySheet"), hs = [...sheet.querySelectorAll("h3.group-head")], past = hs.find((h) => h.textContent === "過ぎた日");
    const shown = (x) => !!x && x.getBoundingClientRect().height > 0;
    const prevShown = (h) => { let x = h.previousElementSibling; while (x && !shown(x)) x = x.previousElementSibling; return x; };
    const gapOf = (h) => { const x = prevShown(h); return x ? Math.round(h.getBoundingClientRect().top - x.getBoundingClientRect().bottom) : null; };
    const room = hs.filter((h) => h !== past && shown(h)).filter((h) => { const x = prevShown(h); return x && (x.classList.contains("card") || (x.tagName === "FORM" && x.classList.contains("add"))); }).map(gapOf);
    return { head: hs.some((h) => h.textContent === "1日のふりかえりのお知らせ"), ids: ["cal14ReviewForm", "cal14ReviewOn", "cal14ReviewAt", "cal14ReviewFoot"].filter((id) => document.getElementById(id)),
      underTrash: past?.previousElementSibling?.id === "cal13TrashFoot", gap: past ? gapOf(past) : null, room,
      text: sheet.innerText };
  });
  ok(!g.head && !g.ids.length && !/1日のふりかえり|きょうの予定のふりかえり/.test(g.text), "5. the gear: no 1日のふりかえりのお知らせ (its heading, switch, 時刻, foot)", g.ids);
  const xs = await upload(p);
  ok(!!xs && !/の予定のふりかえり/.test(sentOf(xs)), "6. none sent to the notification server (きょうの予定のふりかえり), though it was on (これから届く予定のお知らせ, where it was listed, taken out 2026-12-10)", sentOf(xs).slice(0, 200));
  ok(JSON.stringify((await ls(p, "settings")).find((x) => x.id === "calendar")?.review14) === '{"on":true,"at":"20:30"}', "6a. its setting kept as it was");
  ok(g.underTrash && Number.isFinite(g.gap) && g.room.length && g.gap >= Math.min(...g.room) - 2 && g.gap <= Math.max(...g.room) + 2, "7. 過ぎた日 right under ゴミの日, as far from it as a heading elsewhere there", { gap: g.gap, room: g.room });

  // 8. カレンダーでできること: 「この回のメモ」, 「ゴミの日・カウントダウン」; nothing found by 「ふりかえり」
  ok(await p.evaluate(() => !document.getElementById("cal18Help") && !/できること/.test(document.getElementById("daySheet").innerText)), "8. カレンダーでできること: taken out (2026-12-09), none of it in the gear");
  await closeSheet(p);

  // 9. a change saved (面接's place): its ふりかえり kept as it was
  await openPlan(p, "12月3日", "面接");
  await p.fill("#edPlace", "本社 3階"); await p.click("#sheetSave"); await wait(p, 900);
  let evs = await ls(p, "events");
  const e1 = evs.find((e) => e.id === "e1");
  ok(e1.place === "本社 3階" && JSON.stringify(e1.notes) === JSON.stringify(EVENTS[0].notes), "9. 面接's place saved, its ふりかえり kept as it was", e1);
  await closeSheet(p);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 10. 日記 on 12/2: no 予定のふりかえり (歯医者's not there)
  const j = await device(b, { day: "2026-12-02", hm: "21:00", hash: "journal" });
  const jt = await j.evaluate(() => document.body.innerText);
  ok(!(await j.$("#jnPlanNotes")) && !/予定のふりかえり/.test(jt) && !WORDS.test(jt), "10. 日記 (12/2): no 予定のふりかえり");
  ok(!j.errs.length && !j.real.length, "日記: no page errors, the real notification server never asked", { errs: j.errs, real: j.real });

  // 11. 記録's search: not by a ふりかえり's words; 歯医者 by its name, as before
  const r = await device(b, { hash: "records" });
  await r.fill("#recAll", "次は2週間後"); await wait(r, 500);
  const said = await txt(r, "#recFound .rec-found-say");
  await r.fill("#recAll", "歯医者"); await wait(r, 500);
  const byName = await txt(r, "#recFound .rec-found-say");
  ok(said === "「次は2週間後」に合う記録はありません。" && byName === "「歯医者」の記録 1 件", "11. 記録's search: nothing by a ふりかえり's words; 歯医者 by its name", { said, byName });
  ok(!r.errs.length && !r.real.length, "記録: no page errors, the real notification server never asked", { errs: r.errs, real: r.real });

  // 12. those written, all kept as they were (面接's place aside)
  evs = await ls(r, "events");
  ok(JSON.stringify(evs.find((e) => e.id === "e2")) === JSON.stringify(EVENTS[1]) && JSON.stringify(evs.find((e) => e.id === "e3")) === JSON.stringify(EVENTS[2]) && JSON.stringify(evs.find((e) => e.id === "e4")) === JSON.stringify(EVENTS[3]),
    "12. 英会話's (its 回のメモ too), 歯医者's kept as they were; ゼミ as it was");

  // 13. 320 wide: 面接 opened, no sideways scroll, no ふりかえり
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await openPlan(q, "12月3日", "面接");
  o = await opened(q);
  ok(!o.wide && !o.note && !o.moods && !WORDS.test(o.text), "13. 320 wide: no sideways scroll, no ふりかえり", { wide: o.wide });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
