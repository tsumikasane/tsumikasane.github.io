// つみかさね (the user's call, 2026-12-01): under 送る・書き出す in the gear, 「文字はLINEなどに送れます（送れないときはコピーします）。
// 表は日付・時刻・種類・中身の CSV で、Excel・Numbers・Googleスプレッドシートで開けます。」 taken out: not there, no gap left. Kept:
// its buttons (きょう・この1週間・今月・ことしのつみかさねを文字で送る, 日記に書き足す, ブロックを表にして書き出す); 表にして書き出す
// pressed, the CSV (日付・時刻・種類・中身) saved and said. No errors
const { chromium } = require("playwright");
const fs = require("fs");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["文字はLINEなどに送れます", "中身の CSV で、Excel・Numbers・Googleスプレッドシートで開けます。"];
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const list = document.getElementById("ts6SendDay")?.closest("ul"), head = list?.previousElementSibling, box = list?.closest("dialog") || document.body;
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
  return { head: head?.textContent || "", btns: [...(list?.querySelectorAll("button") || [])].map((b) => b.querySelector("span")?.textContent || b.textContent.trim()), text: box.innerText,
    next: next ? `${next.tagName}:${next.textContent.trim()}` : null, gap: gap(list, next), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, acceptDownloads: true });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, { meals: [{ id: "m0", date: DAY, slot: "朝食", text: "パン", createdAt: T(8) }] }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  const want = ["きょうのつみかさねを文字で送る", "この1週間のつみかさねを文字で送る", "きょうのつみかさねを日記に書き足す", "今月のつみかさねを文字で送る", "ことしのつみかさねを文字で送る", "ブロックを表にして書き出す"];
  ok(s.head === "送る・書き出す" && want.every((w) => s.btns.includes(w)), "1a. 送る・書き出す and its buttons still there", { head: s.head, btns: s.btns });
  ok(GONE.every((w) => !s.text.includes(w)), "1b. no 「文字はLINEなどに送れます（…）。表は…で開けます。」", GONE.filter((w) => s.text.includes(w)));
  ok(s.next === "H3:きょう・あしたのめあて" && s.ref && s.gap === s.ref.gap, "1c. きょう・あしたのめあて under it (ごほうびの約束, there before, taken out 2026-12-01: tsumirewardnote), as far as under another card", { next: s.next, gap: s.gap, ref: s.ref });
  await p.locator("#ts6SendHead").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumisendnote.png" });
  // 2. ブロックを表にして書き出す: the CSV saved (no share sheet here), said
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 8000 }).catch(() => null), p.click("#ts6Csv")]);
  await p.waitForTimeout(500);
  const name = dl?.suggestedFilename(), csv = dl ? fs.readFileSync(await dl.path(), "utf8").replace(/^﻿/, "") : "", st = await status(p);
  ok(name === `tsumikasane-blocks-${DAY}.csv` && /日付.*時刻.*種類.*中身/.test(csv.split(/\r?\n/)[0] || "") && csv.includes("パン") && st.includes(`「tsumikasane-blocks-${DAY}.csv」を書き出しました`), "2. 表にして書き出す: the CSV saved (日付・時刻・種類・中身), said", { name, head: csv.split(/\r?\n/)[0], st });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
