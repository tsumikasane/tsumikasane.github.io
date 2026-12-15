// つみかさね (the user's call, 2026-12-15, 「13、14、15を消して」, 14): a block at the top of its column, looked at, said
// 「○ 段目を仕上げた」; taken out. Ten days of 日記 (made up): blocks 1, 3, 6 and 10 finish a step. Each looked at (the newest
// as it opens, then ‹ back to the first): no 「段目を仕上げた」, nothing left in its place (no empty part, no doubled 「・」);
// kept: 日記, the day, 「その日 1 こ」, 「○ こ目」, 「いちばん新しいブロック」 on the newest, 「その日をまとめて見る」.
// Light, dark, 320 wide; nothing out sideways. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-15", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00+09:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }); };
const N = 10, TOPS = [0, 2, 5, 9];
const JOURNAL = [...Array(N)].map((_, i) => { const d = add(today, i - (N - 1)); return { id: d, date: d, text: "例の日記", createdAt: T(d, "22:00") }; });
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
  const tip = document.getElementById("tsumiTip"), parts = [...tip.querySelectorAll(".due-parts > *")];
  const day = document.getElementById("tsumiDay") || null;
  return {
    text: tip.innerText.replace(/\s+/g, " ").trim(),
    parts: parts.map((x) => x.textContent.trim()),
    acts: [...document.querySelectorAll(".tsumi-acts button")].filter((x) => !x.hidden && x.getClientRects().length).map((x) => x.textContent.trim()),
    wide: document.documentElement.scrollWidth > innerWidth,
  };
});
async function run(b, name, opts) {
  const p = await device(b, opts);
  await seed(p, { journal: JOURNAL }, "tsumi"); await wait(p, 1500);
  const seen = [];
  for (let i = N - 1; i >= 0; i--) {
    const s = await look(p);
    seen.push(s);
    const top = TOPS.includes(i), last = i === N - 1;
    ok(!s.text.includes("段目") && !s.text.includes("仕上げた"), `${name}: block ${i + 1}${top ? " (finishes a step)" : ""}: no 「段目を仕上げた」`, s.text);
    ok(s.text.startsWith("日記") && s.parts.includes("その日 1 こ") && s.parts.includes(`${i + 1} こ目`)
      && s.parts.every((x) => x.length) && !s.text.includes("・・") && (last ? s.parts.includes("いちばん新しいブロック") : !s.text.includes("いちばん新しい")),
      `${name}: block ${i + 1}: 日記, その日 1 こ, ${i + 1} こ目${last ? ", いちばん新しいブロック" : ""} kept, nothing empty`, s.parts);
    if (i) { await p.click("#tsumiPrev"); await wait(p, 350); }
  }
  ok(seen.some((s) => s.acts.includes("その日をまとめて見る")) && !seen.some((s) => s.wide), `${name}: 「その日をまとめて見る」 kept; nothing out sideways`, seen.map((s) => ({ acts: s.acts, wide: s.wide })));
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
