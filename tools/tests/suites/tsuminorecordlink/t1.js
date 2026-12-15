// つみかさね with no record (the user's call, 2026-12-15, 「10-12やって」, 10): 「つみあげるのページで記録する」, the link under
// the stairs, taken out, and no room kept for it (the words' place under the stairs hidden, the card ending at the stairs).
// Light, dark, 320 wide, nothing out sideways. Kept: the stairs and their 「まだブロックがありません。」 for a screen reader; once
// something is recorded (a diary written in the same visit), the block's words under the stairs as before. No errors; the
// real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-15", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const LINK = "つみあげるのページで記録する";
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
// つみかさね's card: the link anywhere, the words' place under the stairs, the room under the stairs inside the card
const look = (p) => p.evaluate((L) => {
  const card = document.querySelector("#sec-tsumi .tsumi-card"), r = card.getBoundingClientRect(), cs = getComputedStyle(card);
  const tip = document.getElementById("tsumiTip"), said = tip.closest(".tsumi-said"), canvas = document.getElementById("tsumiCanvas");
  return {
    tab: document.documentElement.dataset.tab,
    link: [...document.querySelectorAll("button, a")].filter((x) => x.textContent.trim() === L).length,
    words: document.body.innerText.includes(L),
    tip: tip.textContent.trim(),
    said: !!said.getClientRects().length,
    room: Math.round(r.bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth) - document.getElementById("tsumiWrap").getBoundingClientRect().bottom),
    stairs: Math.round(canvas.getBoundingClientRect().height),
    label: canvas.getAttribute("aria-label") || "",
    wide: document.documentElement.scrollWidth > innerWidth,
  };
}, LINK);
const none = (s) => s.tab === "tsumi" && !s.link && !s.words && !s.tip && !s.said && s.room >= 0 && s.room <= 6 && s.stairs > 40 && s.label === "まだブロックがありません。" && !s.wide;
(async () => {
  const b = await chromium.launch();
  // ---- 1. light, 2. dark, 3. 320 wide: no record at all
  for (const [n, opts] of [["1. light", {}], ["2. dark", { colorScheme: "dark" }], ["3. 320 wide", { viewport: { width: 320, height: 700 } }]]) {
    const p = await device(b, opts);
    await seed(p, {}, "tsumi"); await wait(p, 1200);
    const s = await look(p);
    ok(none(s), `${n}, no record: no 「${LINK}」, nothing under the stairs and no room for it; the stairs and 「まだブロックがありません。」 kept; nothing out sideways`, s);
    ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
    await p.context().close();
  }
  // ---- 4. a diary written in the same visit: back on つみかさね, its block's words under the stairs, as before
  const p = await device(b);
  await seed(p, {}, "tsumi"); await wait(p, 1200);
  await p.click("#tsumiAdd"); await wait(p, 600);
  await p.click('.ts-add-btn:has-text("日記を書く")'); await wait(p, 1000);
  await p.fill("#journalText", "例の日記"); await p.dispatchEvent("#journalText", "input"); await wait(p, 1800);
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 1500);
  const s = await look(p);
  ok(s.tab === "tsumi" && s.said && s.tip.startsWith("日記") && !s.link && !s.words && /^これまでの記録 1 こが、/.test(s.label) && !s.wide, "4. a diary written: its block's words under the stairs as before; no link", s);
  const kept = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "journal") || "[]"), P);
  ok(kept.length === 1 && kept[0].text === "例の日記" && kept[0].date === today, "4. the diary kept", kept);
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
