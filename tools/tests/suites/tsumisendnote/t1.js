// つみかさね (the user's calls, 2026-12-01): 送る・書き出す in the gear, first its words, then the whole of it taken out: none of
// きょう・この1週間・今月・ことしのつみかさねを文字で送る, きょうのつみかさねを日記に書き足す, ブロックを表にして書き出す; no gap
// left (きょう・あしたのめあて as far under 写真のアルバム as a head under another card); what 日記に書き足す wrote in 日記 before
// left as it was. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["送る・書き出す", "つみかさねを文字で送る", "つみかさねを日記に書き足す", "ブロックを表にして書き出す", "文字はLINEなどに送れます"];
const JN = "きょうはよく歩いた\n\nきょうのつみかさね（1 こ）\n・食事：朝食・パン"; // (written by 日記に書き足す before)
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const list = document.getElementById("tsumiAlbumCard"), box = list?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  let ref = null; // (another card with a head right under it)
  for (const x of list?.parentElement?.children || []) {
    if (x === list || !shown(x) || !x.matches("form.add, ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const next = vis(list?.nextElementSibling);
  return { els: ["ts6SendHead", "ts6SendDay", "ts6SendWeek", "ts7Jn", "ts9SendMonth", "ts9SendYear", "ts6Csv", "ts6CsvCount"].filter((id) => document.getElementById(id)),
    heads: [...box.querySelectorAll("h3.group-head")].map((h) => h.textContent), text: document.getElementById("tsumiGroup")?.innerText || "",
    next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(list, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { meals: [{ id: "m0", date: DAY, slot: "朝食", text: "パン", createdAt: T(8) }], journal: [{ id: DAY, date: DAY, text: JN, createdAt: T(7), updatedAt: T(9) }] }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(800);
  const s = await look(p);
  ok(!s.els.length && !s.heads.includes("送る・書き出す") && GONE.every((w) => !s.text.includes(w)), "1a. no 送る・書き出す nor its six buttons in the gear", { els: s.els, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.next === "H3:きょう・あしたのめあて" && s.ref && s.gap === s.ref.gap, "1b. きょう・あしたのめあて right under 写真のアルバム, as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#tsumiAlbumCard").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumisendnote.png" });
  await closeSheet(p);
  const jn = (await ls(p, "journal")).find((j) => (j.date || j.id) === DAY);
  ok(jn?.text === JN, "2. what 日記に書き足す wrote before left as it was", jn?.text);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
