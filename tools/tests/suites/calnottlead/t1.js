// カレンダー (the user's call, 2026-12-09: 「授業の時間割の「授業を入れると、学期のあいだ毎週の予定としてカレンダーに並びます
// （ラベル「授業」）。休講の日は、その日の予定を開いて「この回を削除」。」の文言を削除して」): the words over 授業の時間割 (the
// sheet opened from the calendar's gear) taken out, the words alone, the timetable kept. In the sheet: none of them, nothing
// in their place; 学期のはじまり・学期のおわり・土曜日も使う・祝日は休み first, right under the sheet's name, as far as 新しい
// 予定's form is under its own; the timetable and 時限の時刻を変える kept (出欠 and its words: taken out after at the user's call,
// 2026-12-09, tools/REMOVED.md, suite calnoattwords — so none of them here, no class having its counts). A class put in (a cell pressed,
// a name, 入れる): in the timetable, and on the calendar each week, from the term's first Monday to its end at 1限's time, as
// before. After a reload, and dark at 320 wide: the same, nothing in the sheet going out sideways. No page errors; the real
// notification server never asked. (The class's name is made up; the term and the periods' times are the app's own, read
// off the sheet, not written here)
const { chromium } = require("playwright");
const { P, URL0, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = (x) => JSON.stringify(x);
const today = "2026-12-09", MON = "2026-12-14";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: T0 }];
const EVENTS = [{ id: "e1", title: "研究発表", date: "2026-12-15", time: "19:00", endTime: "20:00", labelId: "l1", createdAt: T0 }];
// the words taken out, piece by piece
const WORDS = ["授業を入れると", "学期のあいだ毎週の予定として", "カレンダーに並びます", "（ラベル「授業」）", "休講の日は", "その日の予定を開いて"];
const ROWS = ["学期のはじまり", "学期のおわり", "土曜日も使う", "祝日は休み"];
// 出欠's words, taken out after (2026-12-09), piece by piece
const ATT = ["授業の予定を開くと", "その回の出席・遅刻・欠席をつけられます", "「休める回数」を入れると", "あと何回休めるかが出ます"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
// 新しい予定: how far its form is under the sheet's name
const newPlanGap = async (p) => {
  await p.click("#calAdd"); await wait(p, 800);
  const g = await p.evaluate(() => { const f = document.getElementById("planForm"); return f && f.getClientRects().length ? Math.round(f.getBoundingClientRect().top - document.getElementById("sheetHead").getBoundingClientRect().bottom) : null; });
  await closeSheet(p);
  return g;
};
const openTT = async (p) => {
  await p.click("#calSettings"); await wait(p, 900);
  await p.locator("#calTTOpen").scrollIntoViewIfNeeded(); await p.click("#calTTOpen"); await wait(p, 900);
};
// the sheet 授業の時間割, scrolled back to its top (a class put in leaves its cell in view): its words, what comes first and how
// far under the sheet's name, the rest of it, and anything in it going out sideways
const sheet = (p) => p.evaluate(({ WORDS, ATT }) => {
  const s = document.getElementById("daySheet"), body = document.getElementById("calPanelBody"), head = document.getElementById("sheetHead");
  s.scrollTop = 0;
  const shown = (x) => !!x && x.getClientRects().length > 0;
  const first = body?.firstElementChild, sr = s.getBoundingClientRect();
  const att = [...body.querySelectorAll("h3.group-head")].find((x) => x.textContent === "出欠");
  return { open: s.open, title: document.getElementById("sheetTitle")?.textContent ?? null,
    said: WORDS.filter((w) => s.innerText.includes(w)), lead: body.querySelectorAll(".td-panel-lead").length,
    first: first ? first.tagName.toLowerCase() + "." + first.className : null,
    rows: first && first.matches("form.add") ? [...first.querySelectorAll(".flabel")].map((x) => x.textContent) : null,
    gap: shown(first) ? Math.round(first.getBoundingClientRect().top - head.getBoundingClientRect().bottom) : null,
    periods: body.querySelectorAll(".tt-card .tt-grid .tt-p").length, cells: body.querySelectorAll(".tt-card .tt-grid .tt-cell").length,
    times: body.querySelector("details.tt-times > summary")?.textContent ?? null,
    att: shown(att), attSaid: ATT.filter((w) => s.innerText.includes(w)),
    more: ["cal8TTShare", "cal15TTImg", "cal18TTPrint"].filter((id) => shown(document.getElementById(id))),
    wide: document.documentElement.scrollWidth > innerWidth || [...body.querySelectorAll("*")].filter(shown).some((x) => { const r = x.getBoundingClientRect(); return r.right > sr.right + 0.5 || r.left < sr.left - 0.5; }) };
}, { WORDS, ATT });
const gone = (t) => t.open && t.title === "授業の時間割" && !t.said.length && !t.lead;
const top = (t, ref) => t.first === "form.add" && J(t.rows) === J(ROWS) && Number.isFinite(ref) && t.gap === ref;
const kept = (t) => t.periods > 0 && t.cells === 5 * t.periods && t.times === "時限の時刻を変える" && !t.att && !t.attSaid.length;
// the term's first Monday (the class's first turn), counted in UTC so the day never slips
const firstMonday = (from) => { const [y, m, d] = from.split("-").map(Number), x = new Date(Date.UTC(y, m - 1, d)); while (x.getUTCDay() !== 1) x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS }, "calendar"); await wait(p, 900);
  return p;
}
// a class put in: 月曜 1限, 統計学
const putIn = async (p) => { await p.click("#tt-1-1"); await wait(p, 300); await p.fill("#ttName", "統計学"); await p.click("#ttSave"); await wait(p, 800); };

(async () => {
  const b = await chromium.launch();
  const errs = [], real = [];
  let p = await device(b);
  let ref = await newPlanGap(p);

  // 1–3. the sheet: none of the words; the 学期 card first, right under the sheet's name; the rest kept
  await openTT(p);
  let t = await sheet(p);
  ok(gone(t), "1. 授業の時間割: none of the words (授業を入れると…「この回を削除」), nothing in their place", { said: t.said, lead: t.lead, title: t.title });
  ok(top(t, ref), "2. 学期のはじまり・学期のおわり・土曜日も使う・祝日は休み first, right under the sheet's name, as far as 新しい予定's form", { first: t.first, rows: t.rows, gap: t.gap, ref });
  ok(kept(t), "3. the timetable and 時限の時刻を変える kept (出欠 and its words: none, taken out after)", { periods: t.periods, cells: t.cells, times: t.times, att: t.att, attSaid: t.attSaid });

  // 4–6. a class put in: in the timetable, and on the calendar each week, as before
  const term = await p.evaluate(() => ({ from: document.getElementById("ttFrom").value, to: document.getElementById("ttTo").value, p1: document.querySelector("#calPanelBody .tt-p small")?.textContent ?? null }));
  await putIn(p);
  const said = await toast(p), cls = (await ls(p, "events")).filter((e) => e.cls), labs = await ls(p, "labels");
  ok(said.includes("月曜 1限に「統計学」を入れました") && (await txt(p, "#tt-1-1")).includes("統計学"), "4. 月曜 1限 統計学 put in: said, and in the timetable", { said, cell: await txt(p, "#tt-1-1") });
  ok(cls.length === 1 && cls[0].title === "統計学" && cls[0].date === firstMonday(term.from) && cls[0].time === term.p1 && cls[0].repeat === "weekly" && cls[0].repeatUntil === term.to && labs.some((l) => l.id === cls[0].labelId),
    "5. a plan each week, from the term's first Monday to its end, at 1限's time, with its label", { cls, first: firstMonday(term.from) });
  t = await sheet(p);
  ok(gone(t) && top(t, ref) && kept(t) && J(t.more) === J(["cal8TTShare", "cal15TTImg"]), "6. with a class: the same (時間割を文字で送る・画像で送る there too; 印刷 taken out, 2026-12-16)", { said: t.said, first: t.first, gap: t.gap, more: t.more });
  await closeSheet(p);
  await p.evaluate((d) => [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith(d)).click(), "12月14日"); await wait(p, 800);
  const day = await p.evaluate(() => [...document.querySelectorAll("#calDayList .row-btn")].map((x) => x.innerText.replace(/\s+/g, " ").trim()));
  ok(term.from <= MON && MON <= term.to && day.some((x) => x.includes("統計学")), "7. on the calendar: 12月14日（月） has 統計学", day);
  await closeSheet(p);

  // 8. after a reload: the same
  await p.goto(URL0 + "#calendar"); await p.reload(); await wait(p, 1000);
  ref = await newPlanGap(p);
  await openTT(p);
  t = await sheet(p);
  ok(gone(t) && top(t, ref) && kept(t) && (await txt(p, "#tt-1-1")).includes("統計学"), "8. after a reload: none of the words, the 学期 card first, the rest and 統計学 kept", { said: t.said, first: t.first, gap: t.gap, ref, att: t.att, attSaid: t.attSaid });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // 9. dark, 320 wide: the same, nothing in the sheet going out sideways
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  ref = await newPlanGap(p);
  await openTT(p);
  await putIn(p);
  t = await sheet(p);
  ok(gone(t) && top(t, ref) && kept(t) && !t.wide, "9. dark, 320 wide: the same, nothing going out sideways", { said: t.said, first: t.first, gap: t.gap, ref, wide: t.wide });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + (e && e.stack || e)); process.exit(1); });
