// ルーティーン (the user's call, 2026-12-13: 「「かかる時間」機能を削除して」): 項目の設定 (⋯) has no かかる時間, its field
// nor its name. Saving there leaves an item's minutes (mins) as they were; the other fields still saved. Nowhere on the
// page 約○分: not under an item, not under the list (「のこり ○ 項目・約○分」), not in 1つずつ進める (its head 「のこり ○ 項目」
// kept). What is like it stays (時刻の目安; かかった時間 under the list: taken out, 2026-12-19). After a reload the same; 320 wide
// and dark too; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
// ストレッチ 5 分 with a メモ, 読書 15 分 with 21:00 for its time, 単語 none
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, mins: 5, memo: "例のメモ", createdAt: T("2026-11-01") },
  { id: "r2", name: "読書", order: 1, mins: 15, by: "21:00", createdAt: T("2026-11-01") },
  { id: "r3", name: "単語", order: 2, createdAt: T("2026-11-01") }];
const MINS = /約\s*\d+\s*(分|時間)/;
const wait = (p, ms) => p.waitForTimeout(ms);
const flat = (s) => (s ?? "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem("tsumikasane:" + k) || "[]"), k);
const item = async (p, id) => (await ls(p, "routines")).find((r) => r.id === id);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText ?? null, sel).then(flat);
const row = (p, id) => p.locator(`#rtList li[data-rt="${id}"]`);
const rowText = async (p, id) => flat(await row(p, id).innerText());
const openItem = async (p, id) => { await row(p, id).locator(".rt-opts").click(); await wait(p, 600); };
const sheet = (p) => p.evaluate(() => {
  const f = document.getElementById("recForm");
  return { title: document.getElementById("sheetTitle")?.textContent.trim(), mins: !!document.getElementById("rtiMins") || f.textContent.includes("かかる時間"),
    fields: ["rtiName", "rtiMemo", "rtiTarget", "rtiBy", "rtiLink"].every((id) => document.getElementById(id)), // (rtiUnit, 単位: taken out, 2026-12-13)
    wide: document.documentElement.scrollWidth > innerWidth };
});
async function device(b, o = {}) {
  const p = await phone(b, at("07:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS }, "routine"); await wait(p, 900);
  return p;
}

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. the day's list: no 約○分 under ストレッチ nor 読書; their メモ and 目安 kept; under the list no 「のこり ○ 項目・約○分」, the tools kept
  const r1 = await rowText(p, "r1"), r2 = await rowText(p, "r2");
  ok(!MINS.test(r1) && r1.includes("例のメモ"), "1. ストレッチ: no 「約5分」, its メモ kept", r1);
  ok(!MINS.test(r2) && r2.includes("目安21:00"), "1. 読書: no 「約15分」, 目安 21:00 kept", r2);
  ok(!MINS.test(await txt(p, "#rtList")), "1. no 約○分 anywhere in the list", await txt(p, "#rtList"));
  const foot = await txt(p, "#rtFoot");
  ok(!MINS.test(foot) && !/のこり\d/.test(foot) && !(await p.locator("#rtFoot .rt-all").count()) && foot.includes("1つずつ進める"), "1. under the list: no 「のこり 3 項目・時間を決めた 2 項目で約20分」; the tools kept", foot);
  // 2. ⋯ of ストレッチ: no かかる時間; the other fields there; saved with a new メモ: its 5 分 kept
  await openItem(p, "r1");
  const s2 = await sheet(p);
  ok(s2.title === "項目の設定" && !s2.mins && s2.fields, "2. 項目の設定: no かかる時間 (its field nor its name); the other fields kept", s2);
  await p.fill("#rtiMemo", "例のメモB"); await p.locator("#recSave").click(); await wait(p, 600);
  let i1 = await item(p, "r1");
  ok(i1.memo === "例のメモB" && i1.mins === 5, "2. メモ saved; its minutes (5) kept as they were", i1);
  // 読書 saved with its 時刻の目安 moved to 20:00: its 15 分 kept
  await openItem(p, "r2");
  ok(!(await sheet(p)).mins, "2. 読書's settings: no かかる時間 either");
  await p.fill("#rtiBy", "20:00"); await p.locator("#recSave").click(); await wait(p, 600);
  const i2 = await item(p, "r2");
  ok(i2.by === "20:00" && i2.mins === 15, "2. 読書: 時刻の目安 20:00 saved; its minutes (15) kept", i2);
  ok(!MINS.test(await rowText(p, "r2")) && (await rowText(p, "r2")).includes("目安20:00"), "2. under 読書: 目安 20:00, still no 約○分", await rowText(p, "r2"));
  // 3. 1つずつ進める: 「のこり 3 項目」 at the head, no 約○分 there nor under the name
  await p.locator("#rtFoot button", { hasText: "1つずつ進める" }).click(); await wait(p, 400);
  const step = { open: await p.evaluate(() => !!document.getElementById("rt2Step")?.open), head: await txt(p, "#rt2StepHead"), name: await txt(p, "#rt2StepName"), sub: await txt(p, "#rt2StepSub") };
  ok(step.open && step.name === "ストレッチ" && step.head === "のこり3項目" && !MINS.test(step.head + step.sub), "3. 1つずつ進める: 「のこり 3 項目」, no 約○分 in it", step);
  await p.keyboard.press("Escape"); await wait(p, 300);
  // 4. all three checked at 7:00, 7:10, 7:20: no かかった時間 (taken out, 2026-12-19); still no 約○分
  for (const [id, hm] of [["r1", "07:00"], ["r2", "07:10"], ["r3", "07:20"]]) {
    await p.context().clock.setFixedTime(new Date(`${today}T${hm}:00+09:00`));
    await row(p, id).locator(".check").first().click(); await wait(p, 450);
  }
  const done = (await ls(p, "routineDays")).find((d) => d.id === today) || {};
  const took = await p.evaluate(() => document.querySelector("#rtFoot .rt6-took")?.textContent || "");
  ok([...(done.done || [])].sort().join() === "r1,r2,r3", "4. all three checked", done);
  ok(took === "" && !(await txt(p, "#rtFoot")).includes("かかった時間"), "4. no かかった時間 (taken out, 2026-12-19)", took);
  ok(!MINS.test(await txt(p, "#rtFoot")) && !MINS.test(await txt(p, "#rtList")), "4. no 約○分 under the list nor in it", await txt(p, "#rtFoot"));
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  // 5. after a reload: the same; the minutes still kept
  await p.reload(); await wait(p, 900);
  ok(!MINS.test(await txt(p, "#rtList")) && !MINS.test(await txt(p, "#rtFoot")), "5. after a reload: no 約○分", await txt(p, "#rtFoot"));
  await openItem(p, "r1");
  ok(!(await sheet(p)).mins && (await p.inputValue("#rtiMemo")) === "例のメモB", "5. no かかる時間 in the settings; メモ kept");
  await p.keyboard.press("Escape"); await wait(p, 300);
  i1 = await item(p, "r1");
  ok(i1.mins === 5 && (await item(p, "r2")).mins === 15, "5. the minutes still kept (5, 15)", { r1: i1.mins, r2: (await item(p, "r2")).mins });
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 6. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  ok(!MINS.test(await txt(q, "#rtList")) && !MINS.test(await txt(q, "#rtFoot")), "6. 320 wide, dark: no 約○分", await txt(q, "#rtFoot"));
  await openItem(q, "r2");
  const s6 = await sheet(q);
  ok(!s6.mins && s6.fields && !s6.wide, "6. 320 wide, dark: no かかる時間, no sideways scroll", s6);
  ok(!q.errs.length && !q.real.length, "6. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
