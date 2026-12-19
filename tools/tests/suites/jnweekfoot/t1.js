// 日記の設定：週のふりかえりのお知らせ (the user's call, 2026-12-13: 「決めた曜日の時刻に、…「今週をひとことで」を書いた週は届きません。」の
// 文言を削除して): the words under it while off went. 2026-12-19, at the user's call again (「91、92をお願い」, jnnoweeksend), the
// お知らせ itself went too: its heading, the switch, 曜日 and 時刻 and what it said while on; its record (settings
// "jnWeekRemind") kept as it was. 「日記の下の「テンプレート」を押すと、ここに書いた文が入ります。」 above it: taken out at the
// user's call too, 2026-12-19 (jnnodevicewords), none. Made-up times. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T0 = Date.parse("2026-12-01T09:00:00+09:00");
const REC = { id: "jnWeekRemind", on: true, wd: 3, at: "19:30", updatedAt: T0 };
async function device(b, on) {
  const p = await phone(b, new Date("2026-12-13T21:00:00+09:00"), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: on ? [REC] : [] }, "journal");
  await wait(p, 900);
  await p.click("#jnSettings"); await wait(p, 800);
  return p;
}
const look = (p) => p.evaluate(() => {
  const view = document.getElementById("jnSetGroup"), text = view.innerText;
  return { ids: ["jn6WeekOn", "jn6WeekWd", "jn6WeekAt", "jn6WeekFoot"].filter((id) => document.getElementById(id)),
    head: text.includes("週のふりかえりのお知らせ"), words: /今週のふりかえりを書くお知らせ|この端末に届きます|ここに書いた文が入ります/.test(text),
    tpl: !!document.getElementById("jnTpl"), side: document.documentElement.scrollWidth - innerWidth };
});
const saved = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "jnWeekRemind") || null), P);
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();

  // 1. as at first: no 週のふりかえりのお知らせ (heading, switch, 曜日, 時刻, words), the template there
  const p = await device(b, false);
  const a = await look(p);
  ok(!a.ids.length && !a.head && !a.words && a.tpl, "1. 週のふりかえりのお知らせ taken out (2026-12-19): none of it; the template there", a);
  ok(a.side <= 0, "1. nothing out sideways", a.side);
  ok((await saved(p)) === null, "1. nothing saved for it", await saved(p));
  clean(p, "1");
  await p.close();

  // 2. on from before (a 曜日 and 時刻 chosen): nothing shown for it, its record kept as it was
  const q = await device(b, true);
  const f = await look(q), s = await saved(q);
  ok(!f.ids.length && !f.head && !f.words && f.tpl, "2. on from before: none of it shown", f);
  ok(JSON.stringify(s) === JSON.stringify(REC), "2. its record kept as it was", s);
  clean(q, "2");
  await q.close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
