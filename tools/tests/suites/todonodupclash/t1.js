// ToDo (the user's call, 2026-12-17, 保留中の修正案の52〜54): taken out, the words only —
// ⑴ under a new ToDo's name the same as one still to do, 「同じ名前のまだのToDoがあります（…）」 and そのToDoを開く;
// ⑵ a ToDo's time over a plan's: 「予定と重なる（…）」 on its row, 「この時間は、「…」（…〜…）と重なっています」 in its form;
// ⑶ in the gear, 朝のまとめ・夜・前の晩のまとめ on with this device getting them: 「毎朝／毎晩 ○:○○ に、…この端末に届きます。…」.
// Kept: the ToDos and plan as they were, the お知らせ switches and times, and what to do when the notifications are not set up.
// No sideways scroll at 320 wide in the dark; no errors; the real notification server never asked. Made-up values only
// 2026-12-19 (the user's call, 「116,117をお願い」): what to do when the notifications can't come here taken out too (tools/REMOVED.md):
// the line under it hidden then as well, no words
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-16";
const T = (d, hm = "09:00") => new Date(`${d}T${hm}:00+09:00`).getTime();
const TODOS = [
  { id: "a", text: "例のレポート", done: false, due: "2026-12-18", createdAt: T("2026-12-01") },
  { id: "b", text: "例のToDo1", done: false, due: DAY, time: "15:00", createdAt: T("2026-12-02") },
  { id: "c", text: "例のToDo2", done: false, createdAt: T("2026-12-03") },
];
const EVENTS = [{ id: "e1", title: "例の予定A", date: DAY, time: "15:00", endTime: "16:00", createdAt: 1 }];
const SET = [
  { id: "tdMorning", on: true, at: "07:30", updatedAt: 1 },
  { id: "tdEvening", on: true, at: "21:00", updatedAt: 1 },
  { id: "td20", views: [], eve: { on: true, at: "21:00" }, cls: { on: false, min: 10 }, busy: false, updatedAt: 1 },
];
const GONE = /同じ名前のまだのToDo|そのToDoを開く|予定と重なる|と重なっています|この端末に届きます|この通知にまとまります/;
const FEET = ["tdMorningFoot", "tdEveningFoot", "td20EveFoot"];
const feet = (p) => p.evaluate((ids) => ids.map((id) => { const f = document.getElementById(id); return f ? { id, hidden: f.hidden, text: f.textContent } : { id, missing: true }; }), FEET);
async function open(b, { granted = true, dark = false, w = 393 } = {}) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, colorScheme: dark ? "dark" : "light", viewport: { width: w, height: 800 } });
  p.real = [];
  await p.context().addInitScript((g) => { window.__pushServer = "https://push.example.test"; if (g) try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} }, granted);
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { todos: TODOS, events: EVENTS, settings: SET }, "todo"); await p.waitForTimeout(900);
  return p;
}
async function gear(p, on) {
  if (on) await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  await p.evaluate(() => { for (const id of ["tdMorningAt", "tdEveningAt", "td20EveAt"]) { const t = document.getElementById(id); if (t) t.dispatchEvent(new Event("change", { bubbles: true })); } }); await p.waitForTimeout(500);
}
(async () => {
  const b = await chromium.launch();
  const p = await open(b);
  // 1. a new ToDo with the name of one still to do: nothing said under it
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(700);
  await p.fill("#todoText", "例のレポート"); await p.dispatchEvent("#todoText", "input"); await p.waitForTimeout(400);
  const dup = await p.evaluate(() => { const x = document.getElementById("todoDup"); return x ? { hidden: x.hidden, text: x.textContent } : null; });
  ok((!dup || (dup.hidden && dup.text === "")) && !GONE.test(await p.evaluate(() => document.body.innerText)), "1. 新しいToDo: no 「同じ名前のまだのToDoがあります（…）」 or そのToDoを開く", dup);
  await p.fill("#todoText", ""); await p.click("#sheetCancel"); await p.waitForTimeout(500);
  await p.evaluate(() => { if (document.getElementById("discardAsk")?.open) document.getElementById("discardYes").click(); }); await p.waitForTimeout(300);
  // 2. the row of a ToDo at 15:00 with 例の予定A 15:00〜16:00: no 予定と重なる; its time still on its row
  const row = await p.evaluate(() => { const r = [...document.querySelectorAll("#todoList li")].find((x) => x.innerText.includes("例のToDo1")); return r ? r.innerText.replace(/\s+/g, " ") : null; });
  ok(row && row.includes("15:00") && !row.includes("予定と重なる") && !(await p.$(".td15-clash-part")), "2. 一覧: no 「予定と重なる（例の予定A）」; 15:00 kept", row);
  // 3. its form: no 「この時間は、…と重なっています」, the time kept
  await p.locator("#todoList .row-link", { hasText: "例のToDo1" }).first().click(); await p.waitForTimeout(900);
  ok(!(await p.$("#reClash15")) && !(await p.$(".td15-clash")) && !GONE.test(await p.evaluate(() => document.body.innerText)) && (await p.inputValue("#reTime")) === "15:00", "3. ToDoの画面: no 「この時間は、「例の予定A」（15:00〜16:00）と重なっています」; 15:00 kept");
  await p.click("#sheetCancel"); await p.waitForTimeout(500);
  await p.evaluate(() => { if (document.getElementById("discardAsk")?.open) document.getElementById("discardYes").click(); }); await p.waitForTimeout(300);
  const td = await ls(p, "todos"), ev = await ls(p, "events");
  ok(td.length === 3 && td.find((t) => t.id === "b")?.time === "15:00" && ev.length === 1 && ev[0].time === "15:00", "4. the ToDos and plan as they were", { td: td.length, ev: ev.length });
  // 5. the gear, this device getting them: the three feet hidden; switches on, times kept
  await gear(p, true);
  let f = await feet(p);
  const sw = await p.evaluate(() => ["tdMorningOn", "tdEveningOn", "td20EveOn"].map((id) => document.getElementById(id)?.checked));
  const at = await p.evaluate(() => ["tdMorningAt", "tdEveningAt", "td20EveAt"].map((id) => document.getElementById(id)?.value));
  ok(f.every((x) => x.hidden && x.text === "") && !GONE.test(await p.evaluate(() => document.body.innerText)), "5. 設定: no 「毎朝 07:30 に、…」「毎晩 21:00 に、まだ残っているToDoがあれば、…」「毎晩 21:00 に、あした期限のToDoがあれば、…」, the feet hidden", f);
  ok(sw.every(Boolean) && at.join() === "07:30,21:00,21:00", "6. お知らせ (on) and 時刻 kept", { sw, at });
  const st = (await ls(p, "settings"));
  ok(st.find((x) => x.id === "tdMorning")?.on === true && st.find((x) => x.id === "tdEvening")?.on === true && st.find((x) => x.id === "td20")?.eve?.on === true, "7. the settings as they were");
  ok(!p.errs.length, "no page errors", p.errs);
  ok(!p.real.length, "the real notification server never asked", p.real);
  // 8. the notifications not set up here: no words under any either (what to do taken out, 2026-12-19)
  const q = await open(b, { granted: false });
  await gear(q, false);
  f = await feet(q);
  ok(f.every((x) => x.hidden && x.text === ""), "8. not set up here: no words under any either (what to do taken out, 2026-12-19), the feet hidden", f);
  ok(!q.errs.length && !q.real.length, "no page errors, no real server (not set up)", { errs: q.errs, real: q.real });
  // 9. 320 wide in the dark: no sideways scroll on the list or the gear
  const d = await open(b, { dark: true, w: 320 });
  const side = async () => d.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  const s1 = await side();
  await gear(d, true);
  const s2 = await side();
  ok(!s1 && !s2, "9. 320 wide, dark: no sideways scroll", { s1, s2 });
  ok(!d.errs.length && !d.real.length, "no page errors, no real server (dark)", { errs: d.errs, real: d.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
