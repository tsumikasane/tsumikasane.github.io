// ToDo's 絞り込みと並べ方 (the user's call, 2026-12-21, IMG_1529): the words under it, 「選ぶと、すぐに一覧に出ます。この端末に
// 残ります。」, gone; its groups (絞り込み, 並べ方, まとめ方, 表示, 自分の絞り込み with ＋新しい絞り込みを作る) as they were, a
// choice taking effect on the list at once as before. A phone and 320 wide in dark alike. No page errors; the real
// notification server never asked. (The ToDos are made up)
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const shot = (p, name) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const DAY = "2026-12-21";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const TODOS = [
  { id: "a", text: "例のToDo1", done: false, due: DAY, createdAt: T("2026-12-10") },
  { id: "b", text: "例のToDo2", done: false, due: "2026-12-24", createdAt: T("2026-12-12") },
];
const wait = (p, ms) => p.waitForTimeout(ms);
const look = (p) => p.evaluate(() => {
  const s = document.getElementById("daySheet"), body = document.getElementById("tdPanelBody");
  return { open: !!s?.open, title: document.getElementById("sheetTitle")?.textContent || "", text: body?.innerText || "",
    heads: [...(body?.querySelectorAll(".group-head") || [])].map((h) => h.textContent.trim()),
    opts: [...(body?.querySelectorAll(".td4-opt") || [])].map((b) => b.textContent.trim()),
    feet: [...(body?.querySelectorAll(".group-foot") || [])].map((f) => f.textContent.trim()),
    make: [...(body?.querySelectorAll("button") || [])].some((b) => b.textContent.includes("新しい絞り込みを作る")),
    side: document.documentElement.scrollWidth - innerWidth };
});
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = []; p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message));
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { todos: TODOS }, "todo"); await wait(p, 1000);
  return p;
}
const clean = (p, m) => ok(!p.errs.length && !p.real.length, m + ": no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
async function run(p, m) {
  await p.click("#td4View"); await wait(p, 700);
  let g = await look(p);
  ok(g.open && g.title === "絞り込みと並べ方", `${m}: the sheet open`, { open: g.open, title: g.title });
  ok(!g.text.includes("選ぶと、すぐに一覧に出ます") && !g.text.includes("この端末に残ります"), `${m}: 「選ぶと、すぐに一覧に出ます。この端末に残ります。」 gone`, g.feet);
  ok(["絞り込み", "並べ方"].every((h) => g.heads.includes(h)) && g.heads.includes("表示") && g.heads.includes("自分の絞り込み"), `${m}: its groups as they were`, g.heads);
  ok(g.opts.includes("期限が近い順") && g.opts.includes("ふつう") && g.make, `${m}: their choices and ＋新しい絞り込みを作る as they were`, { opts: g.opts, make: g.make });
  ok(g.side <= 0, `${m}: nothing out sideways`, g.side);
  await p.locator("#tdPanelBody").evaluate((x) => { const s = x.closest("dialog") || x; s.querySelectorAll("*").forEach((e) => { if (e.scrollHeight > e.clientHeight + 4) e.scrollTop = e.scrollHeight; }); }); await wait(p, 300);
  await shot(p, `todoviewnowords-${m.replace(/\W+/g, "-")}-sheet`);
  // a choice: on the list at once, as before
  await p.locator("#tdPanelBody .td4-opt", { hasText: "期限が近い順" }).click(); await wait(p, 400);
  const on = await p.evaluate(() => { const b = document.getElementById("td4ViewBar"); return !b.hidden && b.innerText.includes("期限が近い順"); });
  ok(on, `${m}: 期限が近い順 picked: on the list at once, as before`);
  await p.click("#sheetDone"); await wait(p, 600);
}

(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  await run(p, "1. phone");
  clean(p, "1");
  await p.context().close();
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await run(p, "2. 320 dark");
  clean(p, "2");
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
