// カレンダー (the user's call, 2026-12-03, asked twice): the words under the gear's 通知 while this device gets them taken
// out, the words alone — 「予定の通知アラームが、この端末に届きます。」. Not in the gear then, no line under its rows
// (テスト通知を送る, この端末の通知をオフにする): ラベル right under them, as far from them as a heading is from the card
// before it there; a test one sent, and turned off as before; once off, its words (「オンにすると、予定の通知アラームがこの
// 端末に届きます。」) taken out too (the user's call, 2026-12-03: 「全部やって」 to the offers), この端末で通知を受け取る
// alone with ラベル right under it; not allowed in the browser's settings, its words kept; no sideways scroll; no errors;
// the real notification server never asked (the test's own one only)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }];
const EVENTS = [{ id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", labelId: "l1", alarms: [10], createdAt: 1 }];
const GONE = /予定の通知アラームが、この端末に届きます/;
const OFF_WORDS = "オンにすると、予定の通知アラームがこの端末に届きます。";
const DENIED_WORDS = "通知が許可されていません。ブラウザの設定で、このサイトの通知を許可してください。";
const wait = (p, ms) => p.waitForTimeout(ms);
const sheetText = (p) => p.evaluate(() => document.getElementById("daySheet").innerText);
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show, .show[role=status]")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
const closeSheet = async (p) => { for (let i = 0; i < 6 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) await p.click("#discardYes"); else await p.keyboard.press("Escape"); await wait(p, 700); } };
// the gear's 通知: its rows, its line under them, what shows right under the rows and the room there, and the room before a
// heading after a card there (授業の時間割's card before 新しい予定の通知アラーム)
const look = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), rows = document.getElementById("pushRows"), foot = document.getElementById("pushFoot");
  const shown = (x) => !!x && x.getClientRects().length > 0;
  let next = rows?.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const h = [...sheet.querySelectorAll("h3.group-head")].find((x) => x.textContent === "新しい予定の通知アラーム"), before = h?.previousElementSibling;
  return { head: rows?.previousElementSibling?.textContent || null, rowsShown: shown(rows), rows: rows ? [...rows.querySelectorAll("button")].map((x) => x.textContent.trim()) : null,
    footShown: shown(foot), foot: foot ? foot.textContent : null, next: next ? next.textContent.trim().slice(0, 40) : null, nextIsHead: !!next && next.matches("h3.group-head"),
    gap: shown(rows) && next ? gapOf(rows, next) : null, ref: before && before.matches(".card") ? gapOf(before, h) : null,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
async function device(b, perm) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  p.real = []; p.asked = [];
  await p.context().addInitScript((perm) => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => perm }); } catch {} }, perm);
  await p.context().route("https://push.example.test/**", (r) => { p.asked.push(`${r.request().method()} ${new URL(r.request().url()).pathname}`); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS }, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // ---- this device getting them (the test's own server): drawn so as the alarms' page opens from a new plan
  const p = await device(b, "granted");
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#calAdd"); await wait(p, 700);
  await p.click("#planAlarmBtn"); await wait(p, 700);
  await closeSheet(p);

  // 1–4. the gear
  await p.click("#calSettings"); await wait(p, 900);
  let g = await look(p);
  ok(!GONE.test(await sheetText(p)), "1. on: 「予定の通知アラームが、この端末に届きます。」 not in the gear", (await sheetText(p)).match(GONE)?.[0]);
  ok(g.head === "通知" && g.rowsShown && JSON.stringify(g.rows) === JSON.stringify(["テスト通知を送る", "この端末の通知をオフにする"]) && !g.footShown && g.foot === "" && g.nextIsHead && g.next === "ラベル",
    "2. on: テスト通知を送る and この端末の通知をオフにする, no line under them: ラベル right under them", g);
  ok(Number.isFinite(g.gap) && Number.isFinite(g.ref) && Math.abs(g.gap - g.ref) <= 1, "3. the room above ラベル as above a heading after a card there", { gap: g.gap, ref: g.ref });
  ok(!g.wide, "4. no sideways scroll");
  await p.locator("#pushRows").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnopushfoot.png" });

  // 5. テスト通知を送る: sent through the test's server, said so; still no words
  await p.click("#pushTest"); await wait(p, 600);
  const said = await toast(p);
  ok(p.asked.includes("POST /d/dev1/test") && said.includes("テスト通知を送りました。") && !GONE.test(await sheetText(p)), "5. テスト通知を送る: sent, said so; still no words", { asked: p.asked, said });

  // 6. この端末の通知をオフにする: off, said so; この端末で通知を受け取る, no words under it (「オンにすると、…」 taken out,
  // 2026-12-03): ラベル right under it
  await p.click("#pushOff");
  for (let i = 0; i < 30 && JSON.stringify((await look(p)).rows) !== JSON.stringify(["この端末で通知を受け取る"]); i++) await wait(p, 500);
  await wait(p, 300);
  g = await look(p);
  const said2 = await toast(p);
  ok(p.asked.includes("DELETE /d/dev1") && !g.footShown && g.foot === "" && JSON.stringify(g.rows) === JSON.stringify(["この端末で通知を受け取る"]) && g.nextIsHead && g.next === "ラベル"
    && !(await sheetText(p)).includes(OFF_WORDS) && !GONE.test(await sheetText(p)),
    "6. オフにする: off; この端末で通知を受け取る, no 「オンにすると、予定の通知アラームがこの端末に届きます。」 under it: ラベル right under it", { g, said2 });
  ok(!p.errs.length && !p.real.length, "7. no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 8. another device, not allowed in the browser's settings: its words kept
  const q = await device(b, "denied");
  await q.click("#calSettings"); await wait(q, 900);
  const d = await look(q);
  ok(!d.rowsShown && d.footShown && d.foot === DENIED_WORDS && !GONE.test(await sheetText(q)), "8. not allowed: 「通知が許可されていません。…」 kept, no rows", d);
  ok(!q.errs.length && !q.real.length, "9. no page errors there, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
