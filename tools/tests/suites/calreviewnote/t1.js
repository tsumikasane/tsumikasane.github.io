// カレンダー (the user's call, 2026-11-30): under 1日のふりかえりのお知らせ in the gear, 「予定のあった日の20:30に「きょうの予定の
// ふりかえり」を通知で届けます。きょうの予定をぜんぶふりかえっていれば届きません。」 taken out; then 1日のふりかえりのお知らせ
// itself, with the plan's ふりかえり (the user's call, 2026-12-03, tools/REMOVED.md). On before, this device getting them, and
// with the notifications not set up here: in the gear neither the words nor its heading, switch, 時刻 or foot (what to do);
// no notification to come (きょうの予定のふりかえり); 過ぎた日 right under ゴミの日; its setting kept as it was. The
// notification server here one of the test's own; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
// what this device sent the notification server (the test's own) last: its alarms (listed in the gear's これから届く予定の
// お知らせ till that was taken out at the user's call, 2026-12-10, calnoupcoming)
const put = [];
const upload = async (p) => {
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await p.waitForTimeout(2800);
  for (let i = 0; i < 30 && !put.some((x) => x.path === "/d/dev1"); i++) await p.waitForTimeout(200);
  const last = put.filter((x) => x.path === "/d/dev1").pop();
  return last ? JSON.parse(last.body).alarms || [] : null;
};
const said = (xs) => (xs || []).map((a) => `${a.title} ${a.body || ""}`).join(" / ");
const DAY = "2026-11-30";
const DATA = { events: [{ id: "e1", title: "面接", date: DAY, time: "14:00", endTime: "15:00", createdAt: 1 }], settings: [{ id: "calendar", review14: { on: true, at: "20:30" }, updatedAt: 1 }] };
const GONE = /を通知で届けます。きょうの予定をぜんぶふりかえっていれば届きません/;
// 1日のふりかえりのお知らせ's parts in the gear, and what comes right under ゴミの日
const parts = (p) => p.evaluate(() => {
  const hs = [...document.querySelectorAll("#daySheet h3.group-head")], past = hs.find((h) => h.textContent === "過ぎた日");
  return { head: hs.some((h) => h.textContent === "1日のふりかえりのお知らせ"), ids: ["cal14ReviewForm", "cal14ReviewOn", "cal14ReviewAt", "cal14ReviewFoot"].filter((id) => document.getElementById(id)),
    past: !!past, underTrash: past?.previousElementSibling?.id === "cal13TrashFoot" };
});
const setting = async (p) => (await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]"), P)).find((x) => x.id === "calendar") || {};
(async () => {
  const b = await chromium.launch();
  // ---- this device getting them (the server one of the test's own)
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {} });
  await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => r.abort());
  await seed(p, DATA, "calendar");
  // (this device's notifications on: put in once the page has looked for them, as recremind and sync1 do)
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await p.click("#calSettings"); await p.waitForTimeout(900);
  let g = await parts(p);
  const body = await p.evaluate(() => document.body.innerText);
  ok(!GONE.test(body) && !g.head && !g.ids.length, "1. on before, this device getting them: no 1日のふりかえりのお知らせ in the gear (the words, heading, switch, 時刻, foot)", g);
  const xs = await upload(p), up = said(xs);
  ok(!!xs && !/の予定のふりかえり/.test(up) && !/の予定のふりかえり/.test(body), "2. none sent to the notification server (きょうの予定のふりかえり) (これから届く予定のお知らせ, where it was listed, taken out 2026-12-10)", up.slice(0, 200));
  ok(g.past && g.underTrash, "3. 過ぎた日 right under ゴミの日", g);
  ok(JSON.stringify((await setting(p)).review14) === '{"on":true,"at":"20:30"}', "4. its setting kept as it was", (await setting(p)).review14);
  await p.locator("#cal14DimForm").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calreviewnote.png" });
  ok(!p.errs.length, "no page errors", p.errs);
  // ---- the notifications not set up here: nothing of it either (its foot, what to do, gone with it)
  const q = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await q.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => r.abort());
  await seed(q, DATA, "calendar"); await q.waitForTimeout(600);
  await q.click("#calSettings"); await q.waitForTimeout(900);
  g = await parts(q);
  ok(!g.head && !g.ids.length && g.past && g.underTrash, "5. not set up here: none of it either, 過ぎた日 under ゴミの日", g);
  ok(!q.errs.length, "no page errors (not set up)", q.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
