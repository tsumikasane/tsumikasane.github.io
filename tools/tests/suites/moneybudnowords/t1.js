// 家計簿 まとめ's 予算を守れた月 (the user's call, 2026-12-09: 「家計簿のまとめの「月の予算を決めると、予算内に収まった月が出ます。 」の
// 文言を削除して」, the words alone): with no budget, 月の予算を決める alone on one line under the card's name, where the
// 家計簿 page's own 月の予算を決める stands (its side room, 4px), no room left where the words were; the words nowhere on the
// screen. Kept, as before: 月の予算を決める opening 家計簿's settings at the budget, ready to type in, from a press and from
// the keyboard; a budget put in there kept, and the card then showing the months against it (no button, no words); with a
// budget and no month recorded, the card its name alone (「記録のある月が出ます。」 taken out at the user's call, 2026-12-17). Dark and 320 wide: the same, nothing out sideways. No errors; the
// real notification server never asked. The records and the amounts are made up
const { chromium } = require("playwright");
const { P, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-09";
const WORDS = "月の予算を決めると、予算内に収まった月が出ます。";
const X = (id, date, category, amount, memo) => ({ id, date, kind: "out", category, amount, memo, createdAt: T0 });
// last month's and this month's spending, no budget
const outs = () => ({ expenses: [X("a1", "2026-11-12", "食費", 1500, "パン"), X("a2", "2026-12-03", "日用品", 800, "洗剤")] });
async function device(b, data, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "money"); await wait(p, 800);
  await p.click('#moneyParts button[data-part="stats"]'); await wait(p, 500);
  await p.evaluate(() => document.getElementById("mo3BudCard").scrollIntoView({ block: "center" }));
  return p;
}
// the card as it shows: its words, what the line under its name holds, the button's words against the name's, the line's
// height against the button's, the months' rows, the words anywhere on the screen, anything out sideways
const look = (p) => p.evaluate((WORDS) => {
  const card = document.getElementById("mo3BudCard"), box = document.getElementById("mo3Bud"), head = card.querySelector(".card-head");
  const line = box.querySelector(":scope > p"), btn = box.querySelector("button");
  const left = (node) => { const t = [...node.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim()); if (!t) return null; const r = document.createRange(); r.selectNodeContents(t); return Math.round(r.getBoundingClientRect().left); };
  const h = (x) => Math.round(x.getBoundingClientRect().height);
  return {
    shown: !!card.offsetParent, text: box.innerText.replace(/\s+/g, " ").trim(), boxKids: box.children.length,
    kids: line ? [...line.childNodes].map((n) => (n.nodeType === 3 ? "text:" + n.textContent : `${n.tagName}.${n.className}`)) : null,
    btn: btn ? btn.textContent : null, shift: btn ? Math.round(btn.getBoundingClientRect().left) - left(head) : null, // (the button's own edge: a light green capsule since 2026-12-20)
    lineH: line ? h(line) : null, btnH: btn ? h(btn) : null,
    rows: box.querySelectorAll(".mo3-bud-row").length,
    words: document.body.innerText.includes(WORDS) || document.body.innerText.includes("予算内に収まった月"),
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
}, WORDS);
// no budget: 月の予算を決める alone, on one line, its edge 0-6px in from the card's name, nothing else (a light green
// capsule, .btn.tint, since the user's call, 2026-12-20; green words, .link-btn, till then)
const bare = (s) => s.shown && s.text === "月の予算を決める" && s.boxKids === 1 && J(s.kids) === J(["BUTTON.btn tint"]) && s.shift >= 0 && s.shift <= 6 &&
  s.lineH - s.btnH <= 12 && !s.words && s.side <= 0;
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
const budget = (p) => p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((s) => s.id === "budget") || {}).monthly ?? null, P);

(async () => {
  const b = await chromium.launch();
  // 1. no budget: the button alone under the card's name, the words nowhere
  let p = await device(b, outs());
  let s = await look(p);
  ok(bare(s), "1. no budget: 月の予算を決める alone on one line under 予算を守れた月, the words nowhere", s);
  // 2. pressed: 家計簿's settings, the budget ready to type in
  await p.click("#mo3Bud button"); await wait(p, 700);
  ok(await sheetOpen(p) && await p.isVisible("#budgetInput") && (await p.evaluate(() => document.activeElement?.id)) === "budgetInput", "2. 月の予算を決める pressed: the settings open at the month's budget, ready to type in");
  // 3. a budget put in (the return key): kept; the card then the months against it, no button, no words
  await p.fill("#budgetInput", "20000"); await p.keyboard.press("Enter"); await wait(p, 500);
  ok((await budget(p)) === 20000, "3. the budget put in is kept", await budget(p));
  await p.keyboard.press("Escape"); await wait(p, 800);
  s = await look(p);
  ok(!(await sheetOpen(p)) && s.rows === 2 && s.btn === null && s.text.startsWith("終わった 1 か月のうち、1 か月が予算内でした。") && s.text.includes("11月 1,500 円") &&
    s.text.includes("12月 800 円 途中・残り 19,200 円") && !s.words && s.side <= 0, "3. the card: last month and this against the budget, no button, no words", s);
  clean(p, "1-3");
  await p.context().close();
  // 4. from the keyboard: the same settings, the budget field focused
  p = await device(b, outs());
  await p.focus("#mo3Bud button"); await p.keyboard.press("Enter"); await wait(p, 700);
  ok(await sheetOpen(p) && (await p.evaluate(() => document.activeElement?.id)) === "budgetInput", "4. from the keyboard: the settings open, the budget field focused");
  clean(p, "4");
  await p.context().close();
  // 5. a budget and no month recorded: the card its name alone, no button (「記録のある月が出ます。」 taken out, 2026-12-17)
  p = await device(b, { expenses: [], settings: [{ id: "budget", monthly: 20000, updatedAt: T0 }] });
  s = await look(p);
  const gone = await p.evaluate(() => document.body.innerText.includes("記録のある月が出ます"));
  ok(!s.shown && s.text === "" && s.boxKids === 0 && s.btn === null && !s.words && !gone, "5. a budget, no month recorded: the card hidden (2026-12-19; 記録のある月が出ます。 gone)", { s, gone });
  clean(p, "5");
  await p.context().close();
  // 6. dark: the same
  p = await device(b, outs(), { colorScheme: "dark" });
  s = await look(p);
  ok(bare(s), "6. dark: 月の予算を決める alone, the words nowhere", s);
  clean(p, "6");
  await p.context().close();
  // 7. 320 wide: the same, nothing out sideways
  p = await device(b, outs(), { viewport: { width: 320, height: 700 } });
  s = await look(p);
  ok(bare(s), "7. 320 wide: 月の予算を決める alone, nothing out sideways", s);
  clean(p, "7");
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
