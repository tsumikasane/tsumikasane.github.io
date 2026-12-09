// つみあげる's リンク tile (the user's call, 2026-12-06: 「つみあげるページのリンクタイルの「足す」を「＋」ボタンに変更して」, asked
// twice): its 足す a ＋ button, both of them: with no link (under its words till they went, 2026-12-06), and the form's (名前・アドレス). Round, 44 across
// at least, read out 「リンクを足す」, the plus in its middle, no 「足す」 words left on the tile. ＋ pressed: the form, the name
// to type in; the form's ＋, or a return in the address, puts one in; an address not https:// put in not, its message
// shown; キャンセル (おわる till 2026-12-06, suites/homelinkcancel): the links and 編集 (words, as before), whose form has the ＋ too. What is kept as before. At 320 wide the ＋
// and the form inside the tile, no sideways scroll. No errors; the real notification server never asked, no site opened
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
  return t ? { sub: t.querySelector(".sub")?.textContent ?? null, text: t.innerText, links: [...t.querySelectorAll(".h5-links > li a.h5-link")].map((a) => a.textContent),
    rows: [...t.querySelectorAll(".h5-edit ul.h5-rows li .h3-k")].map((x) => x.textContent), edit: t.querySelector(".h5-edit-btn")?.textContent ?? null,
    form: !!t.querySelector("form.h5-add"), wide: document.documentElement.scrollWidth > innerWidth } : null;
}, TILE);
const plusOk = (g) => g && g.text === "" && g.label === "リンクを足す" && g.plus && g.w >= 44 && g.h >= 44 && g.round && g.mid && g.inTile;
const said = (p) => p.evaluate(() => document.getElementById("status")?.textContent || "");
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

  // 1. none: 足す a ＋ button (the words over it taken out at the user's call, 2026-12-06, suites/homelinknowords); no 「足す」 words
  ok((await toTile(p, "h5links")) !== null, "the リンク tile on つみかさね's page");
  let t = await tileLook(p), g = await btnLook(p, ".h5-edit-btn");
  ok(t && t.sub === null && !t.text.includes(NONE_WORDS) && !t.links.length && !t.form, "1. none: no words (taken out 2026-12-06), no form yet", t);
  ok(plusOk(g) && g.cls.includes("h5-plus") && !t.text.includes("足す"), "1. none: 足す a ＋ button (round, 44 across, 「リンクを足す」), no 「足す」 words", { g, text: t && t.text });

  // 2. ＋ pressed: the form, the name to type in; its own 足す a ＋ too
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  t = await tileLook(p);
  const focus = await p.evaluate(() => document.activeElement?.id || "");
  const go = await btnLook(p, ".h5-add-go");
  ok(t && t.form && focus === "h5LinkName" && !!(await p.$("#h5LinkUrl")) && t.text.includes("キャンセル") && !t.text.includes("おわる"), "2. ＋ pressed: the form, the name focused, キャンセル", { t, focus });
  ok(plusOk(go) && go.type === "submit" && !t.text.includes("足す"), "2. the form's 足す a ＋ button too, no 「足す」 words", { go, text: t && t.text });

  // 3. the form's ＋ puts one in; a return in the address too
  await p.fill("#h5LinkName", "大学"); await p.fill("#h5LinkUrl", "example.ac.jp/portal"); await p.click(`${TILE} .h5-add-go`); await wait(p, 500);
  await p.fill("#h5LinkName", "時刻表"); await p.fill("#h5LinkUrl", "https://example.com/timetable"); await p.press("#h5LinkUrl", "Enter"); await wait(p, 500);
  t = await tileLook(p);
  ok(t && JSON.stringify(t.rows) === '["大学","時刻表"]', "3. put in with ＋, and with a return", t && t.rows);

  // 4. an address not https://: not put in, its message
  await p.fill("#h5LinkName", "だめ"); await p.fill("#h5LinkUrl", "javascript:alert(1)"); await p.click(`${TILE} .h5-add-go`); await wait(p, 400);
  t = await tileLook(p);
  const msg = await said(p);
  ok(t && JSON.stringify(t.rows) === '["大学","時刻表"]' && msg.includes("https:// から始まるアドレスを入れてください"), "4. not https://: not put in, the message", { rows: t && t.rows, msg });

  // 5. キャンセル (おわる till 2026-12-06): the links, and 編集 in words as before; kept as before
  await p.click(`${TILE} .h5-done`); await wait(p, 600);
  await toTile(p, "h5links");
  t = await tileLook(p); g = await btnLook(p, ".h5-edit-btn");
  ok(t && JSON.stringify(t.links) === '["大学","時刻表"]' && t.edit === "編集" && g && !g.cls.includes("h5-plus") && !g.plus && !t.sub, "5. キャンセル: the links and 編集 (words) as before", { t, g });
  const kept = ((await ls(p, "settings")).find((x) => x.id === "h5links") || {}).items || [];
  ok(JSON.stringify(kept.map((x) => [x.name, x.url])) === JSON.stringify([["大学", "https://example.ac.jp/portal"], ["時刻表", "https://example.com/timetable"]]) && kept.every((x) => x.id), "5. kept as before", kept);

  // 6. 編集: its form's 足す the ＋ too; キャンセル
  await p.click(`${TILE} .h5-edit-btn`); await wait(p, 400);
  ok(plusOk(await btnLook(p, ".h5-add-go")) && !(await tileLook(p)).text.includes("足す"), "6. 編集's form: ＋", await btnLook(p, ".h5-add-go"));
  await p.click(`${TILE} .h5-done`); await wait(p, 600);
  ok(!p.errs.length && !p.real.length && !p.sites.length, "6. no page errors, the real notification server never asked, no site opened", { errs: p.errs, real: p.real, sites: p.sites });

  // 7. 320 wide: the ＋ and the form inside the tile; no sideways scroll
  const q = await device(b, { width: 320, height: 640 });
  await toTile(q, "h5links");
  const g1 = await btnLook(q, ".h5-edit-btn");
  await q.click(`${TILE} .h5-edit-btn`); await wait(q, 400);
  const g2 = await btnLook(q, ".h5-add-go");
  const ins = await q.evaluate((TILE) => { const t = document.querySelector(TILE), tr = t.getBoundingClientRect(); return [...t.querySelectorAll(".h5-add .h5-in")].every((x) => { const r = x.getBoundingClientRect(); return r.left >= tr.left - 0.5 && r.right <= tr.right + 0.5; }); }, TILE);
  ok(plusOk(g1) && plusOk(g2) && ins && !(await tileLook(q)).wide, "7. 320 wide: both ＋ and the form inside the tile, no sideways scroll", { g1, g2, ins });
  ok(!q.errs.length && !q.real.length && !q.sites.length, "7. no page errors, the real notification server never asked, no site opened", { errs: q.errs, real: q.real, sites: q.sites });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
