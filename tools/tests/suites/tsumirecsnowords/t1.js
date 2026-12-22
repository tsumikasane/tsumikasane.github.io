// つみかさね's きょうの記録 with nothing kept lately and nothing picked (the user's call, 2026-12-09): 「つみかさねページの
// 「記録をはじめると、きょうの分が済んだかどうかがここに出ます」の文言を削除して」 (the tile's only words then, on つみかさね's
// page, the only place they were). Without them: the tile's name, and 毎日記録するものを選ぶ right under it, no room left
// where they were; light, dark, 320 wide; nothing out sideways. Kept: 毎日記録するものを選ぶ (pressed, つみかさね's settings
// at 毎日記録するもの); with records kept lately, the tile as before (the kinds, 毎日記録するものを選ぶ). The like words of
// the tiles beside it taken out too, at the user's call, 2026-12-09: their names alone there (続けている記録's 「2日続けて記録
// すると、何日続いているかがここに出ます」, tsumitilesnowords; ことしのまとめ's 「記録すると、2026年の合計がここに出ます」,
// tsumiyearnowords). The records as they were. No errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const WORDS = "記録をはじめると、きょうの分が済んだかどうかがここに出ます";
const MEALS = [{ id: "m1", date: today, slot: "朝食", text: "パンとたまご", createdAt: T(today, "08:00") }];
const JOURNAL = [{ id: "2026-12-07", date: "2026-12-07", text: "よく歩いた", createdAt: T("2026-12-07", "21:00") }];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
// the tile as it shows: the words anywhere on the page, what is under the name and how far below it, the way to pick, the
// kinds kept lately; the tiles beside it, their names alone
const look = (p) => p.evaluate((W) => {
  const tile = document.querySelector('#tsTiles [data-tile="h3recs"]');
  if (!tile) return null;
  const r = tile.getBoundingClientRect(), head = tile.querySelector(".tile-head"), btn = tile.querySelector(".h3-recs-set");
  const tx = (k) => document.querySelector(`#tsTiles [data-tile="${k}"]`)?.innerText.replace(/\s+/g, "") || "";
  return {
    tab: document.documentElement.dataset.tab,
    words: document.body.innerText.includes(W) || document.body.innerText.includes("きょうの分が済んだかどうか"),
    sub: !!tile.querySelector(".sub"), big: !!tile.querySelector(".big"),
    name: head?.innerText.trim() || null,
    btn: btn && btn.getClientRects().length ? btn.textContent : null,
    gap: head && btn ? Math.round(btn.getBoundingClientRect().top - head.getBoundingClientRect().bottom) : null,
    below: btn ? Math.round(r.bottom - btn.getBoundingClientRect().bottom) : null,
    kinds: [...tile.querySelectorAll(".h3-rec")].map((x) => x.dataset.k + (x.classList.contains("done") ? "+" : "")).sort().join(),
    streak: tx("h3streak") === "続けている記録", // (its words, 「2日続けて記録すると、何日続いているかがここに出ます」, taken out, 2026-12-09: its name alone)
    // (ことしのまとめ's words, 「記録すると、2026年の合計がここに出ます」, taken out, 2026-12-09: its name alone; まとめ's ことし since
    // 2026-12-10, 今週・今月・ことしのまとめ in one, tsumisum: the words nowhere)
    year: !!tx("tssum") && !document.body.innerText.includes("合計がここに出ます"),
    wide: document.documentElement.scrollWidth > innerWidth,
  };
}, WORDS);
const empty = (s) => !!s && s.tab === "tsumi" && !s.words && !s.sub && !s.big && s.name === "きょうの記録" && s.btn === "毎日記録するものを選ぶ"
  && s.gap >= 0 && s.gap <= 12 && s.below >= 0 && s.below <= 40 && !s.kinds && s.streak && s.year && !s.wide;
(async () => {
  const b = await chromium.launch();
  // ---- 1. light, nothing kept lately and nothing picked
  let p = await device(b);
  await seed(p, {}, "tsumi"); await wait(p, 1200);
  let s = await look(p);
  ok(empty(s), "1. light, nothing kept nor picked: no words nor their line; 毎日記録するものを選ぶ right under the name; 続けている記録 and ことしのまとめ their names alone (their like words taken out too)", s);
  // 2. 毎日記録するものを選ぶ pressed: つみかさね's settings at 毎日記録するもの (as near the top as the sheet goes: at its end, the
  // whole list in view, since 目標's row was taken out, 2026-12-22)
  await p.click('#tsTiles [data-tile="h3recs"] .h3-recs-set'); await wait(p, 900);
  const there = await p.evaluate(() => { const h = document.getElementById("recRemindKindsHead"), r = h?.getBoundingClientRect(), s = document.getElementById("daySheet"), l = document.getElementById("recRemindKinds")?.getBoundingClientRect(); return !!h && r.top > 0 && (r.top < 320 || (s.scrollTop + s.clientHeight >= s.scrollHeight - 1 && l.bottom <= innerHeight)); });
  ok(there, "2. 毎日記録するものを選ぶ pressed: つみかさね's settings, at 毎日記録するもの");
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 3. records kept lately, none picked: the tile as before, the words not there
  p = await device(b);
  await seed(p, { meals: MEALS, journal: JOURNAL }, "tsumi"); await wait(p, 1200);
  s = await look(p);
  ok(!!s && s.tab === "tsumi" && s.kinds === "journal,meal+" && s.big && s.btn === "毎日記録するものを選ぶ" && !s.words && !s.wide, "3. records kept lately: the kinds as before (日記, 食事 done) and 毎日記録するものを選ぶ; no words", s);
  const meals = await ls(p, "meals"), journal = await ls(p, "journal");
  ok(meals.length === 1 && meals[0].text === "パンとたまご" && journal.length === 1 && journal[0].text === "よく歩いた", "3. the records as they were", { meals, journal });
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 4. dark and 5. 320 wide, nothing kept nor picked
  for (const [n, opts] of [["4. dark", { colorScheme: "dark" }], ["5. 320 wide", { viewport: { width: 320, height: 700 } }]]) {
    p = await device(b, opts);
    await seed(p, {}, "tsumi"); await wait(p, 1200);
    s = await look(p);
    ok(empty(s), `${n}, nothing kept nor picked: no words nor their line, 毎日記録するものを選ぶ right under the name; nothing out sideways`, s);
    ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
