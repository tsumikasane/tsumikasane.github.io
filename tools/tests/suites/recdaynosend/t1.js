// 記録の日のページ (the user's call, 2026-12-15, 「16、17、18を消して」, 17): 「この日の記録を文字で送る」 and 「この日の記録を
// 画像で送る」, taken out with what they did. The day opened from つみかさね's block (その日をまとめて見る): neither there, nor
// their words; the day's records shown as before, and kept: 「つみかさねの階段でこの日を見る」, the ‹ › between days
// (「この日の記録を日記に書き足す」: taken out at the user's call, 2026-12-21: none). 日記 and 食事 (made up). Light, dark, 320 wide; nothing out sideways. No errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-15", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00+09:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }); };
const JOURNAL = [...Array(3)].map((_, i) => { const d = add(today, i - 2); return { id: d, date: d, text: "例の日記", createdAt: T(d, "22:00") }; });
const MEALS = [{ id: "m0", date: today, slot: "夕食", text: "カレー", createdAt: T(today, "19:00") }, { id: "m1", date: add(today, -1), slot: "昼食", text: "うどん", createdAt: T(add(today, -1), "12:30") }];
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, opts = {}) {
  const p = await phone(b, at("23:00", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
const look = (p) => p.evaluate(() => {
  const sec = document.getElementById("sec-recday"), vis = (e) => !!e && e.getClientRects().length > 0;
  return {
    shown: !sec.hidden, title: document.getElementById("recDayTitle")?.textContent.trim() || "",
    text: sec.innerText.replace(/\s+/g, " "),
    gone: ["rec2DayShare", "rec9DayPic"].every((id) => !document.getElementById(id)),
    links: [...sec.querySelectorAll("p.rec2-share")].filter(vis).map((x) => x.textContent.trim()),
    wide: document.documentElement.scrollWidth > innerWidth,
  };
});
async function run(b, name, opts) {
  const p = await device(b, opts);
  await seed(p, { journal: JOURNAL, meals: MEALS }, "tsumi"); await wait(p, 1500);
  await p.locator(".tsumi-acts button", { hasText: "その日をまとめて見る" }).click(); await wait(p, 1200);
  let s = await look(p);
  ok(s.shown && s.title.startsWith("12月15日") && s.text.includes("例の日記") && s.text.includes("カレー"), `${name}: the day's records shown as before`, s);
  ok(s.gone && !s.text.includes("文字で送る") && !s.text.includes("画像で送る"), `${name}: no 「この日の記録を文字で送る」「この日の記録を画像で送る」`, s.links);
  ok(!s.links.some((x) => x.includes("日記に書き足す")) && s.links.some((x) => x.startsWith("つみかさねの階段でこの日を見る")), `${name}: つみかさねの階段でこの日を見る kept (日記に書き足す: taken out, 2026-12-21)`, s.links);
  await p.click("#recDayPrev"); await wait(p, 700);
  s = await look(p);
  ok(s.title.startsWith("12月14日") && s.text.includes("うどん") && s.gone && !s.text.includes("で送る"), `${name}: the day before (‹): the same, no 送る`, { title: s.title, links: s.links });
  ok(!s.wide, `${name}: nothing out sideways`);
  ok(!p.errs.length && !p.real.length, `${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await run(b, "light", {});
  await run(b, "dark", { colorScheme: "dark" });
  await run(b, "320 wide", { viewport: { width: 320, height: 700 } });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
