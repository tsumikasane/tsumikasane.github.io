// ルーティーン (the user's call, 2026-12-12: the words at the foot of an item's 項目の設定, 「回数を決めると、押すたびに1つずつ増え、
// その数でチェックが付きます。…一時停止すると、毎日の一覧とつみあげるのページのタイルから外れます。記録と連続は残ります。」, 9
// sentences, taken out): none of them in the sheet; no gap (一時停止 the last row, the sheet's card ending right under it, at its
// padding). Kept: the fields and what they do (回数 set and saved, 一時停止 on: off the list, in the paused card). After a
// reload the same; 320 wide and dark too; no errors; the real notification server never asked.
// (2026-12-13: 一時停止, the last row, taken out at the user's call: 連携 the last row now; 読書 saved stays in the list)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-10-01") }, { id: "r2", name: "読書", order: 1, createdAt: T("2026-10-01") }];
const WORDS = /押すたびに1つずつ|のこりの項目にかかる時間の目安|時刻の目安を過ぎても|きっかけを決めると|チャレンジは、始めた日から|ミニマムを決めると|はじめの日・おわりの日を決めると|連携すると、その日に|一時停止すると、毎日の一覧|記録と連続は残ります/;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const names = (p) => p.evaluate(() => [...document.querySelectorAll("#rtList .rt-name")].map((i) => i.value ?? i.textContent));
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
// the sheet: its title, the words, its last row, and the space under it to the card's foot
const look = (p) => p.evaluate((src) => {
  const f = document.getElementById("recForm"), r = f.getBoundingClientRect(), cs = getComputedStyle(f);
  const kids = [...f.children].filter((e) => !e.hidden && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().height > 0);
  const last = kids[kids.length - 1];
  return { title: document.getElementById("sheetTitle")?.textContent.trim(), words: new RegExp(src).test(f.innerText), note: !!f.querySelector(".rt-item-note"),
    lastIsLink: !!last.querySelector("#rtiLink") && !last.querySelector("#rtiPause"),
    foot: Math.round(r.bottom - last.getBoundingClientRect().bottom - parseFloat(cs.paddingBottom)),
    fields: ["rtiName", "rtiMemo", "rtiTarget", "rtiUnit", "rtiBy", "rtiLink"].every((id) => document.getElementById(id)), // (rtiMins, かかる時間: taken out, 2026-12-13)
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);
const clean = (l) => l.title === "項目の設定" && !l.words && !l.note && l.fields && l.lastIsLink && Math.abs(l.foot) <= 2;

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. ⋯ of ストレッチ: none of the 9 sentences; the fields there
  await openItem(p, "r1");
  const l1 = await look(p);
  ok(l1.title === "項目の設定" && !l1.words && !l1.note && l1.fields, "1. 項目の設定: no 「回数を決めると、…記録と連続は残ります。」; the fields kept", l1);
  // 2. no gap: 連携 the last row (一時停止 taken out, 2026-12-13), the card ending right under it
  ok(l1.lastIsLink && Math.abs(l1.foot) <= 2, "2. no gap: 連携 the last row, the card ending right under it", l1);
  // 3. the fields still work: 回数 5 saved; 読書 saved: still on the day's list
  await p.fill("#rtiTarget", "5"); await p.fill("#rtiUnit", "回");
  await p.locator("#recSave").click(); await wait(p, 600);
  const r1 = (await ls(p, "routines")).find((r) => r.id === "r1");
  ok(r1 && r1.target === 5 && r1.unit === "回", "3. 回数 5 回: saved", r1);
  await openItem(p, "r2");
  await p.locator("#recSave").click(); await wait(p, 600);
  ok((await names(p)).includes("読書"), "3. 読書 saved: still on the day's list", await names(p));
  // 4. after a reload: the same sheet, no words, no gap
  await p.reload(); await wait(p, 900);
  await openItem(p, "r1");
  const l4 = await look(p);
  ok(clean(l4) && (await p.inputValue("#rtiTarget")) === "5", "4. after a reload: 回数 5 kept; no words, no gap", l4);
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openItem(q, "r1");
  const l5 = await look(q);
  ok(clean(l5) && !l5.wide, "5. 320 wide, dark: no words, no gap, no sideways scroll", l5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
