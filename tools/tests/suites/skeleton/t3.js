// 骨組みの画面 (#845), t3: inside a page, what is still on its way stands there as bones where 「調べています…」 stood, so that
// nothing moves as it comes: 天気's tile and page, 登録した場所のきょう, ほかの場所の1週間 (t4: the photos).
// The words are still read aloud; what can't be had is said as before, and 「もう一度」 there can be pressed (it couldn't be:
// the tile's own head lay over it, and 天気's page opened instead)
const { launch, phone, seed, reporter } = require("./lib");
const D = require("../weather7/data");
const r = reporter(), ok = r.ok;
const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
const near = (a, b, d = 1.5) => Math.abs(a - b) <= d;
const TILE = '.tile[data-tile="weather"]';
// (as long as it takes: a busy machine takes longer)
const until = (p, f, x) => p.waitForFunction(f, x, { timeout: 12000 }).catch(() => {});
const opened = async (p) => { await p.click(TILE); await until(p, () => document.getElementById("daySheet").open && document.querySelectorAll("#calPanelBody > *").length > 5); await p.waitForTimeout(500); };
const start = async (p, all) => { await seed(p, all, "tsumi"); await until(p, (s) => !!document.querySelector(s), TILE); await p.waitForTimeout(500); };
// a phone whose weather comes when the test lets it: p.let(which), which one of forecast, places, osaka (with 500 if fail)
async function sky(b, o = {}) {
  const p = await phone(b, new Date("2026-11-16T10:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = []; p.held = { forecast: [], places: [], osaka: [] }; p.open = {}; p.asked = 0;
  const c = p.context();
  await c.addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await c.route("https://push.example.test/**", (q) => q.fulfill({ status: 404, body: "{}" }));
  await c.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (q) => { p.real.push(q.request().url()); return q.abort(); });
  await c.route("https://api.open-meteo.com/**", (q) => {
    const u = q.request().url();
    if (u.includes("past_days=31")) return q.fulfill(json(D.month()));
    if (u.includes("models=")) return q.fulfill(json({ daily: { time: [] } }));
    const kind = /latitude=[^&]*(,|%2C)/.test(u) ? "places" : u.includes("34.69") ? "osaka" : "forecast";
    if (kind === "forecast") p.asked++;
    const go = () => (p.open[kind] === "fail" ? q.fulfill({ status: 500, body: "" }) : q.fulfill(json(kind === "places" ? D.places(u) : kind === "osaka" ? D.osaka() : D.forecast()))).catch(() => {});
    if (p.open[kind]) go(); else p.held[kind].push(go);
  });
  await c.route("https://archive-api.open-meteo.com/**", (q) => q.fulfill(json(D.archive(q.request().url()))));
  await c.route("https://air-quality-api.open-meteo.com/**", (q) => q.fulfill(json({ hourly: { time: [] } })));
  await c.route("https://mreversegeocoder.gsi.go.jp/**", (q) => q.fulfill(json({ results: { muniCd: "13101" } })));
  // (looked at once nothing waits any more, or, with more to come, a little after)
  p.let = async (kind, how = "ok", more = false) => { p.open[kind] = how; p.held[kind].splice(0).forEach((f) => f()); if (!more) await until(p, (s) => !document.querySelector(s + ".sk-box, #calPanelBody .sk-box"), TILE); await p.waitForTimeout(300); };
  p.shut = (kind) => { delete p.open[kind]; };
  return p;
}
const tile = (p) => p.evaluate((s) => {
  const t = document.querySelector(s); t.scrollIntoView({ block: "center" });
  const h = (q) => { const e = t.querySelector(q); return e ? Math.round(e.getBoundingClientRect().height * 10) / 10 : null; };
  return { h: Math.round(t.getBoundingClientRect().height * 10) / 10, bones: t.matches(".sk-box"), n: t.querySelectorAll(".sk").length, said: [...t.querySelectorAll(".sr-only")].map((e) => e.textContent).join(), row: h(".wx-row"), week: h(".wx-week"), li: t.querySelectorAll(".wx-week li").length, text: t.innerText.replace(/\s+/g, " ").trim(), wide: Math.max(-1, ...[...t.querySelectorAll(".sk")].map((e) => e.getBoundingClientRect().right - (t.getBoundingClientRect().right - 12))) };
}, TILE);
const sheet = (p) => p.evaluate(() => { const s = document.getElementById("daySheet"); return s.open ? [...document.querySelectorAll("#calPanelBody > *")].map((e) => ({ t: e.tagName, c: e.className, bones: e.matches(".sk-box"), hid: e.getAttribute("aria-hidden"), h: Math.round(e.getBoundingClientRect().height * 10) / 10, y: Math.round(e.getBoundingClientRect().top + s.scrollTop), text: (e.textContent || "").trim().slice(0, 60), wide: Math.max(-1, ...[...e.querySelectorAll(".sk")].map((x) => x.getBoundingClientRect().right - (e.getBoundingClientRect().right - 12))) })) : null; });
const shut = async (p) => { await p.evaluate(() => document.getElementById("daySheet").close()); await p.waitForTimeout(400); };
const part = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name + ": " + String(e.stack || e).slice(0, 300)); } };
(async () => {
  const b = await launch();
  await Promise.all([
    // ---- 天気's tile and page, waited for and here ----
    ...[["393", {}], ["320, dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" }]].map(([n, o]) => part("天気 " + n, async () => {
      const p = await sky(b, o); p.open.places = p.open.osaka = "ok";
      await start(p, D.all({}));
      const a = await tile(p);
      ok(a.bones && a.n > 20 && a.li === 7, `${n}: the tile stands in bones while the forecast is on its way`, a);
      ok(/天気を調べています/.test(a.said) && !/調べて/.test(a.text.replace(a.said, "")), `${n}: 「天気を調べています…」 is read aloud, not shown`, [a.said, a.text]);
      ok(a.wide <= 0, `${n}: nothing runs out of the tile`, a.wide);
      await opened(p);
      const s = (await sheet(p)) || [];
      ok(s.length > 5 && s.filter((x) => x.bones).length === 4 && s.filter((x) => x.bones).every((x) => x.hid === "true" && !x.text), `${n}: a press opens 天気's page, in bones too: its day, its hours, 雨, 1週間`, s.map((x) => [x.c, x.bones]));
      ok(s.some((x) => /天気を調べています/.test(x.text)), `${n}: the words read aloud there too`, s.map((x) => x.text));
      ok(s.every((x) => x.wide <= 0 || /wx-hours/.test(x.c)), `${n}: nothing runs out of the page`, s.filter((x) => x.wide > 0));
      const from = (l, w) => l.find((x) => x.t === "H3" && x.text === w), after = (l, w) => l[l.indexOf(from(l, w)) + 1];
      await p.let("forecast");
      const e = (await sheet(p)) || [];
      ok(e.length > 5 && !e.some((x) => x.bones), `${n}: here: no bones left on the page`, e.filter((x) => x.bones));
      ok(from(s, "1週間") && from(e, "1週間") && (n !== "393" || near(after(s, "1週間").h, after(e, "1週間").h, 2)), `${n}: the week under its heading${n === "393" ? ", as high as its bones" : " (its rows run onto a second line at this width)"}`, [after(s, "1週間"), after(e, "1週間")]);
      const hrs = (l) => l.find((x) => /wx-hours/.test(x.c));
      ok(hrs(s) && hrs(e) && near(hrs(s).h, hrs(e).h), `${n}: the hours as high as theirs`, [hrs(s), hrs(e)]);
      await shut(p);
      const c = await tile(p);
      ok(!c.bones && c.n === 0 && /10°|12°|14°|\d+°/.test(c.text), `${n}: the tile's weather is here`, c);
      ok(near(c.h, a.h) && near(c.row, a.row) && near(c.week, a.week), `${n}: and the tile hasn't moved (${a.h} → ${c.h})`, [a, c]);
      ok(p.errs.length === 0 && p.real.length === 0, `${n}: no error`, [p.errs, p.real]);
      await p.context().close();
    })),
    // ---- 登録した場所のきょう and ほかの場所の1週間, the forecast itself here ----
    ...[["ok"], ["fail"]].map(([how]) => part("places " + how, async () => {
      const p = await sky(b); p.open.forecast = "ok";
      await start(p, D.all({}));
      await until(p, (s) => !document.querySelector(s + ".sk-box"), TILE); await opened(p);
      const row = (l, w) => { const i = l.findIndex((x) => x.text === w); return i < 0 ? [] : [l[i + 1], l[i + 2], l[i + 3]].filter(Boolean); };
      const s = (await sheet(p)) || [], P1 = row(s, "登録した場所のきょう"), O1 = s.filter((x) => /wx5-long/.test(x.c) && x.bones);
      ok(P1[0] && P1[0].bones && /wx3-places/.test(P1[0].c) && P1[0].hid === "true", "登録した場所のきょう: bones while they are asked for", P1);
      ok(P1[1] && /天気を調べています/.test(P1[1].text) && O1.length === 1, "ほかの場所の1週間: bones too; the words read aloud", [P1, O1]);
      await p.let("places", how, true); await p.let("osaka", how);
      const e = (await sheet(p)) || [], P2 = row(e, "登録した場所のきょう");
      ok(!e.some((x) => x.bones), how === "ok" ? "both here: no bones left" : "neither to be had: no bones left with their light", e.filter((x) => x.bones));
      if (how === "ok") {
        const i = s.indexOf(O1[0]);
        ok(P2[0] && near(P2[0].h, P1[0].h), "the places' rows as high as their bones", [P1[0], P2[0]]);
        ok(i > 0 && e.some((x) => /wx5-long/.test(x.c) && x.y === O1[0].y && near(x.h, O1[0].h, 2)), "the other place's week as high as its bones, where they were", [O1[0], e.filter((x) => /wx5-long/.test(x.c))]);
      } else ok(P2[0] && /天気を調べています/.test(P2[0].text) && P2[0].h > 30, "said in words, as before", P2[0]);
      ok(p.errs.length === 0 && p.real.length === 0, "no error", [p.errs, p.real]);
      await p.context().close();
    })),
    // ---- what can't be had: said, and もう一度 really pressed; no place yet; the place looked for ----
    ...[["393", {}], ["320", { viewport: { width: 320, height: 700 } }]].map(([n, o]) => part("もう一度 " + n, async () => {
      const p = await sky(b, o); p.open.forecast = "fail"; p.open.places = p.open.osaka = "ok";
      await start(p, D.all({})); await until(p, (s) => !!document.querySelector(s + " .wx-ask"), TILE);
      const a = await tile(p);
      ok(!a.bones && /天気を取得できませんでした/.test(a.text) && /もう一度/.test(a.text), `${n}: can't be had: said as before, with もう一度; no bones`, a);
      p.shut("forecast"); const was = p.asked;
      const at = await p.evaluate((s) => { const e = document.querySelector(s + " .wx-ask"), q = e.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2]; }, TILE);
      await p.touchscreen.tap(...at); await p.waitForTimeout(300); await until(p, (s) => !!document.querySelector(s + ".sk-box"), TILE); await p.waitForTimeout(300);
      const c = await tile(p);
      ok(p.asked === was + 1 && c.bones, `${n}: もう一度 pressed with a finger: asked again, in bones meanwhile`, [was, p.asked, c]);
      ok(!(await p.evaluate(() => document.getElementById("daySheet").open)), `${n}: (and 天気's page isn't opened instead)`);
      await p.let("forecast");
      const d = await tile(p);
      ok(!d.bones && /\d+°/.test(d.text) && near(d.h, c.h), `${n}: here at last, where its bones were`, [c.h, d.h, d.text]);
      ok(p.errs.length === 0, `${n}: no error`, p.errs);
      await p.context().close();
    })),
    part("現在地", async () => {
      const p = await sky(b); const all = D.all({}); delete all.wxPlace; delete all.wxPlaces;
      await start(p, all);
      await p.evaluate(() => { navigator.geolocation.getCurrentPosition = (good, bad) => { window.__bad = bad; }; });
      const a = await tile(p);
      ok(!a.bones && /天気を出す/.test(a.text), "no place yet: the tile asks for one, as before", a);
      await p.click(TILE + " .tile-head"); await p.waitForTimeout(700);
      ok(!((await sheet(p)) || [{ bones: true }]).some((x) => x.bones), "nor bones on the page with no place to ask for");
      await p.evaluate(() => [...document.querySelectorAll("#daySheet button")].find((x) => x.offsetParent && /現在地/.test(x.textContent)).click()); await p.waitForTimeout(300);
      const s = (await sheet(p)) || [];
      ok(s.some((x) => /現在地を調べています/.test(x.text)) && s.filter((x) => x.bones).length === 4, "現在地 looked for: said, over the page's bones", s.map((x) => [x.c, x.text]));
      await p.evaluate(() => window.__bad && window.__bad({ code: 1 })); await p.waitForTimeout(400);
      ok(!((await sheet(p)) || [{ bones: true }]).some((x) => x.bones), "not allowed: no bones left", await sheet(p));
      ok(p.errs.length === 0, "no error", p.errs);
      await p.context().close();
    }),
  ]);
  await b.close();
  console.log(r.fails ? `FAIL ${r.fails}` : "ALL OK");
  process.exit(r.fails ? 1 : 0);
})().catch((e) => { console.log("FAIL (stopped) " + e.stack); process.exit(1); });
