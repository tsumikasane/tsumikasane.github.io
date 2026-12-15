// 記録's list of a kind with nothing recorded (the user's call, 2026-12-15, 「10-12やって」, 12): its 「まだ記録がありません。
// 「つみあげる」から記録すると、ここに並びます。」 taken out: nothing in the list. Kept: the page's mark, the kinds to switch to,
// 「…を開く」, the search field; a kind with records, listed as before; words that find nothing, 「…に合う記録はありません。」.
// Light, dark 320 wide; nothing out sideways. No errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-15", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00+09:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }); };
const JOURNAL = [1, 2, 3].map((i) => { const d = add(today, -i); return { id: d, date: d, text: "例の日記", createdAt: T(d, "22:00") }; });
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
const look = (p) => p.evaluate(() => {
  const list = document.getElementById("recList"), vis = (e) => !!e && !e.closest("[hidden]") && !!e.getClientRects().length;
  return {
    tab: document.documentElement.dataset.tab,
    n: list.children.length,
    list: list.textContent.replace(/\s+/g, " ").trim().slice(0, 200),
    words: document.body.innerText.includes("まだ記録がありません") || document.body.innerText.includes("ここに並びます"),
    mark: vis(document.querySelector("#recListTitle .page-mark")),
    kinds: document.querySelectorAll("#rec6Kinds button").length,
    page: vis(document.getElementById("recListPage")) ? document.getElementById("recListPage").textContent.trim() : "",
    search: vis(document.getElementById("recSearch")),
    wide: document.documentElement.scrollWidth > innerWidth,
  };
});
(async () => {
  const b = await chromium.launch();
  for (const [n, opts] of [["light", {}], ["dark 320 wide", { colorScheme: "dark", viewport: { width: 320, height: 700 } }]]) {
    const p = await device(b, opts);
    await seed(p, { journal: JOURNAL }, "tsumi"); await wait(p, 1400);
    // 1. 日記's list, from its card: listed as before
    await p.evaluate(() => document.querySelector('.sum-open[data-kind="journal"]').scrollIntoView({ block: "center" }));
    await p.click('.sum-open[data-kind="journal"]'); await wait(p, 800);
    let s = await look(p);
    ok(s.tab === "reclist" && s.n > 0 && s.list.includes("例の日記") && !s.words && !s.wide, `1. ${n}: 日記's list: its days listed as before`, s);
    // 2. words that find nothing: 「…に合う記録はありません。」 kept
    await p.fill("#recSearch", "ないことば"); await p.dispatchEvent("#recSearch", "input"); await wait(p, 900);
    s = await look(p);
    ok(s.list.includes("に合う記録はありません。") && s.list.includes("ないことば") && !s.words, `2. ${n}: words that find nothing: 「…に合う記録はありません。」 kept`, s);
    await p.fill("#recSearch", ""); await p.dispatchEvent("#recSearch", "input"); await wait(p, 700);
    // 3. 食事, nothing recorded: nothing in the list, no words; the rest of the page kept
    await p.click('#rec6Kinds button:has-text("食事")'); await wait(p, 800);
    s = await look(p);
    ok(s.tab === "reclist" && s.n === 0 && s.list === "" && !s.words && !s.wide, `3. ${n}: 食事 with nothing recorded: nothing in the list, no 「まだ記録がありません。…ここに並びます。」; nothing out sideways`, s);
    ok(s.mark && s.kinds > 1 && /を開く$/.test(s.page) && s.search, `3. ${n}: the page's mark, the kinds, 「…を開く」 and the search field kept`, s);
    const j = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "journal") || "[]"), P);
    ok(j.length === 3 && j.every((x) => x.text === "例の日記"), `3. ${n}: the diary kept`, j);
    ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
