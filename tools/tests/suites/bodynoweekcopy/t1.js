// からだ (the user's call, 2026-12-17, 保留中の修正案の94, tools/REMOVED.md): 週のまとめ's 「文字でコピー」 taken out, with
// what it did (the week's words put on the clipboard, and 「週のまとめを文字でコピーしました。LINEなどに貼り付けられます」
// said). Not in the card nor anywhere on the page, 393 light and 320 dark, and no room left for it (the words the last
// thing in the card). Kept: the card, its head (週のまとめ, ‹ ○/○〜 ›), its words (「○月○日（○）〜○月○日（○）のダイエット」,
// 体重's line); ‹ › to the other weeks (› off on this week); the records as they were. No sideways scroll; no errors; the
// real notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { URL0, P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-08", T = (d) => Date.parse(`${d}T07:30:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
// a line of weights up to today, 70.0 going down 0.05 a day (69.0 today)
const W = Array.from({ length: 21 }, (_, k) => { const d = addDays(DAY, -(20 - k)); return { id: d, date: d, kg: Math.round((70 - 0.05 * k) * 10) / 10, createdAt: T(d) }; });
const S = (id, v) => ({ id, ...v, updatedAt: T("2026-11-01") });
const SET = [S("body", { height: 170, age: 30, sex: "m" }), S("weight", { target: 66 })];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const HEAD = /^\d+月\d+日（.）〜\d+月\d+日（.）のダイエット$/;
// the card: shown, its head, its buttons, its words (each line), what's last in it and how far under the words its bottom
// is; 「文字でコピー」 anywhere; how far the page sticks out
const look = (p) => p.evaluate(() => {
  const c = document.getElementById("dt8Week"), t = (e) => e?.innerText.replace(/\s+/g, " ").trim() ?? null;
  if (!c) return null;
  const tx = c.querySelector(".dt8-week-text"), last = [...c.children].filter((x) => x.getClientRects().length).pop();
  const cb = c.getBoundingClientRect(), tb = tx?.getBoundingClientRect(), pad = parseFloat(getComputedStyle(c).paddingBottom) || 0;
  return {
    shown: !c.hidden && !!c.getClientRects().length, title: t(c.querySelector(".card-head > span")), ym: t(c.querySelector(".dt8-week-ym")),
    btns: [...c.querySelectorAll("button")].map((b) => ({ l: b.getAttribute("aria-label") || t(b), off: b.disabled })),
    lines: tx ? [...tx.querySelectorAll("p")].map(t) : [], last: last?.className || null,
    gap: tb ? Math.round(cb.bottom - tb.bottom - pad) : null, bar: !!c.querySelector(".dt8-week-bar"),
    copy: /文字でコピー/.test(document.body.innerText) || [...document.querySelectorAll("button")].some((b) => /文字でコピー/.test(b.textContent)),
    inside: cb.left >= 0 && cb.right <= innerWidth, side: document.documentElement.scrollWidth - innerWidth,
  };
});
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { weights: W, settings: SET }, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);
  return p;
}
const said = (p) => p.evaluate(() => document.getElementById("status")?.innerText || "");
async function check(p, tag) {
  const s = await look(p);
  ok(s && s.shown && s.title === "週のまとめ" && /^\d+\/\d+〜$/.test(s.ym || ""), `${tag} 週のまとめ's card kept, its head (週のまとめ, ○/○〜)`, s && { shown: s.shown, title: s.title, ym: s.ym });
  ok(s && HEAD.test(s.lines[0] || "") && s.lines.some((l) => /^体重 平均 \d+\.\d kg（前の週より −0\.\d kg）・記録 \d 日$/.test(l)), `${tag} its words kept (the week, 体重's line)`, s && s.lines);
  ok(s && JSON.stringify(s.btns.map((x) => x.l)) === JSON.stringify(["前の週", "次の週"]) && !s.bar && !s.copy, `${tag} no 「文字でコピー」 (in the card nor anywhere): its buttons ‹ › alone`, s && { btns: s.btns, bar: s.bar, copy: s.copy });
  ok(s && s.last === "dt8-week-text" && s.gap !== null && s.gap <= 2, `${tag} no room left for it: the words last in the card`, s && { last: s.last, gap: s.gap });
  ok(s && s.inside && s.side <= 0, `${tag} the card inside, no sideways scroll`, s && { inside: s.inside, side: s.side });
  return s;
}

(async () => {
  const b = await chromium.launch();

  // 1. 393 light
  const p = await device(b);
  const s0 = await check(p, "1. 393:");
  ok(s0 && s0.btns[1] && s0.btns[1].off, "1. › off on this week", s0 && s0.btns);

  // 2. ‹ the week before: its own words, still no 「文字でコピー」; › back to this week; nothing said of copying
  await p.click('#dt8Week [aria-label="前の週"]'); await wait(p, 300);
  let s = await look(p);
  ok(s && s.ym !== s0.ym && HEAD.test(s.lines[0] || "") && s.lines[0] !== s0.lines[0] && !s.btns[1].off, "2. ‹: the week before, its own words, › on", s && { ym: s.ym, head: s.lines[0] });
  ok(s && !s.copy && !s.bar && s.btns.length === 2 && s.last === "dt8-week-text", "2. the week before: no 「文字でコピー」 either", s && { btns: s.btns, last: s.last });
  await p.click('#dt8Week [aria-label="次の週"]'); await wait(p, 300);
  s = await look(p);
  ok(s && s.ym === s0.ym && s.lines[0] === s0.lines[0], "2. ›: this week again", s && { ym: s.ym, head: s.lines[0] });
  ok(!/週のまとめを文字でコピーしました/.test(await said(p)), "2. nothing said of copying", await said(p));

  // 3. the records as they were; no errors, the real notification server never asked
  ok(JSON.stringify(await ls(p, "weights")) === JSON.stringify(W), "3. the records as they were (21)");
  ok(!p.errs.length && !p.real.length, "3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 4. 320 dark: the same
  const z = await device(b, { viewport: { width: 320, height: 760 }, colorScheme: "dark" });
  await check(z, "4. 320 dark:");
  ok(!z.errs.length && !z.real.length, "4. no page errors, the real notification server never asked", { errs: z.errs, real: z.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
