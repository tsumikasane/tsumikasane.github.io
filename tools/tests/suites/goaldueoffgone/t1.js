// 目標 (the user's call, 2026-12-11: 「「お知らせを届けるには、この端末で通知を受け取れるようにしてください。」この文言を削除して」,
// the words alone, tools/REMOVED.md): in 目標's 設定, under マスの期限のお知らせ (on), this device not getting the notifications
// yet: the words not there, the line hidden, no room left (マスを押したとき as far under it as under another card). Kept: お知らせ
// (on at first) and 時刻; off, its words; this device getting them, 「いま期限のついたマスは ○ あります。」 and the notification
// itself (a cell with a 期限, sent to the notification server at the time set); not allowed, 「通知が許可されていません。…」 alone;
// (the same words under 「これから届くお知らせ」, kept then: taken out too since, the user's call 2026-12-11, goalupcominggone).
// 320 wide and dark: the same, no sideways scroll; no errors; the real notification server never asked. (The values here
// are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-11";
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = /お知らせを届けるには|この端末で通知を受け取れるように/;
const OFF = "オンにすると、マスに付けた期限の日の朝に、その日が期限のマスを1つの通知でお知らせします。";
const G1 = { id: "g1", title: "例の目標", criterion: "例の基準 10回", deadline: "2027-06-30", depth: 2, done: false, createdAt: T("2026-11-20", "09:00"),
  mandala: [{ t: "例の要素", due: "2026-12-15", c: [] }] };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// マスの期限のお知らせ as it shows in the 設定: its head, お知らせ, 時刻, the line (shown, hidden, its words), the words in it (the
// form and its line), 「これから届くお知らせ」's line, what is shown next and how far under the form, against another card with a head right under it
const look = (p) => p.evaluate((src) => {
  const form = document.getElementById("goalDueForm"), head = form?.previousElementSibling, f = document.getElementById("goalDueFoot"), box = form?.closest("dialog") || document.body;
  const shown = (n) => !!n && !n.hidden && n.getClientRects().length > 0;
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null;
  for (const x of form?.parentElement?.children || []) {
    if (x === form || !shown(x) || !x.matches("form.add, ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = gap(x, n); break; }
  }
  const next = vis(form?.nextElementSibling);
  return { head: head?.textContent || "", on: !!document.getElementById("goalDueOn")?.checked, at: document.getElementById("goalDueAt")?.value,
    foot: f ? { shown: shown(f), hidden: f.hidden, text: f.textContent } : null, said: ((form?.innerText || "") + (shown(f) ? f.innerText : "")).match(new RegExp(src))?.[0] ?? null,
    up: document.getElementById("goalUpcomingFoot")?.textContent || "",
    next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(form, next), ref,
    side: Math.max(document.documentElement.scrollWidth - innerWidth, box.scrollWidth - box.clientWidth) };
}, GONE.source);
// a phone; mode: "on" (this device getting the notifications, the test's own server), "off" (not yet), "denied" (not
// allowed). 目標's 設定 opened. What reaches the test's server kept
async function device(b, mode, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = []; p.sent = [];
  await p.context().addInitScript((perm) => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => perm }); } catch {} }, mode === "denied" ? "denied" : "granted");
  await p.context().route("https://push.example.test/**", (r) => { p.sent.push({ method: r.request().method(), body: r.request().postData() || "" }); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: [G1] }, "goal"); await wait(p, 900);
  if (mode === "on") await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#goalSettings"); await wait(p, 800);
  await p.dispatchEvent("#goalDueAt", "change"); await wait(p, 400); // (drawn again, as goalduenote does)
  await p.locator("#goalDueForm").scrollIntoViewIfNeeded(); await wait(p, 300);
  return p;
}
(async () => {
  const b = await chromium.launch();

  // 1. not getting them here yet, お知らせ on: no words, the line hidden, no room left; お知らせ and 時刻 there
  const p = await device(b, "off");
  let s = await look(p);
  ok(s.head === "マスの期限のお知らせ" && s.on && s.at === "09:00", "1. マスの期限のお知らせ, お知らせ (on) and 時刻 (09:00) still there", s);
  ok(!s.said && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1. off here: no 「お知らせを届けるには、この端末で通知を受け取れるようにしてください。」, the line hidden", s);
  ok(s.next === "H3:マスを押したとき" && s.ref !== null && s.gap === s.ref, "1. no room left: マスを押したとき under it, as far as under another card", s);
  ok(!GONE.test(s.up), "1. the same words under 「これから届くお知らせ」 not there either (taken out since, 2026-12-11, goalupcominggone)", s.up);
  // お知らせ off: its words kept
  await p.locator("#goalDueOn").click({ force: true }); await wait(p, 500);
  const set = (await ls(p, "settings")).find((x) => x.id === "goalCellDue");
  s = await look(p);
  // (off, 「オンにすると、マスに付けた期限の日の朝に、…」: taken out since, the user's call 2026-12-17, goalnoduemetricbadge)
  ok(set?.on === false && s.foot && !s.foot.shown && s.foot.text === "" && s.foot.text !== OFF && !s.said, "1. お知らせ off: saved, the line hidden, 「オンにすると、…」 not said (taken out since, 2026-12-17)", { set, foot: s.foot });
  ok(!p.errs.length && !p.real.length, "1. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 2. this device getting them: 「いま期限のついたマスは 1 あります。」; the notification sent at the time set, as before
  const q = await device(b, "on");
  s = await look(q);
  ok(!s.said && s.foot?.shown && s.foot.text === "いま期限のついたマスは 1 あります。", "2. on: 「いま期限のついたマスは 1 あります。」 as before", s);
  q.sent.length = 0;
  await q.fill("#goalDueAt", "09:30"); await q.dispatchEvent("#goalDueAt", "change"); await wait(q, 3500);
  const alarms = q.sent.filter((x) => x.method === "PUT").flatMap((x) => { try { return JSON.parse(x.body).alarms || []; } catch { return []; } });
  const a = alarms.find((x) => x.tag === "goal-celldue:2026-12-15");
  ok(a && a.at === T("2026-12-15", "09:30") && a.title === "例の要素" && /きょうが期限です/.test(a.body || ""), "2. the cell's notification sent: 12/15 9:30 「例の要素」 きょうが期限です", { a, n: alarms.length });
  ok(!q.errs.length && !q.real.length, "2. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  // 3. not allowed: why still said alone (通知が許可されていません。…)
  const r = await device(b, "denied");
  s = await look(r);
  ok(!s.said && s.foot?.shown && /^通知が許可されていません。/.test(s.foot.text), "3. denied: 「通知が許可されていません。…」 alone", s);
  ok(!r.errs.length && !r.real.length, "3. no page errors, the real notification server never asked", { errs: r.errs, real: r.real });

  // 4. 320 wide and dark, not getting them yet: the same, no sideways scroll
  const w = await device(b, "off", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  s = await look(w);
  ok(!s.said && !s.foot?.shown && s.next === "H3:マスを押したとき" && s.gap === s.ref && s.side <= 0, "4. 320 wide, dark: none of it, no room left, no sideways scroll", s);
  ok(!w.errs.length && !w.real.length, "4. no page errors, the real notification server never asked", { errs: w.errs, real: w.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
