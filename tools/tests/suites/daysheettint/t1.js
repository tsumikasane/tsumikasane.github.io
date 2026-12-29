// カレンダーの日のシートの「ToDoを追加」「シフトを追加」「文字で送る」「まとめて入れる」 (the user's call, 2026-12-20: 「…のボタンを
// 薄緑色のボタンに修正して」): each the light green capsule 予定を追加 is beside them (案B, .btn.tint), its words and icon as before,
// 40px high with a 44px reach, not stretched; the five in the card's last row left to right, wrapping, 8px or so between them
// both ways, none over another, the first of each line at 予定を追加's left, all inside the card. Pressed, each does as before:
// ToDoを追加 the new ToDo on that day, シフトを追加 the new shift on that day, 文字で送る its choices (pressed again, gone),
// まとめて入れる its box with the words to type (pressed again, gone); still the capsule after. With no job, シフトを追加 isn't
// there and the rest are the same. まとめて動かす (only on a day with plans, between 文字で送る and まとめて入れる): the same capsule
// since the user's call, 2026-12-29 (「13、14、15をお願い」; a link till then), pressed its box (pressed again, gone). Dark and 320 wide: the same in the dark green, nothing out sideways. Made-up names only
// (label ゼミ, 例の予定A, job カフェ). No errors; the real notification server never asked.
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-09";
const IDS = ["dayAdd", "dayTodoAdd", "dayShiftAdd", "dayShare", "cal6DayBtn", "cal9BulkBtn"];
const WORDS = { dayAdd: "予定を追加", dayTodoAdd: "ToDoを追加", dayShiftAdd: "シフトを追加", dayShare: "文字で送る", cal6DayBtn: "まとめて動かす", cal9BulkBtn: "まとめて入れる" };
const CAL = { labels: [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }],
  events: [{ id: "e1", title: "例の予定A", date: DAY, time: "13:00", endTime: "14:00", labelId: "l1", createdAt: 1 }] };
const JOB = { settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25 }], updatedAt: 1 }] };

async function device(b, data, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "calendar"); await wait(p, 900);
  await openDay(p);
  return p;
}
async function openDay(p) {
  await p.click(`#calGrid .cal-day[aria-label^="12月9日"]`); await wait(p, 900);
}
// the row: each button's look and box, and the card around it
const look = (p) => p.evaluate((IDS) => {
  const tools = document.getElementById("dayAdd").closest(".label-tools"), card = tools.closest(".card");
  tools.scrollIntoView({ block: "center" });
  const c = card.getBoundingClientRect(), t = tools.getBoundingClientRect();
  const kids = [...tools.children].filter((x) => !x.hidden && x.getClientRects().length).map((x) => x.id);
  const btns = [...new Set([...IDS, ...kids])].map((id) => {
    const x = document.getElementById(id);
    if (!x || x.hidden || !x.getClientRects().length) return { id, shown: false, there: !!x, inRow: !!x && x.parentElement === tools };
    const cs = getComputedStyle(x), r = x.getBoundingClientRect(), after = getComputedStyle(x, "::after"), ic = x.querySelector("svg.icon");
    const clone = x.cloneNode(true); clone.removeAttribute("id"); clone.style.cssText = "position:absolute;visibility:hidden;width:max-content"; tools.append(clone);
    const nat = clone.getBoundingClientRect().width; clone.remove();
    return { id, shown: true, inRow: x.parentElement === tools, text: x.textContent.trim(), cls: x.className, bg: cs.backgroundColor, color: cs.color,
      radius: parseFloat(cs.borderRadius), h: Math.round(r.height), reach: Math.round(r.height + 2 * Math.max(0, -parseFloat(after.top) || 0)),
      iconW: Math.round(ic?.getBoundingClientRect().width || 0), stretch: Math.round(r.width - nat),
      l: r.left, r: r.right, t: r.top, b: r.bottom, sel: cs.userSelect };
  });
  return { btns, row: kids, card: { l: c.left, r: c.right, t: c.top, b: c.bottom }, tools: { l: t.left, r: t.right },
    accent: getComputedStyle(document.documentElement).getPropertyValue("--accent").trim(), side: document.documentElement.scrollWidth - innerWidth,
    title: document.getElementById("sheetTitle")?.textContent };
}, IDS);
const rgb = (hex) => { const n = parseInt(hex.replace("#", ""), 16); return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${(n >> 0) & 255})`; };
// the six (or five, with no job): capsules as 予定を追加 is, laid out in lines with room between, inside the card
function check(n, L, shift) {
  const want = IDS.filter((id) => shift || id !== "dayShiftAdd");
  const all = L.btns.filter((x) => x.shown), shown = all.filter((x) => IDS.includes(x.id)), ref = shown.find((x) => x.id === "dayAdd");
  ok(L.row.join() === want.join() && shown.map((x) => x.id).join() === want.join() && shown.every((x) => x.inRow && x.text === WORDS[x.id]),
    `${n}a. the row: ${want.map((id) => WORDS[id]).join("・")}, in that order${shift ? "" : " (no シフトを追加 with no job)"}`, { row: L.row, btns: L.btns.map((x) => [x.id, x.shown, x.text]) });
  const move = all.find((x) => x.id === "cal6DayBtn");
  ok(!!move && move.text === "まとめて動かす" && !/\blink-btn\b/.test(move.cls) && /\btint\b/.test(move.cls), `${n}a2. まとめて動かす: a light green capsule too`, move);
  ok(!!ref && ref.color === rgb(L.accent), `${n}b. 予定を追加 the light green capsule it was (the accent colour)`, ref);
  const bad = shown.filter((x) => !(/\bbtn\b/.test(x.cls) && /\btint\b/.test(x.cls) && !/\blink-btn\b/.test(x.cls) && !/\bdanger\b/.test(x.cls)
    && x.bg === ref.bg && x.color === ref.color && x.h === 40 && x.reach >= 44 && x.radius >= x.h / 2 - 1 && x.iconW === 18 && Math.abs(x.stretch) <= 1));
  ok(!bad.length, `${n}c. each a light green capsule as 予定を追加 (its colours, 40px high, 44px reach, round, its icon 18px, not stretched)`, bad);
  // lines: buttons whose middles are within 4px
  const lines = [];
  for (const x of all) { const mid = (x.t + x.b) / 2, line = lines.find((g) => Math.abs(g.mid - mid) <= 4); if (line) line.items.push(x); else lines.push({ mid, items: [x] }); }
  const across = [], down = [];
  for (const g of lines) { g.items.sort((a, b) => a.l - b.l); for (let i = 1; i < g.items.length; i++) across.push(Math.round(g.items[i].l - g.items[i - 1].r)); }
  lines.sort((a, b) => a.mid - b.mid);
  for (let i = 1; i < lines.length; i++) down.push(Math.round(Math.min(...lines[i].items.map((x) => x.t)) - Math.max(...lines[i - 1].items.map((x) => x.b))));
  const lefts = lines.map((g) => Math.round(g.items[0].l - ref.l));
  ok(across.every((g) => g >= 6 && g <= 10) && down.every((g) => g >= 6 && g <= 10) && lefts.every((d) => Math.abs(d) <= 1) && lines.length >= 2,
    `${n}d. in lines, 6〜10px between them both ways, each line from 予定を追加's left`, { across, down, lefts, lines: lines.map((g) => g.items.map((x) => x.id)) });
  const out = all.filter((x) => x.l < L.card.l || x.r > L.card.r + 0.5 || x.b > L.card.b);
  ok(!out.length && L.side <= 0, `${n}e. all inside the card, nothing out sideways`, { out, card: L.card, side: L.side });
}
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
const tintNow = async (p, id) => p.evaluate((id) => { const x = document.getElementById(id); return /\btint\b/.test(x.className) && !/\blink-btn\b/.test(x.className); }, id);

(async () => {
  const b = await chromium.launch();
  const shots = process.env.SHOTS;

  // 1. 393, light, a job set: the five
  let p = await device(b, { ...CAL, ...JOB });
  check(1, await look(p), true);
  if (shots) await p.screenshot({ path: `${shots}/daysheettint.png` });
  // 文字で送る: its choices, the first focused; again: gone
  await p.click("#dayShare"); await wait(p, 500);
  let s = await p.evaluate(() => ({ open: !document.getElementById("dayShareBox").hidden, n: document.querySelectorAll("#dayShareBox button").length,
    focus: document.activeElement?.closest("#dayShareBox") ? "box" : document.activeElement?.id }));
  ok(s.open && s.n > 0 && s.focus === "box" && await tintNow(p, "dayShare"), "1f. 文字で送る pressed: its choices, the first focused; still the capsule", s);
  await p.click("#dayShare"); await wait(p, 400);
  ok(await p.evaluate(() => document.getElementById("dayShareBox").hidden), "1g. pressed again: its choices gone");
  // まとめて入れる: its box, the words to type; again: gone
  await p.click("#cal6DayBtn"); await wait(p, 500);
  s = await p.evaluate(() => ({ exp: document.getElementById("cal6DayBtn").getAttribute("aria-expanded"), open: !document.getElementById("cal6DayBox").hidden, focus: document.activeElement?.id }));
  ok(s.exp === "true" && s.open && s.focus === "cal6DayTo" && await tintNow(p, "cal6DayBtn"), "1g2. まとめて動かす pressed: its box open, the day to pick; still the capsule", s);
  await p.click("#cal6DayBtn"); await wait(p, 400);
  ok(await p.evaluate(() => document.getElementById("cal6DayBox").hidden && document.getElementById("cal6DayBtn").getAttribute("aria-expanded") === "false"), "1g3. pressed again: gone");
  await p.click("#cal9BulkBtn"); await wait(p, 500);
  s = await p.evaluate(() => ({ exp: document.getElementById("cal9BulkBtn").getAttribute("aria-expanded"), open: !document.getElementById("cal9BulkBox").hidden, focus: document.activeElement?.id }));
  ok(s.exp === "true" && s.open && s.focus === "cal9BulkText" && await tintNow(p, "cal9BulkBtn"), "1h. まとめて入れる pressed: its box open, the words to type; still the capsule", s);
  if (shots) await p.screenshot({ path: `${shots}/daysheettint-bulk.png` });
  await p.click("#cal9BulkBtn"); await wait(p, 400);
  s = await p.evaluate(() => ({ exp: document.getElementById("cal9BulkBtn").getAttribute("aria-expanded"), open: !document.getElementById("cal9BulkBox").hidden }));
  ok(s.exp === "false" && !s.open, "1i. pressed again: its box gone", s);
  // ToDoを追加: the new ToDo, its 期限 that day
  await p.click("#dayTodoAdd"); await wait(p, 700);
  s = await p.evaluate(() => ({ focus: document.activeElement?.id, due: document.getElementById("todoDue").value, shown: !!document.getElementById("todoText").getClientRects().length }));
  ok(s.focus === "todoText" && s.due === "2026-12-09" && s.shown, "1j. ToDoを追加 pressed: the new ToDo, its 期限 12/9, its name to type", s);
  clean(p, "1");
  await p.context().close();
  // シフトを追加: the new shift on that day
  p = await device(b, { ...CAL, ...JOB });
  await p.click("#dayShiftAdd"); await wait(p, 700);
  s = await p.evaluate(() => ({ title: document.getElementById("sheetTitle").textContent, date: document.querySelector('#recForm input[type="date"]')?.value || document.querySelector("#recForm [name=date]")?.value || "" }));
  ok(s.title === "シフトを追加" && (s.date === "" || s.date === "2026-12-09"), "1k. シフトを追加 pressed: the new shift's sheet", s);
  clean(p, "1k");
  await p.context().close();

  // 2. no job: no シフトを追加, the rest the same
  p = await device(b, CAL);
  check(2, await look(p), false);
  clean(p, "2");
  await p.context().close();

  // 3. 320 wide, dark: the same, in the dark green
  p = await device(b, { ...CAL, ...JOB }, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const D = await look(p);
  check(3, D, true);
  if (shots) await p.screenshot({ path: `${shots}/daysheettint-dark.png` });
  clean(p, "3");
  await p.context().close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
