// 運動 (the user's call, 2026-12-04, asked twice: 「運動ページのすきま運動について、横に並べるのではなく縦に箇条書きに修正して」):
// すきま運動's 8 moves as a 箇条書き, one a line, never side by side, though there is room. On a phone, at 320 wide and on a
// wide screen: a list of the 8, in order, each with its 「・」, each below the one before and all starting at the same left,
// tall enough to tap, its name and figure on one line in the middle of the row; no sideways scroll. One pressed puts its
// set in (1 セット), the day's line says so, and the list stays one; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const today = "2026-12-04";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const DATA = { weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }] };
const MOVES = ["スクワット 20回", "腕立て伏せ 10回", "クランチ 20回", "ランジ 20回", "バックエクステンション 15回", "レッグレイズ 15回", "カーフレイズ 30回", "ヒップリフト 20回"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// the card as it shows: its list and each row (the move's words and label, its 「・」, where its button is, the name's
// middle against the row's, the figure on the name's line and to its right), and how far the page goes sideways
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt13Quick"), list = box?.querySelector("ul.dt13-quick-list");
  if (!list) return null;
  const items = [...list.children].map((li) => {
    const b = li.querySelector("button"), r = (b || li).getBoundingClientRect(), n = b?.querySelector(".dt13-quick-name")?.getBoundingClientRect(), f = b?.querySelector("small")?.getBoundingClientRect();
    const nm = n ? (n.top + n.bottom) / 2 : 0;
    return { tag: li.tagName, buttons: li.querySelectorAll("button").length, word: b ? b.innerText.replace(/\s+/g, " ").trim() : null, label: b?.getAttribute("aria-label") ?? null, bullet: getComputedStyle(li, "::before").content,
      top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), h: Math.round(r.height), mid: n ? Math.round(nm - (r.top + r.bottom) / 2) : null, line: !!(n && f && f.top < nm && f.bottom > nm && f.left >= n.right) };
  });
  return { tag: list.tagName, items, others: box.querySelectorAll("button").length - list.querySelectorAll("button").length, side: document.documentElement.scrollWidth - innerWidth };
});
const check = (n, c, where) => {
  ok(c && c.tag === "UL" && c.items.length === 8 && c.items.every((x) => x.tag === "LI" && x.buttons === 1) && J(c.items.map((x) => x.word)) === J(MOVES) && J(c.items.map((x) => x.label)) === J(MOVES.map((m) => m + "を記録する")) && c.others === 0, `${n}. ${where}: a list of the 8, in order, a button each`, c);
  ok(c && c.items.every((x) => x.bullet === '"・"'), `${n}. ${where}: each with its 「・」`, c?.items.map((x) => x.bullet));
  ok(c && c.items.every((x, i, a) => i === 0 || x.top >= a[i - 1].bottom - 1) && new Set(c.items.map((x) => x.left)).size === 1, `${n}. ${where}: one a line, not side by side`, c?.items);
  ok(c && c.items.every((x) => x.h >= 40 && Math.abs(x.mid) <= 3 && x.line), `${n}. ${where}: each tall enough to tap, its name and figure on one line in the middle of the row`, c?.items.map((x) => [x.word, x.h, x.mid, x.line]));
  ok(c && c.side <= 0, `${n}. ${where}: no sideways scroll`, c?.side);
};
async function device(b, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 900);
  await p.evaluate(() => document.getElementById("dt13Quick")?.scrollIntoView({ block: "start" })); await wait(p, 300);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. on a phone; 2. 320 wide; 3. a wide screen
  check(1, await look(p), "on a phone");
  await p.setViewportSize({ width: 320, height: 700 }); await wait(p, 600);
  check(2, await look(p), "320 wide");
  await p.setViewportSize({ width: 1280, height: 900 }); await wait(p, 600);
  check(3, await look(p), "on a wide screen");
  await p.setViewportSize({ width: 393, height: 852 }); await wait(p, 600);
  await p.evaluate(() => document.getElementById("dt13Quick").scrollIntoView({ block: "start" })); await wait(p, 300);

  // 4. スクワット pressed: its set in, said; then ヒップリフト, said after it; the list still the 8, one a line
  await p.click('#dt13Quick button[aria-label="スクワット 20回を記録する"]'); await wait(p, 600);
  let ws = await ls(p, "workouts");
  ok(ws.length === 1 && ws[0].date === today && ws[0].type === "筋トレ" && ws[0].exercise === "スクワット" && ws[0].reps === 20 && ws[0].sets === 1, "4. スクワット pressed: 20 回 × 1 セット in", ws);
  ok(/きょうのすきま運動：スクワット 20回/.test((await txt(p, "#dt13Quick")) || ""), "4. the day's line says so", await txt(p, "#dt13Quick"));
  await p.click('#dt13Quick button[aria-label="ヒップリフト 20回を記録する"]'); await wait(p, 600);
  ws = await ls(p, "workouts");
  ok(ws.length === 2 && ws.some((w) => w.exercise === "ヒップリフト" && w.reps === 20 && w.sets === 1) && /きょうのすきま運動：スクワット 20回・ヒップリフト 20回/.test((await txt(p, "#dt13Quick")) || ""), "4. ヒップリフト too, said after it", [ws, await txt(p, "#dt13Quick")]);
  const c = await look(p);
  check(4, c, "after them");
  ok(await p.evaluate(() => document.getElementById("dt13Quick").lastElementChild.tagName === "P"), "4. the day's line under the list");

  // 5. no errors; the real notification server never asked
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
