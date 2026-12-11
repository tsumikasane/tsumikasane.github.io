// 目標 (the user's call, 2026-12-11: 「「お知らせを届けるには、この端末で通知を受け取れるようにしてください。」この文言を削除して」,
// the words alone, tools/REMOVED.md): in 目標's 設定, under これから届くお知らせ, this device not getting the notifications yet:
// the words not there, the line hidden, no room left (nothing shown after the card). Kept: これから届くお知らせ and its list (a
// goal with a 期限, its 7日前 and 前日 notifications in order); this device getting them, 「期限・マスの期限など、オンにしている
// 目標のお知らせが、この順に届きます。」; not allowed, 「通知が許可されていません。…」 alone. 320 wide and dark: the same, no
// sideways scroll; no errors; the real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-11";
const GONE = /お知らせを届けるには|この端末で通知を受け取れるように/;
const ON = "期限・マスの期限など、オンにしている目標のお知らせが、この順に届きます。";
const G1 = { id: "g1", title: "例の目標", criterion: "例の基準 10回", deadline: "2026-12-25", depth: 2, done: false, createdAt: Date.parse("2026-11-20T09:00:00+09:00"), mandala: [] };
const wait = (p, ms) => p.waitForTimeout(ms);
// これから届くお知らせ as it shows in the 設定: its head, the list's rows, the line (shown, hidden, its words), the words in it
// (the card and its line), what is shown after the card, the sideways scroll
const look = (p) => p.evaluate((src) => {
  const card = document.getElementById("goalUpcoming"), head = card?.previousElementSibling, f = document.getElementById("goalUpcomingFoot"), box = card?.closest("dialog") || document.body;
  const shown = (n) => !!n && !n.hidden && n.getClientRects().length > 0;
  const after = []; for (let n = card?.nextElementSibling; n; n = n.nextElementSibling) if (shown(n)) after.push(n.id || n.className || n.tagName);
  return { head: head?.textContent || "", rows: [...(card?.querySelectorAll("li") || [])].map((x) => x.innerText.replace(/\s+/g, " ")), empty: card?.innerText || "",
    foot: f ? { shown: shown(f), hidden: f.hidden, text: f.textContent } : null, said: ((card?.innerText || "") + (shown(f) ? f.innerText : "")).match(new RegExp(src))?.[0] ?? null,
    after, side: Math.max(document.documentElement.scrollWidth - innerWidth, box.scrollWidth - box.clientWidth) };
}, GONE.source);
// a phone; mode: "on" (this device getting the notifications, the test's own server), "off" (not yet), "denied" (not
// allowed). 目標's 設定 opened at これから届くお知らせ
async function device(b, mode, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript((perm) => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => perm }); } catch {} }, mode === "denied" ? "denied" : "granted");
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: [G1] }, "goal"); await wait(p, 900);
  if (mode === "on") await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#goalSettings"); await wait(p, 900);
  await p.locator("#goalUpcoming").scrollIntoViewIfNeeded(); await wait(p, 300);
  return p;
}
const listed = (s) => s.rows.length >= 2 && s.rows.every((x) => x.includes("例の目標")) && /12\/18|12月18日/.test(s.rows[0]) && /12\/24|12月24日/.test(s.rows[1]);
(async () => {
  const b = await chromium.launch();

  // 1. not getting them here yet: no words, the line hidden, nothing shown after the card; the list as before
  const p = await device(b, "off");
  let s = await look(p);
  ok(s.head === "これから届くお知らせ" && listed(s), "1. これから届くお知らせ and its list (例の目標: 12/18, 12/24) still there", s);
  ok(!s.said && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1. off here: no 「お知らせを届けるには、この端末で通知を受け取れるようにしてください。」, the line hidden", s);
  ok(!s.after.length, "1. no room left: nothing shown after the card", s.after);
  ok(!p.errs.length && !p.real.length, "1. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 2. this device getting them: 「期限・マスの期限など、…この順に届きます。」 as before, the list as before
  const q = await device(b, "on");
  s = await look(q);
  ok(!s.said && s.foot?.shown && s.foot.text === ON && listed(s), "2. on: 「期限・マスの期限など、…この順に届きます。」 and the list as before", s);
  ok(!q.errs.length && !q.real.length, "2. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  // 3. not allowed: why still said alone (通知が許可されていません。…)
  const r = await device(b, "denied");
  s = await look(r);
  ok(!s.said && s.foot?.shown && /^通知が許可されていません。/.test(s.foot.text), "3. denied: 「通知が許可されていません。…」 alone", s);
  ok(!r.errs.length && !r.real.length, "3. no page errors, the real notification server never asked", { errs: r.errs, real: r.real });

  // 4. 320 wide and dark, not getting them yet: the same, no sideways scroll
  const w = await device(b, "off", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  s = await look(w);
  ok(!s.said && !s.foot?.shown && !s.after.length && listed(s) && s.side <= 0, "4. 320 wide, dark: none of it, no room left, the list, no sideways scroll", s);
  ok(!w.errs.length && !w.real.length, "4. no page errors, the real notification server never asked", { errs: w.errs, real: w.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
