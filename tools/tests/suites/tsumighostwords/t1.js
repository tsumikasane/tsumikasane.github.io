// A block not yet done on つみかさね's stairs (the dashed one: today's ToDo, or today's ルーティーン while none of it is
// checked), pressed (the user's call, 2026-12-15, 「10-12やって」, 11): its 「完了すると、ここに積みあがります」 and
// 「チェックすると、ここに積みあがります」 taken out. Kept: what it is (its kind, the ToDo's name; the routine's 「まだの ○ 項目：…」),
// when (「期限はきょう」, 「きょうのルーティーン」), 「きょう積めるのは あと ○ こ」, 「完了にする」 (pressed, the ToDo done and kept),
// 「ToDoを開く」 and 「ルーティーンを開く」, ▶ to the next one. Light, dark 320 wide; nothing out sideways. No errors; the real
// notification server never asked. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-15", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00+09:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }); };
const JOURNAL = [1, 2, 3].map((i) => { const d = add(today, -i); return { id: d, date: d, text: "例の日記", createdAt: T(d, "22:00") }; });
const TODOS = [{ id: "t1", text: "例のレポート", done: false, due: today, createdAt: T("2026-12-10") }];
const ROUTINES = [{ id: "r1", name: "ストレッチ", createdAt: T("2026-12-01") }];
const GONE = ["ここに積みあがります", "完了すると、", "チェックすると、"];
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
// the dashed block named by the mouse over it (the stairs' label: 「ToDo きょう積める」), then pressed
async function pressGhost(p, name) {
  const box = await p.evaluate(() => { const r = document.getElementById("tsumiCanvas").getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  for (let y = box.h - 4; y > 4; y -= 6) {
    for (let x = 4; x < box.w - 4; x += 6) {
      await p.mouse.move(box.x + x, box.y + y);
      const t = await p.evaluate(() => { const l = document.getElementById("tsumiHover"); return l && !l.hidden ? l.textContent : ""; });
      if (t.includes(name)) { await p.mouse.click(box.x + x, box.y + y); await wait(p, 600); return true; }
    }
  }
  return false;
}
const look = (p) => p.evaluate(() => {
  const tip = document.getElementById("tsumiTip"), vis = (id) => { const e = document.getElementById(id); return !!e && !e.hidden && !!e.getClientRects().length; };
  return {
    tip: tip.textContent.replace(/\s+/g, " ").trim(),
    phrases: [...tip.querySelectorAll(".due-parts .phrase")].map((x) => x.textContent.trim()),
    page: document.body.innerText,
    done: vis("tsumiGhostDo") && document.getElementById("tsumiGhostDo").textContent.trim(),
    open: vis("tsumiOpen") && document.getElementById("tsumiOpen").textContent.trim(),
    wide: document.documentElement.scrollWidth > innerWidth,
  };
});
const none = (s) => GONE.every((w) => !s.page.includes(w));
(async () => {
  const b = await chromium.launch();
  for (const [n, opts] of [["light", {}], ["dark 320 wide", { colorScheme: "dark", viewport: { width: 320, height: 700 } }]]) {
    const p = await device(b, opts);
    await seed(p, { journal: JOURNAL, todos: TODOS, routines: ROUTINES }, "tsumi"); await wait(p, 1400);
    // 1. today's ToDo, pressed
    const found = await pressGhost(p, "きょう積める");
    let s = await look(p);
    ok(found && s.tip.includes("例のレポート") && s.phrases.includes("期限はきょう") && s.phrases.includes("きょう積めるのは あと 2 こ") && s.phrases.length === 2 && none(s) && !s.wide,
      `1. ${n}: today's ToDo pressed: its name, 「期限はきょう」 and 「きょう積めるのは あと 2 こ」; no 「完了すると、ここに積みあがります」; nothing out sideways`, { found, ...s, page: undefined });
    ok(s.done === "完了にする" && s.open === "ToDoを開く", `1. ${n}: 「完了にする」 and 「ToDoを開く」 kept`, { done: s.done, open: s.open });
    // 2. ▶: today's ルーティーン
    await p.click("#tsumiNext"); await wait(p, 500);
    s = await look(p);
    ok(s.tip.includes("まだの 1 項目：ストレッチ") && s.phrases.includes("きょうのルーティーン") && s.phrases.includes("きょう積めるのは あと 2 こ") && s.phrases.length === 2 && none(s) && s.done === false && s.open === "ルーティーンを開く" && !s.wide,
      `2. ${n}: ▶ to today's ルーティーン: 「まだの 1 項目：ストレッチ」 and 「きょうのルーティーン」, 「ルーティーンを開く」; no 「チェックすると、ここに積みあがります」`, { ...s, page: undefined });
    if (n === "light") {
      // 3. back to the ToDo, 「完了にする」 pressed: done, kept
      await p.click("#tsumiPrev"); await wait(p, 500);
      await p.click("#tsumiGhostDo"); await wait(p, 1500);
      const t = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "todos") || "[]"), P);
      ok(t.length === 1 && t[0].id === "t1" && t[0].text === "例のレポート" && t[0].done === true, "3. 「完了にする」 pressed: the ToDo done and kept", t);
      ok(none(await look(p)), "3. after it: none of the words anywhere");
    }
    ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
