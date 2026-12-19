// 日記の設定：写真ごと書き出す (the user's call, 2026-12-13: 「日記と写真・絵を、1つのページ（HTML のファイル）にまとめます。…残して
// おきたいときに使ってください。」の文言を削除して): the words under it are gone, with nothing left in their place. Later the same day
// 写真ごと書き出す itself, its heading and the three buttons (この月・この年・ぜんぶ), went too at the user's call (jnnophotobook).
// Kept: the 日記 (the template's words: taken out at the user's call, 2026-12-19, jnnodevicewords; 週のふりかえりのお知らせ, kept
// here before, the same day, jnnoweeksend). Made-up days and words. No errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const at = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const jn = (date, text) => ({ id: date, date, text, createdAt: at(date, "21:00"), updatedAt: at(date, "21:00") });
const JOURNAL = [jn("2026-11-20", "11月の例の日記。"), jn("2026-12-05", "例の日記A。ストレッチをした。"), jn("2026-12-10", "例の日記B。読書をした。")];

(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-12-13T21:00:00+09:00"), { deviceScaleFactor: 1, acceptDownloads: true });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { journal: JOURNAL }, "journal"); await wait(p, 900);
  await p.click("#jnSettings"); await wait(p, 800);

  // 1. the words gone, nothing in their place; 写真ごと書き出す itself gone too (later the same day, jnnophotobook)
  const a = await p.evaluate(() => {
    const view = document.getElementById("jnSetGroup");
    view.lastElementChild?.scrollIntoView({ block: "end" });
    const vis = (e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0, last = [...view.children].filter(vis).pop();
    return { foot: !!document.getElementById("jn3OutFoot"), gone: document.body.innerText.includes("1つのページ（HTML のファイル）") || document.body.innerText.includes("残しておきたいときに使ってください"),
      card: !!document.querySelector(".jn3-out, [data-jn3-out]") || document.body.innerText.includes("写真ごと書き出す"),
      lastIsTpl: !!last && !!last.querySelector?.("#jnTpl"), side: document.documentElement.scrollWidth - innerWidth };
  });
  ok(!a.foot && !a.gone && a.lastIsTpl, "1. the words under 写真ごと書き出す gone, nothing in their place (テンプレート last)", a);
  ok(!a.card, "1. 写真ごと書き出す and この月・この年・ぜんぶ gone too (later the same day)", a);
  ok(a.side <= 0, "1. nothing out sideways", a.side);

  // 2. 週のふりかえりのお知らせ and the template's words: taken out at the user's call (2026-12-19)
  const k = await p.evaluate(() => ({ on: !!document.getElementById("jn6WeekOn"), tpl: [...document.querySelectorAll("p.group-foot")].some((x) => x.textContent.includes("ここに書いた文が入ります")) }));
  ok(!k.on && !k.tpl, "2. 週のふりかえりのお知らせ (jnnoweeksend) and the template's words (jnnodevicewords): taken out, 2026-12-19", k);

  // 3. the 日記 kept as it was
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem("tsumikasane:journal") || "[]").map((e) => e.text).sort());
  ok(JSON.stringify(kept) === JSON.stringify(JOURNAL.map((e) => e.text).sort()), "3. the 日記 kept as it was", kept);

  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
