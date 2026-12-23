// つみかさね's 日記 card (the user's call, 2026-12-23): with no day written, 「0 日 書いた日」 alone, 「まだ書いていません」 under it
// taken out, no empty line left for it; pressed, 日記's records open as before. With a day written, 「1 日 書いた日」 and its days
// on end as before. からだ's 「まだ記録がありません」 and ルーティーン's 「まだチェックしていません」 stay. 393 and 320 wide, no sideways
// scroll; no errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-12", T = Date.parse("2026-12-12T09:00:00+09:00");
const meal = { meals: [{ id: "m1", date: DAY, type: "breakfast", text: "例のごはん", kcal: 300, createdAt: T, updatedAt: T }] };
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "tsumi"); await p.waitForTimeout(700);
  return p;
}
const card = (p, kind) => p.evaluate((kind) => {
  const c = document.querySelector(`#sumCards .sum-open[data-kind="${kind}"]`)?.closest(".sum-card");
  if (!c) return null;
  const n = (s) => s.textContent.replace(/\s+/g, " ").trim();
  return { big: n(c.querySelector(".big")), after: [...c.querySelector(".big").parentElement.children].slice(2).map((x) => [x.className, n(x)]), text: n(c), shown: c.getClientRects().length > 0, side: document.documentElement.scrollWidth - innerWidth };
}, kind);
(async () => {
  const b = await chromium.launch();
  for (const w of [393, 320]) {
    const p = await device(b, meal, w === 393 ? {} : { viewport: { width: 320, height: 700 } }), n = `${w} wide,`;
    let c = await card(p, "journal");
    ok(!!c && c.shown && /^0 ?日 書いた日$/.test(c.big), `${n} no day written: 「0 日 書いた日」`, c);
    ok(!!c && !c.after.length && !c.text.includes("まだ"), `${n} nothing under the number (no 「まだ書いていません」, no empty line)`, c);
    ok(!(await p.evaluate(() => document.getElementById("sumCards").textContent)).includes("まだ書いていません"), `${n} the words in none of the cards`);
    ok(!!c && c.side <= 0, `${n} no sideways scroll`, c && c.side);
    const we = await card(p, "weight"), ro = await card(p, "routine");
    ok(!!we && we.text.includes("まだ記録がありません") && !!ro && ro.text.includes("まだチェックしていません"), `${n} からだ's and ルーティーン's words stay`, [we, ro]);
    if (w === 393) {
      await p.click('#sumCards .sum-open[data-kind="journal"]'); await p.waitForTimeout(700);
      const r = await p.evaluate(() => ({ cards: document.getElementById("sumCards").getClientRects().length > 0, text: document.querySelector("main").innerText.replace(/\s+/g, " ").slice(0, 200) }));
      ok(!r.cards && r.text.includes("日記"), "pressed: 日記's records open", r);
    }
    ok(!p.errs.length && !p.real.length, `${n} no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  // a day written
  const p = await device(b, { ...meal, journal: [{ id: DAY, text: "例の日記", createdAt: T, updatedAt: T }] });
  const c = await card(p, "journal");
  ok(!!c && /^1 ?日 書いた日$/.test(c.big) && c.after.length === 1 && /連続 ?1 ?日/.test(c.after[0][1]), "a day written: 「1 日 書いた日」 and its days on end, as before", c);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
