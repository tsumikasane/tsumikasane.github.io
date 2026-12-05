// 運動 (the user's call, 2026-12-04, asked twice: 「運動ページのすきま運動について、横に並べるのではなく縦に箇条書きに修正して」):
// すきま運動's 8 moves as a 箇条書き, one a line, never side by side, though there is room. On a phone, at 320 wide and on a
// wide screen: a list of the 8, in order, each with its 「・」, each below the one before and all starting at the same left,
// tall enough to tap; no sideways scroll. One put in puts its set in (1 セット), the day's line says so, and the list stays
// one; no errors; the real notification server never asked. (Its set figure, スクワット 20回 and so on, and the row pressed
// to put that in: taken out at the user's call, 2026-12-05, tools/REMOVED.md; a 回数 typed in and 記録 instead: each row
// its field, empty, 回 and 記録 on one line, at the same right, and its name on that line or just above it; wogapcount)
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
// the card as it shows: its list and each row (the move's name, its button's and field's labels, the field's value and
// its 回, any figure in the row's words, its 「・」, where the row is, how tall its button and field are, the field, 回 and
// button on one line, the name on that line or above it), and how far the page goes sideways
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("dt13Quick"), list = box?.querySelector("ul.dt13-quick-list");
  if (!list) return null;
  const mid = (r) => (r.top + r.bottom) / 2;
  const items = [...list.children].map((li) => {
    const b = li.querySelector("button"), f = li.querySelector("input"), u = li.querySelector(".unit"), nm = li.querySelector(".dt13-quick-name"), r = li.getBoundingClientRect();
    const br = b?.getBoundingClientRect(), fr = f?.getBoundingClientRect(), ur = u?.getBoundingClientRect(), nr = nm?.getBoundingClientRect();
    return { tag: li.tagName, buttons: li.querySelectorAll("button").length, fields: li.querySelectorAll("input").length, word: nm ? nm.innerText.trim() : null, label: b?.getAttribute("aria-label") ?? null,
      flabel: f?.getAttribute("aria-label") ?? null, type: f?.type ?? null, value: f?.value ?? null, unit: u?.textContent ?? null, btext: b?.innerText.trim() ?? null, digits: /[0-9０-９]/.test(li.innerText), bullet: getComputedStyle(li, "::before").content,
      top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: br ? Math.round(br.right) : null, bh: br ? Math.round(br.height) : 0, fh: fr ? Math.round(fr.height) : 0,
      one: !!(br && fr && ur && Math.abs(mid(fr) - mid(br)) <= 2 && Math.abs(mid(ur) - mid(br)) <= 3 && fr.right <= ur.left + 1 && ur.right <= br.left + 1),
      name: !!(nr && fr && (Math.abs(mid(nr) - mid(fr)) <= 3 && nr.right <= fr.left || nr.bottom <= fr.top + 1)) };
  });
  return { tag: list.tagName, items, others: box.querySelectorAll("button").length - list.querySelectorAll("button").length, side: document.documentElement.scrollWidth - innerWidth };
});
const check = (n, c, where) => {
  ok(c && c.tag === "UL" && c.items.length === 8 && c.items.every((x) => x.tag === "LI" && x.buttons === 1 && x.fields === 1) && J(c.items.map((x) => x.word)) === J(MOVES) && J(c.items.map((x) => x.label)) === J(MOVES.map((m) => m + "を記録する")) && c.others === 0, `${n}. ${where}: a list of the 8, in order, a button and a field each`, c);
  ok(c && c.items.every((x, i) => x.flabel === MOVES[i] + "の回数" && x.type === "number" && x.value === "" && x.unit === "回" && x.btext === "記録" && !x.digits), `${n}. ${where}: each its 回数 to type in, empty, 回 and 記録; no figure shown`, c?.items.map((x) => [x.flabel, x.type, x.value, x.unit, x.btext, x.digits]));
  ok(c && c.items.every((x) => x.bullet === '"・"'), `${n}. ${where}: each with its 「・」`, c?.items.map((x) => x.bullet));
  ok(c && c.items.every((x, i, a) => i === 0 || x.top >= a[i - 1].bottom - 1) && new Set(c.items.map((x) => x.left)).size === 1, `${n}. ${where}: one a line, not side by side`, c?.items);
  ok(c && c.items.every((x) => x.bh >= 44 && x.fh >= 44 && x.one && x.name) && new Set(c.items.map((x) => x.right)).size === 1, `${n}. ${where}: each tall enough to tap, its field, 回 and 記録 on one line at the same right, its name on that line or just above it`, c?.items.map((x) => [x.word, x.bh, x.fh, x.one, x.name, x.right]));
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

  // 4. スクワット put in (20 typed in, 記録): its set in, said; then ヒップリフト, said after it; the list still the 8, one a line
  const quick = async (name, n) => { await p.fill(`#dt13Quick input[aria-label="${name}の回数"]`, String(n)); await p.click(`#dt13Quick button[aria-label="${name}を記録する"]`); };
  await quick("スクワット", 20); await wait(p, 600);
  let ws = await ls(p, "workouts");
  ok(ws.length === 1 && ws[0].date === today && ws[0].type === "筋トレ" && ws[0].exercise === "スクワット" && ws[0].reps === 20 && ws[0].sets === 1, "4. スクワット put in: 20 回 × 1 セット in", ws);
  ok(/きょうのすきま運動：スクワット 20回/.test((await txt(p, "#dt13Quick")) || ""), "4. the day's line says so", await txt(p, "#dt13Quick"));
  await quick("ヒップリフト", 20); await wait(p, 600);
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
