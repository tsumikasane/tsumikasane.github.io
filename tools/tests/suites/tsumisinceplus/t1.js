// つみかさね's あの日から tile (the user's call, 2026-12-10: 「あの日からの「足す」の文言を「＋」に変え、＋ボタンに変更して」): its 足す
// a ＋ button, both of them: with no day, and the form's (名前・その日), as リンク's (suites/homelinkplus). Round, 44 across at
// least, read out 「日を足す」, the plus in its middle, no 「足す」 words left on the tile. ＋ pressed: the form, the name to type
// in; the form's ＋, or a return in the name (twice in a row: each shown at once, none lost), puts one in; no name, or a day still to come, put in not; おわる: the days and
// 編集 (words, as before), whose form has the ＋ too. What is kept as before. At 320 wide the ＋ and the form inside the
// tile, no sideways scroll. No errors; the real notification server never asked. The names and days are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const TILE = '#tsTiles > .tile[data-tile="h5since"]';
// a button as a ＋: its words, how it is read out, the plus, its size and roundness, the plus in its middle, inside the tile
const btnLook = (p, sel) => p.evaluate(({ TILE, sel }) => {
  const t = document.querySelector(TILE), b = t?.querySelector(sel);
  if (!b) return null;
  const r = b.getBoundingClientRect(), i = b.querySelector("svg.icon")?.getBoundingClientRect(), tr = t.getBoundingClientRect(), R = Math.round;
  return { text: b.textContent.trim(), label: b.getAttribute("aria-label"), plus: !!b.querySelector('use[href="#i-plus"]'), cls: b.className, type: b.type,
    w: R(r.width), h: R(r.height), round: parseFloat(getComputedStyle(b).borderTopLeftRadius) >= r.height / 2 - 1,
    mid: i ? Math.abs(i.left + i.width / 2 - (r.left + r.width / 2)) <= 2 && Math.abs(i.top + i.height / 2 - (r.top + r.height / 2)) <= 2 : false,
    inTile: r.left >= tr.left - 0.5 && r.right <= tr.right + 0.5 };
}, { TILE, sel });
const tileLook = (p) => p.evaluate((TILE) => {
  const t = document.querySelector(TILE);
  return t ? { text: t.innerText, rows: [...t.querySelectorAll("ul.h5-rows li .h3-k")].map((x) => x.textContent), edit: t.querySelector(".h5-edit-btn")?.textContent ?? null,
    form: !!t.querySelector("form.h5-add"), wide: document.documentElement.scrollWidth > innerWidth } : null;
}, TILE);
const plusOk = (g) => g && g.text === "" && g.label === "日を足す" && g.plus && g.w >= 44 && g.h >= 44 && g.round && g.mid && g.inTile;
async function device(b, size) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...(size ? { viewport: size } : {}) });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, "tsumi"); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. none: 足す a ＋ button; no 「足す」 words, no form yet
  let t = await tileLook(p), g = await btnLook(p, ".h5-edit-btn");
  ok(t && !t.rows.length && !t.form, "1. the あの日から tile on つみかさね's page, none, no form yet", t);
  ok(plusOk(g) && g.cls.includes("h5-plus") && !t.text.includes("足す"), "1. none: 足す a ＋ button (round, 44 across, 「日を足す」), no 「足す」 words", { g, text: t && t.text });

  // 2. ＋ pressed: the form, the name to type in; its own 足す a ＋ too
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  t = await tileLook(p);
  const focus = await p.evaluate(() => document.activeElement?.id || "");
  const go = await btnLook(p, ".h5-add-go");
  ok(t && t.form && focus === "h5SinceName" && !!(await p.$("#h5SinceDate")) && t.text.includes("完了") && !t.text.includes("おわる"), "2. ＋ pressed: the form, the name focused, 完了 (おわる before: the user's call, 2026-12-19, 「128,129,130,131をお願い」)", { t, focus });
  ok(plusOk(go) && go.type === "submit" && !t.text.includes("足す"), "2. the form's 足す a ＋ button too, no 「足す」 words", { go, text: t && t.text });

  // 3. the form's ＋ puts one in; a return in the name too
  await p.fill("#h5SinceName", "はじめた日"); await p.fill("#h5SinceDate", "2026-08-06"); await p.click(`${TILE} .h5-add-go`); await wait(p, 500);
  // (two returns in a row, the name in use all along: each shown at once, the one before kept; 2026-12-10, the tile drawn
  // again as it is put in)
  await p.fill("#h5SinceName", "引っ越し"); await p.fill("#h5SinceDate", "2025-04-01"); await p.press("#h5SinceName", "Enter"); await wait(p, 500);
  const r1 = (await tileLook(p))?.rows;
  await p.fill("#h5SinceName", "入学"); await p.fill("#h5SinceDate", "2025-04-07"); await p.press("#h5SinceName", "Enter"); await wait(p, 500);
  t = await tileLook(p);
  ok(JSON.stringify(r1) === '["はじめた日","引っ越し"]' && t && JSON.stringify(t.rows) === '["はじめた日","引っ越し","入学"]', "3. put in with ＋, and with a return twice: each shown at once, none lost", { r1, rows: t && t.rows });

  // 4. no name, or a day still to come: not put in
  await p.fill("#h5SinceName", ""); await p.click(`${TILE} .h5-add-go`); await wait(p, 300);
  const f1 = await p.evaluate(() => document.activeElement?.id || "");
  await p.fill("#h5SinceName", "まだ先"); await p.fill("#h5SinceDate", "2026-12-20"); await p.click(`${TILE} .h5-add-go`); await wait(p, 400);
  ok(await p.evaluate(() => !!document.getElementById("timeDlg")?.open), "4. a day to come: its day asked on the wheels"); await p.keyboard.press("Escape"); await wait(p, 400);
  t = await tileLook(p);
  ok(t && JSON.stringify(t.rows) === '["はじめた日","引っ越し","入学"]' && f1 === "h5SinceName", "4. no name, a day to come: not put in", { rows: t && t.rows, f1 });

  // 5. 完了 (おわる before 2026-12-19): the days, and 編集 in words as before; kept as before
  await p.click(`${TILE} .h5-done`); await wait(p, 600);
  t = await tileLook(p); g = await btnLook(p, ".h5-edit-btn");
  ok(t && JSON.stringify(t.rows) === '["はじめた日","引っ越し","入学"]' && t.text.includes("126日") && t.edit === "編集" && g && !g.cls.includes("h5-plus") && !g.plus && !t.form, "5. 完了: the days and 編集 (words) as before", { t, g });
  const kept = ((await ls(p, "settings")).find((x) => x.id === "h5since") || {}).items || [];
  ok(JSON.stringify(kept.map((x) => [x.name, x.date])) === JSON.stringify([["はじめた日", "2026-08-06"], ["引っ越し", "2025-04-01"], ["入学", "2025-04-07"]]) && kept.every((x) => x.id), "5. kept as before", kept);

  // 6. 編集: its form's 足す the ＋ too; 完了
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  ok(plusOk(await btnLook(p, ".h5-add-go")) && !(await tileLook(p)).text.includes("足す"), "6. 編集's form: ＋", await btnLook(p, ".h5-add-go"));
  await p.click(`${TILE} .h5-done`); await wait(p, 600);
  ok(!p.errs.length && !p.real.length, "6. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 7. 320 wide: the ＋ and the form inside the tile; no sideways scroll
  const q = await device(b, { width: 320, height: 640 });
  const g1 = await btnLook(q, ".h5-edit-btn");
  await q.click(`${TILE} .h5-edit-btn`); await wait(q, 400);
  const g2 = await btnLook(q, ".h5-add-go");
  const ins = await q.evaluate((TILE) => { const t = document.querySelector(TILE), tr = t.getBoundingClientRect(); return [...t.querySelectorAll(".h5-add .h5-in")].every((x) => { const r = x.getBoundingClientRect(); return r.left >= tr.left - 0.5 && r.right <= tr.right + 0.5; }); }, TILE);
  ok(plusOk(g1) && plusOk(g2) && ins && !(await tileLook(q)).wide, "7. 320 wide: both ＋ and the form inside the tile, no sideways scroll", { g1, g2, ins });
  ok(!q.errs.length && !q.real.length, "7. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
