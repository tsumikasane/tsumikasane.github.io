// からだ's 30日チャレンジ (the user's call, 2026-12-08, asked twice: 「からだページの30日チャレンジの「ひとつ選ぶと、きょうから
// 30日、記録から自動で「できた日」を数えます。」の文言を削除して」, tools/REMOVED.md): before one is begun, no words under the
// head; the picks straight under it, as far as the card's other parts are apart (no room left). The picks as they were: 6, in
// that order, one a line, each with its 「・」. One pressed begins it (1 日目, 30 squares, できた日 1 / 30); やめる takes it back
// to the picks, still without the words. At 320px nothing out sideways; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const today = "2026-12-08", NOW = new Date(`${today}T10:00:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const T = (d, h = 7) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const W = Array.from({ length: 5 }, (_, i) => { const d = addDays(today, i - 4); return { id: d, date: d, kg: 64 - i * 0.1, createdAt: T(d) }; });
const PICKS = ["毎日体重を測る", "間食をしない", "21時以降に食べない", "目安のカロリー以内", "歩数の目標", "毎日運動する"];
const GONE = /ひとつ選ぶと|きょうから30日|記録から自動で|「できた日」を数えます/;
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
// the card: what it holds, its words, its head and how far the picks are under it (against the card's own gap), the picks
// (word, 「・」, one under another at one left), and how far it sticks out
const card = (p) => p.evaluate(() => {
  const box = document.getElementById("dt10Ch");
  if (!box) return null;
  const r = (e) => e.getBoundingClientRect(), head = box.querySelector(".card-head"), list = box.querySelector(".dt10-ch-picks");
  const items = list ? [...list.children].map((li) => ({ word: li.querySelector("button")?.textContent ?? null, bullet: getComputedStyle(li, "::before").content, top: Math.round(r(li).top), bottom: Math.round(r(li).bottom), left: Math.round(r(li).left) })) : [];
  return { kids: [...box.children].map((n) => `${n.tagName}.${n.className}`), text: box.innerText.replace(/\s+/g, " ").trim(), head: head?.innerText.replace(/\s+/g, " ").trim(),
    gap: list && head ? Math.round((r(list).top - r(head).bottom) * 10) / 10 : null, rowGap: parseFloat(getComputedStyle(box).rowGap), items,
    squares: box.querySelectorAll(".dt10-ch-grid li").length, over: box.scrollWidth - box.clientWidth };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  const real = [];
  await p.context().route("https://push.example.test/**", (route) => route.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (route) => { real.push(route.request().url()); return route.abort(); });
  await seed(p, { weights: W }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P);
  await p.reload(); await p.waitForTimeout(1500);

  // 1. before one is begun: the head and the picks, no words between
  let c = await card(p);
  ok(c && J(c.kids) === J(["DIV.card-head", "UL.dt10-ch-picks"]) && c.head === "30日チャレンジ", "1. the head and the picks, nothing between", c?.kids);
  ok(c && !GONE.test(c.text) && !GONE.test(await p.evaluate(() => document.body.innerText)), "1. no 「ひとつ選ぶと、きょうから30日、記録から自動で「できた日」を数えます。」", c?.text);
  // 2. no room left: the picks under the head as far as the card's parts are apart; the picks as they were
  ok(c && c.rowGap > 0 && Math.abs(c.gap - c.rowGap) < 1, "2. the picks straight under the head (the card's own gap)", { gap: c?.gap, rowGap: c?.rowGap });
  ok(c && J(c.items.map((x) => x.word)) === J(PICKS) && c.items.every((x) => x.bullet === '"・"') && c.items.every((x, i, a) => i === 0 || x.top >= a[i - 1].bottom - 1) && new Set(c.items.map((x) => x.left)).size === 1,
    "2. the 6 picks as they were: in order, one a line, each with its 「・」", c?.items);

  // 3. one pressed: begun (1 日目, its name, 30 squares, できた日 1 / 30: today's weight in)
  await p.click('#dt10Ch .dt10-ch-pick:has-text("毎日体重を測る")'); await p.waitForTimeout(500);
  const ch = await setting(p, "dietChallenge");
  c = await card(p);
  ok(ch?.kind === "weigh" && ch.start === today, "3. 毎日体重を測る pressed: begun today", ch);
  ok(c && /^30日チャレンジ\s?1 日目/.test(c.text) && c.text.includes("毎日体重を測る") && c.squares === 30 && /できた日 1 \/ 30/.test(c.text) && !GONE.test(c.text), "3. 1 日目, 30 squares, できた日 1 / 30", c?.text);
  // 4. やめる (pressed twice): back to the picks, still without the words, no room left
  await p.click('#dt10Ch button:has-text("やめる")'); await p.waitForTimeout(200); await p.click('#dt10Ch button:has-text("もう一度押すと")'); await p.waitForTimeout(500);
  c = await card(p);
  ok(!(await setting(p, "dietChallenge")) && c && J(c.kids) === J(["DIV.card-head", "UL.dt10-ch-picks"]) && !GONE.test(c.text) && Math.abs(c.gap - c.rowGap) < 1, "4. やめる: back to the picks, no words, no room left", { kids: c?.kids, text: c?.text });

  // 5. at 320px: nothing out sideways, still no words
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(500);
  c = await card(p);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 320 && c && c.over <= 0 && !GONE.test(c.text) && Math.abs(c.gap - c.rowGap) < 1, "5. 320px: nothing out sideways, no words, no room left", { wide, over: c?.over, gap: c?.gap });

  ok(!p.errs.length && !real.length, "no page errors, the real notification server never asked", { errs: p.errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
