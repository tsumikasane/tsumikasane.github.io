// つみかさね (the user's call, 2026-12-18, 「10、11、12をお願い」, 保留中の修正案の10〜12): 10 the gear's きょうの思い出 and
// 思い出クイズ without 「階段で見る」 (ほかの思い出, 次の問題, the quiz and its score kept; この30日の積み方's 「階段で見る」
// kept); 11 the year page without この年の記念 (its other cards kept); 12 no gold dot on a 節目's block (the 100th: no more
// gold on the stairs than with 99; its 「100 こ目の節目」 kept). Light, dark, 320 wide; nothing out sideways. No errors; the
// real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-18", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00+09:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }); };
// a diary each day for 40 days (some more than 30 days ago, for きょうの思い出), four lunches 10 to 13 days ago (for the quiz)
const journal = [...Array(40)].map((_, i) => { const d = add(today, -(39 - i)); return { id: d, date: d, text: "例の日記", createdAt: T(d, "22:00") }; });
const meals = ["カレー", "うどん", "ラーメン", "トースト"].map((t, i) => { const d = add(today, -(10 + i)); return { id: "m" + i, date: d, slot: "昼食", text: t, createdAt: T(d, "12:10") }; });
// n ToDos done, five a day on the days before, the last of them today
const done = (n) => [...Array(n)].map((_, i) => { const last = i === n - 1, d = last ? today : add(today, -1 - Math.floor(i / 5)), t = T(d, `${String(8 + (i % 5)).padStart(2, "0")}:00`); return { id: "t" + i, text: "例のToDo" + i, done: true, doneAt: t, createdAt: t }; });
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => (document.querySelector(sel)?.innerText || "").replace(/\s+/g, " ").trim(), sel);
async function device(b, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
// the gold (#ffcc00) on the stairs, pixels of it
const gold = (p) => p.evaluate(() => { const c = document.getElementById("tsumiCanvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - 255) < 12 && Math.abs(d[i + 1] - 204) < 12 && d[i + 2] < 20) n++; return n; });
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
async function run(b, name, opts) {
  const p = await device(b, opts);
  await seed(p, { journal, meals }, "tsumi"); await wait(p, 1500);
  await p.click("#tsumiSettings"); await wait(p, 900);
  // 10 きょうの思い出: ほかの思い出 alone
  const mem = await p.evaluate(() => { const box = document.getElementById("tsumiMemory");
    return { text: box.innerText.replace(/\s+/g, " ").trim(), btns: [...box.querySelectorAll("button")].map((x) => x.textContent.trim()), go: !!document.querySelector(".ts-mem-go") }; });
  ok(mem.btns.join() === "ほかの思い出" && !mem.text.includes("階段で見る") && !mem.go && mem.text.includes("例の日記") === false && /前/.test(mem.text), `${name}: 10 きょうの思い出 with ほかの思い出 alone, no 「階段で見る」`, mem);
  await p.locator("#tsumiMemory button", { hasText: "ほかの思い出" }).click(); await wait(p, 300);
  const mem2 = await txt(p, "#tsumiMemory");
  ok(/前/.test(mem2) && mem2.endsWith("ほかの思い出") && !mem2.includes("階段で見る"), `${name}: 10 ほかの思い出 pressed: another, still no 「階段で見る」`, mem2);
  // 10 思い出クイズ: answered, 次の問題 alone; the score kept
  await p.locator("#ts7Quiz").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.locator("#ts7Quiz .ts7-choice").first().click(); await wait(p, 400);
  const q = await p.evaluate(() => ({ btns: [...document.querySelectorAll("#ts7Quiz .ts7-quiz-go button")].map((x) => x.textContent.trim()), text: document.getElementById("ts7Quiz").innerText.replace(/\s+/g, " "),
    said: !!document.querySelector("#ts7Quiz .ts7-said"), sub: document.querySelector("#ts7Quiz .sub")?.textContent || "" }));
  ok(q.btns.join() === "次の問題" && !q.text.includes("階段で見る") && q.said && /^これまで 1 問のうち [01] 問正解$/.test(q.sub), `${name}: 10 the quiz answered: 次の問題 alone, no 「階段で見る」; the score kept`, q);
  await p.locator("#ts7Quiz .link-btn", { hasText: "次の問題" }).click(); await wait(p, 300);
  ok((await p.locator("#ts7Quiz .ts7-choice:not([disabled])").count()) === 3 && !(await p.locator("#ts7Quiz .ts7-said").count()), `${name}: 10 次の問題 still the next`);
  // この30日の積み方's 「階段で見る」 kept (a column pressed)
  await p.locator("#ts8Chart").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.locator("#ts8Chart .ts8-bar").nth(27).click(); await wait(p, 300);
  const read = await txt(p, "#ts8ChartRead");
  ok(read.endsWith("階段で見る"), `${name}: この30日の積み方's 「階段で見る」 kept`, read);
  const w1 = await wide(p);
  // 11 the year page: no この年の記念, the other cards kept
  await p.locator("#tsumiYears button").first().click(); await wait(p, 1200);
  const y = await p.evaluate(() => { const s = document.getElementById("sec-tsumiyear");
    return { shown: !s.hidden, text: s.innerText.replace(/\s+/g, " "), memos: !!s.querySelector(".ty-memos"), heads: [...s.querySelectorAll(".ty-head")].map((h) => h.textContent) }; });
  ok(y.shown && !y.text.includes("この年の記念") && !y.memos && ["日ごと", "1年の草", "月ごと", "曜日ごと", "積んだ時間帯"].every((h) => y.heads.includes(h)), `${name}: 11 the year page without この年の記念 (日ごと, 1年の草, 月ごと, 曜日ごと, 積んだ時間帯 kept)`, y.heads);
  const w2 = await wide(p);
  ok(!w1 && !w2, `${name}: nothing out sideways`);
  ok(!p.errs.length && !p.real.length, `${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await run(b, "light", {});
  await run(b, "dark", { colorScheme: "dark" });
  await run(b, "320", { viewport: { width: 320, height: 700 } });
  // 12 the 100th: no gold dot (no more gold than with 99), 「100 こ目の節目」 kept in its tip
  const n = {};
  for (const k of [99, 100]) {
    const p = await device(b, {});
    await seed(p, { todos: done(k) }, "tsumi"); await wait(p, 1500);
    n[k] = { gold: await gold(p), tip: await txt(p, "#tsumiTip") };
    ok(!p.errs.length && !p.real.length, `${k}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  ok(n[100].tip.includes("100 こ目の節目") && !n[99].tip.includes("節目") && n[100].gold <= n[99].gold + 3, "12 the 100th: no gold dot; 「100 こ目の節目」 kept", n);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
