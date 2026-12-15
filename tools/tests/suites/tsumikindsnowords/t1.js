// つみかさね's gear, the kinds list 「つみあげた記録」 (the user's call, 2026-12-15: 設定の種類の一覧の「まだ記録がありません。」も
// 消して; the same day: 見出しも記録がないときは消して): with no record, its 「まだ記録がありません。」 gone and its heading
// 「つみあげた記録」 not shown, the list taking no room (what comes before and after them as one card after another). With
// records, the heading and a kind's row (its colour, name, ○ こ, しぼる) as before, pressed opening its records. Light, dark
// and 320 wide; nothing out sideways. No errors, the
// real notification server never asked. (The records here are made up)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-15", T = (h) => Date.parse(`${DAY}T${String(h).padStart(2, "0")}:00:00+09:00`);
const ONE = { journal: [{ id: DAY, date: DAY, text: "例の日記", createdAt: T(9) }] };
const errs = [], real = [];
async function device(b, data, o = {}) {
  const p = await phone(b, at("12:00", DAY), { deviceScaleFactor: 1, ...o });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (x) => x.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { real.push(x.request().url()); return x.abort(); });
  await seed(p, data, "tsumi"); await wait(p, 1500);
  await p.click("#tsumiSettings"); await wait(p, 900);
  return p;
}
const look = (p) => p.evaluate(() => {
  const list = document.getElementById("tsumiKinds"), head = document.getElementById("tsumiKindsHead");
  // the first thing shown after the list (ふりかえり shows only with records)
  let next = list?.nextElementSibling;
  while (next && !(next.offsetParent !== null && next.getBoundingClientRect().height > 0)) next = next.nextElementSibling;
  const sheet = list?.closest("dialog, .sheet, section") || document.body;
  // the last thing shown before the heading
  let prev = head?.previousElementSibling;
  while (prev && !(prev.offsetParent !== null && prev.getBoundingClientRect().height > 0)) prev = prev.previousElementSibling;
  const lr = list?.getBoundingClientRect(), nr = next?.getBoundingClientRect(), pr = prev?.getBoundingClientRect();
  return {
    listShown: !!list && !list.hidden && getComputedStyle(list).display !== "none",
    kids: list ? list.children.length : -1,
    text: list ? list.innerText.trim() : null,
    words: (sheet.innerText || "").includes("まだ記録がありません"),
    head: head && head.offsetParent !== null ? head.textContent.trim() : null,
    next: next ? next.textContent.trim().slice(0, 20) : null,
    prev: prev ? prev.className : null,
    // from what comes before the heading to what comes after the list: as one after the other (the page's gap and their
    // own margins), the heading and the list adding nothing
    between: pr && nr ? Math.round(nr.top - pr.bottom) : null,
    after: next && prev ? Math.round((parseFloat(getComputedStyle(list.parentElement).rowGap) || 0) + (parseFloat(getComputedStyle(next).marginTop) || 0) + (parseFloat(getComputedStyle(prev).marginBottom) || 0)) : null,
    listH: lr ? Math.round(lr.height) : null,
    rows: list ? [...list.querySelectorAll(".tsumi-kind-row")].map((li) => ({ name: li.querySelector(".row-btn span")?.textContent, count: li.querySelector(".row-count")?.textContent, only: li.querySelector(".tsumi-only")?.textContent, sw: !!li.querySelector(".tsumi-sw .sw") })) : [],
    wide: document.documentElement.scrollWidth > window.innerWidth + 1,
  };
});
const done = async (p) => { errs.push(...p.errs); await p.context().close(); };
(async () => {
  const b = await chromium.launch();
  // 1-3. no record: no words, the list empty and taking no room; the heading and ふりかえり kept
  for (const [n, o] of [["light", {}], ["dark", { colorScheme: "dark" }], ["320", { viewport: { width: 320, height: 700 } }]]) {
    const p = await device(b, {}, o);
    const s = await look(p);
    ok(s.kids === 0 && s.text === "" && !s.words && s.head === null && !s.listShown, `1. ${n}: no record: no 「まだ記録がありません。」, no heading 「つみあげた記録」, no list`, s);
    ok(s.listH === 0 && s.prev && s.next && s.between === s.after, `2. ${n}: no room left for them (what comes before and after as one after the other)`, s);
    ok(!s.wide, `3. ${n}: nothing out sideways`, s);
    await done(p);
  }
  // 4-5. a record: 日記's row kept (colour, name, 1 こ, しぼる), no words; pressed, its records open
  for (const [n, o] of [["light", {}], ["dark", { colorScheme: "dark" }]]) {
    const p = await device(b, ONE, o);
    const s = await look(p);
    const r = s.rows[0] || {};
    ok(s.head === "つみあげた記録" && s.listShown && s.rows.length === 1 && r.name === "日記" && r.count === "1 こ" && r.only === "しぼる" && r.sw && !s.words, `4. ${n}: a record: the heading 「つみあげた記録」 and 日記's row (colour, name, 1 こ, しぼる) shown, no words`, s);
    if (n === "light") {
      await p.click('#tsumiKinds button[data-kind="journal"]'); await wait(p, 1200);
      const opened = await p.evaluate(() => document.body.innerText.includes("例の日記"));
      ok(opened, "5. light: 日記 pressed: its records open (例の日記 shown)");
    }
    await done(p);
  }
  // 6. no errors; the real notification server never asked
  ok(!errs.length && !real.length, "6. no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
