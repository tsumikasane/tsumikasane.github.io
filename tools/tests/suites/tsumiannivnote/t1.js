// つみかさね (the user's call, 2026-12-01): under 記念日 in the gear, 「毎年その日に、つみねこがパーティーの帽子をかぶってお祝いし
// ます。」 taken out: not there at first nor once one is put in; the foot hidden. Kept: 名前, 日付 and 登録する; with no name or
// no day, 「名前を入れてください。」 and 「日付を選んでください。」; one put in, kept, said, in the list (毎年 12月24日); 見え方と音
// right under it (はじめてからの記念日's words, there before, taken out too at the user's call, 2026-12-01: tsumistartnote). No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = "つみねこがパーティーの帽子をかぶってお祝いします";
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const form = document.getElementById("tsumiAnnivForm"), f = document.getElementById("tsumiAnnivFoot"), start = document.getElementById("tsumiStartFoot"), box = form?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const next = vis(form?.nextElementSibling);
  return { head: document.getElementById("tsumiAnnivHead")?.textContent || "", labels: [...(form?.querySelectorAll("label.flabel") || [])].map((l) => l.textContent), btn: form?.querySelector("button[type=submit]")?.textContent.trim(),
    foot: f ? { hidden: f.hidden, shown: shown(f), text: f.textContent } : null, start: shown(start) ? start.textContent : null, next: next ? next.id || next.tagName : null,
    list: shown(document.getElementById("tsumiAnnivList")) ? document.getElementById("tsumiAnnivList").innerText.replace(/\s+/g, " ").trim() : null, text: box.innerText };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { meals: [{ id: "m0", date: DAY, slot: "朝食", text: "パン", createdAt: T(8) }] }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  ok(s.head === "記念日" && JSON.stringify(s.labels) === '["名前","日付"]' && s.btn === "登録する", "1a. 記念日, 名前・日付・登録する still there", { head: s.head, labels: s.labels, btn: s.btn });
  ok(!s.text.includes(GONE) && s.foot && s.foot.hidden && !s.foot.shown && s.foot.text === "", "1b. no 「毎年その日に、つみねこがパーティーの帽子をかぶってお祝いします。」, the foot hidden", s.foot);
  ok(s.next === "tsumiLookHead" && s.start === null && !s.text.includes("つみかさねをはじめた日は"), "1c. 見え方と音 right under it (はじめてからの記念日's words gone too, 2026-12-01)", { next: s.next, start: s.start });
  await p.locator("#tsumiAnnivForm").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumiannivnote.png" });
  // 2. no name, then no day: what is missing said
  await p.locator("#tsumiAnnivForm button[type=submit]").click(); await p.waitForTimeout(300);
  const f1 = (await look(p)).foot;
  await p.fill("#tsumiAnnivName", "はじめた記念"); await p.locator("#tsumiAnnivForm button[type=submit]").click(); await p.waitForTimeout(300);
  const f2 = (await look(p)).foot;
  ok(f1 && !f1.hidden && f1.text === "名前を入れてください。" && f2 && !f2.hidden && f2.text === "日付を選んでください。", "2. no name: 「名前を入れてください。」; no day: 「日付を選んでください。」 still said", { f1, f2 });
  // 3. both: kept, said, in the list; the words gone again, still none of the removed
  await p.fill("#tsumiAnnivDay", "2026-12-24"); await p.locator("#tsumiAnnivForm button[type=submit]").click(); await p.waitForTimeout(500);
  const set = (await ls(p, "settings")).find((x) => x.id === "tsumiAnniv"), st = await status(p);
  s = await look(p);
  ok(set?.items?.some((x) => x.name === "はじめた記念" && x.md === "12-24") && st.includes("「はじめた記念」を記念日にしました") && (s.list || "").includes("はじめた記念") && (s.list || "").includes("毎年 12月24日")
    && s.foot?.hidden && s.foot.text === "" && !s.text.includes(GONE), "3. put in: kept, said, in the list (毎年 12月24日); no words under it", { items: set?.items, st, list: s.list, foot: s.foot });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
