// つみあげる's タイルへ移動 (the user's call, 2026-12-02): 「つみあげるページの「タイルへ移動」機能を削除して」. In まだ and
// 完了 alike: no button on the line under the date, nor under the birthdays, and no list of the tiles to go to; that line
// not shown (その他, left alone on it, gone with its one item, 置き時計, moved to 勉強's page as a tile, 2026-12-05); a
// birthday in a few days still said under the date; the tiles there; no sideways scroll; no errors; nothing asked of the
// real notification server
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
const { part } = require("../homeparts/parts");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-02", T = (h, d = today) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const DATA = {
  todos: [{ id: "t1", text: "洗濯", done: true, doneAt: T(9), due: today, createdAt: T(8) }, { id: "t2", text: "レポート提出", done: false, due: today, createdAt: T(8) }],
  workouts: [{ id: "w1", date: today, type: "ランニング", km: 4, minutes: 26, createdAt: T(7) }],
  // a birthday in three days (yearly), said under the date
  events: [{ id: "e1", title: "母の誕生日", date: "1970-12-05", repeat: "yearly", createdAt: 1 }],
};
const look = (p) => p.evaluate(() => {
  const h4 = document.getElementById("h4Head"), h5 = document.getElementById("h5Head");
  return { jump: [...document.querySelectorAll("#h5JumpBtn, #h5Jump, #h5JumpGroup, .h5-jump-btn, .h5-jump")].map((x) => x.id || x.className),
    said: /タイルへ移動|どのタイルへ移動しますか/.test(document.body.innerText),
    line: h4 ? { hidden: h4.hidden, kids: [...h4.children].map((x) => x.id || x.className), h: Math.round(h4.getBoundingClientRect().height) } : null,
    under: h5 ? { buttons: h5.querySelectorAll("button").length, annivs: [...h5.querySelectorAll(".h5-anniv")].map((x) => x.textContent) } : null,
    tiles: document.querySelectorAll("#homeTiles > .tile").length };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(T(10)), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "home"); await p.waitForTimeout(1200);

  for (const w of ["todo", "done"]) {
    await part(p, w);
    const a = await look(p);
    ok(!a.jump.length && !a.said, `1. ${w === "todo" ? "まだ" : "完了"}: no タイルへ移動 (no button, no list, no words of it)`, a.jump);
    ok(a.line && a.line.hidden && !a.line.kids.length, `2. ${w === "todo" ? "まだ" : "完了"}: the line under the date not shown, nothing on it (その他 gone with 置き時計's move, 2026-12-05)`, a.line);
    ok(a.under && a.under.buttons === 0 && a.under.annivs.some((t) => t.includes("あと3日") && t.includes("母の誕生日")), `3. ${w === "todo" ? "まだ" : "完了"}: the birthday under the date (あと3日), no button after it`, a.under);
    if (w === "todo") ok(a.tiles >= 3, "4. the tiles there", a.tiles);
  }
  await part(p, "todo");
  const a = await look(p);
  ok(a.line && a.line.h === 0, "5. the line under the date takes no room", a.line);
  await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(200);
  await p.screenshot({ path: out + "/homenojump-top.png" });
  // (6. その他 and its menu, つみあげるのページ (置き時計): gone, 置き時計 moved to 勉強's page as a tile, 2026-12-05)
  ok(!(await p.$("#h6MoreBtn, #h6Menu")), "6. no その他, no menu of it (置き時計 moved to 勉強's page)");
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "7. no sideways scroll");
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
