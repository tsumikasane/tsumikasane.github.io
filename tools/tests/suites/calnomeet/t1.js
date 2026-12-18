// カレンダー (the user's call, 2026-12-03, asked twice): 集合の時刻 taken out, the whole of it — in 新しい予定 and the plan
// opened, the time to meet (under 場所, before the start), 集合場所 under it and its foot (「集合は、始まり（…）より前の時刻
// にしてください」); the way there (出発, 支度, the free time, 移動が間に合わない and their お知らせ) from it; it under the plan
// in a day's list, in its 通知アラーム and そろそろ支度, in 文字で送る, and 待ち合わせの連絡 for it (tools/REMOVED.md). None of
// it in the forms: 移動時間 right under 場所, as far from it as the rows are from each other there; a new plan saved without
// one, its 出発 from its start. A plan with a time to meet from before (飲み会, 19:00, 移動 30 分, 支度 15 分, 集合 18:30):
// nothing of it shown and all from its start — its row (18:30 出発, 支度 from 18:15, in time after カラオケ till 18:30), the
// form (18:30 に出発, 18:15 から支度), 文字で送る, そろそろ支度 (18:15: 「18:30 に出発・19:00から」), 週's way there (18:30 to
// 19:00), つみあげる's きょうの準備 (18:30 に出発) — and 待ち合わせの連絡 from its start (for a plan at a place, since
// いっしょの人 was taken out too, 2026-12-03); a change saved from the form keeping its meet and meetPlace (the data as
// they were); 複製 making a new plan without them. 待ち合わせの連絡 for カラオケ too: from its start, at its place. カレンダーでできること: 「移動時間と帰りの移動時間、
// 支度の時間。」, nothing found by 「集合」. The other plan as it was; 320 wide, no sideways scroll; no errors; the real
// notification server never asked.
// 移動時間 itself taken out at the user's call too (2026-12-03, tools/REMOVED.md, calnotravel): 帰りの移動時間 right under
// 場所 now; no 出発 anywhere (the row, the form, そろそろ支度), 支度 from the start (18:45), no way there in 週, no
// きょうの準備 in the afternoon for leaving; the plans' 移動時間 kept as their 集合 is. 帰りの移動時間 taken out at the user's
// call too (2026-12-04, tools/REMOVED.md, calnoback): 帰る時刻 right under 場所 now; カレンダーでできること: 「支度の時間。」
// 帰る時刻, 支度 and the plan's own 文字で送る and 複製 taken out at the user's call too (2026-12-07, tools/REMOVED.md,
// calnofields, calnoedcards): メモ right under 場所 now; no 支度 anywhere (the row, the form, そろそろ支度, カレンダーでできること);
// 文字で送る and 複製 from the long press; the plans' 支度 kept as their 集合 is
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
const today = "2026-12-03";
const EVENTS = [
  { id: "e1", title: "飲み会", date: today, time: "19:00", endTime: "21:00", place: "居酒屋", travel: 30, prep: 15, meet: "18:30", meetPlace: "ハチ公前", alarms: [60], createdAt: 1 },
  { id: "e2", title: "カラオケ", date: today, time: "17:30", endTime: "18:30", place: "駅前店", with: "佐藤さん", meet: "17:15", meetPlace: "北口改札", createdAt: 2 },
  { id: "e3", title: "ゼミ", date: "2026-12-04", time: "10:00", endTime: "11:30", place: "研究棟", createdAt: 3 },
];
const GONE = /集合|ハチ公前|北口改札/;
// (「場所」 「地図や経路を開く。」, 予定を入れる's last: taken out with 場所's 地図 and 経路 at the user's call, 2026-12-09. It was
// 「移動時間・出発」 till 移動時間 was taken out, 2026-12-03; 「帰りの移動時間・支度」 till 帰りの移動時間 was, 2026-12-04; 「支度」 till 支度
// was, 2026-12-07)
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const nos = (s) => String(s || "").replace(/\s+/g, "");
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// a form (plan / ed) from its 場所 down: the next rows shown and the room above each; anything of 集合 in it (its fields,
// a label or a placeholder naming it, its words)
const form = (p, f) => p.evaluate((f) => {
  // (場所 itself: its row, with 地図 and 経路 beside it, taken out at the user's call, 2026-12-09)
  const place = document.getElementById(f + "Place"), box = place?.parentElement, sheet = document.getElementById("daySheet");
  const shown = (x) => x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [], i = kids.indexOf(place);
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const fields = box ? [...box.querySelectorAll("input, select, textarea")] : [];
  return { rows: i < 0 ? [] : kids.slice(i, i + 2).map((x, k, a) => ({ what: x.matches("label") ? "label:" + x.getAttribute("for") : x.id || [...x.querySelectorAll("input, select, textarea, button")].map((y) => y.id).filter(Boolean).join(","), gap: k ? gapOf(a[k - 1], x) : null })),
    room: i > 0 ? gapOf(kids[i - 1], place) : null,
    meet: ["Meet", "MeetPlace", "MeetPlaceRow", "MeetFoot"].some((k) => document.getElementById(f + k)) || fields.some((x) => /集合/.test((x.placeholder || "") + (x.getAttribute("aria-label") || "")))
      || (box ? /集合/.test(box.innerText) : false),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
// the rows as they should be: 場所, then メモ (移動時間 there till it was taken out, 2026-12-03, 帰りの移動時間 till 2026-12-04,
// 帰る時刻 and the rest till 2026-12-07), as far from it as 場所 is from the row over it
const rowsOk = (f, x) => JSON.stringify(f.rows.map((r) => r.what)) === JSON.stringify([x + "Place", x + "MemoBtn"]) && f.rows[1].gap > 0 && f.rows[1].gap === f.room;
async function device(b, o = {}) {
  const p = await phone(b, at("16:30", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  p.put = []; await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") p.put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
const catchShare = (p) => p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
const shared = (p) => p.evaluate(() => (window.__shared || []).map((x) => x.text || ""));
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–3. 新しい予定: no 集合の時刻 nor 集合場所; メモ right under 場所 (移動時間, 帰りの移動時間, 帰る時刻 and 支度 taken out); saved without one
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(!f.meet, "1. 新しい予定: no 集合の時刻 (no field, no 集合場所, no words of it)", f);
  ok(rowsOk(f, "plan"), "2. 新しい予定: メモ right under 場所 (移動時間, 帰りの移動時間, 帰る時刻… taken out, 2026-12-03・04・07), as far from it as the rows are from each other", f);
  await p.fill("#planTitle", "買い物"); await setVal(p, "planDate", "2026-12-05"); await setVal(p, "planTime", "15:00"); await wait(p, 200);
  await p.fill("#planPlace", "モール"); await p.dispatchEvent("#planPlace", "change"); await wait(p, 200);
  await p.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(p, 300);
  await p.screenshot({ path: out + "/calnomeet.png" });
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "買い物");
  ok(made && made.date === "2026-12-05" && made.time === "15:00" && made.place === "モール" && !("travel" in made) && !("meet" in made) && !("meetPlace" in made),
    "3. saved: its place, no 集合 (nor 移動時間: taken out)", made);
  await closeSheet(p);

  // 4–5. the day's list: 飲み会 with no 出発 (移動時間 taken out) nor 支度 (taken out, 2026-12-07; from 18:45 till then),
  // nothing said of being late after カラオケ; no 集合 under either
  await openDay(p, "12月3日");
  const list = nos(await txt(p, "#calDayList"));
  ok(!GONE.test(list), "4. the day's list: no 集合 under 飲み会 nor カラオケ (their times and places to meet)", list);
  ok(!/移動|出発|支度/.test(list) && list.includes("飲み会") && !list.includes("いっしょ"), // (「いっしょ：佐藤さん」: taken out with いっしょの人, 2026-12-03)
    "5. 飲み会: no 支度, no 移動 nor 出発 (移動時間 taken out), no 移動が間に合いません", list);

  // 6–8. 飲み会 opened: no 集合 in its form, no 支度 nor 出発; 待ち合わせの連絡 from its start (at 居酒屋); 文字で送る
  await p.locator("#calDayList .row-btn", { hasText: "飲み会" }).first().click(); await wait(p, 800);
  f = await form(p, "ed");
  const ed = { travel: await txt(p, "#edTravelFoot"), prep: await txt(p, "#edPrepFoot"), card: await txt(p, ".cal12-meet .cal12-head"), sheet: await txt(p, "#daySheet") };
  ok(!f.meet && rowsOk(f, "ed") && !GONE.test(ed.sheet),
    "6. 飲み会 opened: no 集合 (no field, no 集合場所, none of its words); メモ right under 場所, as far as the rows are", { f, sheet: ed.sheet.match(GONE)?.[0] });
  ok(ed.travel === null && ed.prep === null && !/支度|出発/.test(ed.sheet) && ed.card === "待ち合わせの連絡（19:00から）", "7. no 支度 (taken out, 2026-12-07), no 移動時間 nor 出発; 待ち合わせの連絡 from its start (19:00, not 集合's 18:30)", ed);
  // (文字で送る: the long press's, the plan's own 「この予定を文字で送る」 taken out, 2026-12-07)
  await closeSheet(p);
  await openDay(p, "12月3日");
  await catchShare(p);
  await p.locator("#calDayList li[data-ev]", { hasText: "飲み会" }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  await p.click('#cal16Menu [data-k="m-share"]'); await wait(p, 300);
  const said = (await shared(p))[0] || "";
  ok(said === "飲み会\n12月3日（木） 19:00〜21:00\n場所：居酒屋", "8. 文字で送る (the long press): no 集合 line; its name, day and place", said);
  await wait(p, 600); // (the click a long press ends in is let go for a moment)
  await p.locator("#calDayList .row-btn", { hasText: "飲み会" }).first().click(); await wait(p, 800);

  // 9. a change saved from the form: its meet and meetPlace kept as they were
  await p.fill("#edPlace", "居酒屋 2階"); await p.click("#sheetSave"); await wait(p, 900);
  const e1 = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(e1 && e1.place === "居酒屋 2階" && e1.meet === "18:30" && e1.meetPlace === "ハチ公前" && e1.travel === 30 && e1.prep === 15 && e1.time === "19:00", "9. saved from the form: its meet and meetPlace (and 移動時間) kept as they were", e1);
  await closeSheet(p);

  // 10–11. カラオケ (at 駅前店): 待ち合わせの連絡 from its start, at its place
  await openPlan(p, "12月3日", "カラオケ");
  const head = await txt(p, ".cal12-meet .cal12-head");
  ok(head === "待ち合わせの連絡（17:30から）", "10. カラオケ: 待ち合わせの連絡 kept (for a plan at a place), from its start (17:30)", await txt(p, ".cal12-meet"));
  await catchShare(p);
  for (const w of ["いまから向かいます", "10分おくれます", "着きました"]) { await p.click(`.cal12-meet [data-msg="${w}"]`); await wait(p, 200); }
  const words = await shared(p);
  ok(JSON.stringify(words) === JSON.stringify(["いまから向かいます。", "すみません、10分ほどおくれます（17:40ごろ着きます）。", "着きました（駅前店）。"]), "11. its words: from 17:30, at 駅前店 (not its place to meet)", words);
  await closeSheet(p);

  // 12. what is sent to the notification server (これから届く予定のお知らせ, where it was listed, taken out 2026-12-10): 飲み会's 通知 (1 hour before), no そろそろ支度 (taken out, 2026-12-07; at 18:45
  // till then), no 出発 (移動時間 taken out), no 集合
  await p.click("#calSettings"); await wait(p, 900);
  const xs = await upload(p), up = sentOf(xs);
  ok(!!xs && xs.some((a) => /飲み会/.test(a.title) && a.at === Date.parse(`${today}T18:00:00+09:00`)) && !/支度|出発/.test(up) && !GONE.test(up), "12. sent: 飲み会's 通知 at 18:00; no そろそろ支度, no 出発, no 集合", up);

  // 13–14. カレンダーでできること: 場所 last of 予定を入れる (支度 there till 2026-12-07), no 集合 nor 支度; nothing found by 「集合」
  ok(await p.evaluate(() => !document.getElementById("cal18Help") && !/できること/.test(document.getElementById("daySheet").innerText)), "13–14. カレンダーでできること: taken out (2026-12-09), none of it in the gear");
  await closeSheet(p);

  // 15. 週: no way there (移動時間 taken out, 2026-12-03; 飲み会's 18:30–19:00 till then), none on the way back either
  await p.click('[data-view="week"]'); await wait(p, 900);
  const bands = await p.evaluate(() => [...document.querySelectorAll(".tg-travel")].filter((x) => x.getClientRects().length).map((x) => [Math.round(parseFloat(x.style.top) * 14.4), Math.round(parseFloat(x.style.height) * 14.4)]));
  ok(JSON.stringify(bands) === "[]", "15. 週: no way there before the start (移動時間 taken out)", bands);
  await p.click('[data-view="month"]'); await wait(p, 700);

  // 16. つみあげる's きょうの準備: none at 16:30 (its 「18:30 に出発（19:00 飲み会）」, 2 hours before leaving, taken out with
  // 移動時間, 2026-12-03)
  await p.evaluate(() => { location.hash = "home"; }); await wait(p, 1200);
  const prep = await txt(p, '[data-tile="prep"]');
  ok(!prep || (!prep.includes("出発") && !GONE.test(prep)), "16. つみあげる's きょうの準備: no 18:30 に出発 (移動時間 taken out)", prep);
  await p.evaluate(() => { location.hash = "calendar"; }); await wait(p, 1200);

  // 17. 複製 (the long press's, the plan's own 「この予定を複製」 taken out, 2026-12-07): 新しい予定 without 集合, saved without it
  await openDay(p, "12月3日");
  await p.locator("#calDayList li[data-ev]", { hasText: "飲み会" }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  // (複製 in the long press: taken out at the user's call, 2026-12-18, tools/REMOVED.md; the menu has none now, test calnoplancopy)
  const menu17 = await p.evaluate(() => ({ ks: [...document.querySelectorAll("#cal16MenuGroup [data-k]")].map((b) => b.dataset.k), words: document.getElementById("cal16Menu").innerText }));
  ok(menu17.ks.includes("m-share") && !menu17.ks.includes("m-copy") && !menu17.words.includes("複製"), "17. the long press: no 複製 (taken out, 2026-12-18)", menu17);
  await p.click("#cal16MenuNo"); await wait(p, 400);
  await closeSheet(p);

  // 18. the other plans as they were (カラオケ's meet and meetPlace too)
  const evs = await ls(p, "events");
  ok(["e2", "e3"].every((id, k) => JSON.stringify(evs.find((e) => e.id === id)) === JSON.stringify(EVENTS[k + 1])), "18. カラオケ and ゼミ as they were (カラオケ's meet and meetPlace too)", evs.filter((e) => ["e2", "e3"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 19. 320 wide: 新しい予定 and the plan opened, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.evaluate(() => document.getElementById("planPlace").scrollIntoView({ block: "center" })); await wait(q, 200);
  const nf = await form(q, "plan");
  await closeSheet(q);
  await openPlan(q, "12月3日", "飲み会");
  const ef = await form(q, "ed");
  ok(!nf.wide && !ef.wide && !nf.meet && !ef.meet, "19. 320 wide: no sideways scroll, no 集合", { nf, ef });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
