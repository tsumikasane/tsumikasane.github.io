// つみかさね's きょうの記録 (the user's call, 2026-12-11): each 記録する・選ぶ・開く a tinted capsule as からだ's はじめにやること's
// 決める・記録する (class btn tint: the tint at 13% behind it, its words in the tint and bold; filled green before), round at
// its ends, 40 px tall at least, on one line, its words in the middle, at the right of its row and not over the words;
// its words and its name for a screen reader as they were. Those in: 記録しました, no button, as before. Pressed or with
// Enter: where it went before (勉強: its sheet; ToDo: its page; 日記: its page; 目標 and きょうやるToDo's 選ぶ there till
// 2026-12-22, the user's call). 320 wide and dark: the same, no sideways
// scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const day = "2026-12-11", T = Date.parse(`${day}T08:00:00+09:00`);
const KINDS = ["journal", "weight", "meal", "study", "money", "todo", "sleep"];
const toTs = async (p) => { if (await p.evaluate(() => document.documentElement.dataset.tab !== "tsumi")) { await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 600); } };
const look = async (p) => (await toTs(p), p.evaluate(() => {
  const tl = document.querySelector('[data-tile="h3recs"]'), ul = tl?.querySelector("ul.h3-checks");
  if (!ul) return null;
  const r = tl.getBoundingClientRect(), cs = getComputedStyle(tl);
  // the tint as a btn tint has it here, and the accent
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "例"; ul.append(ref);
  const rb = getComputedStyle(ref), tint = { bg: rb.backgroundColor, color: rb.color }; ref.remove();
  const probe = document.createElement("i"); probe.style.color = "var(--accent)"; ul.append(probe); const accent = getComputedStyle(probe).color; probe.remove();
  return { tint, accent, cardBg: cs.backgroundColor, side: document.documentElement.scrollWidth - innerWidth,
    rows: [...ul.querySelectorAll("li")].map((li) => {
      const bt = li.querySelector("button"), w = li.querySelector(".h3-check-w").getBoundingClientRect(), lr = li.getBoundingClientRect();
      const note = li.querySelector(".h3-check-note")?.textContent || null;
      if (!bt) return { k: li.dataset.k, note, bt: null };
      const q = bt.getBoundingClientRect(), bs = getComputedStyle(bt), rg = document.createRange();
      rg.selectNodeContents(bt);
      return { k: li.dataset.k, note, bt: { cls: bt.className, words: bt.textContent.trim(), label: bt.getAttribute("aria-label"), dk: bt.dataset.k, h: Math.round(q.height),
        radius: parseFloat(bs.borderTopLeftRadius), bg: bs.backgroundColor, color: bs.color, weight: bs.fontWeight, pl: bs.paddingLeft, pr: bs.paddingRight,
        oneLine: rg.getBoundingClientRect().height < 1.5 * parseFloat(bs.lineHeight), inside: q.left >= r.left + 1 && q.right <= r.right - 1,
        right: Math.round(lr.right - q.right), clear: q.left >= w.right } };
    }) };
}));
const GO = { journal: ["日記", "記録する"], meal: ["食事", "記録する"], study: ["勉強", "記録する"], money: ["家計簿", "記録する"], todo: ["ToDo", "開く"], sleep: ["睡眠", "記録する"] };
const tinted = (g) => !!g && g.rows.map((x) => x.k).join() === KINDS.join() && g.tint.bg !== "rgba(0, 0, 0, 0)" && g.tint.bg !== g.cardBg && g.side <= 0
  && g.rows.every((x) => x.k === "weight" ? !x.bt && x.note === "記録しました"
    : !!x.bt && !x.note && x.bt.cls === "btn tint h3-check-go" && x.bt.words === GO[x.k][1] && x.bt.label === `${GO[x.k][0]}を${GO[x.k][1]}` && x.bt.dk === x.k
      && x.bt.bg === g.tint.bg && x.bt.color === g.accent && x.bt.color === g.tint.color && Number(x.bt.weight) >= 600 && x.bt.h >= 40 && x.bt.radius >= x.bt.h / 2 - 0.5
      && x.bt.pl === x.bt.pr && x.bt.oneLine && x.bt.inside && Math.abs(x.bt.right) <= 1 && x.bt.clear);
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${day}T13:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {
    settings: [{ id: "recRemind", on: true, kinds: KINDS, times: ["21:00"], updatedAt: 1 }],
    weights: [{ id: day, date: day, kg: 60.5, createdAt: T }],
  }, "home");
  await wait(p, 600);
  return p;
}
(async () => {
  const b = await chromium.launch(), all = [];

  // 1. each 記録する・選ぶ・開く a tinted capsule as はじめにやること's; からだ, in, 記録しました and no button
  const p = await device(b); all.push(p);
  let g = await look(p);
  ok(tinted(g), "1. 記録する・選ぶ・開く: tinted capsules (round, 40 px, one line, in the tint, bold, words in the middle), at the right of each row, clear of the words; からだ: 記録しました", g);
  // 2. pressed or with Enter: where they went before
  await toTs(p); await p.click('.h3-check-go[data-k="study"]'); await wait(p, 700);
  ok(await p.evaluate(() => document.getElementById("sheetTitle")?.textContent) === "勉強を記録", "2. 勉強's 記録する pressed: its sheet", await p.evaluate(() => document.getElementById("sheetTitle")?.textContent));
  await p.keyboard.press("Escape"); await wait(p, 500);
  await toTs(p); await p.click('.h3-check-go[data-k="todo"]'); await wait(p, 800);
  ok(await p.evaluate(() => location.hash) === "#todo" && !(await p.$("dialog[open]")), "2. ToDo's 開く pressed: ToDo, no sheet", await p.evaluate(() => location.hash));
  await toTs(p); await p.focus('.h3-check-go[data-k="journal"]'); await p.keyboard.press("Enter"); await wait(p, 800);
  ok(await p.evaluate(() => location.hash) === "#journal", "2. 日記's 記録する with Enter: 日記", await p.evaluate(() => location.hash));
  g = await look(p);
  ok(tinted(g), "2. back on つみかさね: the same capsules", g);
  ok(await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "weights") || "[]").length === 1, P), "2. the records kept");

  // 3. 320 wide and dark: the same, no sideways scroll
  const s = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  g = await look(s);
  ok(tinted(g), "3. 320 wide and dark: the capsules as above, in the dark's tint; no sideways scroll", g);

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
