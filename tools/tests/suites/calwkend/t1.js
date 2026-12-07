// カレンダー：週の予定のブロックの時刻 (the user's call, 2026-12-07: 「カレンダーの時間表示について、開始時間に加えて終了時間も
// 表示して」): in 7日 and 5日, as in 3日 and 1日, a plan's block shows its start and its end, 06:00〜15:00, as two pieces kept
// whole (06:00〜 over 15:00 in a narrow column, on one line in a wide one); at 393 wide in 7日 both lines inside the block.
// A shift's block the same, 17:00〜21:00; one past midnight 22:00〜05:00 and 〜05:00 on the next day. A short one (45 minutes or
// less) its name alone in 7日 and 5日, as before; one without an end 08:00 alone in 3日. Its time pressed opens the plan. 320
// wide: the end still seen, no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DATA = {
  events: [
    { id: "e1", title: "テストカウントダウン", date: "2026-11-10", time: "06:00", endTime: "15:00", createdAt: T0 },
    { id: "e2", title: "ゼミ", date: "2026-11-11", time: "10:00", endTime: "11:00", createdAt: T0 },
    { id: "e5", title: "電話", date: "2026-11-13", time: "18:00", endTime: "18:30", createdAt: T0 },
    { id: "e6", title: "散歩", date: "2026-11-11", time: "08:00", createdAt: T0 },
  ],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "コンビニ", wage: 1000, fare: 0, cutoff: 0, payday: 25 }], updatedAt: T0 }],
  shifts: [
    { id: "s1", date: "2026-11-11", start: "17:00", end: "21:00", rest: 0, jobId: "j1", createdAt: T0 },
    { id: "s2", date: "2026-11-13", start: "22:00", end: "05:00", rest: 0, jobId: "j1", createdAt: T0 },
  ],
};
async function device(b, o = {}, day = "2026-11-09") {
  const p = await phone(b, at("10:00", day), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "calendar"); await wait(p, 600);
  await p.click('#calViews button[data-view="week"]'); await wait(p, 600);
  return p;
}
async function days(p, n) { await p.click(`#calDays [data-days="${n}"]`); await wait(p, 600); }
// every block in the hours: its time's pieces, where each sits in the block (its left and right, its top and bottom, from
// the block's own corner), the start's digits alone (06:00); its words for a reader; sideways scroll
const blocks = (p) => p.evaluate(() => {
  const at = (r, br) => ({ l: Math.round(r.left - br.left), r: Math.round(r.right - br.left), t: Math.round(r.top - br.top), b: Math.round(r.bottom - br.top) });
  const out = {};
  for (const b of document.querySelectorAll("#tgBody .tg-ev")) {
    const br = b.getBoundingClientRect(), tm = b.querySelector(".tm"), first = tm?.firstElementChild?.firstChild;
    let start = null;
    if (first) { const g = document.createRange(); g.setStart(first, 0); g.setEnd(first, Math.min(5, first.length)); start = at(g.getBoundingClientRect(), br); }
    const key = b.dataset.ev ? b.dataset.ev.split("|")[0] : "sh:" + (b.dataset.shift || "next");
    out[key] = { w: Math.round(br.width), h: Math.round(br.height), label: b.getAttribute("aria-label"), text: tm ? tm.textContent : null,
      pieces: tm ? [...tm.children].map((x) => ({ cls: x.className, text: x.textContent, ...at(x.getBoundingClientRect(), br) })) : null, start,
      kids: [...b.children].map((x) => x.className) };
  }
  return { blocks: out, side: document.documentElement.scrollWidth - innerWidth };
});
const texts = (x) => (x && x.pieces ? x.pieces.map((y) => y.text) : null);
const phrases = (x) => !!x && x.pieces.every((y) => y.cls === "phrase");
const twoLines = (x) => !!x && x.pieces.length === 2 && x.pieces[1].t >= x.pieces[0].b - 1;
const oneLine = (x) => !!x && x.pieces.length === 2 && x.pieces[1].t === x.pieces[0].t && x.pieces[1].l >= x.pieces[0].r - 1;
const inside = (x) => !!x && x.pieces.every((y) => y.l >= 0 && y.r <= x.w && y.b <= x.h);

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, 7日: テストカウントダウン 06:00〜 over 15:00, both inside its block; its words for a reader as before
  const p = await device(b);
  let s = await blocks(p), e1 = s.blocks.e1;
  ok(!!e1 && e1.text === "06:00〜15:00" && J(texts(e1)) === J(["06:00〜", "15:00"]) && phrases(e1) && twoLines(e1) && inside(e1),
    "1. 7日: テストカウントダウン 06:00〜 over 15:00, both inside its block", e1);
  ok(!!e1 && e1.label === "「テストカウントダウン」を編集（06:00〜15:00）" && J(e1.kids) === J(["t", "tm"]), "1. its words for a reader as before (06:00〜15:00)", e1 && { label: e1.label, kids: e1.kids });
  // ゼミ (an hour): 10:00〜11:00 too
  ok(J(texts(s.blocks.e2)) === J(["10:00〜", "11:00"]), "1. 7日: ゼミ 10:00〜 11:00", s.blocks.e2);

  // 2. 7日: the shifts, コンビニ 17:00〜 over 21:00; 22:00〜 05:00, and 〜05:00 on the next day (one piece)
  ok(J(texts(s.blocks["sh:s1"])) === J(["17:00〜", "21:00"]) && twoLines(s.blocks["sh:s1"]) && inside(s.blocks["sh:s1"]), "2. 7日: the shift 17:00〜 over 21:00, inside its block", s.blocks["sh:s1"]);
  ok(J(texts(s.blocks["sh:s2"])) === J(["22:00〜", "05:00"]) && J(texts(s.blocks["sh:next"])) === J(["〜05:00"]) && phrases(s.blocks["sh:next"]),
    "2. 7日: past midnight, 22:00〜 05:00, and 〜05:00 on the next day", { s2: s.blocks["sh:s2"], next: s.blocks["sh:next"] });

  // 3. 7日: the short ones (電話 18:00〜18:30, 散歩 08:00 with no end) their names alone, as before; no sideways scroll
  ok(s.blocks.e5?.text === null && s.blocks.e6?.text === null && J(s.blocks.e5?.kids) === J(["t"]), "3. 7日: the short ones their names alone (as before)", { e5: s.blocks.e5, e6: s.blocks.e6 });
  ok(s.side <= 0, "3. 7日: no sideways scroll", s.side);

  // 4. its time pressed (15:00): the plan opened
  await p.locator('#tgBody .tg-ev[data-ev^="e1|"] .tm .phrase').nth(1).click(); await wait(p, 800);
  const form = await p.evaluate(() => ({ open: document.getElementById("daySheet").open, title: document.getElementById("edTitle")?.value ?? null }));
  ok(form.open && form.title === "テストカウントダウン", "4. its time pressed: テストカウントダウン opened", form);
  for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 500); }

  // 5. 5日: 06:00〜 over 15:00 (a column too narrow for one line), the short ones still their names alone
  await days(p, 5);
  s = await blocks(p); e1 = s.blocks.e1;
  ok(J(texts(e1)) === J(["06:00〜", "15:00"]) && twoLines(e1) && inside(e1) && s.blocks.e5?.text === null && s.side <= 0, "5. 5日: 06:00〜 over 15:00; the short ones their names alone", { e1, e5: s.blocks.e5 });

  // 6. 3日: 06:00〜15:00 on one line, as before; 散歩 (no end) 08:00 alone; the shift 17:00〜21:00 on one line
  await days(p, 3);
  s = await blocks(p); e1 = s.blocks.e1;
  ok(e1?.text === "06:00〜15:00" && oneLine(e1) && s.blocks["sh:s1"]?.text === "17:00〜21:00" && oneLine(s.blocks["sh:s1"]), "6. 3日: 06:00〜15:00 and 17:00〜21:00 on one line (as before)", { e1, s1: s.blocks["sh:s1"] });
  ok(J(texts(s.blocks.e6)) === J(["08:00"]) && phrases(s.blocks.e6), "6. 3日: 散歩, with no end, 08:00 alone", s.blocks.e6 || Object.keys(s.blocks));

  // 7. 1日 (テストカウントダウン's day): 06:00〜15:00 on one line
  const q = await device(b, {}, "2026-11-10");
  await days(q, 1);
  s = await blocks(q); e1 = s.blocks.e1;
  ok(e1?.text === "06:00〜15:00" && oneLine(e1) && s.side <= 0, "7. 1日: 06:00〜15:00 on one line", e1);

  // 8. 320 wide, 7日: 06:00 and 15:00 both seen in the block (06:00〜 over 15:00); no sideways scroll
  const r = await device(b, { viewport: { width: 320, height: 700 } });
  s = await blocks(r); e1 = s.blocks.e1;
  ok(!!e1 && J(texts(e1)) === J(["06:00〜", "15:00"]) && twoLines(e1) && e1.start.l >= 0 && e1.start.r <= e1.w && e1.pieces[1].r <= e1.w && e1.pieces[1].b <= e1.h && s.side <= 0,
    "8. 320 wide, 7日: 06:00 and 15:00 both seen; no sideways scroll", e1);

  // 9. no errors; the real notification server never asked
  const all = [p, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "9. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
