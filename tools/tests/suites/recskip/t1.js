// きょうは記録しない on every record's tile (the user's call, 2027-01-01: 「この「きょうは記録しない」ボタン機能を全ての記録それぞれに
// 実装して」; カロリー's own in suites/bodykcalskip): 日記・体重・食事・運動・睡眠・勉強・ルーティーン・家計簿・バイト・ToDo, each with
// the button at the left of its tile's foot. Pressed, the tile gives way to 「きょうは○○を記録しません」, on the screen, with a
// field for why; kept through a reload; やっぱり記録する brings the tile back, what was written kept. ToDo's list and
// 勤務カレンダー stay; 家計簿's 日付 stays, another day its own. Two kinds on one day kept side by side, with the day's 睡眠. A day
// with something recorded has no button. 320 wide nothing past the sides; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const SD = require("../press950/seed.js");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 500) : "")); if (!c) fails++; };
const DAY = "2026-12-29";
// [kind, its name, page, part, the tile, whether it gives way, its part that stays]
const K = [["journal", "日記", "journal", "", "jnCard", 1], ["weight", "体重", "diet", "weight", "wtForm", 1], ["meal", "食事", "diet", "meal", "mealSlots", 1], ["workout", "運動", "diet", "workout", "workoutForm", 1],
  ["sleep", "睡眠", "diet", "sleep", "bd2Daily", 1], ["study", "勉強", "study", "", "studyForm", 1], ["routine", "ルーティーン", "routine", "", "rtCard", 1], ["money", "家計簿", "money", "book", "exGo", 1], ["job", "バイト", "money", "job", "bt6CalIn", 0], ["todo", "ToDo", "todo", "", "todoList", 0]];
const full = SD.data(), none = SD.data();
for (const k of ["journal", "meals", "workouts", "study", "routineDays", "weights", "expenses", "bodyDays", "shifts"]) if (Array.isArray(none[k])) none[k] = none[k].filter((x) => x.date !== DAY);
none.todos = none.todos.filter((t) => t.id !== "d0");
const bd = (p) => p.evaluate(({ P, DAY }) => JSON.parse(localStorage.getItem(P + "bodyDays") || "[]").find((x) => x.id === DAY) || null, { P, DAY });
const look = (p, k, tile) => p.evaluate(([k, tile]) => {
  const $ = (id) => document.getElementById(id), on = (e) => !!e && e.getClientRects().length > 0, r = (e) => { const q = e.getBoundingClientRect(); return { l: q.left, r: q.right, t: q.top, b: q.bottom }; };
  const b = $("recSkipBtn_" + k), x = $("recSkip_" + k), w = $("recSkipWhy_" + k);
  return { btn: on(b) ? b.textContent : null, tile: on($(tile)), box: on(x) ? r(x) : null, head: on(x) ? $("recSkipHead_" + k).textContent : null, why: w?.value, cut: w ? w.scrollHeight - w.clientHeight : 0, save: $("recSkipSave_" + k)?.textContent,
    side: document.documentElement.scrollWidth - innerWidth, vh: innerHeight, focus: document.activeElement?.id || "" };
}, [k, tile]);
const wait = (p, ms = 300) => p.waitForTimeout(ms);
async function device(b, data, tab, part, o = {}) {
  const p = await phone(b, SD.NOW, { deviceScaleFactor: 1, ...o });
  p.setDefaultTimeout(8000); p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, tab);
  if (part) await p.evaluate(([k, v]) => localStorage.setItem(k, v), [P + (tab === "diet" ? "dietPart" : "moneyPart"), part]);
  await p.reload(); await wait(p, 1100);
  return p;
}
const WHY = "例の理由の1行目\n2行目\n3行目\n4行目";
async function one(b, [k, name, tab, part, tile, gives]) {
  const p = await device(b, none, tab, part), B = p.locator("#recSkipBtn_" + k);
  let s = await look(p, k, tile);
  ok(s.btn === "きょうは記録しない" && s.tile && !s.box, `${name} 1 きょうは記録しない on its tile`, s);
  if (!s.btn) { await p.context().close(); return; }
  const at = await p.evaluate((k) => {
    const b = document.getElementById("recSkipBtn_" + k), c = b.closest("form, .card, section"); b.scrollIntoView({ block: "center" });
    const q = b.getBoundingClientRect(), m = c.getBoundingClientRect(), card = c.matches("section") ? null : m;
    return { l: q.left - m.left, foot: card ? m.bottom - q.bottom : 0, hit: document.elementFromPoint(q.left + q.width / 2, q.top - 1.5) === b && document.elementFromPoint(q.left + q.width / 2, q.bottom + 1.5) === b, h: q.height };
  }, k);
  ok(at.l >= (k === "todo" ? 0 : 10) && at.l <= 24 && at.foot >= 0 && at.foot < 24 && at.hit && at.h >= 40, `${name} 1 at the left of the tile's foot, 44px to press`, at);
  await B.tap(); await wait(p); s = await look(p, k, tile);
  ok(s.btn === null && s.tile === !gives && s.head === `きょうは${name}を記録しません` && s.why === "" && s.save === "保存する" && !/^recSkipWhy/.test(s.focus), `${name} 2 pressed: why, in its place`, s);
  ok(s.box && s.box.t >= 40 && s.box.b <= s.vh - 60 && s.side <= 0, `${name} 2 on the screen`, s.box);
  let r = await bd(p);
  ok(r?.noRec?.[k]?.on === true, `${name} 2 kept with the day`, r);
  await p.locator("#recSkipWhy_" + k).fill(WHY); s = await look(p, k, tile);
  ok(s.cut <= 1, `${name} 3 the field as tall as what is written`, s.cut);
  await p.locator("#recSkipSave_" + k).tap(); await wait(p); r = await bd(p);
  ok(r?.noRec?.[k]?.why === WHY, `${name} 3 why saved`, r);
  await p.reload(); await wait(p, 1100); s = await look(p, k, tile);
  ok(s.head && s.why === WHY && s.save === "更新する" && s.cut <= 1 && s.btn === null, `${name} 3 there after the app is opened again`, s);
  if (k === "money") {
    await p.locator("#exDatePrev").tap(); await wait(p); s = await look(p, k, tile);
    ok(s.tile && !s.box && s.btn === null, "家計簿 4 the day before, with a 支出: the form, no button", s);
    await p.locator("#exDateNext").tap(); await wait(p); await p.locator("#exDateNext").tap(); await wait(p); s = await look(p, k, tile);
    ok(s.tile && !s.box && s.btn === "この日は記録しない", "家計簿 4 another day: この日は記録しない", s);
    await p.locator("#exDatePrev").tap(); await wait(p); s = await look(p, k, tile);
    ok(!s.tile && s.why === WHY, "家計簿 4 back on the day: why again", s);
  }
  if (k === "job") {
    const day = (n) => p.locator("#bt6Cal .bt6-d").nth(n - 1).tap();
    await day(28); await wait(p); s = await look(p, k, tile);
    ok(s.btn === "この日は記録しない" && !s.box, "バイト 4 another day pressed: この日は記録しない", s);
    await day(30); await wait(p); s = await look(p, k, tile);
    ok(s.btn === null && !s.box, "バイト 4 a day with a シフト: no button", s);
    await day(30); await wait(p);
  }
  await p.locator("#recSkipBack_" + k).tap(); await wait(p); s = await look(p, k, tile); r = await bd(p);
  ok(s.tile && !s.box && s.btn === "きょうは記録しない" && r?.noRec?.[k]?.on === false && r.noRec[k].why === WHY, `${name} 5 やっぱり記録する: the tile again`, { s, r });
  await B.tap(); await wait(p); s = await look(p, k, tile);
  ok(s.head && s.why === WHY, `${name} 5 pressed again: what was written still there`, s);
  ok(p.errs.length === 0 && p.real.length === 0, `${name} no errors, the real server never asked`, { e: p.errs, r: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch(), jobs = K.map((x) => () => one(b, x));
  // 6. two kinds on one day side by side, with its 睡眠; recorded after, the day goes by that
  jobs.push(async () => {
    const d = { ...none, bodyDays: [...none.bodyDays, { id: DAY, date: DAY, bed: "23:00", wake: "06:30", createdAt: 1 }] }, p = await device(b, d, "diet", "weight");
    await p.locator("#recSkipBtn_weight").tap(); await wait(p); await p.locator("#recSkipBtn_kcal").tap(); await wait(p);
    await p.locator('#dietParts button', { hasText: "食事" }).tap(); await wait(p, 500); await p.locator("#recSkipBtn_meal").tap(); await wait(p);
    let r = await bd(p);
    ok(r?.noRec?.weight?.on && r.noRec.meal?.on && r.noKcal?.on && r.bed === "23:00" && r.wake === "06:30", "6 体重・カロリー・食事 on one day, with its 睡眠", r);
    await p.locator("#recSkipBack_meal").tap(); await wait(p); r = await bd(p);
    ok(!r.noRec.meal && r.noRec.weight.on, "6 one taken back with nothing written: gone, the other kept", r);
    await p.locator('#dietParts button', { hasText: "からだ" }).tap(); await wait(p, 500);
    await p.locator("#recSkipBack_weight").tap(); await wait(p); await p.locator("#wtInput").fill("60.5"); await p.locator("#wtSubmit").tap(); await wait(p, 400);
    const s = await look(p, "weight", "wtForm");
    ok(s.tile && s.btn === null && !s.box, "6 then recorded: no button", s);
    ok(p.errs.length === 0, "6 no errors", p.errs); await p.context().close();
  });
  // 7. a day with something recorded: no button (バイト: no シフト that day, aside)
  for (const [k, name, tab, part, tile] of K.filter(([k]) => !["job"].includes(k))) jobs.push(async () => {
    const d = { ...full, workouts: [...full.workouts, { id: "wx", date: DAY, type: "ランニング", minutes: 30, km: 5, createdAt: 1 }], study: [...full.study, { id: "sx", date: DAY, minutes: 30, subjectId: "s1", createdAt: 1 }] };
    const p = await device(b, d, tab, part, { viewport: { width: 320, height: 640 }, colorScheme: "dark" }), s = await look(p, k, tile);
    ok(s.btn === null && s.tile && !s.box && s.side <= 0, `7 ${name} recorded: no button`, s); await p.context().close();
  });
  // 10. ToDo's 完了: no button there, nor why (完了 with none done stays without a word); back at まだ, as they were
  jobs.push(async () => {
    const p = await device(b, none, "todo", ""), to = async (x) => { await p.locator(`#todoParts button[data-part="${x}"]`).tap(); await wait(p); return look(p, "todo", "todoList"); };
    const a = await to("done"), c = await to("open"); await p.locator("#recSkipBtn_todo").tap(); await wait(p); const d = await to("done"), e = await to("open");
    ok(a.btn === null && !a.box && c.btn === "きょうは記録しない" && d.btn === null && !d.box && e.btn === null && !!e.box, "10 ToDo's 完了: neither the button nor why; まだ: as they were", [a, c, d, e]);
    await p.context().close();
  });
  // 11. ToDo's, pressed at the foot of the screen: 保存する clear of the ＋ there, on a narrow and a low screen too; its list
  // empty: the same
  for (const [w, h, d, n] of [[320, 852, none, ""], [320, 568, none, ""], [393, 852, none, ""], [393, 852, { ...none, todos: [] }, ", no ToDo"]]) jobs.push(async () => {
    const p = await device(b, d, "todo", "", { viewport: { width: w, height: h } }), B = p.locator("#recSkipBtn_todo");
    await p.evaluate(() => { const q = document.getElementById("recSkipBtn_todo").getBoundingClientRect(); window.scrollBy(0, q.bottom - innerHeight + 215); }); await wait(p, 400);
    await B.tap(); await wait(p, 400);
    const q = await p.evaluate(() => { const r = (x) => { const c = x?.getBoundingClientRect(); return c && c.height ? { l: c.left, r: c.right, t: c.top, b: c.bottom } : null; }; return { save: r(document.getElementById("recSkipSave_todo")), head: r(document.getElementById("recSkipHead_todo")), fab: r(document.getElementById("td23Fab")) }; });
    ok(q.save && q.fab && q.head.t >= 60 && (q.save.b <= q.fab.t || q.save.r <= q.fab.l), `11 ${w}×${h}${n}: 保存する clear of ToDo's ＋`, q); await p.context().close();
  });
  // 9. opened from another page after the app is: the field as tall as its four lines
  jobs.push(async () => {
    const p = await device(b, { ...none, bodyDays: [...none.bodyDays, { id: DAY, date: DAY, noRec: { journal: { on: true, why: WHY }, study: { on: true, why: WHY } }, createdAt: 1 }] }, "home", "");
    for (const [k, tile] of [["journal", "jnCard"], ["study", "studyForm"]]) {
      const t = await p.locator(`.tile[data-tile="${k}"]`).innerText(); ok(/記録しない/.test(t) && !/まだ/.test(t), `9 つみあげる's ${k}: 記録しない`, t);
      await p.locator(`.tile[data-tile="${k}"] .tile-head`).tap(); await wait(p, 900); const s = await look(p, k, tile);
      ok(s.head && s.why === WHY && s.cut <= 1 && !s.tile, `9 ${k} opened from きょう: why whole`, s);
      await p.evaluate(() => document.querySelector(".tabs [data-tab=home], [data-tab=home]")?.click()); await wait(p, 600);
    }
    await p.context().close();
  });
  // 8. 320 wide: the button and why within the sides, on one line with 記録する and 追加
  for (const x of [K[1], K[3], K[5]]) jobs.push(async () => {
    const [k, name, tab, part, tile] = x, p = await device(b, none, tab, part, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
    const l = await p.evaluate((k) => { const b = document.getElementById("recSkipBtn_" + k), c = b.closest(".actions").querySelector('[type="submit"]'), q = b.getBoundingClientRect(), w = c.getBoundingClientRect(); return [(q.top + q.bottom) / 2 - (w.top + w.bottom) / 2, w.left - q.right, b.scrollWidth - b.clientWidth]; }, k);
    ok(Math.abs(l[0]) < 2 && l[1] >= 6 && l[2] <= 0, `8 320: ${name}'s two buttons on one line`, l);
    await p.locator("#recSkipBtn_" + k).tap(); await wait(p); const s = await look(p, k, tile);
    ok(s.box && s.side <= 0 && s.box.l >= 0 && s.box.r <= 320, `8 320: ${name}'s why within the sides`, s); await p.context().close();
  });
  await Promise.all([0, 1, 2].map(async () => { let j; while ((j = jobs.shift())) await j().catch((e) => ok(false, "stopped: " + e.message.split("\n")[0])); }));
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + e.message.split("\n")[0]); process.exit(1); });
