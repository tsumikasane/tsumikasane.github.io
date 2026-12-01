// つみかさね (the user's call, 2026-12-01): under 記念日 in the gear, 「つみかさねをはじめた日は○月○日（○）。きょうで ○ 日目です。
// つぎのお祝いは、○日目の○年○月○日（○）です。」 taken out: not there, no gap left (見え方と音 as far under 記念日's form as a head
// under another form). Kept: 記念日's 名前, 日付 and 登録する; the day itself: on the 100th day, 「きょうはつみかさねをはじめて100
// 日目。おめでとう！」 on the page. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01", FIRST = "2026-08-24"; // (12/1 is the 100th day from 8/24)
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["つみかさねをはじめた日は", "日目です。", "つぎのお祝いは"];
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const form = document.getElementById("tsumiAnnivForm"), box = form?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another form with a head right under it)
  for (const x of form?.parentElement?.children || []) {
    if (x === form || !shown(x) || !x.matches("form.add")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(form?.nextElementSibling), start = document.getElementById("tsumiStartFoot");
  return { head: document.getElementById("tsumiAnnivHead")?.textContent || "", labels: [...(form?.querySelectorAll("label.flabel") || [])].map((l) => l.textContent), btn: form?.querySelector("button[type=submit]")?.textContent.trim(),
    start: start ? { shown: shown(start), text: start.textContent } : null, text: box.innerText, next: next ? `${next.tagName}:${next.id}:${next.textContent.trim().slice(0, 20)}` : null, gap: gap(form, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { meals: [{ id: "m0", date: FIRST, slot: "朝食", text: "パン", createdAt: T(FIRST, 8) }, { id: "m1", date: DAY, slot: "朝食", text: "ごはん", createdAt: T(DAY, 8) }] }, "tsumi"); await p.waitForTimeout(1500);
  // 1. the day itself kept: on the page, on the 100th day
  const line = await p.evaluate(() => { const l = document.getElementById("tsumiStartLine"); return l && !l.hidden ? document.getElementById("tsumiStartBtn")?.textContent : null; });
  ok(line === "きょうはつみかさねをはじめて100日目。おめでとう！", "1. the 100th day still said on the page", line);
  await p.click("#tsumiSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(s.head === "記念日" && JSON.stringify(s.labels) === '["名前","日付"]' && s.btn === "登録する", "2a. 記念日, 名前・日付・登録する still there", { head: s.head, labels: s.labels, btn: s.btn });
  ok(GONE.every((w) => !s.text.includes(w)) && !(s.start && s.start.shown), "2b. no 「つみかさねをはじめた日は…。きょうで ○ 日目です。つぎのお祝いは、…です。」", { found: GONE.filter((w) => s.text.includes(w)), start: s.start });
  ok(s.next === "H3:tsumiLookHead:見え方と音" && s.ref && s.gap === s.ref.gap, "2c. 見え方と音 under 記念日's form, as far as a head under another form", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#tsumiAnnivForm").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumistartnote.png" });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
