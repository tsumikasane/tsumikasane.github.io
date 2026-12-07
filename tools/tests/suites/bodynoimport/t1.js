// からだ (the user's call, 2026-12-05: 「ダイエットのからだページの設定の「ほかのアプリから取り込む / 日付・体重（・体脂肪率）
// を1日1行で貼り付けてください。 / 記録のある日も上書きする取り込む / ほかの体重アプリや体組成計のアプリで書き出したCSVの、
// 日付・体重・体脂肪率の列を貼り付けると、まとめて記録できます。 / 記録を押すと、その日をページで開いて直せます」という機能と
// 文言を削除して」): the gear has no ほかのアプリから取り込む (its head, the box, 記録のある日も上書きする, 取り込む, the words);
// under からだの記録, nothing: 「× を2回押すと、その日の記録を削除します。」 taken out too (the user's call, 2026-12-07, the
// words only), the line with it, the list the last in the group (no gap). Kept: the list (every record, newest first), a
// record pressed opening its day on the page, × pressed twice deleting it, and the days put in from another app before
// (with their 体脂肪率) as they were. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-04", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
// two days put in from another app before (at noon, a 体脂肪率 on one), two recorded here
const PUT = [{ id: "2026-08-01", date: "2026-08-01", kg: 70.4, fat: 25.1, createdAt: T("2026-08-01", "12:00") }, { id: "2026-08-02", date: "2026-08-02", kg: 70.2, createdAt: T("2026-08-02", "12:00") }];
const WEIGHTS = [...PUT, { id: "2026-12-02", date: "2026-12-02", kg: 62.4, createdAt: T("2026-12-02", "07:30") }, { id: "2026-12-03", date: "2026-12-03", kg: 62.2, createdAt: T("2026-12-03", "07:30") }];
const GONE = ["ほかのアプリから取り込む", "日付・体重（・体脂肪率）を1日1行で貼り付けてください", "記録のある日も上書きする", "取り込む", "ほかの体重アプリや体組成計のアプリで書き出したCSV",
  "まとめて記録できます", "記録を押すと、その日をページで開いて直せます"];
const FOOT = "× を2回押すと、その日の記録を削除します。";
const J = JSON.stringify;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p, d) => (await ls(p, "weights")).find((r) => r.id === d) || null;
// the gear's からだ: its heads, any of the import's own, all the sheet's words, the list's rows and the words under it,
// what's shown last in the group and how far the group goes past it
const gearLook = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none";
  const g = document.getElementById("bodyGroup"), list = document.getElementById("wtList"), kids = [...g.children].filter(shown), last = kids[kids.length - 1];
  return { heads: [...g.querySelectorAll(".group-head")].map((h) => h.textContent.trim()), own: document.querySelectorAll("#bd2ImportHead, #bd2ImportText, #bd2ImportNote, #bd2ImportOver, #bd2ImportGo, .bd2-import").length,
    text: document.getElementById("daySheet").innerText.replace(/\s+/g, ""), all: g.textContent.replace(/\s+/g, ""),
    rows: [...list.querySelectorAll("li.clickable .datecell")].map((x) => x.textContent.trim().replace(/（.）$/, "")), foot: list.nextElementSibling?.className === "group-foot" ? list.nextElementSibling.textContent.trim() : null,
    footAfter: list.nextElementSibling?.nextElementSibling?.className ?? null, last: last?.id || null, end: last ? Math.round(g.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null };
});
async function gear(p) { await p.click("#wtSettings"); await wait(p, 900); await p.locator("#wtList").scrollIntoViewIfNeeded(); await wait(p, 300); }
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { weights: WEIGHTS }, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1200);

  // 1. the gear: no ほかのアプリから取り込む (head, box, 記録のある日も上書きする, 取り込む, its words)
  await gear(p);
  let g = await gearLook(p);
  ok(!g.heads.includes("ほかのアプリから取り込む") && g.own === 0 && !GONE.some((x) => g.text.includes(x) || g.all.includes(x)), "1. the gear: no ほかのアプリから取り込む, its box, 記録のある日も上書きする, 取り込む, nor its words", g);

  // 2. からだの記録: every record, newest first, as before; under it nothing (no 「× を2回押すと、その日の記録を削除します。」,
  // taken out 2026-12-07; no 「記録を押すと、…」): the list the last in the group, no gap
  ok(g.heads.includes("からだの記録") && J(g.rows) === J(["12/3", "12/2", "8/2", "8/1"]), "2. からだの記録: the four, newest first, as before", g.rows);
  ok(g.foot === null && !g.text.includes(FOOT.replace(/\s+/g, "")) && !g.all.includes(FOOT.replace(/\s+/g, "")), "2. under it: no 「× を2回押すと、その日の記録を削除します。」 (taken out, 2026-12-07), no 「記録を押すと、…」", { foot: g.foot, after: g.footAfter });
  ok(g.last === "wtList" && g.end === 0, "2. the list the last in the group, nothing under it (no gap)", { last: g.last, end: g.end });

  // 3. a record pressed (8/1, put in before): the sheet closed, its day open on the page (70.4 kg, its 体脂肪率), as before
  await p.locator("#wtList li.clickable", { hasText: "8/1" }).click(); await wait(p, 900);
  const opened = await p.evaluate(() => ({ open: document.getElementById("daySheet").open, kg: document.getElementById("wtInput").value, fat: document.getElementById("wtFat").value }));
  ok(!opened.open && opened.kg === "70.4" && opened.fat === "25.1", "3. 8/1 pressed: the sheet closed, its day open on the page (70.4 kg, 25.1%), as before", opened);

  // 4. × pressed twice (12/2): deleted, as before (the words saying so taken out); the others there
  await gear(p);
  const del = p.locator("#wtList li.clickable", { hasText: "12/2" }).locator("button.del");
  await del.click(); await wait(p, 250); await del.click(); await wait(p, 800);
  g = await gearLook(p);
  ok(!(await day(p, "2026-12-02")) && J(g.rows) === J(["12/3", "8/2", "8/1"]), "4. × pressed twice on 12/2: deleted, the others there", g.rows);

  // 5. the days put in from another app before kept as they were; no errors; the real notification server never asked
  ok(J(await day(p, "2026-08-01")) === J(PUT[0]) && J(await day(p, "2026-08-02")) === J(PUT[1]), "5. the days put in before kept as they were (8/1 with its 体脂肪率 25.1)", [await day(p, "2026-08-01"), await day(p, "2026-08-02")]);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
