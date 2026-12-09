// つみかさね：＋'s sheet (the user's call, 2026-12-09: 「写真の「なにを積みますか？」の文言だけを削除して。機能自体は残して」,
// the words alone): no words over the kinds, the sheet's group starting at the first kind, 日記を書く, with no line over it, as
// tall as its nine kinds and no more; the words nowhere on the screen; the sheet's name kept for screen readers alone. Kept, as
// before: the nine kinds in their order with their marks; やめる, a press outside and Esc closing it; opened from the keyboard,
// やめる focused; 食事を記録 opening its form and the meal kept; 日記を書く opening 日記's page. Dark and 320 wide: the same,
// nothing out sideways. No errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-09", Y = "2026-12-08", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const NAME = "なにを積みますか？";
const KINDS = ["日記を書く", "食事を記録", "運動を記録", "勉強を記録", "からだを記録", "家計簿に記録", "ルーティーンのページへ", "ToDoのページへ", "目標のページへ"];
// yesterday's 日記 and breakfast: something on the stairs
const data = () => ({
  journal: [{ id: Y, date: Y, text: "きのうの日記", createdAt: T(Y, "21:00") }],
  meals: [{ id: "m0", date: Y, slot: "朝食", text: "パン", createdAt: T(Y, "08:00") }],
});
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data(), "tsumi"); await wait(p, 1500);
  return p;
}
const isOpen = (p) => p.evaluate(() => document.getElementById("tsumiAddMenu").open);
const tabNow = (p) => p.evaluate(() => document.documentElement.dataset.tab);
// the sheet as it shows: its group's children, any words over the kinds, the words anywhere on the screen, the group's top
// against the sheet's and the first kind's, the first kind's line over it, the group's height against its kinds', the sheet's
// name, anything out sideways
const look = (p) => p.evaluate(() => {
  const d = document.getElementById("tsumiAddMenu"), g = document.getElementById("tsumiAddGroup");
  const kids = [...g.children], first = kids[0];
  const r = (x) => x.getBoundingClientRect();
  return {
    kids: kids.map((x) => `${x.tagName}.${x.className}`), labels: kids.map((x) => x.textContent), dots: kids.filter((x) => x.querySelector(".dot")).length,
    msg: !!d.querySelector(".ask-msg"), words: /なにを積み/.test(document.body.innerText),
    atTop: Math.round(r(g).top - r(d).top), firstTop: first ? Math.round(r(first).top - r(g).top) : null,
    line: first ? getComputedStyle(first).borderTopWidth : null,
    extra: Math.round(r(g).height - kids.reduce((s, x) => s + r(x).height, 0)),
    label: d.getAttribute("aria-label"), by: d.getAttribute("aria-labelledby"),
    side: document.documentElement.scrollWidth - innerWidth,
  };
});
const bare = (s) => !s.msg && !s.words && s.kids.length === 9 && s.kids.every((k) => k === "BUTTON.ask-btn ts-add-btn") && s.atTop === 0 && s.firstTop === 0 && s.line === "0px" && s.extra === 0 && s.side <= 0;
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  // 1. ＋: no words over the kinds, the first kind at the top with no line over it, the group no taller than its kinds; the
  // nine kinds in order with their marks; the name for screen readers alone
  let p = await device(b);
  await p.click("#tsumiAdd"); await wait(p, 500);
  let s = await look(p);
  ok(await isOpen(p), "1. ＋: the sheet open");
  ok(bare(s), "1. no words over the kinds: the group starts at 日記を書く, no line over it, as tall as its nine kinds", s);
  ok(J(s.labels) === J(KINDS) && s.dots === 9, "1. the nine kinds in their order, each with its mark", s.labels);
  ok(s.label === NAME && !s.by && (await p.getByRole("dialog", { name: NAME }).count()) === 1, "1. its name kept for screen readers alone", { label: s.label, by: s.by });
  // 2. やめる, a press outside, Esc: closed
  await p.click("#tsumiAddNo"); await wait(p, 400);
  ok(!(await isOpen(p)), "2. やめる: closed");
  await p.click("#tsumiAdd"); await wait(p, 500);
  await p.mouse.click(8, 8); await wait(p, 400);
  ok(!(await isOpen(p)), "2. a press outside: closed");
  // 3. from the keyboard: やめる focused; Esc closes it
  await p.focus("#tsumiAdd"); await p.keyboard.press("Enter"); await wait(p, 500);
  const foc = await p.evaluate(() => document.activeElement?.id);
  ok(await isOpen(p) && foc === "tsumiAddNo" && bare(await look(p)), "3. from the keyboard: open, やめる focused, no words", { foc });
  await p.keyboard.press("Escape"); await wait(p, 400);
  ok(!(await isOpen(p)), "3. Esc: closed");
  // 4. 食事を記録: its form; the meal kept
  await p.click("#tsumiAdd"); await wait(p, 500);
  await p.locator("#tsumiAddGroup button", { hasText: "食事を記録" }).click(); await wait(p, 800);
  ok(!(await isOpen(p)) && await p.isVisible("#reText"), "4. 食事を記録: the sheet closed, the meal's form open");
  await p.fill("#reText", "おにぎり"); await p.click("#recSave"); await wait(p, 1200);
  const meals = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "meals") || "[]"), P);
  ok(meals.some((m) => m.text === "おにぎり" && m.date === DAY), "4. the meal kept, today", meals.map((m) => `${m.date} ${m.text}`));
  // 5. 日記を書く: 日記's page
  await p.evaluate(() => { const d = document.getElementById("daySheet"); if (d?.open) d.close(); }); await wait(p, 300);
  if ((await tabNow(p)) !== "tsumi") { await p.goto(p.url().replace(/#.*$/, "") + "#tsumi"); await wait(p, 1200); }
  await p.click("#tsumiAdd"); await wait(p, 500);
  await p.locator("#tsumiAddGroup button", { hasText: "日記を書く" }).click(); await wait(p, 900);
  ok(!(await isOpen(p)) && (await tabNow(p)) === "journal", "5. 日記を書く: 日記's page", await tabNow(p));
  clean(p, "1–5");
  await p.context().close();
  // 6. dark: the same
  p = await device(b, { colorScheme: "dark" });
  await p.click("#tsumiAdd"); await wait(p, 500);
  s = await look(p);
  ok(await isOpen(p) && bare(s) && J(s.labels) === J(KINDS), "6. dark: no words over the kinds, nothing else changed", s);
  clean(p, "6");
  await p.context().close();
  // 7. 320 wide: the same, nothing out sideways
  p = await device(b, { viewport: { width: 320, height: 700 } });
  await p.click("#tsumiAdd"); await wait(p, 500);
  s = await look(p);
  ok(await isOpen(p) && bare(s) && J(s.labels) === J(KINDS), "7. 320 wide: no words over the kinds, nothing out sideways", s);
  clean(p, "7");
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
