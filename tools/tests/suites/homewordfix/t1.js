// つみあげる's words made right (the user's call, 2026-12-03: 「12と14を直して」, of the offers waiting for an answer). 12:
// the gear's タイルの見本, the words under them 「押すと、その見本のタイルだけを出します。」 with no 「（元に戻せます）」 (the
// message's 元に戻す gone since 2026-12-02); the words under them all taken out at the user's call, 2026-12-07
// (suites/homesetsnote): none now; a 見本 pressed: its tiles alone and the message with no 元に戻す. 14: the リンク tile's words with no ボタン (its links a list since 2026-12-03): with
// none, 「大学のページや時刻表など、よく開くサイトを並べておけます」 (taken out at the user's call, 2026-12-06: no words now) and 足す; its このタイルについて (taken out at the
// user's call, 2026-12-07, homenoabout); one put in, a list as before. No sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
// (the tile on つみかさね's page since the user's call, 2026-12-09: 「つみあげるページのメモタイルとリンクタイルをつみかさねページの
// ほうに移して」. Looked for there, つみかさね's page shown, in place of つみあげる's まだ・完了)
const toTile = async (p, k) => {
  if ((await p.evaluate(() => document.documentElement.dataset.tab)) !== "tsumi") { await p.click('.menu button[data-tab="tsumi"]'); await p.waitForTimeout(800); }
  return (await p.$(`#tsTiles > .tile[data-tile="${k}"]`)) ? "tsumi" : null;
};
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const NONE_WORDS = "大学のページや時刻表など、よく開くサイトを並べておけます";
const SET_FOOT = [ // (taken out, 2026-12-07)
  "押すと、その見本のタイルだけを出します。", "出したあとで、上の一覧から1つずつ選びなおせます。", "タイルを長押しすると、名前と数字だけに「たたむ」こともできます。"];
const wait = (p, ms) => p.waitForTimeout(ms);
const tileLook = (p) => p.evaluate(() => {
  const t = document.querySelector('#tsTiles > .tile[data-tile="h5links"]');
  return t ? { sub: t.querySelector(".sub")?.textContent ?? null, edit: t.querySelector(".h5-edit-btn")?.textContent ?? null, plus: t.querySelector('.h5-edit-btn.h5-plus use[href="#i-plus"]') ? t.querySelector(".h5-edit-btn").getAttribute("aria-label") : null, text: t.innerText,
    links: [...t.querySelectorAll(".h5-links > li a.h5-link")].map((a) => a.textContent), wide: document.documentElement.scrollWidth > innerWidth } : null;
});
async function device(b) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.context().route((u) => /(^|\.)example\.(com|org|ac\.jp)$/.test(u.hostname), (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><p>site</p>" }));
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await seed(p, {}, "tsumi"); await wait(p, 1200);

  // ---- 14. the リンク tile with none: no words (taken out at the user's call, 2026-12-06, suites/homelinknowords), no ボタン, and 足す
  // (a ＋ button since the user's call, 2026-12-06)
  ok((await toTile(p, "h5links")) !== null, "the リンク tile on つみかさね's page");
  let t = await tileLook(p);
  ok(t && t.sub === null && !t.text.includes(NONE_WORDS) && t.edit === "" && t.plus === "リンクを足す" && !t.text.includes("ボタン"), "1. none: no words (「大学のページや時刻表など、…」 taken out 2026-12-06) and 足す (＋), no ボタン", t);
  await p.locator('.tile[data-tile="h5links"]').scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/homewordfix-links.png" });
  // 2. its menu (its このタイルについて: taken out at the user's call, 2026-12-07, homenoabout)
  await p.evaluate(() => document.querySelector('.tile[data-tile="h5links"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await wait(p, 400);
  const about = await p.evaluate(() => ({ menu: !!document.getElementById("h2TileMenu")?.open, items: [...document.querySelectorAll("#h2TileGroup button")].map((x) => x.textContent), guide: !!document.getElementById("h6Guide") }));
  ok(!about.menu && !about.guide, "2. no menu on つみかさね\'s page (as its other tiles there); no このタイルについて (taken out at the user\'s call, 2026-12-07)", about);
  await p.keyboard.press("Escape"); await wait(p, 400);
  // 3. one put in with 足す: the list as before, the words gone with it
  await p.click('.tile[data-tile="h5links"] .h5-edit-btn'); await wait(p, 300);
  await p.fill("#h5LinkName", "大学"); await p.fill("#h5LinkUrl", "https://example.ac.jp/portal");
  await p.click(".h5-add-go"); await wait(p, 300);
  await p.click(".h5-done"); await wait(p, 500);
  t = await tileLook(p);
  ok(t && JSON.stringify(t.links) === '["大学"]' && t.edit === "編集" && t.sub === null && !t.text.includes("ボタン") && !t.wide, "3. one put in: the list as before (大学, 編集), no sideways scroll", t);

  // ---- 12. the gear's タイルの見本: the words under them (「押すと、その見本のタイルだけを出します。」, with no （元に戻せます）
  // since 2026-12-03) taken out at the user's call, 2026-12-07 (suites/homesetsnote): none
  await p.click('.menu button[data-tab="home"]'); await wait(p, 700); // (the gear: つみあげる's; the リンク tile looked at on つみかさね's page above)
  await p.click("#homeSettings"); await wait(p, 700);
  const foot = await p.evaluate((W) => { const t = document.getElementById("tilesGroup")?.textContent || ""; return { foot: !!document.querySelector("#h5Set > p.group-foot"), said: W.filter((w) => t.includes(w)), undo: t.includes("元に戻せます") }; }, SET_FOOT);
  ok(!foot.foot && !foot.said.length && !foot.undo, "4. タイルの見本: no words under them (taken out 2026-12-07), no （元に戻せます） either", foot);
  await p.locator("#h5Set").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/homewordfix-sets.png" });
  // 5. a 見本 pressed: its tiles alone, the message with no 元に戻す (as the words say now)
  await p.click('#h5Set [data-set="simple"]'); await wait(p, 500);
  const said = await p.evaluate(() => { const s = [...document.querySelectorAll("#status.show, #sheetStatus.show")]; return { text: s.map((x) => x.textContent).join(""), undo: s.some((x) => [...x.querySelectorAll("button")].some((b) => b.textContent.includes("元に戻す"))) }; });
  const prefs = await p.evaluate((P) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "home") || {}), P);
  ok(said.text.includes("「シンプル」の見本にしました") && !said.undo && Array.isArray(prefs.hidden) && prefs.hidden.includes("journal"), "5. シンプル pressed: its tiles alone, said with no 元に戻す", { said, hidden: prefs.hidden });
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "6. no sideways scroll");
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
