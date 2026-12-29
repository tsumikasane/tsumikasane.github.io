// ToDo (the user's call, 2026-12-21, IMG_1559: 「「1日に終える数を決めると、「ぜんぶ」の上に、きょうの数と、続けて達成した日数が
// 出ます。」の文言を削除して」): in ToDo's 設定, 1日の目標 at 決めない has no words under it (#td8GoalFoot hidden, empty). With a
// number set, 「1日に ○ 件終えるのが目標です。…」 till 2026-12-29: taken out too at the user's call (「4、5、6をお願い」), no
// words under it at any number. The number kept, the day's card on the page as before. 320 dark: the same,
// no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, name) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const DAY = "2026-12-21", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATA = { todos: [{ id: "a", text: "例のToDo1", done: false, due: DAY, createdAt: T0 }, { id: "b", text: "例のToDo2", done: false, createdAt: T0 + 1 }] };
const OLD = "1日に終える数を決めると";
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "todo"); await wait(p, 900);
  return p;
}
// 1日の目標 in ToDo's 設定: the number, its foot (shown, words), the sheet's words, sideways scroll
const goal = (p) => p.evaluate(() => {
  const f = document.getElementById("td8GoalFoot"), s = document.getElementById("td8Goal");
  return { value: s?.value ?? null, footShown: !!f && !f.hidden && !!f.offsetHeight, foot: (f?.textContent || "").replace(/\s+/g, ""),
    sheet: (document.getElementById("daySheet")?.innerText || "").replace(/\s+/g, ""), side: document.documentElement.scrollWidth - innerWidth };
});
async function open(p) { await p.click("#todoSettings"); await wait(p, 800); await p.locator("#td8Goal").scrollIntoViewIfNeeded(); await wait(p, 300); }
(async () => {
  const b = await chromium.launch();

  // 1. 決めない: no words under 1日の目標
  const p = await device(b);
  await open(p);
  let g = await goal(p);
  await shot(p, "todogoalnowords-1-phone");
  ok(g.value === "0" && !g.footShown && g.foot === "" && !g.sheet.includes(OLD) && !g.sheet.includes("続けて達成した日数が出ます") && g.side <= 0,
    "1. 決めない: no 「1日に終える数を決めると、…」, no words under it", g);

  // 2. a number set: no words under it either; kept, the day's card on the page
  await p.selectOption("#td8Goal", "3"); await wait(p, 500);
  g = await goal(p);
  const kept = await p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "td8Goal") || {}).n, P);
  const card = await p.evaluate(() => { const c = document.getElementById("td8GoalCard"); return !!c && !c.hidden && c.innerText.replace(/\s+/g, "").includes("0/3"); });
  ok(g.value === "3" && !g.footShown && g.foot === "" && !/終えるのが目標です|日数が出ます/.test(g.sheet) && kept === 3 && card, "2. 3 set: no 「1日に 3 件終えるのが目標です。…」 under it; kept, the day's card 0/3", { g, kept, card });

  // 3. back to 決めない: none again
  await p.selectOption("#td8Goal", "0"); await wait(p, 500);
  g = await goal(p);
  ok(g.value === "0" && !g.footShown && g.foot === "" && !g.sheet.includes(OLD), "3. back to 決めない: no words again", g);

  // 4. 320 dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await open(q);
  g = await goal(q);
  await shot(q, "todogoalnowords-2-320-dark");
  ok(!g.footShown && g.foot === "" && !g.sheet.includes(OLD) && g.side <= 0, "4. 320 dark: no words, no sideways scroll", g);

  // 5. no errors; the real notification server never asked
  const all = [p, q];
  ok(all.every((x) => !x.errs.length && !x.real.length), "5. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
