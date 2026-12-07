// つみあげる (the user's call, 2026-11-30): 「きょう」 named 「つみあげる」, its house turned layers stacked up. The tab's name and
// icon, the page's own mark (the same icon, its name read out), its その他's heading, できること's heading, the tiles' settings'
// heading and words; つみかさね's tab (the stairs) as it was; きょう for today (きょうのタイムライン and the like) as it was; no
// errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-11-30T15:40:00+09:00"), { deviceScaleFactor: 1 });
  await seed(p, {}, "home"); await p.waitForTimeout(1200);
  // 1. the tab: つみあげる, its icon 積み木 (layers stacked up till 2026-12-07: the user's call, homenoabout); つみかさね's as it was
  const tabs = await p.evaluate(() => [...document.querySelectorAll("#menu button[data-tab]")].map((x) => ({ key: x.dataset.tab, name: x.querySelector(".lbl")?.textContent, icon: x.querySelector("use")?.getAttribute("href") })));
  const home = tabs.find((t) => t.key === "home"), tsumi = tabs.find((t) => t.key === "tsumi");
  ok(home?.name === "つみあげる" && home.icon === "#i-stackup", "1. the tab: つみあげる, its icon 積み木", home);
  ok(tsumi?.name === "つみかさね" && tsumi.icon === "#i-stairs" && !tabs.some((t) => t.name === "きょう"), "1. つみかさね's tab as it was, no きょう tab", tabs);
  ok(await p.evaluate(() => document.querySelectorAll('symbol#i-stackup rect').length === 4 && !document.querySelector('use[href="#i-home"]')), "1. no house left");
  // 2. the page's own mark
  const mark = await p.evaluate(() => { const m = document.querySelector("#homeDate .page-mark"); return { label: m?.getAttribute("aria-label"), icon: m?.querySelector("use")?.getAttribute("href") }; });
  ok(mark.label === "つみあげる" && mark.icon === "#i-stackup", "2. the page's mark: つみあげる, the same icon", mark);
  await p.screenshot({ path: out + "/tsumiageru-page.png" });
  // (3. its その他, つみあげるのページ: gone, its one item, 置き時計, moved to 勉強's page as a tile at the user's call,
  // 2026-12-05; its できること, つみあげるのページでできること: taken out at the user's call, 2026-11-30)
  ok(!(await p.$("#h6MoreBtn, #h6Menu")), "3. no その他 (置き時計 moved to 勉強's page)");
  // 4. the tiles' settings: つみあげるのタイル, its list (the words under it, 「チェックを付けたタイルが、つみあげるに出ます。…」:
  // taken out at the user's call, 2026-12-07, homelistnote)
  await p.click("#homeSettings"); await p.waitForTimeout(800);
  const g = await p.evaluate(() => { const x = document.getElementById("tilesGroup"); return { shown: !!x && !x.hidden, head: x?.querySelector(".group-head")?.textContent, rows: x?.querySelectorAll("#tileList li").length || 0, words: (x?.textContent || "").includes("チェックを付けたタイルが") }; });
  ok(g.shown && g.head === "つみあげるのタイル" && g.rows > 0 && !g.words, "4. the tiles' settings: つみあげる, its list of tiles", g);
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  // 5. きょう for today, as it was (a tile's name); the tab pressed comes back here
  await p.click('#menu button[data-tab="calendar"]'); await p.waitForTimeout(500);
  await p.click('#menu button[data-tab="home"]'); await p.waitForTimeout(600);
  ok((await p.evaluate(() => document.documentElement.dataset.tab)) === "home", "5. つみあげる pressed: its page");
  const names = await p.evaluate(() => [...document.querySelectorAll("#homeTiles .tile")].map((x) => x.innerText.split("\n")[0]));
  ok(names.length > 0, "5. its tiles there", names);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
