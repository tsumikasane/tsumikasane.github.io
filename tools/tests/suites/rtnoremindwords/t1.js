// ルーティーン (the user's call, 2026-12-12): 「「決めた時刻になっても、まだの項目があれば、通知でお知らせします。」の文言を
// 削除して」 — the words under お知らせ while it is off. Gone, with the line itself hidden so no gap is left (週のまとめ
// follows at an ordinary distance); お知らせ's switch and 時刻 kept, and it still turns on and off with the account; once
// on, the line under it (when it comes, or what the notifications need) still shows. After a reload,
// 320 wide and dark the same; no errors; the real notification server never asked
// 2026-12-19 (the user's call, 「116,117をお願い」): what to do when the notifications can't come here taken out too (tools/REMOVED.md):
// the line under it hidden then as well, no words
const { chromium } = require("playwright");
const { at, phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-12", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-01") }];
const DAYS = ["2026-12-10", "2026-12-11"].map((d) => ({ id: d, date: d, done: ["r1"], at: { r1: T(d, "07:10") }, updatedAt: T(d, "21:30") }));
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, settings = [], o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS, settings }, "routine"); await wait(p, 900);
  return p;
}
const WORDS = /決めた時刻になっても、まだの項目があれば、通知でお知らせします|通知でお知らせします。/;
const remindOn = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "rtRemind") || {}).on === true, P);
// the gear, open, at お知らせ
const look = (p) => p.evaluate(() => {
  const grp = document.getElementById("rtGroup"), form = document.getElementById("rtRemindForm"), foot = document.getElementById("rtRemindFoot");
  const shown = (e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0;
  let next = form?.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  const fb = form?.getBoundingClientRect(), nb = next?.getBoundingClientRect();
  return { text: grp.innerText, switch: shown(document.getElementById("rtRemindOn")), time: shown(document.getElementById("rtRemindAt")),
    head: [...(form?.querySelectorAll("label") || [])].map((l) => l.textContent.trim()).join(),
    foot: shown(foot) ? foot.textContent.trim() : null,
    next: next ? { id: next.id, text: next.textContent.trim().slice(0, 8), gap: Math.round(nb.top - fb.bottom) } : null,
    empty: [...grp.children].filter((k) => shown(k) && k.getBoundingClientRect().height > 0 && !k.textContent.trim() && !k.querySelector("input,select,button,svg,img,li")).map((k) => k.tagName + "#" + k.id + "." + k.className),
    wide: document.documentElement.scrollWidth > innerWidth };
});
// off: the words gone and the line hidden; お知らせ (switch and 時刻) kept; 週のまとめ next, at an ordinary distance
const goodOff = (g) => !WORDS.test(g.text) && g.foot === null && g.switch && g.time && g.head === "お知らせ,時刻"
  && g.next && g.next.id === "rt3WeekForm" && g.next.gap >= 0 && g.next.gap <= 40 && !g.empty.length && !g.wide;
// on: nothing under it either (what to do when the notifications can't come here taken out, 2026-12-19), the line hidden, as off
const goodOn = (g) => goodOff(g);
const gear = async (p) => { await p.click("#rtSettings"); await wait(p, 500); await p.locator("#rtRemindForm").scrollIntoViewIfNeeded(); await wait(p, 200); return look(p); };
const shut = async (p) => { await p.keyboard.press("Escape"); await wait(p, 400); };

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  const g1 = await gear(p);
  // 1. off: no 「決めた時刻になっても、…」, no line left under it, 週のまとめ right after
  ok(!WORDS.test(g1.text) && g1.foot === null, "1. お知らせ off: no 「決めた時刻になっても、まだの項目があれば、通知でお知らせします。」, the line hidden", g1);
  ok(goodOff(g1), "1. お知らせ's switch and 時刻 kept; 週のまとめ next at an ordinary distance (no gap, nothing empty)", g1);
  // 2. on: kept with the account, and the line under it shows (other words)
  await p.locator("#rtRemindOn").click(); await wait(p, 600);
  const g2 = await look(p);
  ok((await remindOn(p)) && goodOn(g2), "2. turned on: kept with the account; nothing under it either (2026-12-19), the line hidden", g2);
  // 3. off again: the line hidden again
  await p.locator("#rtRemindOn").click(); await wait(p, 600);
  const g3 = await look(p);
  ok(!(await remindOn(p)) && goodOff(g3), "3. off again: the line hidden again, no gap", g3);
  await shut(p);
  // 4. after a reload: the same
  await p.reload(); await wait(p, 900);
  const g4 = await gear(p);
  ok(goodOff(g4), "4. after a reload: the same", g4);
  await shut(p);
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. on from before, 320 wide, dark: the line under it shows (not the words taken out); off again leaves no gap
  const q = await device(b, [{ id: "rtRemind", on: true, at: "21:00", updatedAt: T("2026-12-01") }], { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const g5 = await gear(q);
  ok(goodOn(g5), "5. 320 wide, dark, on from before: nothing under it either (2026-12-19), the line hidden; no sideways scroll", g5);
  await q.locator("#rtRemindOn").click(); await wait(q, 600);
  const g6 = await look(q);
  ok(goodOff(g6), "5. turned off: no words, no gap", g6);
  await shut(q);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
