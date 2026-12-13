// ルーティーン (the user's call, 2026-12-13: 「「一時停止」機能を削除して」): 項目の設定 (⋯) has no 一時停止, its switch
// nor its name; 連携 the last row, no gap under it. Saving there leaves an item's pauses as they were (a span paused
// before kept) and adds none; the other fields still saved. What is like it stays (休止中の項目 with 再開, an item paused
// before still off the day's list until 再開). After a reload the same; 320 wide and dark too; no errors; the real
// notification server never asked.
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
// ストレッチ paused once before (12/1〜12/3), 読書 paused since 12/10, 単語 never
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-11-01"), pauses: [{ from: "2026-12-01", to: "2026-12-03" }] },
  { id: "r2", name: "読書", order: 1, createdAt: T("2026-11-01"), pauses: [{ from: "2026-12-10" }] },
  { id: "r3", name: "単語", order: 2, createdAt: T("2026-11-01") }];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem("tsumikasane:" + k) || "[]"), k);
const item = async (p, id) => (await ls(p, "routines")).find((r) => r.id === id);
const names = (p) => p.evaluate(() => [...document.querySelectorAll("#rtList .rt-name")].map((i) => i.value));
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS }, "routine"); await wait(p, 900);
  return p;
}
const openItem = async (p, id) => { await p.locator(`#rtList li[data-rt="${id}"] .rt-opts`).click(); await wait(p, 600); };
// the sheet: its title, 一時停止 in it or not, its last row, and the space under it to the card's foot
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("recForm"), r = f.getBoundingClientRect(), cs = getComputedStyle(f);
  const kids = [...f.children].filter((e) => !e.hidden && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0);
  const last = kids[kids.length - 1];
  return { title: document.getElementById("sheetTitle")?.textContent.trim(), pause: !!document.getElementById("rtiPause") || f.textContent.includes("一時停止"),
    switches: f.querySelectorAll('input[type="checkbox"][role="switch"], .switch input').length,
    lastIsLink: !!last.querySelector("#rtiLink"), foot: Math.round(r.bottom - last.getBoundingClientRect().bottom - parseFloat(cs.paddingBottom)),
    fields: ["rtiName", "rtiMemo", "rtiTarget", "rtiBy", "rtiLink"].every((id) => document.getElementById(id)), // (rtiMins, かかる時間, and rtiUnit, 単位: taken out, 2026-12-13)
    wide: document.documentElement.scrollWidth > innerWidth };
});
const clean = (l) => l.title === "項目の設定" && !l.pause && l.fields && l.lastIsLink && Math.abs(l.foot) <= 2;

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. ⋯ of ストレッチ: no 一時停止 (its switch nor its name); the other fields there; 連携 the last row, no gap under it
  ok(JSON.stringify(await names(p)) === JSON.stringify(["ストレッチ", "単語"]), "1. the day's list: 読書 (paused before) not in it, as before", await names(p));
  await openItem(p, "r1");
  const l1 = await look(p);
  ok(l1.title === "項目の設定" && !l1.pause && l1.fields, "1. 項目の設定: no 一時停止; the other fields kept", l1);
  ok(l1.lastIsLink && Math.abs(l1.foot) <= 2, "1. no gap: 連携 the last row, the card ending right under it", l1);
  // 2. saved with メモ and 回数: those kept; its pauses (12/1〜12/3) as they were
  await p.fill("#rtiMemo", "例のメモ"); await p.fill("#rtiTarget", "3");
  await p.locator("#recSave").click(); await wait(p, 600);
  const r1 = await item(p, "r1");
  ok(r1.memo === "例のメモ" && r1.target === 3 && !("unit" in r1), "2. メモ and 回数 saved (no 単位 since 2026-12-13)", r1);
  ok(JSON.stringify(r1.pauses) === '[{"from":"2026-12-01","to":"2026-12-03"}]', "2. its pauses as they were", r1.pauses);
  // 3. 単語, never paused: saved, no pauses added; still in the list
  await openItem(p, "r3");
  ok(!(await look(p)).pause, "3. 単語's settings: no 一時停止 either");
  await p.fill("#rtiMemo", "例のメモB"); await p.locator("#recSave").click(); await wait(p, 600); // (once its かかる時間; taken out, 2026-12-13)
  const r3 = await item(p, "r3");
  ok(r3.memo === "例のメモB" && !("pauses" in r3), "3. 単語 saved (メモ), no pauses added", r3);
  ok(JSON.stringify(await names(p)) === JSON.stringify(["ストレッチ", "単語"]), "3. the list: ストレッチ and 単語 still there", await names(p));
  // 4. kept: 休止中の項目 with 読書 and 再開; 再開 brings it back to the list
  const card = await p.evaluate(() => { const c = document.getElementById("rtPausedCard"); return { shown: !c.hidden, text: c.innerText.replace(/\s+/g, " ") }; });
  ok(card.shown && card.text.includes("読書") && card.text.includes("再開"), "4. 休止中の項目 kept: 読書 with 再開", card);
  await p.locator('#rtPausedList li:has-text("読書") button').click(); await wait(p, 500);
  ok((await names(p)).includes("読書") && (await item(p, "r2")).pauses?.[0]?.to === today, "4. 再開: 読書 back in the list (its pause ended today)", { names: await names(p), pauses: (await item(p, "r2")).pauses });
  // 5. after a reload: the same sheet; ストレッチ's pauses still as they were
  await p.reload(); await wait(p, 900);
  await openItem(p, "r1");
  const l5 = await look(p);
  ok(clean(l5) && (await p.inputValue("#rtiMemo")) === "例のメモ", "5. after a reload: no 一時停止, no gap; メモ kept", l5);
  ok(JSON.stringify((await item(p, "r1")).pauses) === '[{"from":"2026-12-01","to":"2026-12-03"}]', "5. ストレッチ's pauses still as they were");
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openItem(q, "r3");
  const l6 = await look(q);
  ok(clean(l6) && !l6.wide, "6. 320 wide, dark: no 一時停止, no gap, no sideways scroll", l6);
  ok(!q.errs.length && !q.real.length, "6. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
