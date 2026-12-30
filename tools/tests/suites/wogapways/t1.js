// 運動 (the user's call, 2026-12-29: 「すきま運動に運動強度別の選択肢を選べるようにして。例えば腕立て伏せなら膝付き腕立て伏せと普通の
// 腕立て伏せと壁つき腕立て伏せみたいに強度を変えた選択肢を選べるようにして」): under each すきま運動's name the 強度 it is on (ふつう till
// another is done), and, the name or the capsule pressed, its ways over the wheel, light to heavy, with one dot more each.
// One pressed is the one on: said under the name, by the capsule and by 記録 for screen readers, and put in as that 種目
// (膝つき腕立て伏せ). Each way its own count: the one picked, else its last put in, else the count the wheel was on; the
// wheel turned by hand first, that count kept. ふつう puts the move in as before. Opened again, the way last put in is the
// one on. 部位ごとのセット数 counts a way in its move's 部位 (スーパーマン in 背中). 320 wide and in the dark: all within the
// card, no way's word cut. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const DAY = "2026-12-05";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
// 腕立て伏せ 18 the 3rd; ニータッチクランチ 25 the 4th, after クランチ 30 the 3rd; a workout of 3 sets (not a すきま運動's) of
// 片足カーフレイズ
const OLD = [
  { id: "u1", date: "2026-12-03", type: "筋トレ", exercise: "腕立て伏せ", reps: 18, sets: 1, createdAt: T("2026-12-03", 7) },
  { id: "c1", date: "2026-12-03", type: "筋トレ", exercise: "クランチ", reps: 30, sets: 1, createdAt: T("2026-12-03", 8) },
  { id: "c2", date: "2026-12-04", type: "筋トレ", exercise: "ニータッチクランチ", reps: 25, sets: 1, createdAt: T("2026-12-04", 7) },
  { id: "k1", date: "2026-12-04", type: "筋トレ", exercise: "片足カーフレイズ", reps: 12, sets: 3, createdAt: T("2026-12-04", 20) }];
// a menu of its own: 腕立て伏せ 3 sets in 胸, バックエクステンション 3 in 背中, on 月曜
const MENU = { id: "woMenu", updatedAt: T("2026-12-01", 7), days: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ theme: "", km: 0, run: "", moves: d === 1 ? [["胸", "腕立て伏せ", 3, "15回"], ["背中", "バックエクステンション", 3, "15回"]] : [] })), notes: [] };
const DATA = { settings: [MENU], workouts: OLD, weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }] };
const WAYS = {
  スクワット: [["椅子", "椅子スクワット"], ["ふつう", "スクワット"], ["ジャンプ", "ジャンプスクワット"]],
  腕立て伏せ: [["壁つき", "壁つき腕立て伏せ"], ["膝つき", "膝つき腕立て伏せ"], ["ふつう", "腕立て伏せ"], ["足上げ", "足上げ腕立て伏せ"]],
  クランチ: [["ニータッチ", "ニータッチクランチ"], ["ふつう", "クランチ"], ["バイシクル", "バイシクルクランチ"]],
  ランジ: [["バック", "バックランジ"], ["ふつう", "ランジ"], ["ジャンプ", "ジャンプランジ"]],
  バックエクステンション: [["手つき", "手つきバックエクステンション"], ["ふつう", "バックエクステンション"], ["スーパーマン", "スーパーマン"]],
  レッグレイズ: [["膝曲げ", "膝曲げレッグレイズ"], ["ふつう", "レッグレイズ"], ["V字", "V字腹筋"]],
  カーフレイズ: [["座って", "座ってカーフレイズ"], ["ふつう", "カーフレイズ"], ["片足", "片足カーフレイズ"]],
  ヒップリフト: [["ハーフ", "ハーフヒップリフト"], ["ふつう", "ヒップリフト"], ["片足", "片足ヒップリフト"]] };
const MOVES = Object.keys(WAYS);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const pill = (i) => `#dt13QuickPill${i}`;
const way = (i, word) => `#dt13QuickWheel${i} .dt13-quick-ways button:has-text("${word}")`;
const pick = (i) => `#dt13Quick .dt13-quick-list > li:nth-child(${i + 1}) .dt13-quick-pick`;
const row = (p, i) => p.evaluate((i) => {
  const li = document.querySelectorAll("#dt13Quick .dt13-quick-list > li")[i], b = li.querySelector(".dt13-quick-pill"), w = li.querySelector(".dt13-quick-wheel"), g = w.querySelector(".dt13-quick-ways"), card = document.getElementById("dt13Quick").getBoundingClientRect();
  const nm = li.querySelector(".dt13-quick-name"), sub = nm.querySelector(".dt13-quick-way"), rec = li.querySelector(".dt13-quick-pick"), on = w.querySelector(".wheel-item.on"), band = w.querySelector(".wheel-band");
  const mid = (e) => { const r = e.getBoundingClientRect(); return (r.top + r.bottom) / 2; };
  return { name: nm.textContent.slice(0, nm.textContent.length - (sub?.textContent.length || 0)), sub: sub?.textContent ?? null, subUnder: !!sub && sub.getClientRects().length > 0, text: b.textContent, label: b.getAttribute("aria-label"), rec: rec.getAttribute("aria-label"),
    open: !w.hidden, wheels: w.querySelectorAll(".wheel").length, on: on ? Number(on.textContent) : null, inBand: !!(on && band && Math.abs(mid(on) - mid(band)) <= 2), wheelName: w.querySelector(".wheel")?.getAttribute("aria-label") ?? null,
    group: g?.getAttribute("aria-label") ?? null, overWheel: !!g && g.getBoundingClientRect().bottom <= w.querySelector(".wheel").getBoundingClientRect().top + 1,
    ways: g ? [...g.querySelectorAll("button")].map((x) => { const r = x.getBoundingClientRect(), t = x.querySelector("span").getBoundingClientRect(); return { word: x.querySelector("span").textContent, label: x.getAttribute("aria-label"), on: x.getAttribute("aria-pressed") === "true", dots: x.querySelectorAll("i.on").length, all: x.querySelectorAll("i").length, h: Math.round(r.height), fits: t.left >= r.left - 0.5 && t.right <= r.right + 0.5 && r.right <= card.right, top: Math.round(r.top) }; }) : null };
}, i);
const onWay = (r) => r.ways?.filter((w) => w.on).map((w) => w.word);
const added = async (p) => (await ls(p, "workouts")).filter((w) => !OLD.some((o) => o.id === w.id)).sort((a, b) => a.createdAt - b.createdAt);
const open = async (b, opt = {}) => {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...opt });
  p.setDefaultTimeout(8000); p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 900);
  await p.evaluate(() => document.getElementById("dt13Quick")?.scrollIntoView({ block: "start" })); await wait(p, 300);
  return p;
};
(async () => {
  const b = await chromium.launch();
  let p = await open(b);

  // 1. each move: under its name ふつう, but クランチ, whose last put in was ニータッチ (片足カーフレイズ's 3 sets not counted)
  let rs = [];
  for (let i = 0; i < 8; i++) rs.push(await row(p, i));
  ok(J(rs.map((r) => r.name)) === J(MOVES), "1. the 8 moves, in order", rs.map((r) => r.name));
  ok(J(rs.map((r) => r.sub)) === J(["ふつう", "ふつう", "ニータッチ", "ふつう", "ふつう", "ふつう", "ふつう", "ふつう"]) && rs.every((r) => r.subUnder), "1. the 強度 each is on: the way last put in, else ふつう", rs.map((r) => r.sub));
  ok(rs[1].rec === "腕立て伏せを記録する" && rs[1].label === "腕立て伏せの回数、なし" && rs[2].rec === "ニータッチクランチを記録する", "1. said by 記録 and the capsule too", [rs[1].rec, rs[1].label, rs[2].rec]);
  if (rs[1].sub === null) { console.log(`FAIL ${++fails}`); await b.close(); process.exit(1); }

  // 2. every move's ways, light to heavy, over its wheel, a dot more each, the one on pressed; each 44 high at least
  for (let i = 0; i < 8; i++) {
    await p.click(pill(i)); await wait(p, 300);
    const r = await row(p, i), want = WAYS[MOVES[i]];
    ok(r.open && r.overWheel && r.wheels === 1 && r.group === `${MOVES[i]}の強度` && J(r.ways.map((w) => w.word)) === J(want.map((w) => w[0])) && J(onWay(r)) === J([r.sub]), `2. ${MOVES[i]}: its ways, light to heavy, the one on pressed`, r);
    ok(r.ways.every((w, j) => w.dots === j + 1 && w.all === want.length && w.label === `${want[j][1]}、強度${want.length}段階の${j + 1}` && w.h >= 44 && w.fits) && new Set(r.ways.map((w) => w.top)).size === 1, `2. ${MOVES[i]}: a dot more each, named, on one line, none cut`, r.ways);
  }

  // 3. 腕立て伏せ, its name pressed: on its last, 18; 膝つき pressed: on 18 still (none of it put in before), said everywhere;
  // 記録: 膝つき腕立て伏せ 18 in
  await p.click("#dt13Quick label[for='dt13QuickPill1']", { position: { x: 10, y: 8 } }); await wait(p, 400);
  let r = await row(p, 1);
  ok(r.open && r.on === 18 && J(onWay(r)) === J(["ふつう"]), "3. its name pressed: open, ふつう, on its last put in, 18", r);
  await p.click(way(1, "膝つき")); await wait(p, 400);
  r = await row(p, 1);
  ok(r.sub === "膝つき" && J(onWay(r)) === J(["膝つき"]) && r.on === 18 && r.inBand && r.wheels === 1 && r.text === "18回", "3. 膝つき pressed: the one on, the count kept", r);
  ok(r.label === "膝つき腕立て伏せの回数、18回" && r.rec === "膝つき腕立て伏せを記録する" && r.wheelName === "膝つき腕立て伏せの回数", "3. the capsule, 記録 and the wheel named so", [r.label, r.rec, r.wheelName]);
  await p.click(pick(1)); await wait(p, 600);
  let ws = await added(p);
  ok(ws.length === 1 && ws[0].exercise === "膝つき腕立て伏せ" && ws[0].reps === 18 && ws[0].sets === 1 && ws[0].type === "筋トレ" && ws[0].date === DAY, "3. 記録: 膝つき腕立て伏せ 18 × 1 セット in", ws);
  r = await row(p, 1);
  ok(!r.open && r.sub === "膝つき" && r.text === "18回", "3. put away, 膝つき and its 18回 kept", r);

  // 4. the wheel turned by hand (to 7), then 壁つき: 7 kept; then ふつう and 記録: 腕立て伏せ as before
  await p.click(pill(1)); await wait(p, 400);
  await p.focus("#dt13QuickWheel1 .wheel-col"); await p.keyboard.press("Home"); for (let i = 0; i < 6; i++) await p.keyboard.press("ArrowDown");
  await wait(p, 200); await p.click(way(1, "壁つき")); await wait(p, 300);
  r = await row(p, 1);
  ok(r.on === 7 && r.inBand && r.text === "7回" && r.label === "壁つき腕立て伏せの回数、7回", "4. turned by hand, then 壁つき: 7 kept", r);
  await p.click(pick(1)); await wait(p, 500);
  await p.click(pill(1)); await wait(p, 400); await p.click(way(1, "ふつう")); await wait(p, 300);
  r = await row(p, 1);
  ok(r.on === 18 && r.text === "18回" && r.rec === "腕立て伏せを記録する", "4. opened again, ふつう: on its own 18", r);
  await p.click(pick(1)); await wait(p, 500);
  ws = await added(p);
  ok(J(ws.map((w) => [w.exercise, w.reps])) === J([["膝つき腕立て伏せ", 18], ["壁つき腕立て伏せ", 7], ["腕立て伏せ", 18]]), "4. 壁つき腕立て伏せ 7 and 腕立て伏せ 18 in", ws);

  // 5. クランチ: on ニータッチ's own 25; ふつう: its own 30
  await p.click(pill(2)); await wait(p, 400);
  r = await row(p, 2);
  ok(r.on === 25 && J(onWay(r)) === J(["ニータッチ"]), "5. クランチ: ニータッチ, on its own 25", r);
  await p.click(way(2, "ふつう")); await wait(p, 300);
  r = await row(p, 2);
  ok(r.on === 30 && r.inBand && r.sub === "ふつう", "5. ふつう: its own 30", r);

  // 6. バックエクステンション's スーパーマン, 10 in; the page opened again: スーパーマン on (last put in), 腕立て伏せ ふつう (its last),
  // カーフレイズ ふつう; the capsules 回数 again; 記録 with none picked asks, and opens with スーパーマン's 10
  await p.click(pill(4)); await wait(p, 400); await p.click(way(4, "スーパーマン")); await wait(p, 300);
  await p.click(pick(4)); await wait(p, 600);
  ws = await added(p);
  ok(ws.length === 4 && ws[3].exercise === "スーパーマン" && ws[3].reps === 10, "6. スーパーマン 10 in", ws);
  await p.reload(); await wait(p, 1000);
  rs = []; for (let i = 0; i < 8; i++) rs.push(await row(p, i));
  ok(rs[4].sub === "スーパーマン" && rs[1].sub === "ふつう" && rs[2].sub === "ニータッチ" && rs[6].sub === "ふつう" && rs.every((x) => x.text === "回数"), "6. opened again: the way last put in is on", rs.map((x) => [x.sub, x.text]));
  await p.click(pick(4)); await wait(p, 500);
  r = await row(p, 4);
  ok((await added(p)).length === 4 && ((await p.textContent("#status")) || "").trim() === "回数を選んでください。" && r.open && r.on === 10 && J(onWay(r)) === J(["スーパーマン"]), "6. none picked: nothing in, asked for, opened on its 10", r);

  // 7. a way's sets in its move's 部位 (those not in the menu too since 2026-12-30): the 7 days (the menu's 部位): 胸 4 of 3 (膝つき, 壁つき, and ふつう twice), 背中 1 of 3
  // (スーパーマン), the ones not in the menu その他, as before (5); the 8 weeks' this week: 脚 3 (片足カーフレイズ), 胸 4, 背中 1,
  // 体幹 2 (クランチ both ways)
  const seven = await p.$$eval("#woPartsList .wo-part", (l) => Object.fromEntries(l.map((x) => [x.querySelector(".wo-part-name").textContent, x.querySelector(".num").textContent])));
  ok(seven["胸"] === "4 / 3 セット" && seven["背中"] === "1 / 3 セット" && seven["体幹"] === "2 セット" && seven["脚"] === "3 セット" && !("その他" in seven), "7. 部位ごとのセット数（7日間）: each way in its move's 部位", seven);
  const eight = await p.$$eval("#dt16Parts tbody tr", (l) => Object.fromEntries(l.map((x) => [x.querySelector("th").textContent, x.querySelector("td.now").textContent])));
  ok(eight["胸"] === "4" && eight["背中"] === "1" && eight["体幹"] === "2" && eight["脚"] === "3", "7. 部位ごとのセット数の推移: so too", eight);
  ok(!p.errs.length && !p.real.length, "7. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 8. 320 wide, in the dark: every move's ways within the card, none cut; the 強度 beside or under the name; no sideways scroll
  p = await open(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  const bad = [];
  for (let i = 0; i < 8; i++) { await p.click(pill(i)); await wait(p, 250); r = await row(p, i); if (!r.ways.every((w) => w.fits && w.h >= 44) || new Set(r.ways.map((w) => w.top)).size !== 1 || !r.subUnder) bad.push([MOVES[i], r.ways]); }
  ok(!bad.length && await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, "8. 320 wide: every way whole, on one line, no sideways scroll", bad);
  ok(!p.errs.length && !p.real.length, "8. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
