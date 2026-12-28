// 日記の設定：写真ごと書き出す (the user's call, 2026-12-13: 「「写真ごと書き出す この月（12月） この年（2026年） ぜんぶ」機能を
// 削除して」): its heading and the three buttons are gone, with nothing in their place, and nothing writes a page out. Kept: the
// 日記 and what it holds and the template (the words under it: taken out at the user's call, 2026-12-19, jnnodevicewords;
// 週のふりかえりのお知らせ under it and この日を送る on the 日記's page, kept here before: taken out at the user's call too,
// 2026-12-19, jnnoweeksend; つみかさね's 日記を1冊に, 2026-12-16). Made-up days and words. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const at = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const jn = (date, text) => ({ id: date, date, text, createdAt: at(date, "21:00"), updatedAt: at(date, "21:00") });
const JOURNAL = [jn("2026-11-20", "例の日記A。"), jn("2026-12-10", "例の日記B。読書をした。"), jn("2026-12-13", "例の日記C。ストレッチをした。")];
const guard = async (p) => {
  p.real = []; p.downloads = 0;
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  p.on("download", () => { p.downloads++; });
};
const look = (p) => p.evaluate(() => {
  const view = document.getElementById("jnSetGroup"), vis = (e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0;
  const shown = [...view.children].filter(vis), last = shown[shown.length - 1], text = view.innerText;
  return { open: vis(view), heads: [...view.querySelectorAll("h3.group-head")].filter(vis).map((h) => h.textContent),
    gone: !document.querySelector("[data-jn3-out], .jn3-out, #jn3OutMonth, #jn3OutYear") && !document.body.innerText.includes("写真ごと書き出す"),
    btns: [...view.querySelectorAll("button")].filter(vis).map((b) => b.textContent).filter((t) => /この月|この年|ぜんぶ/.test(t)),
    lastIsTpl: !!last && !!last.querySelector?.("#jnTpl"), lastTag: last ? last.outerHTML.slice(0, 80) : null,
    words: /この月（|この年（|1つのページ/.test(text),
    week: ["jn6WeekOn", "jn6WeekWd", "jn6WeekAt", "jn6WeekFoot"].some((id) => document.getElementById(id)), tpl: vis(document.getElementById("jnTpl")),
    tplFoot: [...view.querySelectorAll("p.group-foot")].some((x) => x.textContent.includes("ここに書いた文が入ります")),
    side: document.documentElement.scrollWidth - innerWidth };
});

(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-12-13T21:00:00+09:00"), { deviceScaleFactor: 1, acceptDownloads: true });
  await guard(p);
  await seed(p, { journal: JOURNAL }, "journal"); await wait(p, 900);

  // 1. the 日記's page as it was: today's 日記 (この日を送る beside it: taken out at the user's call, 2026-12-19, jnnoweeksend)
  const d = await p.evaluate(() => ({ text: document.getElementById("journalText")?.value, send: !!document.getElementById("jn3Send") }));
  ok(d.text === "例の日記C。ストレッチをした。" && !d.send, "1. the 日記's page as it was: today's 日記 (この日を送る: taken out, 2026-12-19)", d);

  // 2. under the gear: 写真ごと書き出す and この月・この年・ぜんぶ gone, nothing in their place
  await p.click("#jnSettings"); await wait(p, 800);
  await p.evaluate(() => { const v = document.getElementById("jnSetGroup"); v.lastElementChild?.scrollIntoView({ block: "end" }); });
  const a = await look(p);
  ok(a.open && a.gone && !a.btns.length && !a.words, "2. 写真ごと書き出す and この月・この年・ぜんぶ gone", a);
  ok(!a.heads.includes("写真ごと書き出す") && JSON.stringify(a.heads) === '["始める日","テンプレート"]', "2. its heading gone; テンプレート alone under 始める日 (週のふりかえりのお知らせ: taken out, 2026-12-19)", a.heads);
  ok(a.lastIsTpl, "2. nothing in its place: テンプレート is the last thing", a.lastTag);

  // 3. kept: the template (the words under it and 週のふりかえりのお知らせ: taken out, 2026-12-19)
  ok(!a.week && a.tpl && !a.tplFoot, "3. kept: the template (the words under it and 週のふりかえりのお知らせ taken out, 2026-12-19)", a);
  ok(a.side <= 0, "3. nothing out sideways", a.side);

  // 4. nothing written out; the 日記 kept as it was
  await p.click("#sheetDone"); await wait(p, 600);
  const kept = await p.evaluate(() => JSON.parse(localStorage.getItem("tsumikasane:journal") || "[]").map((e) => [e.date, e.text]).sort());
  ok(JSON.stringify(kept) === JSON.stringify(JOURNAL.map((e) => [e.date, e.text]).sort()), "4. the 日記 kept as it was", kept);
  ok(p.downloads === 0, "4. nothing written out", p.downloads);

  // 5. (つみかさね's 日記を1冊に, kept here before: taken out at the user's call too, 2026-12-16, tools/tests/suites/tsuminoplaybook)
  ok(await p.evaluate(() => !document.getElementById("journalBook") && !document.getElementById("rec7Book")), "5. (taken out, 2026-12-16) no つみかさね's 日記を1冊に either");
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. at 320px in dark: the gear's 日記 the same, inside the page
  const q = await phone(b, new Date("2026-12-13T21:00:00+09:00"), { deviceScaleFactor: 1, viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await guard(q);
  await seed(q, { journal: JOURNAL }, "journal"); await wait(q, 900);
  await q.click("#jnSettings"); await wait(q, 800);
  await q.evaluate(() => { const v = document.getElementById("jnSetGroup"); v.lastElementChild?.scrollIntoView({ block: "end" }); });
  const c = await look(q);
  ok(c.open && c.gone && !c.btns.length && c.lastIsTpl && !c.week && c.side <= 0, "6. 320px dark: gone, テンプレート last, nothing out sideways", c);
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
