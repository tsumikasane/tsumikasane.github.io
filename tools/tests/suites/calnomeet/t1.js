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
// notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const EVENTS = [
  { id: "e1", title: "飲み会", date: today, time: "19:00", endTime: "21:00", place: "居酒屋", travel: 30, prep: 15, meet: "18:30", meetPlace: "ハチ公前", alarms: [60], createdAt: 1 },
  { id: "e2", title: "カラオケ", date: today, time: "17:30", endTime: "18:30", place: "駅前店", with: "佐藤さん", meet: "17:15", meetPlace: "北口改札", createdAt: 2 },
  { id: "e3", title: "ゼミ", date: "2026-12-04", time: "10:00", endTime: "11:30", place: "研究棟", createdAt: 3 },
];
const GONE = /集合|ハチ公前|北口改札/;
const ROW = ["予定を入れる", "移動時間・出発", "移動時間と帰りの移動時間、支度の時間。"];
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
  const place = document.getElementById(f + "Place")?.closest(".cal3-place"), box = place?.parentElement, sheet = document.getElementById("daySheet");
  const shown = (x) => x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [], i = kids.indexOf(place);
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const fields = box ? [...box.querySelectorAll("input, select, textarea")] : [];
  return { rows: i < 0 ? [] : kids.slice(i, i + 4).map((x, k, a) => ({ what: x.matches("label") ? "label:" + x.getAttribute("for") : x.id || [...x.querySelectorAll("input, select")].map((y) => y.id).join(","), gap: k ? gapOf(a[k - 1], x) : null })),
    meet: ["Meet", "MeetPlace", "MeetPlaceRow", "MeetFoot"].some((k) => document.getElementById(f + k)) || fields.some((x) => /集合/.test((x.placeholder || "") + (x.getAttribute("aria-label") || "")))
      || (box ? /集合/.test(box.innerText) : false),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, f);
const help = (p) => p.evaluate(() => [...document.querySelectorAll("#cal18HelpList section")].filter((s) => s.getClientRects().length).flatMap((s) =>
  [...s.querySelectorAll("dt")].filter((dt) => dt.getClientRects().length).map((dt) => [s.querySelector("h4")?.textContent, dt.textContent, dt.nextElementSibling?.matches("dd") ? dt.nextElementSibling.textContent : null])));
async function device(b, o = {}) {
  const p = await phone(b, at("16:30", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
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

  // 1–3. 新しい予定: no 集合の時刻 nor 集合場所; 移動時間 right under 場所; saved without one, 出発 from its start
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(!f.meet, "1. 新しい予定: no 集合の時刻 (no field, no 集合場所, no words of it)", f);
  ok(JSON.stringify(f.rows.map((r) => r.what)) === JSON.stringify(["planPlace", "label:planTravel", "planTravel", "label:planTravelBack"]) && f.rows[1].gap > 0 && f.rows[1].gap === f.rows[3].gap,
    "2. 新しい予定: 移動時間 right under 場所, as far from it as the rows are from each other (then 帰りの移動時間: 移動手段 taken out, 2026-12-03)", f.rows);
  const room = f.rows[3].gap;
  await p.fill("#planTitle", "買い物"); await setVal(p, "planDate", "2026-12-05"); await setVal(p, "planTime", "15:00"); await wait(p, 200);
  await p.fill("#planPlace", "モール"); await p.selectOption("#planTravel", "30"); await wait(p, 200);
  const foot = await txt(p, "#planTravelFoot");
  await p.evaluate(() => document.getElementById("planTravel").scrollIntoView({ block: "center" })); await wait(p, 300);
  await p.screenshot({ path: out + "/calnomeet.png" });
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "買い物");
  ok(foot === "14:30 に出発" && made && made.date === "2026-12-05" && made.time === "15:00" && made.place === "モール" && made.travel === 30 && !("meet" in made) && !("meetPlace" in made),
    "3. saved: its place and 移動時間 (14:30 に出発, from its start), no 集合", { foot, made });
  await closeSheet(p);

  // 4–5. the day's list: 飲み会 from its start (18:30 出発, 支度 from 18:15), in time after カラオケ; no 集合 under either
  await openDay(p, "12月3日");
  const list = nos(await txt(p, "#calDayList"));
  ok(!GONE.test(list), "4. the day's list: no 集合 under 飲み会 nor カラオケ (their times and places to meet)", list);
  ok(list.includes("移動30分・18:30出発") && list.includes("支度15分・18:15から") && !list.includes("移動が間に合いません") && !list.includes("いっしょ"), // (「いっしょ：佐藤さん」: taken out with いっしょの人, 2026-12-03)
    "5. 飲み会 from its start: 18:30 出発, 支度 from 18:15, in time after カラオケ (till 18:30)", list);

  // 6–8. 飲み会 opened: no 集合 in its form, 出発 and 支度 from its start; 待ち合わせの連絡 from its start (at 居酒屋); 文字で送る
  await p.locator("#calDayList .row-btn", { hasText: "飲み会" }).first().click(); await wait(p, 800);
  f = await form(p, "ed");
  const ed = { travel: await txt(p, "#edTravelFoot"), prep: await txt(p, "#edPrepFoot"), card: await txt(p, ".cal12-meet .cal12-head"), sheet: await txt(p, "#daySheet") };
  ok(!f.meet && JSON.stringify(f.rows.slice(0, 3).map((r) => r.what)) === JSON.stringify(["edPlace", "label:edTravel", "edTravel"]) && f.rows[1].gap === room && !GONE.test(ed.sheet),
    "6. 飲み会 opened: no 集合 (no field, no 集合場所, none of its words); 移動時間 right under 場所, as far as the rows are", { f, room, sheet: ed.sheet.match(GONE)?.[0] });
  ok(ed.travel === "18:30 に出発" && ed.prep === "18:15 から支度（18:30 に出発）" && ed.card === "待ち合わせの連絡（19:00から）", "7. its 出発 and 支度 from its start (18:30, 18:15); 待ち合わせの連絡 from its start too (19:00, not 集合's 18:30)", ed);
  await catchShare(p);
  await p.click("#edShare"); await wait(p, 300);
  const said = (await shared(p))[0] || "";
  ok(said === "飲み会\n12月3日（木） 19:00〜21:00\n場所：居酒屋", "8. 文字で送る: no 集合 line; its name, day and place", said);

  // 9. a change saved from the form: its meet and meetPlace kept as they were
  await p.fill("#edPlace", "居酒屋 2階"); await p.click("#sheetSave"); await wait(p, 900);
  const e1 = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(e1 && e1.place === "居酒屋 2階" && e1.meet === "18:30" && e1.meetPlace === "ハチ公前" && e1.travel === 30 && e1.prep === 15 && e1.time === "19:00", "9. saved from the form: its meet and meetPlace kept as they were", e1);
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

  // 12. これから届く予定のお知らせ (the gear): そろそろ支度 for 飲み会 at 18:15, 「18:30 に出発・19:00から」, no 集合
  await p.click("#calSettings"); await wait(p, 900);
  const up = await txt(p, "#cal10Up");
  ok(/きょう 18:15 そろそろ支度：飲み会 18:30 に出発・19:00から/.test(up) && !GONE.test(up), "12. coming: そろそろ支度 at 18:15 (18:30 に出発・19:00から), no 集合", up);

  // 13–14. カレンダーでできること: 移動時間・出発 without 集合; nothing found by 「集合」
  await p.evaluate(() => document.getElementById("cal18Help").scrollIntoView()); await wait(p, 200);
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const rows = await help(p);
  ok(rows.some((r) => JSON.stringify(r) === JSON.stringify(ROW)) && !rows.some((r) => /集合/.test(r[1] + r[2])), "13. カレンダーでできること: 「移動時間と帰りの移動時間、支度の時間。」, no 集合 in it", rows.filter((r) => /移動|集合/.test(r[1] + r[2])));
  await p.fill("#cal18HelpFind", "集合"); await wait(p, 300);
  const none = await txt(p, "#cal18HelpList");
  ok(none.includes("に合うものはありません"), "14. 「集合」: nothing found", none);
  await closeSheet(p);

  // 15. 週: the way there from the start: 飲み会's from 18:30 to 19:00 (買い物's, 12/5, from 14:30 to 15:00)
  await p.click('[data-view="week"]'); await wait(p, 900);
  const bands = await p.evaluate(() => [...document.querySelectorAll(".tg-travel")].filter((x) => x.getClientRects().length).map((x) => [Math.round(parseFloat(x.style.top) * 14.4), Math.round(parseFloat(x.style.height) * 14.4)]));
  ok(JSON.stringify(bands.sort((x, y) => x[0] - y[0])) === JSON.stringify([[870, 30], [1110, 30]]), "15. 週: the way there 30 分 before the start: 飲み会's 18:30–19:00 (買い物's 14:30–15:00)", bands);
  await p.click('[data-view="month"]'); await wait(p, 700);

  // 16. つみあげる's きょうの準備: 18:30 に出発
  await p.evaluate(() => { location.hash = "home"; }); await wait(p, 1200);
  const prep = await txt(p, '[data-tile="prep"]');
  ok(!!prep && prep.includes("18:30 に出発（19:00 飲み会）") && !GONE.test(prep), "16. つみあげる's きょうの準備: 18:30 に出発 (from its start)", prep);
  await p.evaluate(() => { location.hash = "calendar"; }); await wait(p, 1200);

  // 17. 複製: 新しい予定 without 集合, saved without it
  await openPlan(p, "12月3日", "飲み会");
  await p.click("#edCopy"); await wait(p, 800);
  f = await form(p, "plan");
  ok((await p.inputValue("#planTitle")) === "飲み会" && !f.meet, "17. 複製: 新しい予定 with its name, no 集合", f);
  await p.click("#planSave"); await wait(p, 900);
  const copy = (await ls(p, "events")).find((e) => e.title === "飲み会" && e.id !== "e1");
  ok(copy && copy.date === today && !("meet" in copy) && !("meetPlace" in copy), "17a. the copy saved: no meet, no meetPlace", copy);
  await closeSheet(p);

  // 18. the other plans as they were (カラオケ's meet and meetPlace too)
  const evs = await ls(p, "events");
  ok(["e2", "e3"].every((id, k) => JSON.stringify(evs.find((e) => e.id === id)) === JSON.stringify(EVENTS[k + 1])), "18. カラオケ and ゼミ as they were (カラオケ's meet and meetPlace too)", evs.filter((e) => ["e2", "e3"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 19. 320 wide: 新しい予定 and the plan opened, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.evaluate(() => document.getElementById("planTravel").scrollIntoView({ block: "center" })); await wait(q, 200);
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
