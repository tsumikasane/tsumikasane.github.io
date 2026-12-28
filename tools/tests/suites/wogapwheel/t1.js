// 運動 (the user's call, 2026-12-05, asked twice: 「すきま運動の運動回数入力はドラムロール式に修正して」; typed in till then,
// wogapcount): by each move a grey capsule, as ランニング's 距離 and 時間 are, 回数 till one is picked, and 記録 beside it.
// The capsule (or the name) pressed opens its wheel under the row, 1 to 100 with 回 beside the band; again, it closes; one
// open at a time. The one in the band taken as it opens, said in the capsule (○回); it starts on the one picked before,
// else the move's last put in as 1 セット (a workout of 3 sets not counted), else 10; one put in before past 100, on the
// wheel too. A flick that comes to rest, the arrow keys, PageDown, Home, End and a row pressed each pick a row. 記録 puts
// that many × 1 セット in, puts the wheel away and keeps the count: 記録 again, the same in again. 記録 with none picked:
// nothing put in, 回数を選んでください。 said, its wheel opened. Names for screen readers (スクワットの回数、12回), and
// whether it is open. 320 wide: within the card, no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-05";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
// put in before: 腕立て伏せ as 1 セット twice (its last 18), and a workout of it, 3 sets of 12, after them (not a すきま運動's);
// クランチ 150 as 1 セット, past the wheel's 100
const OLD = [
  { id: "u1", date: "2026-12-03", type: "筋トレ", exercise: "腕立て伏せ", reps: 15, sets: 1, createdAt: T("2026-12-03", 7) },
  { id: "u2", date: "2026-12-04", type: "筋トレ", exercise: "腕立て伏せ", reps: 18, sets: 1, createdAt: T("2026-12-04", 7) },
  { id: "u3", date: "2026-12-04", type: "筋トレ", exercise: "腕立て伏せ", reps: 12, sets: 3, createdAt: T("2026-12-04", 20) },
  { id: "c1", date: "2026-12-02", type: "筋トレ", exercise: "クランチ", reps: 150, sets: 1, createdAt: T("2026-12-02", 7) }];
const DATA = { workouts: OLD, weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }] };
const MOVES = ["スクワット", "腕立て伏せ", "クランチ", "ランジ", "バックエクステンション", "レッグレイズ", "カーフレイズ", "ヒップリフト"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const line = (p) => p.evaluate(() => document.querySelector("#dt13Quick > p")?.textContent ?? null); // (none since 2026-12-08)
const pill = (i) => `#dt13QuickPill${i}`;
const press = (name) => `#dt13Quick button[aria-label="${name}を記録する"]`;
// a row of the list as it shows: its capsule (words, name, open or not, the box it opens, grey, its reach), 記録, and its
// wheel (shown, its rows, the one picked and whether it is in the band, the unit, its names, where it is)
const row = (p, i) => p.evaluate((i) => {
  const li = document.querySelectorAll("#dt13Quick .dt13-quick-list > li")[i], b = li.querySelector(".dt13-quick-pill"), rec = li.querySelector(".dt13-quick-pick"), w = li.querySelector(".dt13-quick-wheel");
  const col = w.querySelector(".wheel-col"), band = w.querySelector(".wheel-band"), on = col?.querySelector(".wheel-item.on"), br = b.getBoundingClientRect(), rr = rec.getBoundingClientRect(), a = getComputedStyle(b, "::after");
  const sel = col ? [...col.querySelectorAll('[role="option"][aria-selected="true"]')].map((o) => o.textContent) : [];
  const mid = (r) => (r.top + r.bottom) / 2, probe = document.body.appendChild(Object.assign(document.createElement("div"), { style: "background: var(--fill)" })), fill = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return { name: [...(li.querySelector(".dt13-quick-name")?.childNodes || [])].filter((n) => !n.classList?.contains("dt13-quick-way")).map((n) => n.textContent).join(""), text: b.textContent, label: b.getAttribute("aria-label"), expanded: b.getAttribute("aria-expanded"), controls: b.getAttribute("aria-controls"), boxId: w.id,
    grey: getComputedStyle(b).backgroundColor === fill, muted: b.classList.contains("none"),
    reach: Math.round(br.height - parseFloat(a.top) - parseFloat(a.bottom)), recH: Math.round(rr.height), oneLine: Math.abs(mid(br) - mid(rr)) <= 2 && br.right <= rr.left, rec: rec.textContent,
    open: !w.hidden, kids: w.children.length, rows: col ? [...col.querySelectorAll('[role="option"]')].map((o) => Number(o.textContent)) : null, sel, on: on ? Number(on.textContent) : null,
    inBand: !!(on && band && Math.abs(mid(on.getBoundingClientRect()) - mid(band.getBoundingClientRect())) <= 2), unit: w.querySelector(".wo-wheel-unit")?.textContent ?? null,
    group: w.querySelector('.wheel[role="group"]')?.getAttribute("aria-label") ?? null, list: col?.getAttribute("role") ?? null, listName: col?.getAttribute("aria-label") ?? null,
    active: col ? document.getElementById(col.getAttribute("aria-activedescendant") || "")?.textContent ?? null : null,
    below: !w.hidden && w.getBoundingClientRect().top >= Math.max(br.bottom, rr.bottom) - 1, inCard: !w.hidden && w.getBoundingClientRect().right <= document.getElementById("dt13Quick").getBoundingClientRect().right + 1 };
}, i);
const status = async (p) => ((await p.textContent("#status")) || "").trim();
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 900);
  await p.evaluate(() => document.getElementById("dt13Quick")?.scrollIntoView({ block: "start" })); await wait(p, 300);

  // 1. each move: its grey capsule saying 回数 (none picked; a reach of 44), 記録 beside it on its line; every wheel closed;
  // no figure anywhere in the list
  let rs = [];
  for (let i = 0; i < 8; i++) rs.push(await row(p, i));
  ok(J(rs.map((r) => r.name)) === J(MOVES), "1. the 8 moves, in order", rs.map((r) => r.name));
  ok(rs.every((r, i) => r.text === "回数" && r.muted && r.grey && r.label === `${MOVES[i]}の回数、なし` && r.expanded === "false" && r.controls === r.boxId && r.reach >= 44), "1. each a grey capsule, 回数 in grey, named, closed, a reach of 44", rs.map((r) => [r.text, r.muted, r.grey, r.label, r.expanded, r.reach]));
  ok(rs.every((r) => r.rec === "記録" && r.recH >= 44 && r.oneLine), "1. 記録 beside it, on its line", rs.map((r) => [r.rec, r.recH, r.oneLine]));
  ok(rs.every((r) => !r.open && r.kids === 0), "1. every wheel closed", rs.map((r) => [r.open, r.kids]));
  ok(!/[0-9０-９]/.test(await p.evaluate(() => document.querySelector("#dt13Quick .dt13-quick-list").innerText)), "1. no figure anywhere in the list");

  // 2. スクワット's capsule pressed: its wheel under the row, 1 to 100 and 回; nothing put in before, so on 10, taken at once
  await p.click(pill(0)); await wait(p, 500);
  let r = await row(p, 0);
  ok(r.open && r.expanded === "true" && r.below && r.inCard, "2. its wheel open, under the row, in the card", r);
  ok(J(r.rows) === J(Array.from({ length: 100 }, (_, j) => j + 1)) && r.unit === "回", "2. 1 to 100, 回 beside it", [r.rows?.length, r.rows?.[0], r.rows?.at(-1), r.unit]);
  ok(r.on === 10 && r.inBand && J(r.sel) === J(["10"]) && r.active === "10", "2. on 10, in the band, picked (for screen readers too)", r);
  ok(r.text === "10回" && !r.muted && r.label === "スクワットの回数、10回", "2. taken as it opens: 10回 in the capsule", [r.text, r.label]);
  ok(r.group === "スクワットの回数" && r.list === "listbox" && r.listName === "回数", "2. named for screen readers", [r.group, r.list, r.listName]);

  // 3. a flick that comes to rest on 23; the arrow keys (24), PageDown (29), up (28), Home (1), End (100); a row pressed (3)
  await p.evaluate(() => { document.querySelector("#dt13QuickWheel0 .wheel-col").scrollTop = 22 * 54; // (a row 54 high since 2026-12-27, 案B; 40 before)
    }); await wait(p, 500);
  r = await row(p, 0);
  ok(r.on === 23 && r.inBand && r.text === "23回" && r.label === "スクワットの回数、23回", "3. a flick come to rest: 23 picked", [r.on, r.inBand, r.text]);
  await p.focus("#dt13QuickWheel0 .wheel-col");
  const keys = [["ArrowDown", 24], ["PageDown", 29], ["ArrowUp", 28], ["Home", 1], ["End", 100]];
  for (const [k, v] of keys) {
    await p.keyboard.press(k); await wait(p, 150);
    r = await row(p, 0);
    ok(r.on === v && r.inBand && r.text === `${v}回` && J(r.sel) === J([String(v)]), `3. ${k}: ${v}`, [r.on, r.inBand, r.text, r.sel]);
  }
  await p.keyboard.press("Home"); await wait(p, 150);
  await p.click("#dt13QuickWheel0 .wheel-item:nth-child(3)"); await wait(p, 700);
  r = await row(p, 0);
  ok(r.on === 3 && r.inBand && r.text === "3回", "3. row 3 pressed: 3", [r.on, r.inBand, r.text]);

  // 4. another's pressed (腕立て伏せ): スクワット's closed, its 3 kept; 腕立て伏せ's on its last as 1 セット, 18 (not the 12 of
  // the workout of 3 sets after it); pressed again, it closes, its 18 kept
  await p.click(pill(1)); await wait(p, 500);
  const r0 = await row(p, 0); r = await row(p, 1);
  ok(!r0.open && r0.kids === 0 && r0.expanded === "false" && r0.text === "3回", "4. スクワット's closed, its 3回 kept", [r0.open, r0.kids, r0.expanded, r0.text]);
  ok(r.open && r.on === 18 && r.inBand && r.text === "18回", "4. 腕立て伏せ's open, on its last 1 セット: 18", [r.open, r.on, r.text]);
  ok((await p.$$eval("#dt13Quick .dt13-quick-wheel", (l) => l.filter((w) => !w.hidden).length)) === 1, "4. one open at a time");
  await p.click(pill(1)); await wait(p, 400);
  r = await row(p, 1);
  ok(!r.open && r.expanded === "false" && r.text === "18回", "4. pressed again: closed, 18回 kept", [r.open, r.expanded, r.text]);

  // 5. クランチ, 150 put in before: on 150, its wheel to 150; opened by its name pressed
  await p.click("#dt13Quick label[for='dt13QuickPill2']"); await wait(p, 500);
  r = await row(p, 2);
  ok(r.open && r.on === 150 && r.inBand && r.rows.length === 150 && r.rows.at(-1) === 150 && r.text === "150回", "5. its name pressed: open, on 150, the wheel to 150", [r.open, r.on, r.rows?.length, r.text]);

  // 6. 記録 (スクワット, 3 picked): 3 × 1 セット in, not said (since 2026-12-17); the wheel put away (クランチ's, open, too); the count kept; 記録
  // again, 3 more; no day's line (taken out at the user's call, 2026-12-08)
  await p.click(press("スクワット")); await wait(p, 600);
  let ws = (await ls(p, "workouts")).filter((w) => !OLD.some((o) => o.id === w.id));
  ok(ws.length === 1 && ws[0].date === DAY && ws[0].type === "筋トレ" && ws[0].exercise === "スクワット" && ws[0].reps === 3 && ws[0].sets === 1, "6. スクワット 3 × 1 セット in", ws);
  ok(!/を記録しました/.test(await status(p)), "6. not said (「スクワット 3回を記録しました」 taken out at the user's call, 2026-12-17)", await status(p));
  r = await row(p, 2);
  ok(!r.open && r.expanded === "false", "6. the open wheel put away", [r.open, r.expanded]);
  r = await row(p, 0);
  ok(r.text === "3回" && !r.open, "6. スクワット's 3回 kept", [r.text, r.open]);
  await p.click(press("スクワット")); await wait(p, 600);
  ws = (await ls(p, "workouts")).filter((w) => !OLD.some((o) => o.id === w.id));
  ok(ws.length === 2 && ws.every((w) => w.exercise === "スクワット" && w.reps === 3 && w.sets === 1), "6. 記録 again: 3 more in", ws);
  ok((await line(p)) === null, "6. no day's line", await line(p));
  const all = await ls(p, "workouts");
  ok(OLD.every((o) => all.some((w) => w.id === o.id && w.date === o.date && w.exercise === o.exercise && w.reps === o.reps && w.sets === o.sets)), "6. what was put in before kept as it was", all);

  // 7. 記録 with none picked (ランジ): nothing put in, said, its wheel open, on 10 (taken); then 記録: 10 in
  await p.click(press("ランジ")); await wait(p, 500);
  ok((await ls(p, "workouts")).length === OLD.length + 2, "7. none picked: nothing put in");
  ok((await status(p)) === "回数を選んでください。", "7. 回数を選んでください。", await status(p));
  r = await row(p, 3);
  ok(r.open && r.expanded === "true" && r.on === 10 && r.inBand && r.text === "10回", "7. its wheel open, on 10, taken", [r.open, r.on, r.text]);
  await p.click(press("ランジ")); await wait(p, 600);
  ok((await ls(p, "workouts")).some((w) => w.exercise === "ランジ" && w.reps === 10 && w.sets === 1 && w.date === DAY), "7. then 記録: ランジ 10 in");
  ok((await line(p)) === null, "7. no day's line", await line(p));

  // 8. 320 wide: a wheel open (ヒップリフト), under its row and in the card; capsule and 記録 on one line; no sideways scroll
  await p.setViewportSize({ width: 320, height: 700 }); await wait(p, 500);
  await p.click(pill(7)); await wait(p, 600);
  r = await row(p, 7);
  const side = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(r.open && r.below && r.inCard && r.oneLine && r.on === 10 && r.inBand && side <= 0, "8. 320 wide: under its row, in the card, on one line, no sideways scroll", { r, side });

  // 9. no errors; the real notification server never asked
  ok(!p.errs.length && !p.real.length, "9. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
