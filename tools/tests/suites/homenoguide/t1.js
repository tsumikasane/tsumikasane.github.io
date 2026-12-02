// つみあげる's その他 (the user's calls, 2026-11-30): 「1日のまとめを画像で送る機能を削除して」 and 「「きょうのページでできること
// タイルを長押し … タイル」を削除して」. その他 without the two (置き時計 kept; 数字をかくす taken out too, 2026-12-02); a tile's このタイルについて: that tile's
// own word alone (no ways, no other tile's); 置き時計 opens; no picture made; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const hold = (p, k) => p.evaluate((k) => document.querySelector(`.tile[data-tile="${k}"]`).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), k);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-11-30T15:50:00+09:00"), { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__shared = null; navigator.share = async (d) => { window.__shared = d; }; navigator.canShare = () => true; });
  await seed(p, { meals: [{ id: "m1", date: "2026-11-30", slot: "朝食", text: "パン", createdAt: Date.parse("2026-11-30T08:00:00+09:00") }] }, "home"); await p.waitForTimeout(1200);
  // 1. その他: 置き時計 alone (数字をかくす: taken out at the user's call, 2026-12-02, tools/REMOVED.md)
  await p.click("#h6MoreBtn"); await p.waitForTimeout(400);
  const items = await p.evaluate(() => [...document.querySelectorAll("#h6MenuGroup .ask-btn")].map((x) => x.textContent));
  ok(JSON.stringify(items) === '["置き時計"]', "1. その他: no 1日のまとめを画像で送る, no このページでできること", items);
  await p.screenshot({ path: out + "/homenoguide-menu.png" });
  // 2. 置き時計 still opens
  await p.click("#h6MenuGroup .h6-clock-btn"); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !!document.getElementById("h6Clock")?.open), "2. 置き時計 opens");
  await p.click("#h6CClose"); await p.waitForTimeout(400);
  // 3. このタイルについて: that tile's own word alone
  const k = await p.evaluate(() => ["weather", "calendar", "todo", "tsumi"].find((x) => document.querySelector(`.tile[data-tile="${x}"]`)));
  await hold(p, k); await p.waitForTimeout(400);
  await p.locator("#h2TileGroup button", { hasText: "このタイルについて" }).click(); await p.waitForTimeout(500);
  const g = await p.evaluate(() => { const d = document.getElementById("h6Guide"); return { open: !!d?.open, head: document.getElementById("h6GuideHead")?.textContent, body: document.getElementById("h6GuideBody")?.innerText.replace(/\s+/g, " "), dts: d?.querySelectorAll("dt").length || 0 }; });
  ok(g.open && !!g.head && g.dts === 0 && !/タイルを長押し|右上の歯車|上から引っぱる|日付の下|済んだタイル|できること/.test(g.body), "3. このタイルについて: its own word alone", { k, ...g });
  await p.screenshot({ path: out + "/homenoguide-about.png" });
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  // 4. no picture made
  ok(!(await p.evaluate(() => window.__shared)), "4. nothing sent");
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
