// つみかさね's リンク tile (the user's call, 2026-12-10: 「このリンクのタイルの右下に「完了」ボタンを実装して」): its form (the
// ＋'s with no link, 編集's with links) has 完了 at the right end of キャンセル's row, the tile's bottom right: a button, 36 high
// at least, filled. 完了 pressed: what is typed put in as ＋ would, then the form shut, the links and 編集 shown, kept;
// nothing typed: shut, nothing changed; an address not https://, or none, not put in, the form kept open, its message.
// キャンセル as before (what is typed let go). Dark and 320 wide: 完了 inside the tile, no sideways scroll. No errors; the
// real notification server never asked, no site opened. The names and addresses are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const TILE = '#tsTiles > .tile[data-tile="h5links"]';
const said = (p) => p.evaluate(() => document.getElementById("status")?.textContent || "");
const kept = async (p) => (((await ls(p, "settings")).find((x) => x.id === "h5links") || {}).items || []).map((x) => [x.name, x.url]);
// the tile: its form, its links, 編集, and 完了 and キャンセル as they sit (where, how big, filled or not)
const look = (p) => p.evaluate((TILE) => {
  const t = document.querySelector(TILE);
  if (!t) return null;
  const tr = t.getBoundingClientRect(), pad = parseFloat(getComputedStyle(t).paddingRight), R = Math.round;
  const box = (b) => { if (!b) return null; const r = b.getBoundingClientRect(), cs = getComputedStyle(b); return { text: b.textContent.trim(), tag: b.tagName, type: b.type, top: R(r.top), bottom: R(r.bottom), left: R(r.left), right: R(r.right), h: R(r.height), bg: cs.backgroundColor, row: b.parentElement }; };
  const done = box(t.querySelector(".h5-finish")), cancel = box(t.querySelector(".h5-done"));
  const last = t.lastElementChild?.getBoundingClientRect();
  return { form: !!t.querySelector("form.h5-add"), text: t.innerText, links: [...t.querySelectorAll(".h5-links > li a.h5-link")].map((a) => a.textContent),
    rows: [...t.querySelectorAll(".h5-edit ul.h5-rows li .h3-k")].map((x) => x.textContent), edit: t.querySelector(".h5-edit-btn")?.textContent ?? null,
    done: done && { ...done, row: undefined }, cancel: cancel && { ...cancel, row: undefined }, sameRow: !!done && !!cancel && done.row === cancel.row,
    atRight: !!done && Math.abs(done.right - (tr.right - pad)) <= 1, inTile: !!done && done.left >= tr.left - 0.5 && done.right <= tr.right + 0.5,
    atBottom: !!done && !!last && done.bottom <= R(last.bottom) + 1 && done.bottom >= R(last.bottom) - 1,
    name: document.getElementById("h5LinkName")?.value ?? null, url: document.getElementById("h5LinkUrl")?.value ?? null,
    wide: document.documentElement.scrollWidth > innerWidth };
}, TILE);
const doneOk = (t) => !!t && t.form && !!t.done && t.done.text === "完了" && t.done.tag === "BUTTON" && t.done.type === "button" && t.done.h >= 36
  && t.sameRow && t.atRight && t.atBottom && t.inTile && !!t.cancel && t.cancel.text === "キャンセル" && t.cancel.right < t.done.left
  && Math.abs(t.cancel.top + t.cancel.h / 2 - (t.done.top + t.done.h / 2)) <= 1 && t.done.bg !== "rgba(0, 0, 0, 0)" && t.done.bg !== t.cancel.bg;
async function device(b, opts = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...opts });
  p.real = []; p.sites = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.context().route((u) => /(^|\.)example\.(com|org)$/.test(u.hostname), (r) => { p.sites.push(r.request().url()); return r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><p>site</p>" }); });
  await seed(p, {}, "tsumi"); await wait(p, 1200);
  return p;
}
const clean = (p, n) => ok(!p.errs.length && !p.real.length && !p.sites.length, `${n} no page errors, the real notification server never asked, no site opened`, { errs: p.errs, real: p.real, sites: p.sites });
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. none: ＋ pressed, the form; 完了 at the right of キャンセル's row, the tile's bottom right
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  let t = await look(p);
  ok(doneOk(t), "1. ＋'s form: 完了 at the bottom right, キャンセル at its left, a filled button 36 high", t && { done: t.done, cancel: t.cancel, sameRow: t.sameRow, atRight: t.atRight, atBottom: t.atBottom });

  // 2. typed, 完了: put in, the form shut, the link and 編集; kept
  await p.fill("#h5LinkName", "大学"); await p.fill("#h5LinkUrl", "example.com/portal");
  await p.click(`${TILE} .h5-finish`); await wait(p, 600);
  t = await look(p);
  ok(t && !t.form && JSON.stringify(t.links) === '["大学"]' && t.edit === "編集" && !t.done, "2. 完了: put in, the form shut, the link and 編集", t);
  ok(JSON.stringify(await kept(p)) === JSON.stringify([["大学", "https://example.com/portal"]]), "2. kept", await kept(p));

  // 3. 編集: 完了 there too; nothing typed, 完了: shut, nothing changed
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  t = await look(p);
  ok(doneOk(t) && JSON.stringify(t.rows) === '["大学"]', "3. 編集's form: 完了 at the bottom right", t && { done: t.done, rows: t.rows });
  await p.click(`${TILE} .h5-finish`); await wait(p, 600);
  t = await look(p);
  ok(t && !t.form && JSON.stringify(t.links) === '["大学"]' && t.edit === "編集" && JSON.stringify(await kept(p)) === JSON.stringify([["大学", "https://example.com/portal"]]), "3. nothing typed, 完了: shut, nothing changed", t);

  // 4. an address not https://, then none (a name alone): not put in, the form open, the message
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  await p.fill("#h5LinkName", "だめ"); await p.fill("#h5LinkUrl", "javascript:alert(1)");
  await p.click(`${TILE} .h5-finish`); await wait(p, 400);
  t = await look(p);
  const m1 = await said(p);
  ok(t && t.form && JSON.stringify(t.rows) === '["大学"]' && t.url === "javascript:alert(1)" && m1.includes("https:// から始まるアドレスを入れてください"), "4. not https://: not put in, the form open, the message", { t, m1 });
  await p.fill("#h5LinkUrl", "");
  await p.click(`${TILE} .h5-finish`); await wait(p, 400);
  t = await look(p);
  ok(t && t.form && JSON.stringify(t.rows) === '["大学"]' && t.name === "だめ", "4. a name alone: not put in, the form open", t);

  // 5. a good address then, 完了: put in after the one before, shut
  await p.fill("#h5LinkName", "時刻表"); await p.fill("#h5LinkUrl", "https://example.org/timetable");
  await p.click(`${TILE} .h5-finish`); await wait(p, 600);
  t = await look(p);
  ok(t && !t.form && JSON.stringify(t.links) === '["大学","時刻表"]' && JSON.stringify(await kept(p)) === JSON.stringify([["大学", "https://example.com/portal"], ["時刻表", "https://example.org/timetable"]]), "5. 完了: 時刻表 put in, shut, kept", t);

  // 6. キャンセル as before: what is typed let go
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  await p.fill("#h5LinkName", "やめる"); await p.fill("#h5LinkUrl", "example.com/no");
  await p.click(`${TILE} .h5-done`); await wait(p, 600);
  t = await look(p);
  ok(t && !t.form && JSON.stringify(t.links) === '["大学","時刻表"]' && (await kept(p)).length === 2, "6. キャンセル as before: the typed one not put in", t);
  clean(p, "6.");

  // 7. dark, and 320 wide: 完了 at the bottom right inside the tile; no sideways scroll
  for (const [n, opts] of [["7. dark:", { colorScheme: "dark" }], ["7. 320 wide:", { viewport: { width: 320, height: 640 } }]]) {
    const q = await device(b, opts);
    await q.click(`${TILE} .h5-edit-btn`); await wait(q, 400);
    t = await look(q);
    ok(doneOk(t) && !t.wide, `${n} 完了 at the bottom right inside the tile, no sideways scroll`, t && { done: t.done, cancel: t.cancel, atRight: t.atRight, inTile: t.inTile, wide: t.wide });
    clean(q, n);
    await q.close();
  }

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
