// つみかさね (the user's call, 2026-12-16, 「記念のブロックとごほうびの行を消して」): 記念のブロック taken out with what it
// did: the list in the gear (its rows of ごほうび too), the small star on the stairs and the ★ words in a block's tip. A
// meal (made up: its kind's first, はじめての食事の記録 before) and a ごほうび given before (made up): the tip without ★
// nor its words; no star on the stairs (its gold not drawn); the gear without 記念のブロック nor the ごほうび. Kept: この年の
// 記念 on the year page (はじめての食事の記録, without the ごほうび), a row of it pressed going to its block; 節目's gold dot
// on the 100th and its 「100 こ目の節目」; the promises with the account. Light, dark, 320 wide; nothing out sideways. No
// errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-16", yday = "2026-12-15", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00+09:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }); };
const REWARDS = { id: "tsumiRewards", items: [{ id: "r1", n: 1, text: "例のごほうび", got: yday, at: T(yday, "20:00"), createdAt: 1 }], updatedAt: 1 };
const DATA = () => ({ meals: [{ id: "m0", date: today, slot: "朝食", text: "カレー", createdAt: T(today, "08:00") }], settings: [REWARDS] });
// n ToDos done, five a day on the days before, the last of them today
const done = (n) => [...Array(n)].map((_, i) => { const last = i === n - 1, d = last ? today : add(today, -1 - Math.floor(i / 5)), t = T(d, `${String(8 + (i % 5)).padStart(2, "0")}:00`); return { id: "t" + i, text: "例のToDo" + i, done: true, doneAt: t, createdAt: t }; });
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
// the star's gold (#ffcc00) on the stairs, pixels of it (節目's dot is the same gold)
const gold = (p) => p.evaluate(() => { const c = document.getElementById("tsumiCanvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 255) < 12 && Math.abs(d[i + 1] - 204) < 12 && d[i + 2] < 20) n++; return n; });
const tip = (p) => p.evaluate(() => ({ text: document.getElementById("tsumiTip").innerText.replace(/\s+/g, " ").trim(), memo: !!document.querySelector("#tsumiTip .ts-memo-word") }));
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
async function run(b, name, opts) {
  const p = await device(b, opts);
  await seed(p, DATA(), "tsumi"); await wait(p, 1500);
  // the tip and the stairs
  const t = await tip(p), g = await gold(p);
  ok(t.text.startsWith("食事") && t.text.includes("1 こ目") && !t.text.includes("★") && !t.text.includes("はじめての食事の記録") && !t.memo, `${name}: the tip without ★ nor 「はじめての食事の記録」`, t);
  ok(g < 40, `${name}: no star on the stairs (gold pixels ${g})`, g);
  const w1 = await wide(p);
  // the gear: no 記念のブロック, no ごほうび
  await p.click("#tsumiSettings"); await wait(p, 900);
  const s = await p.evaluate(() => ({ els: ["tsumiMemos", "tsumiMemoHead"].filter((id) => document.getElementById(id)), text: document.getElementById("tsumiGroup").innerText }));
  ok(!s.els.length && !/記念のブロック|ごほうび|例のごほうび|はじめての食事の記録/.test(s.text), `${name}: the gear without 記念のブロック nor the ごほうび`, s.els);
  // the year page: この年の記念 kept, without the ごほうび
  await p.locator("#tsumiYears button").first().click(); await wait(p, 900);
  const y = await p.evaluate(() => ({ shown: !document.getElementById("sec-tsumiyear").hidden, text: document.getElementById("sec-tsumiyear").innerText.replace(/\s+/g, " "),
    rows: [...document.querySelectorAll("#sec-tsumiyear .ty-memos li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()) }));
  ok(y.shown && y.text.includes("この年の記念") && y.rows.some((r) => r.includes("はじめての食事の記録")) && !y.text.includes("ごほうび") && !y.text.includes("例のごほうび"), `${name}: この年の記念 kept (はじめての食事の記録), without the ごほうび`, y.rows);
  const w2 = await wide(p);
  await p.locator("#sec-tsumiyear .ty-memos button", { hasText: "はじめての食事の記録" }).click(); await wait(p, 900);
  const back = await p.evaluate(() => ({ tsumi: !document.getElementById("sec-tsumi").hidden, open: !!document.querySelector("dialog[open]"), tip: document.getElementById("tsumiTip").innerText.replace(/\s+/g, " ").trim() }));
  ok(back.tsumi && !back.open && back.tip.startsWith("食事"), `${name}: a row of it pressed: to its block`, back);
  // the promise kept with the account
  const rw = await p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "tsumiRewards")?.items || []).map((r) => r.text), P);
  ok(rw.join() === "例のごほうび", `${name}: the promise kept with the account`, rw);
  ok(!w1 && !w2, `${name}: nothing out sideways`);
  ok(!p.errs.length && !p.real.length, `${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await run(b, "light", {});
  await run(b, "dark", { colorScheme: "dark" });
  await run(b, "320", { viewport: { width: 320, height: 700 } });
  // 節目: the 100th's gold dot and 「100 こ目の節目」 kept (more gold than with 99)
  const n = {};
  for (const k of [99, 100]) {
    const p = await device(b, {});
    await seed(p, { todos: done(k) }, "tsumi"); await wait(p, 1500);
    n[k] = { gold: await gold(p), tip: (await tip(p)).text };
    ok(!p.errs.length && !p.real.length, `${k}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  ok(n[100].tip.includes("100 こ目の節目") && !n[99].tip.includes("節目") && n[100].gold > n[99].gold + 3, "節目: the 100th's gold dot and 「100 こ目の節目」 kept", n);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
