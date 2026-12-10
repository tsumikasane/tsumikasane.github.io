// カレンダー (the user's call, 2026-12-10: 「「これから届く予定のお知らせ …」を表示する機能を削除して。通知機能自体は削除しな
// いで」): the gear's これから届く予定のお知らせ (その10 ⑤: the next ten of the calendar's own, when and what, and with
// nothing to come or the notifications not set up here, its words) taken out. Not in the gear, this device getting them or
// not: no heading, no list, none of its words; 日のスタンプ right under 新しい予定と表示's card, as far from it as a heading
// after a card there. The notifications themselves as they were: a plan's 通知 and 朝の予定のお知らせ still sent to the
// notification server (the test's own). The plans and what was set as they were, the gear opened and shut; dark, 320
// wide: the same, no sideways scroll; no errors; the real notification server never asked. (The plans and times here are
// made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10";
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const EVENTS = [
  { id: "e1", title: "英会話", date: "2026-12-11", time: "14:00", endTime: "15:00", alarms: [30], createdAt: 1 },
  { id: "e2", title: "説明会", date: "2026-12-14", time: "10:00", endTime: "11:30", alarms: [1440], createdAt: 2 },
];
const SETTINGS = [{ id: "calMorning", on: true, at: "07:00", updatedAt: 1 }];
const WORDS = /これから届く予定のお知らせ|これから40日に届く|これらが届きます|通知を受け取る設定をすると/;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); }
};
// the gear: anything of これから届く予定のお知らせ (its box, heading, list, words, the plans in it); 日のスタンプ, what shows
// right before it and the room there, and the room before a heading after a card there (授業の時間割)
const look = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), shown = (x) => !!x && x.getClientRects().length > 0;
  const heads = [...sheet.querySelectorAll("h3.group-head")].filter(shown), head = (t) => heads.find((h) => h.textContent.trim() === t);
  const prevShown = (x) => { let n = x?.previousElementSibling; while (n && !shown(n)) n = n.previousElementSibling; return n; };
  const gapOf = (a, c) => (a && c ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const st = head("日のスタンプ"), before = prevShown(st), tt = head("授業の時間割"), ttBefore = prevShown(tt);
  return { there: document.querySelectorAll("#cal10Up, .cal10-up").length, heads: heads.map((h) => h.textContent.trim()),
    said: (sheet.innerText.match(/これから届く予定のお知らせ|これから40日に届く[^\n]*|通知を受け取る設定をすると[^\n]*/) || [null])[0],
    plans: (sheet.innerText.match(/英会話|説明会/) || [null])[0],
    before: before ? before.id || before.className : null, gap: gapOf(before, st), ref: ttBefore && ttBefore.matches(".card") ? gapOf(ttBefore, tt) : null,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
// what this device sent to the notification server (the test's own) last: its alarms
const upload = async (p) => {
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await wait(p, 2800);
  const last = p.put.filter((x) => x.path === "/d/dev1").pop();
  return last ? JSON.parse(last.body).alarms || [] : null;
};
async function device(b, o = {}, getting = false) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = []; p.put = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") p.put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, settings: SETTINGS }, "calendar"); await wait(p, 900);
  // (this device's notifications on: put in once the page has looked for them, as calcountnote and recremind do)
  if (getting) await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b, {}, true);

  // 1–3. this device getting them: none of これから届く予定のお知らせ in the gear; 日のスタンプ right under 新しい予定と表示
  await p.click("#calSettings"); await wait(p, 900);
  let g = await look(p);
  ok(!g.there && !g.heads.includes("これから届く予定のお知らせ") && g.said === null && g.plans === null, "1. getting them here: no これから届く予定のお知らせ (no heading, no list, no words, none of the plans)", g);
  ok(g.heads.indexOf("日のスタンプ") === g.heads.indexOf("新しい予定と表示") + 1 && g.before === "cal17Form", "2. 日のスタンプ right under 新しい予定と表示's card", { heads: g.heads, before: g.before });
  ok(Number.isFinite(g.gap) && Number.isFinite(g.ref) && Math.abs(g.gap - g.ref) <= 1 && !g.wide, "3. as far from it as a heading after a card there; no sideways scroll", { gap: g.gap, ref: g.ref, wide: g.wide });

  // 4. the notifications themselves: 英会話's 通知 (30分前), 説明会's (1日前) and 朝の予定のお知らせ still sent
  const sent = await upload(p);
  const has = (title, t) => (sent || []).some((a) => a.title === title && a.at === t);
  ok(!!sent && has("英会話", T("2026-12-11", "13:30")) && has("説明会", T("2026-12-13", "10:00")) && has("きょうの予定 1件", T("2026-12-11", "07:00")),
    "4. the notifications still sent: 英会話 (12/11 13:30), 説明会 (12/13 10:00), 朝の予定のお知らせ (12/11 07:00)", sent ? sent.map((a) => `${a.title}@${new Date(a.at).toISOString()}`) : p.put.map((x) => x.path));
  await closeSheet(p);

  // 5. the plans and what was set as they were; the gear opened again: still none of it
  const set = (await ls(p, "settings")).find((x) => x.id === "calMorning");
  ok(same(await ls(p, "events"), EVENTS) && set && set.on === true && set.at === "07:00", "5. the plans and 朝の予定のお知らせ as they were", { events: await ls(p, "events"), set });
  await p.click("#calSettings"); await wait(p, 900);
  g = await look(p);
  ok(!g.there && g.said === null && g.before === "cal17Form", "6. the gear opened again: still none of it", g);
  await closeSheet(p);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. not set up here: none of it either (「通知を受け取る設定をすると、これらが届きます」 gone with it); 通知 kept
  const o = await device(b);
  await o.click("#calSettings"); await wait(o, 900);
  g = await look(o);
  ok(!g.there && g.said === null && g.plans === null && g.before === "cal17Form" && g.heads.includes("通知"), "7. not set up here: none of it, 通知 kept", g);
  ok(!o.errs.length && !o.real.length, "not set up: no page errors, the real notification server never asked", { errs: o.errs, real: o.real });

  // 8. dark, 320 wide: the same; no sideways scroll
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } }, true);
  await q.click("#calSettings"); await wait(q, 900);
  g = await look(q);
  ok(!g.there && g.said === null && g.before === "cal17Form" && Math.abs(g.gap - g.ref) <= 1 && !g.wide, "8. dark, 320 wide: none of it, 日のスタンプ right under 新しい予定と表示; no sideways scroll", g);
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
