// カレンダー, 保留中の修正案の136・137・139 (the user's call, 2026-12-19: 「136,137,139をお願い」):
// 136 with no labels yet, ラベルを作る a light green capsule (案B: btn tint, as ToDo's), not green words, in 予定を追加 and
//     予定の編集 alike; pressed: the calendar's settings, a new label there to name (as before).
// 137 予定の編集 in 予定を追加's order: the title, 開始・終了・終日予定, 場所, メモ, ラベル, 繰り返し, 通知, the アイコン,
//     仮の予定, カウントダウン (仮の予定, 繰り返し, 通知, ラベル, カウントダウン, the アイコン, 場所 and メモ till then);
//     保存 as before; dark, 320 wide, no sideways scroll.
// 139 the gear: its heading 予定の表示 (新しい予定と表示 till then), over 月のマスに時刻 and 週・日に時限の帯.
// No errors; the real notification server never asked. (The plans here are made up; no labels till 136's press)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19";
const EVENTS = [
  { id: "e1", title: "例の予定A", date: "2026-12-18", time: "10:00", endTime: "11:00", memo: "例のメモ", createdAt: 1 },
];
const PLAN = ["planTitle", "planWhen", "planPlace", "planMemoBtn", "planLabels", "planRepeat", "planAlarmBtn", "アイコン", "planTen", "planCount", "planMany"];
const ED = ["edTitle", "edWhen", "edPlace", "edMemoBtn", "edLabels", "edRepeat", "edAlarmBtn", "アイコン", "edTen", "edCount"];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// a form's rows as they show, top to bottom (as in caledalldaydown); a sideways scroll
const look = (p, form) => p.evaluate((form) => {
  const shown = (x) => x.getClientRects().length > 0;
  const flat = (x) => [...x.children].flatMap((c) => (getComputedStyle(c).display === "contents" ? flat(c) : [c]));
  const name = (x) => (x.classList.contains("cal7-marks-row") ? "アイコン" : x.id || x.querySelector("input, select, button")?.id || x.textContent.trim());
  const rows = [];
  for (const x of flat(document.getElementById(form)).filter(shown)) {
    const r = x.getBoundingClientRect(), last = rows[rows.length - 1];
    if (last && (r.top < last.bottom - 1 || last.label)) Object.assign(last, { k: name(x), top: Math.min(last.top, r.top), bottom: Math.max(last.bottom, r.bottom), label: false });
    else rows.push({ k: name(x), top: r.top, bottom: r.bottom, label: x.classList.contains("flabel") });
  }
  const sheet = document.getElementById("daySheet");
  return { order: rows.map((r) => r.k), wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, form);
// the ラベル row's button with no labels: its words, classes, colours, size and corners; ToDo's 案B capsule (td-make) to match
const make = (p, box) => p.evaluate((box) => {
  const b = document.querySelector(`#${box} > button`);
  if (!b) return null;
  const s = getComputedStyle(b), r = b.getBoundingClientRect(), sheet = document.getElementById("daySheet").getBoundingClientRect();
  return { text: b.textContent.trim(), cls: b.className, bg: s.backgroundColor, color: s.color, h: Math.round(r.height), w: Math.round(r.width),
    round: parseFloat(s.borderTopLeftRadius) >= r.height / 2 - 1, inside: r.left >= sheet.left - 1 && r.right <= sheet.right + 1,
    chips: !!document.querySelector(`#${box} .label-chips`), link: b.classList.contains("link-btn") };
}, box);
const capsule = (m) => !!m && m.text === "ラベルを作る" && /\bbtn\b/.test(m.cls) && /\btint\b/.test(m.cls) && !m.link && !m.chips
  && m.bg !== "rgba(0, 0, 0, 0)" && m.bg !== m.color && m.h >= 40 && m.round && m.inside;
const open = async (p, day, title) => {
  await p.click(`#calGrid .cal-day[aria-label^="${day}"]`); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800);
};
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 136: 予定を追加 with no labels: ラベルを作る a light green capsule (案B), not green words; the rows as they were
  await p.click("#calAdd"); await wait(p, 800);
  let m = await make(p, "planLabels"), x = await look(p, "planForm");
  ok(capsule(m), "1. 予定を追加: ラベルを作る a light green capsule (btn tint), no green words", m);
  ok(same(x.order, PLAN) && !x.wide, "1a. 予定を追加's rows as they were, no sideways scroll", x);
  await closeSheet(p);

  // 2. 136 and 137: 予定の編集: ラベルを作る the same capsule; its rows in 予定を追加's order
  await open(p, "12月18日", "例の予定A");
  m = await make(p, "edLabels"); x = await look(p, "evEdit");
  ok(capsule(m), "2. 予定の編集: ラベルを作る the same light green capsule", m);
  ok(same(x.order, ED) && !x.wide, "2a. 予定の編集: 場所, メモ, ラベル, 繰り返し, 通知, アイコン, 仮の予定, カウントダウン (予定を追加's order)", x);
  ok(same(x.order.map((k) => k.replace(/^ed/, "plan")), PLAN.slice(0, -1)), "2b. the same order as 予定を追加's (ほかの日にも入れる, a new plan's only, aside)", x.order);
  const del = await p.evaluate(() => {
    const d = [...document.querySelectorAll("#daySheet button")].find((b) => b.textContent.trim() === "この予定を削除" && b.getClientRects().length);
    const c = document.getElementById("edCount").closest(".ffield, .full, label") || document.getElementById("edCount");
    return d ? Math.round(d.getBoundingClientRect().top - c.getBoundingClientRect().bottom) : null;
  });
  ok(del !== null && del >= 0, "2c. この予定を削除 under カウントダウン, the last", del);

  // 3. 保存 as before: 場所 typed, kept with the memo and times
  await p.fill("#edPlace", "例の場所A"); await wait(p, 200);
  await p.click("#sheetSave"); await wait(p, 1000);
  const a = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(a && a.place === "例の場所A" && a.memo === "例のメモ" && a.time === "10:00" && a.endTime === "11:00" && a.title === "例の予定A", "3. 保存: 場所 kept, the memo and times as they were", a);
  await closeSheet(p);

  // 4. 136: pressed (予定を追加): the calendar's settings, a new label there to name
  await p.click("#calAdd"); await wait(p, 800);
  await p.click("#planLabels > button"); await wait(p, 1000);
  const made = await p.evaluate(() => {
    const f = document.activeElement;
    return { focus: !!f && f.tagName === "INPUT" && !!f.closest("#labelList"), value: f?.value || null, rows: document.querySelectorAll("#labelList li[data-id]").length };
  });
  const L = await ls(p, "labels");
  ok(made.focus && made.rows === 1 && L.length === 1, "4. pressed: the settings, a new label there to name (as before)", { made, n: L.length });
  await closeSheet(p);
  await p.click("#calAdd"); await wait(p, 800);
  m = await make(p, "planLabels");
  const chips = await p.evaluate(() => !!document.querySelector("#planLabels .label-chips"));
  ok(!m && chips, "4a. with a label: its chips, as before (no ラベルを作る capsule)", { m, chips });
  await closeSheet(p);

  // 5. 139: the gear: 予定の表示 over 月のマスに時刻 and 週・日に時限の帯; no 新しい予定と表示
  await p.click("#calSettings"); await wait(p, 900);
  const g = await p.evaluate(() => {
    const s = document.getElementById("daySheet"), f = document.getElementById("cal17Form");
    const heads = [...s.querySelectorAll("h3.group-head")].map((h) => h.textContent);
    return { head: [...s.querySelectorAll("h3.group-head")].some((h) => h.textContent === "予定の表示" && h.nextElementSibling === f),
      old: s.innerText.includes("新しい予定と表示"), rows: f ? [...f.querySelectorAll(".flabel")].map((x) => x.textContent) : [], heads };
  });
  ok(g.head && !g.old && same(g.rows, ["月のマスに時刻", "週・日に時限の帯"]), "5. the gear: 予定の表示 (no 新しい予定と表示), over 月のマスに時刻 and 週・日に時限の帯", g);
  await closeSheet(p);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. dark, 320 wide: 予定の編集's rows the same, the capsule inside; no sideways scroll
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await open(q, "12月18日", "例の予定A");
  m = await make(q, "edLabels"); x = await look(q, "evEdit");
  ok(capsule(m) && same(x.order, ED) && !x.wide, "6. dark, 320 wide: the same rows, the capsule; no sideways scroll", { m, x });
  await closeSheet(q);
  await q.click("#calAdd"); await wait(q, 800);
  m = await make(q, "planLabels"); x = await look(q, "planForm");
  ok(capsule(m) && same(x.order, PLAN) && !x.wide, "6a. dark, 320 wide: 予定を追加 the same", { m, x });
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
