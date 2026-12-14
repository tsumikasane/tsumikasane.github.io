// 7つの「○○を追加」 (the user's call, 2026-12-14: 「全部やって」, after seeing them as light green): ToDoの設定's ラベルを追加,
// バイトの設定's バイト先を追加, 勉強の設定's 科目を追加・教材を追加・試験を追加, 運動のメニューの編集's メモを追加 and the
// calendar day sheet's 予定を追加, each a light green capsule with its ＋ (as 案B, カレンダーの設定's ラベルを追加 the same),
// its words as before, a 44px reach, at its row's left, with room over and under it (under its line where it had one).
// Pressed: one more of each (予定を追加 opens its sheet); the button still the capsule. The day sheet's ToDoを追加 and 文字で送る
// stay links, in the same row (at 320 wide under it, as before). Dark and 320 wide: the same in the dark green, nothing out sideways. Made-up names only
// (labels ゼミ and 遊び, job カフェ, 英語・数学・歴史, 例のメモ, 例の予定A). No errors; the real notification server never asked.
// Then (the user's call, 2026-12-14: 「両方」) 運動のメニューの編集's 種目を追加 (pressed: one more move) and 家計簿's まとめ's
// カレンダー's この日に追加 under a day pressed (pressed: 家計簿's input on that day, its amount to be typed) the same capsule
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T0 = Date.parse("2026-12-01T09:00:00+09:00");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id) || {};
const REST = { theme: "", km: 0, run: "", moves: [] };
const STUDY = { subjects: [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T0 }, { id: "ma", name: "数学", color: "green", order: 1, createdAt: T0 }, { id: "hi", name: "歴史", color: "orange", order: 2, createdAt: T0 }],
  settings: [{ id: "studyMats", list: [{ id: "bk", name: "単語帳", sub: "en", total: 200, unit: "ページ" }], updatedAt: 1 },
    { id: "studyExams", list: [{ id: "ex2", name: "期末", date: "2026-12-20", sub: "en" }], updatedAt: 1 }] };
// each button: its page, how it is opened, what one more of it is
const PAGES = {
  todoLabelAdd: { day: "2026-12-09", words: "ラベルを追加", line: true, card: true,
    open: async (p) => { await seed(p, { todoLabels: [{ id: "tl1", name: "ゼミ", color: "blue", createdAt: T0 }, { id: "tl2", name: "遊び", color: "green", createdAt: T0 + 1 }] }, "todo"); await wait(p, 900); await p.click("#todoSettings"); await wait(p, 900); },
    count: async (p) => (await ls(p, "todoLabels")).length },
  jobAdd: { day: "2026-12-09", words: "バイト先を追加", line: false, card: false,
    open: async (p) => { await seed(p, { settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25 }], updatedAt: T0 }] }, "money");
      await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900); await p.click("#moneySettings"); await wait(p, 900); },
    count: async (p) => ((await setting(p, "jobs")).items || []).length },
  subjectAdd: { day: "2026-12-09", words: "科目を追加", line: true, card: true,
    open: async (p) => { await seed(p, STUDY, "study"); await wait(p, 900); await p.click("#studySettings"); await wait(p, 900); },
    count: async (p) => (await ls(p, "subjects")).length },
  stMatAdd: { day: "2026-12-09", words: "教材を追加", line: true, card: true,
    open: async (p) => { await seed(p, STUDY, "study"); await wait(p, 900); await p.click("#studySettings"); await wait(p, 900); },
    count: async (p) => ((await setting(p, "studyMats")).list || []).length },
  stExamAdd: { day: "2026-12-09", words: "試験を追加", line: true, card: true,
    open: async (p) => { await seed(p, STUDY, "study"); await wait(p, 900); await p.click("#studySettings"); await wait(p, 900); },
    count: async (p) => ((await setting(p, "studyExams")).list || []).length },
  woNoteAdd: { day: "2026-12-07", words: "メモを追加", line: true, card: true,
    open: async (p) => { await seed(p, { settings: [{ id: "woMenu", updatedAt: T0, days: [REST, { theme: "", km: 0, run: "", moves: [["脚", "スクワット", 2, "15回"]] }, REST, REST, REST, REST, REST], notes: [["メモ", ["例のメモ"]]] }] }, "diet");
      await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1200); await p.click("#woMenu .wo-edit"); await wait(p, 900); },
    count: (p) => p.evaluate(() => document.querySelectorAll("#woEditNotes > li").length) },
  dayAdd: { day: "2026-12-09", words: "予定を追加", line: true, card: false, row: true, // (its row in the day's list, not a card's last)
    open: async (p) => { await seed(p, { labels: [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "green", createdAt: 2 }],
      events: [{ id: "e1", title: "例の予定A", date: "2026-12-09", time: "13:00", endTime: "14:00", createdAt: 1 }] }, "calendar"); await wait(p, 900);
      await p.click('#calGrid .cal-day[aria-label^="12月9日"]'); await wait(p, 900); } },
  woMoveAdd: { day: "2026-12-07", words: "種目を追加", line: true, card: true,
    open: async (p) => { await seed(p, { settings: [{ id: "woMenu", updatedAt: T0, days: [REST, { theme: "", km: 0, run: "", moves: [["脚", "スクワット", 2, "15回"]] }, REST, REST, REST, REST, REST], notes: [["メモ", ["例のメモ"]]] }] }, "diet");
      await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 1200); await p.click("#woMenu .wo-edit"); await wait(p, 900); },
    count: (p) => p.evaluate(() => document.querySelectorAll("#woEditDay .wo-edit-move").length) },
  exCalDayAdd: { day: "2026-12-09", words: "この日に追加", line: false, card: false, // (under the day's 明細, in the calendar's card)
    open: async (p) => { const X = (id, category, amount, memo) => ({ id, date: "2026-12-09", kind: "out", category, amount, memo, createdAt: T0 });
      await seed(p, { expenses: [X("e1", "食費", 800, "例のメモ"), X("e2", "交通費", 300, "例のメモB")] }, "money"); await wait(p, 900);
      await p.click('#moneyParts [data-part="stats"]'); await wait(p, 800); await p.click('#exCal .excal-d[data-day="2026-12-09"]'); await wait(p, 800); } },
};
async function device(b, id, o = {}) {
  const p = await phone(b, new Date(`${PAGES[id].day}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await PAGES[id].open(p);
  return p;
}
// the button: its look, and where it is in its row (and its card)
const look = (p, id) => p.evaluate((id) => {
  const btn = document.getElementById(id);
  if (!btn) return null;
  btn.scrollIntoView({ block: "center" });
  const tools = btn.closest(".label-tools"), card = tools.closest(".card");
  const cs = getComputedStyle(btn), ts = getComputedStyle(tools), after = getComputedStyle(btn, "::after"), ic = btn.querySelector("svg.icon");
  const b = btn.getBoundingClientRect(), t = tools.getBoundingClientRect(), r = getComputedStyle(document.documentElement);
  const mates = [...tools.children].filter((x) => x !== btn && !x.hidden && x.getClientRects().length), first = mates[0]?.getBoundingClientRect();
  return { text: btn.textContent, cls: btn.className, icon: ic?.querySelector("use")?.getAttribute("href") || null, iconW: Math.round(ic?.getBoundingClientRect().width || 0),
    color: cs.color, bg: cs.backgroundColor, radius: parseFloat(cs.borderRadius), h: Math.round(b.height), reach: Math.round(b.height + 2 * Math.max(0, -parseFloat(after.top) || 0)),
    left: Math.round(b.left - t.left - parseFloat(ts.paddingLeft || 0)), w: Math.round(b.width), cw: Math.round((card || tools).getBoundingClientRect().width),
    inCard: !!card && card.lastElementChild === tools, line: ts.borderTopStyle !== "none" && parseFloat(ts.borderTopWidth) > 0,
    over: Math.round(b.top - t.top - parseFloat(ts.borderTopWidth || 0)), under: Math.round(t.bottom - b.bottom),
    mates: mates.map((x) => ({ text: x.textContent.trim(), cls: x.className })), rowMid: first ? Math.round(Math.abs((first.top + first.bottom) / 2 - (b.top + b.bottom) / 2)) : null,
    accent: r.getPropertyValue("--accent").trim(), side: document.documentElement.scrollWidth - innerWidth };
}, id);
const rgb = (hex) => { const n = parseInt(hex.replace("#", ""), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`; };
// a light green: the accent colour, a little of it (not clear, not the full colour)
const tinted = (bg, acc) => { const m = bg.match(/[\d.]+/g); if (!m) return false; const a = m.length > 3 ? +m[3] : 1, w = rgb(acc).match(/\d+/g);
  return (a > 0.05 && a < 0.3 && m.slice(0, 3).every((v, i) => Math.abs(+v - +w[i]) <= 2)) || bg.startsWith("color(srgb"); };
const capsule = (id, t, narrow = false) => { const g = PAGES[id]; // (narrow: 320 wide, where the day's ToDoを追加 went under it before too)
  return !!t && t.text === g.words && t.icon === "#i-plus" && t.iconW === 18 && /\bbtn\b/.test(t.cls) && /\btint\b/.test(t.cls) && !/\bdanger\b/.test(t.cls)
    && t.color === rgb(t.accent) && tinted(t.bg, t.accent) && t.radius >= t.h / 2 - 1 && t.h === 40 && t.reach >= 44 && Math.abs(t.left) <= 1
    && t.w < t.cw * 0.85 && t.inCard === g.card && t.line === g.line && t.over >= 8 && (g.row ? t.rowMid <= 1 || (narrow && t.rowMid >= 40) : t.under >= 8 && Math.abs(t.over - t.under) <= 1) && t.side <= 0; };
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  let n = 0;
  for (const id of Object.keys(PAGES)) {
    n++;
    // a. 393 light: the light green capsule
    const p = await device(b, id);
    const a = await look(p, id);
    ok(capsule(id, a), `${n}a. ${PAGES[id].words}: a light green capsule with ＋, at its row's left, room over and under`, a);
    if (id === "dayAdd") {
      // the day's other buttons: links as they were, ToDoを追加 beside it in the same row
      ok(!!a && a.mates[0]?.text === "ToDoを追加" && a.mates.every((m) => m.cls === "link-btn") && a.rowMid <= 1, `${n}b. the day's ToDoを追加 and the rest: links as they were, ToDoを追加 in the same row`, a?.mates);
      await p.click("#dayAdd"); await wait(p, 800);
      const title = await p.evaluate(() => document.getElementById("sheetTitle").textContent);
      ok(title === "予定を追加", `${n}c. pressed: the 予定を追加 sheet`, title);
    } else if (id === "exCalDayAdd") {
      // pressed: 家計簿's input, on that day, its amount to be typed
      await p.click("#exCalDayAdd"); await wait(p, 800);
      const f = await p.evaluate(() => ({ part: document.querySelector("#moneyParts [aria-pressed=true]")?.dataset.part, date: document.getElementById("exDate").value, focus: document.activeElement?.id }));
      ok(f.part === "book" && f.date === "2026-12-09" && f.focus === "exAmount", `${n}b. pressed: 家計簿's input on that day, its amount to be typed`, f);
    } else {
      // b. pressed: one more; the button still the capsule
      const before = await PAGES[id].count(p);
      await p.click(`#${id}`); await wait(p, 900);
      const after = await PAGES[id].count(p);
      ok(after === before + 1, `${n}b. pressed: one more (${before} → ${after})`, { before, after });
      ok(capsule(id, await look(p, id)), `${n}c. still the capsule after`, await look(p, id));
    }
    clean(p, `${n}`);
    await p.context().close();
    // d. 320 wide, dark: the same, nothing out sideways
    const q = await device(b, id, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
    const d = await look(q, id);
    ok(capsule(id, d, true), `${n}d. ${PAGES[id].words}, 320 wide, dark: the same capsule`, d);
    clean(q, `${n}d`);
    await q.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
