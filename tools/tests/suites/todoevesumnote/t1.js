// (2026-12-17, the user's call: on with this device getting them, 「毎晩 ○:○○ に、あした期限のToDoがあれば、…」 taken out
// too: the foot hidden then; what to do when not set up still said)
// ToDo (the user's call, 2026-11-30): under 前の晩のまとめ in the gear, 「前の晩に、あした期限のToDoをまとめてお知らせします。」
// (off) taken out: not there, the foot hidden (no gap left: 1週間の目標 as far under it as サブタスク is under 1週間の目標). Kept:
// お知らせ and 時刻, put on; on, this device getting them, 「毎晩 21:00 に、あした期限のToDoがあれば、この端末に届きます。」; on,
// the notifications not set up here, what to do. The notification server here one of the test's own; no errors
// 2026-12-19 (the user's call, 「116,117をお願い」): what to do when the notifications can't come here taken out too (tools/REMOVED.md):
// the line under it hidden then as well, no words
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const GONE = "前の晩に、あした期限のToDoをまとめてお知らせします。";
const look = (p) => p.evaluate(() => {
  const on = document.getElementById("td20EveOn"), form = on?.closest("form"), head = form?.previousElementSibling, f = document.getElementById("td20EveFoot");
  const box = on?.closest("dialog") || document.body;
  const vis = (n) => { while (n && (n.hidden || getComputedStyle(n).display === "none")) n = n.nextElementSibling; return n; };
  const next = vis(form?.nextElementSibling), wk = document.getElementById("td21WeekSel")?.closest("form"), wkNext = vis(wk?.nextElementSibling);
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  return { on: !!on, checked: !!on?.checked, at: document.getElementById("td20EveAt")?.value, head: head?.textContent || "", text: box.innerText,
    foot: f ? { hidden: f.hidden, shown: getComputedStyle(f).display !== "none", text: f.textContent } : null,
    next: next ? `${next.tagName}:${next.textContent}` : null, gapEve: gap(form, next), wkNext: wkNext ? `${wkNext.tagName}:${wkNext.textContent}` : null, gapWeek: gap(wk, wkNext) };
});
(async () => {
  const b = await chromium.launch();
  // ---- this device getting them (the server one of the test's own)
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "todo");
  // (this device's notifications on: put in once the page has looked for them, as recremind and sync1 do)
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.on && !s.checked && s.at === "21:00" && s.head === "前の晩のまとめ", "1a. 前の晩のまとめ, お知らせ (off at first) and 時刻 still there", { ...s, text: undefined });
  ok(!s.text.includes(GONE) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. off: no 「前の晩に、あした期限のToDoをまとめてお知らせします。」, the foot hidden", s.foot);
  ok(s.next === "H3:1週間の目標" && s.wkNext === "H3:サブタスク" && s.gapEve >= 0 && s.gapEve === s.gapWeek, "1c. 1週間の目標 after it, as far under it as サブタスク under 1週間の目標", { next: s.next, gapEve: s.gapEve, wkNext: s.wkNext, gapWeek: s.gapWeek });
  await p.locator("#td20EveOn").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todoevesumnote.png" });
  // 2. on: kept; this device getting them, what it does
  await p.locator("#td20EveOn").check(); await p.waitForTimeout(500);
  const set = (await ls(p, "settings")).find((x) => x.id === "td20");
  s = await look(p);
  ok(set?.eve?.on === true && s.checked && s.foot && s.foot.hidden && s.foot.text === "" && !s.text.includes("あした期限のToDoがあれば"), "2. on: kept; 「毎晩 21:00 に、あした期限のToDoがあれば、この端末に届きます。」 taken out (2026-12-17), the foot hidden", { set, foot: s.foot });
  // 3. off again: no words again
  await p.locator("#td20EveOn").uncheck(); await p.waitForTimeout(500);
  s = await look(p);
  ok(!s.checked && !s.text.includes(GONE) && s.foot?.hidden && s.foot.text === "", "3. off again: still no words, hidden", s.foot);
  ok(!p.errs.length, "no page errors", p.errs);
  // ---- the notifications not set up here: on, no words either (what to do taken out, 2026-12-19)
  const q = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(q, {}, "todo"); await q.waitForTimeout(600);
  await q.click("#todoSettings"); await q.waitForTimeout(900);
  const g0 = await look(q);
  await q.locator("#td20EveOn").check(); await q.waitForTimeout(800);
  const g = await look(q);
  ok(!g0.text.includes(GONE) && g0.foot?.hidden && g.foot && g.foot.hidden && g.foot.text === "", "4. not set up here: off, no words; on, no words either (what to do taken out, 2026-12-19), the foot hidden", { off: g0.foot, on: g.foot });
  ok(!q.errs.length, "no page errors (not set up)", q.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
