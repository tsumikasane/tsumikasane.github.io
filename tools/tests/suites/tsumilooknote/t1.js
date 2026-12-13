// つみかさね (the user's call, 2026-12-01): under 見え方と音 in the gear, its four lines of words taken out: 「積んだ高さで、階段の
// うしろが「地面→空→雲の上→空のてっぺん→宇宙」と変わります。いまは…」, 「朝・昼・夕方・夜で空の色が、季節で舞うもの（…）が変わります。
// いまは…」, 「ほめことばは、きょう積んだブロックが落ちてきたときに、つみねこが言ってくれます。」 and 「模様をオンにすると、…音はこの端末
// だけの設定です。」: none there, no gap left. Kept: 模様 and 再生の音楽 (積んだときの音's switch, kept for 再生に音楽 when
// 積んだときの音 was taken out at the user's call, 2026-12-02: tools/tests/suites/tsuminosound; off at first), 高さで変わる景色 and
// 時間と季節の空 (on at first), each put in and kept; 景色 and 空 behind the stairs as before (地面; 昼・雪 at noon on 12/1),
// gone when turned off. No errors
// 2026-12-13: つみねこのほめことば taken out at the user's call (tools/tests/suites/tsuminopraise): four switches now
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-01";
const T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = ["階段のうしろが「地面→空→雲の上→空のてっぺん→宇宙」と変わります", "空の色が、季節で舞うもの", "ほめことばは、きょう積んだブロックが落ちてきたときに", "模様をオンにすると、ブロックとつみあげた記録の色の見本に", "音はこの端末だけの設定です。"];
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const form = document.getElementById("tsumiLookForm"), head = document.getElementById("tsumiLookHead"), box = form?.closest("dialog") || document.body;
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const next = vis(form?.nextElementSibling);
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  // (another card or form with a head right under it, for how far a head is under a card where there are no words between)
  let ref = null;
  for (const x of form?.parentElement?.children || []) {
    if (x === form || !shown(x) || !x.matches("form.add, ul.card, div.card")) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = { at: x.id || x.className, gap: gap(x, n) }; break; }
  }
  const sw = (id) => !!document.getElementById(id)?.checked;
  return { head: head?.textContent || "", labels: [...(form?.querySelectorAll("label.flabel") || [])].map((x) => x.textContent),
    on: { pattern: sw("tsumiPattern"), sound: sw("tsumiSound"), scene: sw("tsumiScene"), sky: sw("tsumiSkyOn") },
    text: box.innerText, next: next ? `${next.tagName}:${next.className}` : null, gapLook: gap(form, next), ref };
});
const stairs = (p) => p.evaluate(() => ({ scene: document.getElementById("tsumiWrap")?.dataset.scene || "", time: document.getElementById("tsumiSky")?.dataset.time || "", season: document.getElementById("tsumiSky")?.dataset.season || "" }));
const flip = async (p, id) => { await p.locator("#" + id).click({ force: true }); await p.waitForTimeout(300); };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  const meals = [7, 11].map((h, i) => ({ id: "m" + i, date: DAY, slot: i ? "昼食" : "朝食", text: i ? "うどん" : "パン", createdAt: T(h) }));
  await seed(p, { meals }, "tsumi"); await p.waitForTimeout(1500);
  const st0 = await stairs(p);
  ok(st0.scene === "ground" && st0.time === "day" && st0.season === "snow", "0. 景色 and 空 behind the stairs (地面; 昼・雪)", st0);
  await p.click("#tsumiSettings"); await p.waitForTimeout(800);
  let s = await look(p);
  ok(s.head === "見え方と音" && JSON.stringify(s.labels) === '["模様","再生の音楽","高さで変わる景色","時間と季節の空"]' && JSON.stringify(s.on) === '{"pattern":false,"sound":false,"scene":true,"sky":true}', "1a. 見え方と音 and its four switches (as at first) still there (つみねこのほめことば taken out, 2026-12-13)", { head: s.head, labels: s.labels, on: s.on });
  ok(GONE.every((w) => !s.text.includes(w)), "1b. none of the four lines of words", GONE.filter((w) => s.text.includes(w)));
  ok(s.next && s.next.startsWith("H3:") && s.gapLook >= 0 && s.ref && s.gapLook === s.ref.gap, "1c. the next head as far under it as under another card", { next: s.next, gapLook: s.gapLook, ref: s.ref });
  await p.locator("#tsumiLookForm").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/tsumilooknote.png" });
  // 2. each put in and kept, still no words
  await flip(p, "tsumiPattern"); await flip(p, "tsumiSound"); await flip(p, "tsumiScene"); await flip(p, "tsumiSkyOn");
  const set = (await ls(p, "settings")).find((x) => x.id === "tsumiLook"), snd = await p.evaluate((P) => localStorage.getItem(P + "tsumiSound"), P);
  s = await look(p);
  ok(set?.pattern === true && set.scene === false && set.sky === false && snd === "1" && GONE.every((w) => !s.text.includes(w)), "2. 模様・音 on, 景色・空 off: kept, still no words", { set, snd });
  await closeSheet(p);
  // 3. 景色 and 空 off: not behind the stairs; on again, back
  const st1 = await stairs(p);
  await p.click("#tsumiSettings"); await p.waitForTimeout(800);
  await flip(p, "tsumiScene"); await flip(p, "tsumiSkyOn");
  s = await look(p);
  await closeSheet(p);
  const st2 = await stairs(p);
  ok(!st1.scene && !st1.time && st2.scene === "ground" && st2.time === "day" && st2.season === "snow" && GONE.every((w) => !s.text.includes(w)), "3. 景色・空 off: not there; on again: back (地面; 昼・雪)", { st1, st2 });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
