// あしたの準備 (the user's call, 2026-12-07: 「つみかさねページのあしたの準備の「○月○日（○）の準備です。」の文言を削除して」, the
// words alone; the page opened from つみあげる's evening tile あしたの準備): no 「○月○日（○）の準備です。」 over it, the sheet's
// name あしたの準備 and the day's parts under it, as before (あしたのようす, あしたの予定, あしたが期限のToDo, あしたやるToDoを
// 選ぶ with its words 「選んだToDoは、あしたの「きょうやる」になります。」…, カレンダーで見る); its first head right under the
// sheet's name. With nothing for tomorrow, the same, and 「あしたの予定はありません」… as before. 320 wide: the same, no
// sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-07", TMR = "2026-12-08", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const LEAD = "選んだToDoは、あしたの「きょうやる」になります。ToDoの「あしたやるを選ぶ」と同じです。";
const DATA = {
  events: [{ id: "e1", date: TMR, time: "09:00", endTime: "10:30", title: "ゼミ", createdAt: T0 }],
  todos: [{ id: "t1", text: "レポート提出", done: false, due: TMR, createdAt: T0 }],
  shifts: [{ id: "h1", date: TMR, start: "17:00", end: "21:00", rest: 0, jobId: "j1", createdAt: T0 }],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "バイト先A", wage: 1000, fare: 0, cutoff: 0, payday: 25 }], updatedAt: T0 }],
};
async function device(b, data, o = {}) {
  const p = await phone(b, at("21:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "home"); await wait(p, 1000);
  return p;
}
// つみあげる's あしたの準備 (from 20:00): its head opens the page; on it, the sheet's name, the first part and the heads, the
// plans and the ToDos due, the words over あしたやるToDoを選ぶ, カレンダーで見る; the words gone (anywhere), how far the first head
// sits under the sheet's name; sideways scroll
async function tp(p) {
  await p.locator('.tile[data-tile="tomorrow"] .tile-head').click(); await wait(p, 900);
  return p.evaluate(() => {
    const body = document.getElementById("calPanelBody"), first = body.firstElementChild, txt = (x) => (x?.textContent || "").replace(/\s+/g, " ").trim();
    const said = (s) => /\d+月\d+日（.）の準備です/.test(s) || s.includes("の準備です。");
    return { open: !!document.getElementById("daySheet")?.open, title: document.getElementById("sheetTitle")?.textContent ?? null,
      first: first ? first.tagName.toLowerCase() + "." + first.className : null, heads: [...body.querySelectorAll(":scope > h3.group-head")].map(txt),
      plans: [...body.querySelectorAll("#tpPlans li")].map(txt), due: [...body.querySelectorAll("#tpDue li")].map(txt), empty: [...body.querySelectorAll(":scope > .card.empty")].map(txt),
      lead: txt(body.querySelector(".tp-lead")), cal: !!body.querySelector(".tp-cal"), leadP: !!body.querySelector(".td-panel-lead"),
      said: said(body.textContent) || said(document.body.innerText),
      gap: first ? Math.round(first.getBoundingClientRect().top - document.getElementById("sheetHead").getBoundingClientRect().bottom) : null,
      side: document.documentElement.scrollWidth - innerWidth };
  });
}
const full = (s) => s.open && s.title === "あしたの準備" && !s.said && !s.leadP && s.first === "h3.group-head"
  && J(s.heads) === J(["あしたのようす", "あしたの予定（1件）", "あしたが期限のToDo（1件）", "あしたやるToDoを選ぶ"])
  && s.plans.length === 1 && s.plans[0].includes("ゼミ") && s.due.length === 1 && s.due[0].includes("レポート提出") && s.lead === LEAD && s.cal
  && s.gap >= 0 && s.gap <= 32 && s.side <= 0;

(async () => {
  const b = await chromium.launch();

  // 1. 21:00, 393 wide, a plan, a ToDo due and a shift tomorrow: あしたの準備 and the day's parts, no 「○月○日（○）の準備です。」
  const p = await device(b, DATA);
  let s = await tp(p);
  ok(full(s), "1. あしたの準備: no 「○月○日（○）の準備です。」; あしたのようす first, right under the name; the parts as before", s);

  // 2. nothing for tomorrow (no plans, no ToDos, no shifts; the training menu's day alone in あしたのようす):
  // 「あしたの予定はありません」「あしたが期限のToDoはありません」 as before
  const q = await device(b, {});
  s = await tp(q);
  ok(s.open && s.title === "あしたの準備" && !s.said && !s.leadP && s.first === "h3.group-head"
    && J(s.heads.slice(-3)) === J(["あしたの予定", "あしたが期限のToDo", "あしたやるToDoを選ぶ"]) && !s.plans.length && !s.due.length
    && s.empty.includes("あしたの予定はありません") && s.empty.includes("あしたが期限のToDoはありません") && s.lead === LEAD && s.gap >= 0 && s.gap <= 32 && s.side <= 0,
    "2. nothing for tomorrow: no 「…の準備です。」; 「あしたの予定はありません」… as before", s);

  // 3. 320 wide: as at 1, no sideways scroll
  const r = await device(b, DATA, { viewport: { width: 320, height: 700 } });
  s = await tp(r);
  ok(full(s), "3. 320 wide: as at 1; no sideways scroll", s);

  // 4. no errors; the real notification server never asked
  const all = [p, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "4. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
