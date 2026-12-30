// つみかさね's 記録 page, the row over 数でしぼる's: 日付へ移る, 古い順にする and the kind's 多い順 (長い順にする, kcal の多い順にする…),
// each a light green capsule (the user's call, 2026-12-15: 「して」 on seeing them so; green words till then, the orders to
// the right). On each kind: btn tint, the accent's colour on its tint, as long as its words (日付へ移る with its calendar), 40
// tall with a 44 reach, its words whole, none on another, the row to the left with 「○○のページを開く」 and 数でしぼる's row.
// Pressed, as before: 古い順 ⇄ 新しい順, 日付へ移る's date field under the whole capsule (a day picked, its row lit), the
// kind's 多い順 ⇄ 日付の順にもどす (古い順にする put away meanwhile, its place kept: the button pressed stays where it is). A kind with one day of records: no row, as before. The
// same at 320 wide, dark. No sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-14";
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const JDAYS = ["2026-12-13", "2026-12-12", "2026-12-10", "2026-12-08"], JTEXT = ["例のメモ", "例のメモB", "ストレッチをした", "読書を少し"];
const D1 = "2026-12-13", D2 = "2026-12-12";
const DATA = {
  journal: JDAYS.map((d, i) => ({ id: d, date: d, text: JTEXT[i], createdAt: T(d, "21:00") })),
  meals: [{ id: "m1", date: D1, slot: "昼食", text: "カレー", kcal: 800, createdAt: T(D1, "12:15") }, { id: "m2", date: D2, slot: "昼食", text: "うどん", kcal: 500, createdAt: T(D2, "12:00") }],
  workouts: [{ id: "w1", date: D1, type: "ランニング", minutes: 30, createdAt: T(D1, "07:00") }, { id: "w2", date: D2, type: "ランニング", minutes: 20, createdAt: T(D2, "07:00") }],
  weights: [{ id: D1, kg: 60.2, createdAt: T(D1, "07:00") }, { id: D2, kg: 60.8, createdAt: T(D2, "07:00") }],
  study: [{ id: "s1", date: D1, minutes: 60, note: "単語", createdAt: T(D1, "20:00") }, { id: "s2", date: D2, minutes: 30, note: "単語", createdAt: T(D2, "20:00") }],
  routines: [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-01", "09:00") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-01", "09:00") }],
  routineDays: [{ id: D1, date: D1, done: ["r1", "r2"] }, { id: D2, date: D2, done: ["r1"] }],
  expenses: [{ id: "x1", date: D1, kind: "out", category: "食費", amount: 900, memo: "例のメモ", createdAt: T(D1, "12:20") }, { id: "x2", date: D2, kind: "out", category: "食費", amount: 500, memo: "例のメモB", createdAt: T(D2, "12:20") }],
};
// (the same with からだ on one day only: its row stays away)
const DATA1 = { ...DATA, weights: [DATA.weights[0]] };
// each kind's own order, as its button says it
const RANK = { 日記: "長い順", 食事: "kcal の多い順", 運動: "時間の長い順", からだ: "重い順", 勉強: "時間の長い順", ルーティーン: "できた数の多い順", 家計簿: "支出の多い順" };
const wait = (p, ms) => p.waitForTimeout(ms);
const toList = async (p) => {
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 800);
  await p.locator('#sumCards .sum-open[data-kind="journal"]').click(); await wait(p, 800);
};
const pick = async (p, label) => {
  await p.evaluate((label) => [...document.querySelectorAll("#rec6Kinds button")].find((x) => x.textContent === label)?.click(), label);
  await wait(p, 600);
};
// the row's three (classes, colours, size, reach, roundness, words whole, where, what a press lands on), the lefts of the
// page button and of 数でしぼる's row, overlaps
const look = async (p) => {
  await p.evaluate(() => window.scrollTo(0, 0)); await wait(p, 150);
  return p.evaluate(() => {
    const R = Math.round, probe = document.createElement("span"); document.body.append(probe);
    probe.style.color = "var(--accent)"; const accent = getComputedStyle(probe).color; probe.remove();
    const box = (b) => {
      const r = b.getBoundingClientRect(), cs = getComputedStyle(b), af = getComputedStyle(b, "::after");
      const go = b.tagName === "LABEL", field = go ? b.querySelector("input") : null, icon = go ? b.querySelector("svg")?.getBoundingClientRect() : null;
      const g = document.createRange(); g.selectNodeContents(go ? b.querySelector("span") : b); const q = g.getBoundingClientRect();
      const fr = field?.getBoundingClientRect();
      // the reach: 2px over and under by ::after, or (日付へ移る) by the date field itself
      const reach = go ? R(fr.height) : R(r.height - parseFloat(af.top || 0) - parseFloat(af.bottom || 0));
      const want = go ? field : b, cx = r.left + r.width / 2;
      return { text: b.textContent.trim(), tag: b.tagName, cls: b.className, color: cs.color, bg: cs.backgroundColor,
        top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: R(r.height), reach,
        round: parseFloat(cs.borderTopLeftRadius) >= Math.min(r.height / 2, 20) - 1,
        // as long as its words: 16 each side, or (with the calendar) 12 + 18 + 6 before and 16 after
        fits: Math.abs(r.width - q.width - (go ? 52 : 32)) <= 2,
        cut: q.left < r.left - 0.5 || q.right > r.right + 0.5 || q.top < r.top - 0.5 || q.bottom > r.bottom + 0.5 || (!!icon && (icon.left < r.left - 0.5 || icon.right > q.left + 0.5)),
        inView: r.left >= 0 && r.right <= innerWidth,
        calendar: go ? !!b.querySelector('svg use[href="#i-calendar"]') : null,
        covers: !fr || (fr.left <= r.left + 0.5 && fr.right >= r.right - 0.5 && fr.top <= r.top + 0.5 && fr.bottom >= r.bottom - 0.5),
        hit: document.elementFromPoint(cx, r.top + r.height / 2) === want && document.elementFromPoint(cx, r.top - 1) === want && document.elementFromPoint(cx, r.bottom + 1) === want
          && document.elementFromPoint(r.left + 3, r.top + r.height / 2) === want && document.elementFromPoint(r.right - 3, r.top + r.height / 2) === want };
    };
    const row = document.getElementById("rec2Tools");
    // (one put away with its place kept, visibility: hidden, is not among them: kept, below)
    const all = [...row.querySelectorAll("label, button")].filter((x) => x.getClientRects().length), away = all.filter((x) => getComputedStyle(x).visibility === "hidden");
    const bs = all.filter((x) => !away.includes(x)).map(box);
    let overlap = 0, tight = 0;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], c = bs[j], sameLine = Math.abs(a.top - c.top) < 2;
      if (a.left < c.right - 0.5 && c.left < a.right - 0.5 && a.top < c.bottom - 0.5 && c.top < a.bottom - 0.5) overlap++;
      else if (sameLine ? Math.min(Math.abs(c.left - a.right), Math.abs(a.left - c.right)) < 4 : Math.min(Math.abs(c.top - a.bottom), Math.abs(a.top - c.bottom)) < 4) tight++;
    }
    const page = document.getElementById("recListPage")?.getBoundingClientRect();
    const low = [...document.querySelectorAll(".rec3-tools button")].filter((x) => x.getClientRects().length).map((x) => x.getBoundingClientRect());
    const firstLeft = bs.length ? Math.min(...bs.map((b) => b.left)) : null;
    return { accent, bs, overlap, tight, shown: !row.hidden && row.getClientRects().length > 0,
      aligned: !!page && firstLeft !== null && Math.abs(firstLeft - page.left) <= 1 && low.length > 0 && Math.abs(firstLeft - Math.min(...low.map((r) => r.left))) <= 1,
      under: bs.length && low.length ? Math.min(...low.map((r) => r.top)) - Math.max(...bs.map((b) => b.bottom)) : null,
      wrapped: !!row.querySelector(".rec6-orders"),
      kept: away.map((x) => { const r = x.getBoundingClientRect(); return { text: x.textContent.trim(), w: Math.round(r.width), hit: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === x }; }),
      note: document.getElementById("recListNote")?.textContent.replace(/\s+/g, " ").trim(), days: [...document.querySelectorAll("#recList li[data-day]")].map((li) => li.dataset.day),
      wide: document.documentElement.scrollWidth > innerWidth };
  });
};
// (the tint read as rgba(…, 0.13) or color(srgb … / 0.13): the accent at 13%)
const tint = (x, g) => x.color === g.accent && x.bg !== x.color && /[ ,]0\.13\)$/.test(x.bg);
const capsule = (x, g) => !!x && tint(x, g) && /\bbtn\b/.test(x.cls) && /\btint\b/.test(x.cls) && !/link-btn|chip-btn/.test(x.cls)
  && x.h === 40 && x.reach >= 44 && x.round && x.fits && !x.cut && x.inView && x.covers && x.hit;
const texts = (g) => g.bs.map((x) => x.text);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function device(b, data, size, dark) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...(size ? { viewport: size } : {}), ...(dark ? { colorScheme: "dark" } : {}) });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "tsumi");
  await wait(p, 1200);
  return p;
}
async function everyKind(p, tag, skip) {
  await toList(p);
  const labels = (await p.evaluate(() => [...document.querySelectorAll("#rec6Kinds button")].map((x) => x.textContent)));
  ok(labels.length === 7, `${tag}: 種類が7つ`, labels);
  for (const label of labels) {
    await pick(p, label);
    const g = await look(p);
    if (label === skip) { ok(!g.shown && !g.bs.length, `${tag} ${label}: 記録が1日分だけのときは、上の段は出ない（前のとおり）`, { shown: g.shown, bs: texts(g) }); continue; }
    ok(same(texts(g), ["日付へ移る", "古い順にする", `${RANK[label]}にする`]), `${tag} ${label}: 上の段は「日付へ移る」「古い順にする」「${RANK[label]}にする」`, texts(g));
    const bad = g.bs.filter((x) => !capsule(x, g));
    ok(g.bs.length === 3 && !bad.length, `${tag} ${label}: 3つとも薄緑のカプセル（高さ40・押せる幅44・文字の長さ・切れない・押すとそのボタンに届く）`, { bad, accent: g.accent });
    ok(g.aligned, `${tag} ${label}: 左が「○○のページを開く」と「数でしぼる」の左にそろう`);
    ok(!g.overlap && !g.tight && g.under >= 8, `${tag} ${label}: ボタンどうしが重ならず、下の段ともすきまがある`, { overlap: g.overlap, tight: g.tight, under: g.under });
    ok(!g.wide, `${tag} ${label}: 横にはみ出さない`);
  }
}
(async () => {
  const b = await chromium.launch();
  // ① 393 wide, light: 日記's three, each a capsule
  const p = await device(b, DATA);
  await toList(p);
  let g = await look(p);
  ok(same(texts(g), ["日付へ移る", "古い順にする", "長い順にする"]), "393 日記: 上の段は「日付へ移る」「古い順にする」「長い順にする」", texts(g));
  ok(g.bs.length === 3 && g.bs.every((x) => capsule(x, g)), "393 日記: 3つとも薄緑のカプセル", { bs: g.bs, accent: g.accent });
  ok(g.bs[0]?.tag === "LABEL" && g.bs[0]?.calendar === true, "393 日記: 「日付へ移る」にカレンダーの絵が付いたまま", g.bs[0]);
  ok(!g.wrapped && g.bs.every((x) => !/link-btn/.test(x.cls)), "393 日記: 緑の文字（右寄せ）の形は残っていない", { wrapped: g.wrapped, cls: g.bs.map((x) => x.cls) });
  ok(g.aligned && !g.overlap && !g.tight && g.under >= 8 && !g.wide, "393 日記: 左がそろい、重ならず、横にはみ出さない", { aligned: g.aligned, overlap: g.overlap, tight: g.tight, under: g.under });
  // ② pressed, as before: 古い順 ⇄ 新しい順
  ok(g.note === "4 日分・新しい順" && g.days[0] === "2026-12-13", "393: はじめは新しい順", { note: g.note, days: g.days });
  await p.click("#rec2Order"); await wait(p, 500);
  g = await look(p);
  ok(g.note === "4 日分・古い順" && g.days[0] === "2026-12-08" && same(texts(g), ["日付へ移る", "新しい順にする", "長い順にする"]) && g.bs.every((x) => capsule(x, g)), "393: 「古い順にする」を押すと古い順になり、ボタンは「新しい順にする」（薄緑のまま）", { note: g.note, days: g.days, bs: texts(g) });
  await p.click("#rec2Order"); await wait(p, 500);
  g = await look(p);
  ok(g.note === "4 日分・新しい順" && g.days[0] === "2026-12-13" && texts(g)[1] === "古い順にする", "393: もう一度押すと新しい順に戻る", { note: g.note, days: g.days, bs: texts(g) });
  // 日付へ移る: a press anywhere on the capsule lands on its date field; a day picked, that day's row lit
  const go = g.bs[0];
  await p.mouse.click(go.left + 20, go.top + go.h / 2); await wait(p, 300);
  ok(await p.evaluate(() => document.getElementById("timeDlg")?.open && document.getElementById("timeTitle").textContent === "日付へ移る"), "393: 「日付へ移る」のカレンダーの絵のあたりを押しても、日付のドラムロールが出る");
  await p.keyboard.press("Escape"); await wait(p, 400);
  await p.keyboard.press("Escape"); await wait(p, 200);
  const lim = await p.evaluate(() => ({ min: document.getElementById("rec2Go").min, max: document.getElementById("rec2Go").max }));
  ok(lim.min === "2026-12-08" && lim.max === today, "393: 選べる日は、いちばん古い記録の日からきょうまで（前のとおり）", lim);
  await p.fill("#rec2Go", "2026-12-10"); await wait(p, 500);
  ok(await p.evaluate(() => document.querySelector('#recList li[data-day="2026-12-10"]')?.classList.contains("rec2-lit") && document.querySelectorAll("#recList li.rec2-lit").length === 1), "393: 日付を選ぶと、その日の記録へ移って色が付く（前のとおり）");
  // the kind's 多い順 ⇄ 日付の順にもどす; 古い順にする put away meanwhile, its place kept (since 2026-12-15: the button pressed
  // jumped a place to the left under the finger as 古い順にする went)
  const rank0 = g.bs[2];
  ok(!g.kept.length, "393: 押す前は、隠れているボタンはない", g.kept);
  await p.click("#rec6RankBtn"); await wait(p, 500);
  g = await look(p);
  ok(same(texts(g), ["日付へ移る", "日付の順にもどす"]) && g.bs.every((x) => capsule(x, g)) && g.aligned && !g.overlap && !g.tight, "393: 「長い順にする」を押すと「日付の順にもどす」になり、「古い順にする」は引っこむ（薄緑のまま）", { bs: g.bs, aligned: g.aligned });
  ok(g.kept.length === 1 && g.kept[0].text === "古い順にする" && !g.kept[0].hit && g.kept[0].w > 40 && Math.abs(g.bs[1].left - rank0.left) <= 1 && Math.abs(g.bs[1].top - rank0.top) <= 1,
    "393: 「古い順にする」は場所を取ったまま見えず・押せず、押したボタンは同じところにある（指の下から動かない）", { kept: g.kept, was: [rank0.left, rank0.top], now: [g.bs[1]?.left, g.bs[1]?.top] });
  ok(g.days[0] === "2026-12-10", "393: 長い順に並ぶ（働きは前のとおり）", g.days);
  await p.click("#rec6RankBtn"); await wait(p, 500);
  g = await look(p);
  ok(same(texts(g), ["日付へ移る", "古い順にする", "長い順にする"]) && g.days[0] === "2026-12-13" && !g.kept.length && Math.abs(g.bs[2].left - rank0.left) <= 1, "393: 「日付の順にもどす」で元に戻る", { bs: texts(g), days: g.days, kept: g.kept });
  // ③ every kind
  await everyKind(p, "393");
  ok(!p.errs.length, "393: エラーなし", p.errs);
  ok(!p.real.length, "393: 本物の通知サーバーには何も聞かない", p.real);
  await p.close();
  // ④ 320 wide, dark: every kind the same; からだ with one day only has no row
  const q = await device(b, DATA1, { width: 320, height: 700 }, true);
  await everyKind(q, "320ダーク", "からだ");
  ok(!q.errs.length, "320ダーク: エラーなし", q.errs);
  ok(!q.real.length, "320ダーク: 本物の通知サーバーには何も聞かない", q.real);
  await q.close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
