// ToDo (the user's call, 2026-11-30): under 通知の静かな時間 in the gear, off, 「決めた時間に入るToDoのお知らせ（…）を、終わりの
// 時刻にまとめて届けます。その間の再通知はしません。」 taken out; 2026-12-19, what to do when the notifications can't come here.
// 2026-12-21 (the user's call, IMG_1560: 「「通知の静かな時間 静かにする はじまり おわり」機能を削除して」, tools/REMOVED.md): the
// whole of it taken out of the gear, the feature with it: no 通知の静かな時間, no 静かにする・はじまり・おわり, no words under it,
// off or on in the account from before (what the account kept, left alone). The gear's others kept (アイコンの数字, 1日の目標).
// 320 dark: the same, no sideways scroll. The notification server here one of the test's own; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const shot = (p, name) => process.env.SHOTS ? p.screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const DAY = "2026-11-30";
const GONE = /通知の静かな時間|静かにする|決めた時間に入るToDoのお知らせ|にまとめて届きます|終わりの時刻にまとめて届けます/;
const gear = (p) => p.evaluate(() => ({ els: ["td6QuietForm", "td6QuietOn", "td6QuietFrom", "td6QuietTo", "td6QuietFoot"].filter((id) => document.getElementById(id)),
  text: document.getElementById("daySheet")?.innerText || "", others: ["tdBadgeOn", "td8Goal"].every((id) => !!document.getElementById(id)), side: document.documentElement.scrollWidth - innerWidth }));
async function device(b, data, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "todo"); await p.waitForTimeout(800);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  // 1. off (nothing set): none of it in the gear; the others kept
  const p = await device(b, {});
  let g = await gear(p);
  await p.locator("#td8Goal").scrollIntoViewIfNeeded(); await shot(p, "todoquietnote-1-phone");
  ok(!g.els.length && !GONE.test(g.text) && g.others && g.side <= 0, "1. no 通知の静かな時間 (静かにする・はじまり・おわり), no words; アイコンの数字 and 1日の目標 kept", { els: g.els, others: g.others, side: g.side });
  // 2. on in the account from before: none of it either; what the account kept, left alone
  const q = await device(b, { settings: [{ id: "todoQuiet", on: true, from: "23:00", to: "07:00", updatedAt: 1 }] });
  g = await gear(q);
  const kept = (await ls(q, "settings")).find((x) => x.id === "todoQuiet");
  ok(!g.els.length && !GONE.test(g.text) && g.others && kept?.on === true && kept.from === "23:00", "2. on from before: none of it in the gear; the account's left alone", { els: g.els, kept });
  // 3. 320 dark: the same, no sideways scroll
  const r = await device(b, {}, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  g = await gear(r);
  await r.locator("#td8Goal").scrollIntoViewIfNeeded(); await shot(r, "todoquietnote-2-320-dark");
  ok(!g.els.length && !GONE.test(g.text) && g.others && g.side <= 0, "3. 320 dark: none of it, no sideways scroll", { els: g.els, side: g.side });
  // 4. no errors; the real notification server never asked
  const all = [p, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "4. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
