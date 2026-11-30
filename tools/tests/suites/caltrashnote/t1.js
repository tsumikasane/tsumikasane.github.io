// カレンダー (the user's call, 2026-11-30): the gear's ゴミの日, 「曜日を選んで追加します。第何週を選ばなければ、毎週です。」
// under the weekdays taken out. The rest kept: the kind's name, 追加, the 7 weekdays and 第1〜第5; one put in with no week
// picked is every week (毎週 木), one with 第2・第4 is those weeks; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const DAY = "2026-11-30";
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T09:00:00+09:00`), { deviceScaleFactor: 1 });
  await seed(p, {}, "calendar"); await p.waitForTimeout(800);
  await p.click("#calSettings"); await p.waitForTimeout(900);
  const g = await p.evaluate(() => { const c = document.querySelector(".cal13-trash-add"); return { text: document.body.innerText, card: c ? c.innerText : null, wd: document.querySelectorAll("#cal13TrashWd button").length, nth: document.querySelectorAll("#cal13TrashNth button").length, name: !!document.getElementById("cal13TrashName"), add: !!document.querySelector('[data-k="trash-add"]') }; });
  ok(g.card !== null && !/曜日を選んで追加します|第何週を選ばなければ/.test(g.text), "1. ゴミの日: no 「曜日を選んで追加します。第何週を選ばなければ、毎週です。」", g.card);
  ok(g.name && g.add && g.wd === 7 && g.nth === 5, "2. the kind's name, 追加, the 7 weekdays and 第1〜第5 kept", g);
  await p.locator(".cal13-trash-add").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/caltrashnote.png" });
  // 3. one with no week picked: every week; one with 第2・第4: those weeks
  await p.fill("#cal13TrashName", "燃えるゴミ"); await p.click('#cal13TrashWd [data-wd="4"]'); await p.click('[data-k="trash-add"]'); await p.waitForTimeout(500);
  await p.fill("#cal13TrashName", "資源ゴミ"); await p.click('#cal13TrashWd [data-wd="3"]'); await p.click('#cal13TrashNth [data-nth="2"]'); await p.click('#cal13TrashNth [data-nth="4"]'); await p.click('[data-k="trash-add"]'); await p.waitForTimeout(500);
  const items = ((await ls(p, "settings")).find((x) => x.id === "calendar")?.trash13?.items || []).map((x) => ({ name: x.name, wd: x.wd, nth: x.nth }));
  const list = await txt(p, "#cal13TrashList");
  ok(JSON.stringify(items) === JSON.stringify([{ name: "燃えるゴミ", wd: [4] }, { name: "資源ゴミ", wd: [3], nth: [2, 4] }]) && /毎週 木/.test(list) && /第2・第4 水/.test(list), "3. put in: 燃えるゴミ every 木, 資源ゴミ 第2・第4 水", [items, list]);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
