// 運動 (the user's call, 2026-12-04, asked twice: 「運動ページのすきま運動について、横に並べるのではなく縦に箇条書きに修正して」):
// すきま運動's 8 moves as a 箇条書き, one a line, never side by side, though there is room. On a phone, at 320 wide and on a
// wide screen: a list of the 8, in order, each with its 「・」, each below the one before and all starting at the same left,
// tall enough to tap; no sideways scroll. One put in puts its set in (1 セット), and the list stays one, the card ending at it
// (the day's line, saying so: taken out at the user's call, 2026-12-08); no errors; the real notification server never asked. (Its set figure, スクワット 20回 and so on, and the row pressed
// to put that in: taken out at the user's call, 2026-12-05, tools/REMOVED.md; a 回数 typed in and 記録 instead, wogapcount;
// the 回数 on a wheel since, the same day, wogapwheel: each row its capsule of 回数 and 記録 on one line, at the same right,
// and its name on that line or just above it; its wheel closed)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const today = "2026-12-04";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const DATA = { weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }] };
const MOVES = ["スクワット", "腕立て伏せ", "クランチ", "ランジ", "バックエクステンション", "レッグレイズ", "カーフレイズ", "ヒップリフト"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// a count picked on a move's wheel (すきま運動's 回数, on a wheel since the user's call, 2026-12-05: 「すきま運動の運動回数入力は
// ドラムロール式に修正して」; typed in till then): its capsule pressed (unless its wheel is open), the wheel turned by the
// keys from its first row (Home, then 5 rows at a time, then one)
const pickQuick = async (p, name, n) => {
  const pill = `#dt13Quick .dt13-quick-pill[aria-label^="${name}の回数、"]`;
  if ((await p.getAttribute(pill, "aria-expanded")) !== "true") await p.click(pill);
  await p.focus(`#${await p.getAttribute(pill, "aria-controls")} .wheel-col`); await p.keyboard.press("Home");
  for (let k = 0; k < Math.floor((n - 1) / 5); k++) await p.keyboard.press("PageDown");
  for (let k = 0; k < (n - 1) % 5; k++) await p.keyboard.press("ArrowDown");
};
// the card as it shows: its list and each row (the move's name, 記録's label and words, its capsule's name and words, the
// figures in the row's words, its 「・」, where the row is, how tall 記録 is and how far the capsule reaches, the capsule and
// 記録 on one line, the name on that line or above it, its wheel closed), and how far the page goes sideways
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt13Quick"), list = box?.querySelector("ul.dt13-quick-list");
  if (!list) return null;
  const mid = (r) => (r.top + r.bottom) / 2;
  const items = [...list.children].map((li) => {
    const b = li.querySelector(".dt13-quick-pick"), c = li.querySelector(".dt13-quick-pill"), w = li.querySelector(".dt13-quick-wheel"), nm = li.querySelector(".dt13-quick-name"), r = li.getBoundingClientRect();
    const br = b?.getBoundingClientRect(), cr = c?.getBoundingClientRect(), nr = nm?.getBoundingClientRect(), a = c ? getComputedStyle(c, "::after") : null;
    return { tag: li.tagName, buttons: li.querySelectorAll("button").length, fields: li.querySelectorAll("input").length, word: nm ? [...(nm.childNodes)].filter((n) => !n.classList?.contains("dt13-quick-way")).map((n) => n.textContent).join("") : null, label: b?.getAttribute("aria-label") ?? null,
      clabel: c?.getAttribute("aria-label") ?? null, ctext: c?.textContent ?? null, btext: b?.innerText.trim() ?? null, digits: (li.innerText.match(/[0-9０-９]+/g) || []).join(","), bullet: getComputedStyle(li, "::before").content,
      top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: br ? Math.round(br.right) : null, bh: br ? Math.round(br.height) : 0, ch: cr ? Math.round(cr.height - parseFloat(a.top) - parseFloat(a.bottom)) : 0,
      one: !!(br && cr && Math.abs(mid(cr) - mid(br)) <= 2 && cr.right <= br.left + 1),
      name: !!(nr && cr && (Math.abs(mid(nr) - mid(cr)) <= 3 && nr.right <= cr.left || nr.bottom <= cr.top + 1)), closed: !!(w && w.hidden && !w.children.length) };
  });
  return { tag: list.tagName, items, others: box.querySelectorAll("button").length - list.querySelectorAll("button").length, side: document.documentElement.scrollWidth - innerWidth };
});
// (picked: the counts picked on the wheels by then, by the move, each shown in its capsule; none other a figure)
const check = (n, c, where, picked = {}) => {
  const words = (m) => (picked[m] ? `${picked[m]}回` : "回数");
  ok(c && c.tag === "UL" && c.items.length === 8 && c.items.every((x) => x.tag === "LI" && x.buttons === 2 && x.fields === 0) && J(c.items.map((x) => x.word)) === J(MOVES) && J(c.items.map((x) => x.label)) === J(MOVES.map((m) => m + "を記録する")) && c.others === 0, `${n}. ${where}: a list of the 8, in order, a capsule and 記録 each`, c);
  ok(c && c.items.every((x, i) => x.ctext === words(MOVES[i]) && x.clabel === `${MOVES[i]}の回数、${picked[MOVES[i]] ? words(MOVES[i]) : "なし"}` && x.btext === "記録" && x.digits === String(picked[MOVES[i]] || "") && x.closed), `${n}. ${where}: each its capsule of 回数 (the count picked in it) and 記録, its wheel closed; no figure shown but a count picked`, c?.items.map((x) => [x.ctext, x.clabel, x.btext, x.digits, x.closed]));
  ok(c && c.items.every((x) => x.bullet === '"・"'), `${n}. ${where}: each with its 「・」`, c?.items.map((x) => x.bullet));
  ok(c && c.items.every((x, i, a) => i === 0 || x.top >= a[i - 1].bottom - 1) && new Set(c.items.map((x) => x.left)).size === 1, `${n}. ${where}: one a line, not side by side`, c?.items);
  ok(c && c.items.every((x) => x.bh >= 44 && x.ch >= 44 && x.one && x.name) && new Set(c.items.map((x) => x.right)).size === 1, `${n}. ${where}: each tall enough to tap, its capsule and 記録 on one line at the same right, its name on that line or just above it`, c?.items.map((x) => [x.word, x.bh, x.ch, x.one, x.name, x.right]));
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

  // 4. スクワット put in (20 picked on its wheel, 記録): its set in; then ヒップリフト; no day's line (2026-12-08); the list still the
  // 8, one a line (the two capsules saying 20回, the wheels closed)
  const quick = async (name, n) => { await pickQuick(p, name, n); await p.click(`#dt13Quick button[aria-label="${name}を記録する"]`); };
  await quick("スクワット", 20); await wait(p, 600);
  let ws = await ls(p, "workouts");
  ok(ws.length === 1 && ws[0].date === today && ws[0].type === "筋トレ" && ws[0].exercise === "スクワット" && ws[0].reps === 20 && ws[0].sets === 1, "4. スクワット put in: 20 回 × 1 セット in", ws);
  ok(!/すきま運動：/.test((await txt(p, "#dt13Quick")) || ""), "4. no day's line (taken out 2026-12-08)", await txt(p, "#dt13Quick"));
  await quick("ヒップリフト", 20); await wait(p, 600);
  ws = await ls(p, "workouts");
  ok(ws.length === 2 && ws.some((w) => w.exercise === "ヒップリフト" && w.reps === 20 && w.sets === 1) && !/すきま運動：/.test((await txt(p, "#dt13Quick")) || ""), "4. ヒップリフト too; no day's line", [ws, await txt(p, "#dt13Quick")]);
  const c = await look(p);
  check(4, c, "after them", { スクワット: 20, ヒップリフト: 20 });
  ok(await p.evaluate(() => document.getElementById("dt13Quick").lastElementChild.classList.contains("dt13-quick-list")), "4. the card ends at the list (no day's line under it)");

  // 5. no errors; the real notification server never asked
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
