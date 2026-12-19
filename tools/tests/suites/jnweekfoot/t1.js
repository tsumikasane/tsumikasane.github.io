// 日記の設定：週のふりかえりのお知らせ (the user's call, 2026-12-13: 「決めた曜日の時刻に、…「今週をひとことで」を書いた週は届きません。」の
// 文言を削除して): the words under it while off are gone, and nothing is left in their place. Kept: the お知らせ switch, 曜日 and
// 時刻 (shut while off), what it says while on, the お知らせ itself (its setting saved). 「日記の下の「テンプレート」を押すと、
// ここに書いた文が入ります。」 above it: taken out at the user's call too, 2026-12-19 (jnnodevicewords), none. Made-up times. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { phone, seed, P } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const T0 = Date.parse("2026-12-01T09:00:00+09:00");
const GONE = "今週のふりかえりを書くお知らせ";
async function device(b, on) {
  const p = await phone(b, new Date("2026-12-13T21:00:00+09:00"), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: on ? [{ id: "jnWeekRemind", on: true, wd: 3, at: "19:30", updatedAt: T0 }] : [] }, "journal");
  await wait(p, 900);
  await p.click("#jnSettings"); await wait(p, 800);
  return p;
}
const look = (p) => p.evaluate(() => {
  const foot = document.getElementById("jn6WeekFoot"), on = document.getElementById("jn6WeekOn");
  foot?.scrollIntoView({ block: "center" });
  const tpl = [...document.querySelectorAll("p.group-foot")].find((x) => x.textContent.includes("「テンプレート」を押すと"));
  const vis = (e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0;
  return { foot: foot ? foot.textContent : null, footShown: vis(foot), footH: foot ? Math.round(foot.getBoundingClientRect().height) : -1,
    on: on ? on.checked : null, onShown: vis(on), wd: document.getElementById("jn6WeekWd")?.disabled, at: document.getElementById("jn6WeekAt")?.disabled,
    wdShown: vis(document.getElementById("jn6WeekWd")), atShown: vis(document.getElementById("jn6WeekAt")),
    tpl: tpl ? tpl.textContent : null, tplShown: vis(tpl), gone: document.body.innerText.includes("今週のふりかえりを書くお知らせ"),
    side: document.documentElement.scrollWidth - innerWidth };
});
const saved = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "jnWeekRemind") || null), P);
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();

  // 1. off (as at first): no words under it, nothing in their place; the switch, 曜日 and 時刻 there (shut); the template's words gone (2026-12-19)
  const p = await device(b, false);
  const a = await look(p);
  ok(a.foot === "" && !a.footShown && a.footH === 0 && !a.gone, "1. off: the words under 週のふりかえりのお知らせ gone, nothing in their place", a);
  ok(a.on === false && a.onShown && a.wdShown && a.atShown && a.wd === true && a.at === true, "1. the お知らせ switch, 曜日 and 時刻 kept (shut while off)", a);
  ok(!a.tplShown && a.tpl === null, "1. 「日記の下の「テンプレート」を押すと、ここに書いた文が入ります。」: taken out (2026-12-19), none", a.tpl);
  ok(a.side <= 0, "1. nothing out sideways", a.side);

  // 2. turned on: saved, 曜日 and 時刻 open, something said under it (not the words taken out)
  await p.click("#jn6WeekOn"); await wait(p, 900);
  const c = await look(p), s = await saved(p);
  ok(!!s && s.on === true, "2. turned on: saved", s);
  ok(c.on === true && c.wd === false && c.at === false, "2. 曜日 and 時刻 open", c);
  ok(c.footShown && c.foot.length > 0 && !c.foot.includes(GONE) && !c.gone, "2. something said under it while on, not the words taken out", c.foot);

  // 3. turned off again: saved, the words gone again
  await p.click("#jn6WeekOn"); await wait(p, 700);
  const e = await look(p), s2 = await saved(p);
  ok(!!s2 && s2.on === false && e.foot === "" && !e.footShown && !e.gone, "3. off again: saved, nothing under it", { e, s2 });
  clean(p, "1–3");
  await p.close();

  // 4. on from before (a 曜日 and 時刻 chosen): as it was, 「毎週水曜日の 19:30 に、…」 or what the phone's 通知 says
  const q = await device(b, true);
  const f = await look(q), s3 = await saved(q);
  ok(f.on === true && f.wd === false && f.at === false && f.footShown && f.foot.length > 0 && !f.gone, "4. on from before: the お知らせ on, something said under it", f);
  ok(!!s3 && s3.on === true && s3.wd === 3 && s3.at === "19:30", "4. the 曜日 and 時刻 chosen kept", s3);
  ok(await q.evaluate(() => document.getElementById("jn6WeekWd").value === "3" && document.getElementById("jn6WeekAt").value === "19:30"), "4. 水曜日 and 19:30 shown");
  clean(q, "4");
  await q.close();

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
