// ルーティーン's 複製 (the user's call, 2026-12-03: 「全部やって」 to the offers, one of them 「長押しと ⋯ の「複製」」). Not in a
// row's 長押し menu nor its right-click one, the rest of it as before (やった, きょうはパス, 期間でまとめてチェック, 休止する, 設定,
// 削除); no この項目を複製 in ⋯, which opens and shuts as before. An item once made by it (its name with （コピー）) kept: its
// name, memo and place in the list and in storage, checked as any other. 複製 nowhere on the page. No sideways scroll; no
// errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-10-01") }, { id: "r2", name: "歯みがき", memo: "3分", order: 1, createdAt: T("2026-10-01") },
  { id: "r3", name: "歯みがき（コピー）", memo: "3分", order: 2, createdAt: T("2026-11-20") }, { id: "r4", name: "読書", order: 3, createdAt: T("2026-10-01") }];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const names = (p) => p.evaluate(() => [...document.querySelectorAll("#rtList .rt-name")].map((i) => i.value ?? i.textContent));
const menu = (p) => p.evaluate(() => ({ open: !!document.getElementById("rt6Menu")?.open, items: [...document.querySelectorAll("#rt6MenuGroup .ask-btn")].map((x) => x.textContent.trim()) }));
async function hold(p, id) {
  const chk = p.locator(`#rtList > li[data-rt="${id}"] .check`).first(); await chk.scrollIntoViewIfNeeded();
  const bx = await chk.boundingBox();
  await chk.dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true, pointerId: 9, clientX: bx.x + 4, clientY: bx.y + 4 }); await wait(p, 700); // (held down)
}
async function device(b) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await seed(p, { routines: ITEMS }, "routine"); await wait(p, 900);
  // 1. the item once copied: in the list in its place, kept
  ok(JSON.stringify(await names(p)) === JSON.stringify(["ストレッチ", "歯みがき", "歯みがき（コピー）", "読書"]), "1. the list as kept, the copy made before in its place", await names(p));
  // 2. 長押し: no 複製, the rest as before
  await hold(p, "r2");
  let m = await menu(p);
  ok(m.open && !m.items.includes("複製") && JSON.stringify(m.items) === JSON.stringify(["やった", "きょうはパス", "期間でまとめてチェック", "休止する", "設定", "削除"]),
    "2. 長押し's menu: no 複製; やった, きょうはパス, 期間でまとめてチェック, 休止する, 設定, 削除 as before (できなかった理由: taken out, 2026-12-19)", m);
  await p.screenshot({ path: out + "/rtnocopy-menu.png" });
  await p.click("#rt6MenuNo"); await wait(p, 400);
  // 3. right-click: the same
  await p.locator('#rtList > li[data-rt="r3"] .check').click({ button: "right" }); await wait(p, 500);
  m = await menu(p);
  ok(m.open && !m.items.includes("複製") && m.items.includes("休止する") && m.items.includes("削除"), "3. right-click's menu: no 複製, the rest there", m);
  await p.click("#rt6MenuNo"); await wait(p, 400);
  // 4. ⋯ of the copy: its settings as before, no この項目を複製; shut
  await p.locator('#rtList > li[data-rt="r3"] .rt-opts').click(); await wait(p, 800);
  const sh = await p.evaluate(() => ({ open: !!document.getElementById("daySheet")?.open, name: document.getElementById("rtiName")?.value ?? null, copy: !!document.querySelector(".rt6-copy-row"),
    btn: [...document.querySelectorAll("#daySheet button")].some((x) => x.textContent.includes("複製") && x.getClientRects().length > 0 && !x.closest("[hidden]")), // (the sheet's other views, hidden, hold other pages' 複製)
    wide: document.documentElement.scrollWidth > innerWidth }));
  ok(sh.open && sh.name === "歯みがき（コピー）" && !sh.copy && !sh.btn && !sh.wide, "4. ⋯ of the copy: its settings, its name; no この項目を複製", sh);
  await p.keyboard.press("Escape"); await wait(p, 900);
  ok(!(await p.evaluate(() => document.getElementById("daySheet").open)), "4. shut as before");
  // 5. the copy checked as any other; kept with its name, memo and order
  await p.locator('#rtList > li[data-rt="r3"] .check').click(); await wait(p, 500);
  const day = (await ls(p, "routineDays")).find((x) => x.id === today);
  const kept = (await ls(p, "routines")).map((r) => [r.id, r.name, r.memo || "", r.order]);
  ok((day?.done || []).includes("r3") && JSON.stringify(kept) === JSON.stringify(ITEMS.map((r) => [r.id, r.name, r.memo || "", r.order])),
    "5. the copy checked as any other; the items kept (names, memos, order)", { done: day?.done, kept });
  // 6. 複製 nowhere on the page
  ok(!(await p.evaluate(() => document.getElementById("sec-routine").innerText.includes("複製"))) && !p.errs.length && !p.real.length && !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)),
    "6. 複製 nowhere on the page, no sideways scroll; no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
