// つみかさね (the user's call, 2026-12-01): in the gear, under 30日チャレンジ 「毎日1こ以上積むチャレンジです。お休みの日は、積まなく
// ても続いたことになります。」 and under スタンプカード 「積んだ日に1つスタンプがたまります。続けなくてもだいじょうぶ。30こでカードが
// いっぱいになります。」 taken out: neither there, no gap left. Kept: 30日チャレンジ's card (7・30・100日チャレンジをはじめる; one
// begun, its day, kept); スタンプカード (a stamp a day with blocks: 1 枚目 2 / 30 for two days). No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["毎日1こ以上積むチャレンジです。", "お休みの日は、積まなくても続いたことになります。", "積んだ日に1つスタンプがたまります。", "続けなくてもだいじょうぶ。", "30こでカードがいっぱいになります。"];
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const chal = document.getElementById("tsumiChal"), stamp = document.getElementById("ts9Stamp"), box = chal?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const at = (x) => { const n = vis(x?.nextElementSibling); return n ? `${n.tagName}:${n.textContent.trim().slice(0, 20)}` : null; };
  // (another card with a head right under it, for how far a head is under a card where there are no words between)
  let ref = null;
  for (const x of chal?.parentElement?.children || []) {
    if (x === chal || x === stamp || !shown(x) || !x.matches("form.add, ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  return { chalHead: document.getElementById("tsumiChalHead")?.textContent || "", chal: chal?.innerText || "", stampShown: shown(document.getElementById("ts9StampHead")) && shown(stamp), stamp: stamp?.innerText || "", text: box.innerText,
    afterChal: at(chal), gapChal: gap(chal, vis(chal?.nextElementSibling)), afterStamp: at(stamp), gapStamp: gap(stamp, vis(stamp?.nextElementSibling)), ref };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  const meals = [["2026-11-30", 8], [DAY, 8]].map(([d, h], i) => ({ id: "m" + i, date: d, slot: "朝食", text: "パン", createdAt: T(d, h) }));
  await seed(p, { meals }, "tsumi"); await p.waitForTimeout(1500);
  await p.click("#tsumiSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  ok(s.chalHead === "30日チャレンジ" && ["7日チャレンジをはじめる", "30日チャレンジをはじめる", "100日チャレンジをはじめる"].every((w) => s.chal.includes(w)), "1a. 30日チャレンジ and its card (7・30・100日チャレンジをはじめる) still there", s.chal);
  ok(s.stampShown && flat(s.stamp).includes("1枚目2/30"), "1b. スタンプカード still there: 1 枚目 2 / 30 (two days with blocks)", s.stamp);
  ok(GONE.every((w) => !s.text.includes(w)), "1c. neither 「毎日1こ以上積むチャレンジです。…」 nor 「積んだ日に1つスタンプがたまります。…」", GONE.filter((w) => s.text.includes(w)));
  ok(s.afterChal === "H3:スタンプカード" && s.afterStamp === "H3:見え方と音" && s.ref && s.gapChal === s.ref.gap && s.gapStamp === s.ref.gap, "1d. スタンプカード under 30日チャレンジ, 見え方と音 under it (記念日 taken out, 2026-12-24), each as far as under another card", { afterChal: s.afterChal, gapChal: s.gapChal, afterStamp: s.afterStamp, gapStamp: s.gapStamp, ref: s.ref });
  await p.locator("#tsumiChal").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumichalnote.png" });
  // 2. 30日チャレンジ begun: kept, its day on the card, still no words
  await p.locator("#tsumiChal button", { hasText: "30日チャレンジをはじめる" }).click(); await p.waitForTimeout(600);
  const set = (await ls(p, "settings")).find((x) => x.id === "tsumiChallenge");
  s = await look(p);
  ok(set?.cur?.start === DAY && set.cur.days === 30 && flat(s.chal).includes("30日チャレンジ1/30日目") && GONE.every((w) => !s.text.includes(w)), "2. 30日チャレンジ begun: kept, 1 / 30 日目 on its card, still no words", { set, chal: s.chal });
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
