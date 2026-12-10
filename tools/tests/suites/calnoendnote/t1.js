// カレンダー (the user's call, 2026-11-30): 予定の追加's 「終わったらお知らせ」 taken out. The new plan's form and a plan's
// edit form without it (a time put in, too); a plan it was on for before gets no 「おつかれさま」 (not among the notices to
// come in the gear) while its own 通知アラーム is still there; edited and saved, its endNote kept as it was; the words that
// named it (「…来週・終わったら・支度のお知らせ…」, 「…帰る時刻、終わったら、締め切り。」) gone; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
// what this device sends the notification server (the test's own) with its notifications on: its alarms (listed in the
// gear's これから届く予定のお知らせ till that was taken out at the user's call, 2026-12-10, calnoupcoming); its
// notifications put on for it and off again after
const upload = async (p) => {
  const n = p.put.length;
  await p.evaluate((P) => { localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })); document.dispatchEvent(new Event("visibilitychange")); }, P);
  for (let i = 0; i < 50 && !p.put.slice(n).some((x) => x.path === "/d/dev1"); i++) await p.waitForTimeout(200);
  await p.waitForTimeout(300); await p.evaluate((P) => localStorage.removeItem(P + "push"), P);
  const last = p.put.slice(n).filter((x) => x.path === "/d/dev1").pop();
  return last ? JSON.parse(last.body).alarms || [] : null;
};
const said = (xs) => (xs || []).map((a) => `${a.title} ${a.body || ""}`).join(" / ");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-11-30";
const E1 = { id: "e1", title: "面接", date: "2026-12-01", time: "14:00", endTime: "15:00", endNote: true, alarms: [30], createdAt: 1 };
const openDayOf = async (p, md) => { await p.evaluate((md) => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith(md)).click(), md); await p.waitForTimeout(700); };
const closeSheet = async (p) => { for (let i = 0; i < 6 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) await p.click("#discardYes"); else await p.keyboard.press("Escape"); await p.waitForTimeout(700); } };
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const x = document.getElementById(id); x.value = v; x.dispatchEvent(new Event("input", { bubbles: true })); x.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T09:00:00+09:00`), { deviceScaleFactor: 1 });
  p.real = []; p.put = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") p.put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: [E1] }, "calendar"); await p.waitForTimeout(800);
  // 1. the new plan's form
  await p.click("#calAdd"); await p.waitForTimeout(700);
  await p.fill("#planTitle", "打ち合わせ"); await setVal(p, "planTime", "13:00"); await p.waitForTimeout(300);
  let f = await p.evaluate(() => ({ text: document.getElementById("daySheet").innerText, sw: !!document.getElementById("planEndNote"), row: !!document.getElementById("planEndNoteRow"), with: !!document.getElementById("planWith"), count: !!document.getElementById("planCount") }));
  ok(!f.sw && !f.row && !/終わったらお知らせ|おつかれさま/.test(f.text), "1. the new plan's form: no 「終わったらお知らせ」 (a time put in)", { sw: f.sw, row: f.row });
  ok(f.count, "1. its other rows (カウントダウン) there (いっしょの人: taken out at the user's call, 2026-12-03)", f);
  await p.screenshot({ path: out + "/calnoendnote.png" });
  await closeSheet(p);
  // 2. the plan it was on for: its edit form without it; saved, endNote kept
  await openDayOf(p, "12月1日");
  await p.locator("#calDayList .row-btn", { hasText: "面接" }).first().click(); await p.waitForTimeout(700);
  f = await p.evaluate(() => ({ title: document.getElementById("edTitle")?.value, text: document.getElementById("daySheet").innerText, sw: !!document.getElementById("edEndNote") }));
  ok(f.title === "面接" && !f.sw && !/終わったらお知らせ/.test(f.text), "2. its edit form: no 「終わったらお知らせ」", { title: f.title, sw: f.sw });
  await p.fill("#edTitle", "面接（2次）"); await p.waitForTimeout(200);
  await p.click("#sheetSave"); await p.waitForTimeout(800);
  const e1 = (await ls(p, "events")).find((e) => e.id === "e1");
  ok(e1 && e1.title === "面接（2次）" && e1.endNote === true && JSON.stringify(e1.alarms) === "[30]", "3. saved: its endNote kept as it was", e1);
  await closeSheet(p);
  // 4. the notices to come, sent to the notification server (これから届く予定のお知らせ, where it was listed, taken out 2026-12-10): its 通知アラーム, no おつかれさま
  await p.click("#calSettings"); await p.waitForTimeout(900);
  const xs = await upload(p), up = said(xs);
  ok(!!xs && /面接（2次）/.test(up) && !/おつかれさま/.test(up), "4. no 「おつかれさま：面接」 sent; its 通知アラーム sent", up.slice(0, 300));
  // 5. the words that named it (its other half, 「帰る時刻、締め切り」 still there: gone with カレンダーでできること, 2026-12-09)
  const src = await p.evaluate(async () => (await fetch(location.pathname)).text());
  ok(!src.includes("来週・終わったら・支度") && !src.includes("帰る時刻、終わったら、締め切り"), "5. 「終わったら」 not named among the notices");
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
