// つみあげる's リンク tile (the user's call, 2026-12-06: 「つみあげるページのリンクタイルの「おわる」を「キャンセル」ボタンに変更
// して」, asked twice): its form's 「おわる」 a 「キャンセル」 button, with no link (the ＋'s form) and with links (編集's); no
// 「おわる」 left on the tile. キャンセル pressed: the form shut as before, what was typed and not put in let go (not saved,
// the form empty when opened again); those put in with ＋ or taken away with × kept, as before. あの日から's 「おわる」
// (つみかさね's page) as it was. At 320 wide the キャンセル inside the tile, no sideways scroll. No errors; the real
// notification server never asked, no site opened
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
// (the tile on つみかさね's page since the user's call, 2026-12-09: 「つみあげるページのメモタイルとリンクタイルをつみかさねページの
// ほうに移して」. Looked for there, つみかさね's page shown, in place of つみあげる's まだ・完了)
const toTile = async (p, k) => {
  if ((await p.evaluate(() => document.documentElement.dataset.tab)) !== "tsumi") { await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(800); }
  return (await p.$(`#tsTiles > .tile[data-tile="${k}"]`)) ? "tsumi" : null;
};
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-06";
const NONE_WORDS = "大学のページや時刻表など、よく開くサイトを並べておけます";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const TILE = '#tsTiles > .tile[data-tile="h5links"]';
const look = (p) => p.evaluate((TILE) => {
  const t = document.querySelector(TILE);
  if (!t) return null;
  const c = t.querySelector(".h5-done"), r = c?.getBoundingClientRect(), tr = t.getBoundingClientRect();
  return { form: !!t.querySelector("form.h5-add"), text: t.innerText, sub: t.querySelector(".sub")?.textContent ?? null,
    links: [...t.querySelectorAll(".h5-links > li a.h5-link")].map((a) => a.textContent),
    rows: [...t.querySelectorAll(".h5-edit ul.h5-rows li .h3-k")].map((x) => x.textContent),
    edit: t.querySelector(".h5-edit-btn")?.textContent ?? null, plus: !!t.querySelector(".h5-edit-btn.h5-plus"),
    cancel: c ? { text: c.textContent.trim(), tag: c.tagName, type: c.type, chip: c.classList.contains("chip-btn"), h: Math.round(r.height),
      inTile: r.left >= tr.left - 0.5 && r.right <= tr.right + 0.5 } : null,
    name: document.getElementById("h5LinkName")?.value ?? null, url: document.getElementById("h5LinkUrl")?.value ?? null,
    wide: document.documentElement.scrollWidth > innerWidth };
}, TILE);
const cancelOk = (t) => !!t && t.form && !!t.cancel && t.cancel.text === "キャンセル" && t.cancel.tag === "BUTTON" && t.cancel.type === "button"
  && t.cancel.chip && t.cancel.h >= 36 && t.cancel.inTile && !t.text.includes("おわる");
const saved = async (p) => (((await ls(p, "settings")).find((x) => x.id === "h5links") || {}).items || []).map((x) => [x.name, x.url]);
const cancel = async (p) => { await p.click(`${TILE} .h5-done`); await wait(p, 600); await toTile(p, "h5links"); };
async function device(b, size) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...(size ? { viewport: size } : {}) });
  p.real = []; p.sites = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  // the links' sites: a page of the test's own, never the real ones (none is to be opened here)
  await p.context().route((u) => /(^|\.)example\.(com|org|ac\.jp)$/.test(u.hostname), (r) => { p.sites.push(r.request().url()); return r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><p>site</p>" }); });
  await seed(p, {}, "tsumi"); await wait(p, 1200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. none: ＋ pressed, the form, and under it キャンセル (a button), no 「おわる」
  ok((await toTile(p, "h5links")) !== null, "the リンク tile on つみかさね's page");
  let t = await look(p);
  ok(t && !t.form && t.sub === null && !t.text.includes(NONE_WORDS) && t.plus && !t.cancel, "1. none: the ＋ (its words taken out, 2026-12-06), no form yet", t);
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  t = await look(p);
  ok(cancelOk(t), "1. ＋ pressed: the form, its キャンセル a button (36 high at least, inside the tile), no 「おわる」", t);

  // 2. typed, not put in, キャンセル: the form shut as before, nothing put in nor saved
  await p.fill("#h5LinkName", "大学"); await p.fill("#h5LinkUrl", "example.ac.jp/portal");
  await cancel(p);
  t = await look(p);
  ok(t && !t.form && t.sub === null && !t.text.includes(NONE_WORDS) && t.plus && !t.links.length, "2. キャンセル: the form shut, the ＋ again, no link", t);
  ok(JSON.stringify(await saved(p)) === "[]", "2. nothing saved", await saved(p));

  // 3. ＋ again: the form empty (what was typed let go)
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  t = await look(p);
  ok(cancelOk(t) && t.name === "" && t.url === "", "3. ＋ again: the form empty, キャンセル there", t && { name: t.name, url: t.url, cancel: t.cancel });

  // 4. one put in with ＋, another typed, キャンセル: the one put in kept (as before), the typed one not; 編集 in words
  await p.fill("#h5LinkName", "大学"); await p.fill("#h5LinkUrl", "example.ac.jp/portal"); await p.click(`${TILE} .h5-add-go`); await wait(p, 500);
  await p.fill("#h5LinkName", "時刻表"); await p.fill("#h5LinkUrl", "https://example.com/timetable");
  await cancel(p);
  t = await look(p);
  ok(t && !t.form && JSON.stringify(t.links) === '["大学"]' && t.edit === "編集" && !t.plus, "4. キャンセル: 大学 (put in with ＋) kept, 時刻表 (typed) not; 編集", t);
  ok(JSON.stringify(await saved(p)) === JSON.stringify([["大学", "https://example.ac.jp/portal"]]), "4. saved: 大学 only", await saved(p));

  // 5. 編集: its form's キャンセル too; one put in (a return), one taken away (×), キャンセル: both kept as before
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  t = await look(p);
  ok(cancelOk(t) && JSON.stringify(t.rows) === '["大学"]', "5. 編集: the form's キャンセル, no 「おわる」", t);
  await p.fill("#h5LinkName", "時刻表"); await p.fill("#h5LinkUrl", "https://example.com/timetable"); await p.press("#h5LinkUrl", "Enter"); await wait(p, 500);
  await p.click(`${TILE} .h5-del[aria-label="「大学」を消す"]`); await wait(p, 500);
  ok(JSON.stringify((await look(p)).rows) === '["時刻表"]', "5. 時刻表 put in, 大学 taken away", (await look(p)).rows);
  await cancel(p);
  t = await look(p);
  ok(t && !t.form && JSON.stringify(t.links) === '["時刻表"]' && t.edit === "編集", "5. キャンセル: 時刻表 kept, 大学 gone (as before)", t);
  ok(JSON.stringify(await saved(p)) === JSON.stringify([["時刻表", "https://example.com/timetable"]]), "5. saved so", await saved(p));

  // 6. あの日から (つみかさね's page): its 「完了」 (「おわる」 before: the user's call, 2026-12-19, 「128,129,130,131をお願い」)
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 700);
  await p.click('.tile[data-tile="h5since"] .h5-edit-btn'); await wait(p, 400);
  const since = await p.evaluate(() => document.querySelector('.tile[data-tile="h5since"] .h5-done')?.textContent ?? null);
  ok(since === "完了", "6. あの日から: 「完了」 (「おわる」 before 2026-12-19)", since);
  await p.click('.tile[data-tile="h5since"] .h5-done'); await wait(p, 400);
  ok(!(await p.$('.tile[data-tile="h5since"] form')), "6. あの日から: 完了 shuts its form as おわる did");
  await p.click('.menu button[data-tab="home"]'); await wait(p, 700);
  ok(!p.errs.length && !p.real.length && !p.sites.length, "6. no page errors, the real notification server never asked, no site opened", { errs: p.errs, real: p.real, sites: p.sites });

  // 7. 320 wide: the キャンセル inside the tile, no sideways scroll; it shuts the form
  const q = await device(b, { width: 320, height: 640 });
  await toTile(q, "h5links");
  await q.click(`${TILE} .h5-edit-btn`); await wait(q, 400);
  t = await look(q);
  ok(cancelOk(t) && !t.wide, "7. 320 wide: キャンセル inside the tile, no sideways scroll", t && { cancel: t.cancel, wide: t.wide });
  await cancel(q);
  t = await look(q);
  ok(t && !t.form && t.plus && !t.wide, "7. 320 wide: キャンセル shuts the form", t);
  ok(!q.errs.length && !q.real.length && !q.sites.length, "7. no page errors, the real notification server never asked, no site opened", { errs: q.errs, real: q.real, sites: q.sites });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
