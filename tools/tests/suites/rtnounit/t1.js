// ルーティーン (the user's call, 2026-12-13: 「「単位」機能を削除して」): 項目の設定 (⋯) has no 単位, its field nor its
// name; 回数 kept. Saving there leaves an item's unit as it was (shown nowhere). A counted item's count says no unit:
// under its name 「3 / 8」 (and its VoiceOver words), the 長押し menu (1つ増やす（4 → 5）, できた（10）), 1つずつ進める
// (いま 4 / 10, できた（10）), 数を入れる's title and message, the record's 最近30日の平均 (in 回, as for one without a
// unit before). After a reload the same; 320 wide and dark too; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
// 読書 counted to 8 (in ページ, put in before 単位 was taken out); ストレッチ and 単語 plain
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-11-01") },
  { id: "r2", name: "読書", order: 1, target: 8, unit: "ページ", createdAt: T("2026-11-01") },
  { id: "r3", name: "単語", order: 2, createdAt: T("2026-11-01") }];
const D = (date, done, counts) => ({ id: date, date, done, at: Object.fromEntries(done.map((x) => [x, T(date, "21:00")])), counts, updatedAt: T(date, "21:00") });
const DAYS = [D("2026-12-11", [], { r2: 4 }), D("2026-12-12", ["r2"], { r2: 8 }), D(today, [], { r2: 3 })];
const UNIT = /ページ|単位/;
const wait = (p, ms) => p.waitForTimeout(ms);
const flat = (s) => (s ?? "").replace(/\s+/g, "");
const ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem("tsumikasane:" + k) || "[]"), k);
const item = async (p, id) => (await ls(p, "routines")).find((r) => r.id === id);
const day = async (p) => (await ls(p, "routineDays")).find((d) => d.id === today) || { done: [] };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText ?? null, sel).then(flat);
const toast = (p) => p.evaluate(() => [document.querySelector("#status"), document.querySelector("#sheetStatus")].filter((x) => x?.classList.contains("show")).map((x) => x.innerText).join("")).then(flat);
const row = (p, id) => p.locator(`#rtList li[data-rt="${id}"]`);
const rowText = async (p, id) => flat(await row(p, id).innerText());
const openItem = async (p, id) => { await row(p, id).locator(".rt-opts").click(); await wait(p, 600); };
const count = (p) => p.evaluate(() => {
  const li = document.querySelector('#rtList li[data-rt="r2"]'), b = li?.querySelector(".rt7-count");
  return { text: b?.textContent.trim() ?? null, said: b?.getAttribute("aria-label") ?? null, check: li?.querySelector(".check")?.getAttribute("aria-label") ?? null };
});
const sheet = (p) => p.evaluate(() => {
  const f = document.getElementById("recForm");
  return { title: document.getElementById("sheetTitle")?.textContent.trim(), unit: !!document.getElementById("rtiUnit") || f.textContent.includes("単位"),
    fields: ["rtiName", "rtiMemo", "rtiTarget", "rtiBy", "rtiLink"].every((id) => document.getElementById(id)),
    target: document.getElementById("rtiTarget")?.value ?? null, wide: document.documentElement.scrollWidth > innerWidth };
});
const hold = async (p, id) => {
  const l = row(p, id).locator(".check").first(); await l.scrollIntoViewIfNeeded();
  const bx = await l.boundingBox();
  await l.dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true, pointerId: 9, clientX: bx.x + 4, clientY: bx.y + 4 });
  await wait(p, 650);
};
const menu = (p) => p.evaluate(() => [...document.querySelectorAll("#rt6MenuGroup .ask-btn")].map((b) => b.textContent).join(","));
const chart = (p) => p.evaluate(() => {
  const li = [...document.querySelectorAll("#rtStats li.rt-stat")].find((x) => x.innerText.includes("読書"));
  return { label: li?.querySelector(".rt5-count-bars")?.getAttribute("aria-label") ?? null, sub: li?.querySelector(".rt5-count .sub")?.textContent ?? null };
});
async function device(b, o = {}) {
  const p = await phone(b, at("07:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. 読書's count under its name: 「3 / 8」, no ページ; its VoiceOver words with no unit either
  let c = await count(p);
  ok(c.text === "3 / 8" && !UNIT.test(await rowText(p, "r2")), "1. under 読書: 「3 / 8」, no ページ", { c, row: await rowText(p, "r2") });
  ok(c.said === "「読書」の数を入れる（いま 3 / 8）" && c.check === "「読書」を1つ増やす（いま 3 / 8）", "1. its VoiceOver words: no ページ", c);
  ok(!UNIT.test(await txt(p, "#rtList")), "1. no ページ anywhere in the list", await txt(p, "#rtList"));
  // 2. ⋯ of 読書: no 単位 (its field nor its name); 回数 8 and the other fields kept; saved with a メモ: its ページ kept
  await openItem(p, "r2");
  const s2 = await sheet(p);
  ok(s2.title === "項目の設定" && !s2.unit && s2.fields && s2.target === "8", "2. 項目の設定: no 単位; 回数 8 and the other fields kept", s2);
  await p.fill("#rtiMemo", "例のメモ"); await p.locator("#recSave").click(); await wait(p, 600);
  let i2 = await item(p, "r2");
  ok(i2.memo === "例のメモ" && i2.target === 8 && i2.unit === "ページ", "2. メモ saved; 回数 8 and its ページ kept", i2);
  // 回数 to 10: saved, its ページ still kept; 「3 / 10」 on the row
  await openItem(p, "r2");
  await p.fill("#rtiTarget", "10"); await p.locator("#recSave").click(); await wait(p, 600);
  i2 = await item(p, "r2");
  ok(i2.target === 10 && i2.unit === "ページ", "2. 回数 10 saved; its ページ still kept", i2);
  ok((await count(p)).text === "3 / 10" && !UNIT.test(await rowText(p, "r2")), "2. 「3 / 10」 on the row, no ページ", await rowText(p, "r2"));
  // 3. a tap: one more, 「4 / 10」
  await row(p, "r2").locator(".check").first().click(); await wait(p, 400);
  c = await count(p);
  ok((await day(p)).counts?.r2 === 4 && c.text === "4 / 10" && c.check === "「読書」を1つ増やす（いま 4 / 10）", "3. a tap: 4 / 10, no ページ", { c, d: await day(p) });
  // 4. 長押し: 1つ増やす（4 → 5）, できた（10）
  await hold(p, "r2");
  const m = await menu(p);
  ok(m.startsWith("1つ増やす（4 → 5）,できた（10）") && !UNIT.test(m), "4. 長押し: 1つ増やす（4 → 5）, できた（10）; no ページ", m);
  await p.click("#rt6MenuNo"); await wait(p, 300);
  // 5. 1つずつ進める: ストレッチ done, then 読書: いま 4 / 10, できた（10）
  await p.locator("#rtFoot button", { hasText: "1つずつ進める" }).click(); await wait(p, 400);
  ok((await txt(p, "#rt2StepName")) === "ストレッチ", "5. 1つずつ進める: ストレッチ first", await txt(p, "#rt2StepName"));
  await p.click("#rt2StepDone"); await wait(p, 300);
  const st = { name: await txt(p, "#rt2StepName"), sub: await txt(p, "#rt2StepSub"), done: await txt(p, "#rt2StepDone") };
  ok(st.name === "読書" && st.sub.includes("いま4/10") && st.done === "できた（10）" && !UNIT.test(st.sub + st.done), "5. then 読書: いま 4 / 10, できた（10）; no ページ", st);
  await p.keyboard.press("Escape"); await wait(p, 300);
  // 6. 数を入れる: its title 「読書」のきょうの数（10でチェック）; 6 put in, said with no ページ
  await row(p, "r2").locator(".rt7-count").click(); await wait(p, 300);
  ok((await txt(p, "#rt7CountTitle")) === "「読書」のきょうの数（10でチェック）", "6. 数を入れる: its title, no ページ", await txt(p, "#rt7CountTitle"));
  await p.fill("#rt7CountIn", "6"); await p.click("#rt7CountAsk .ask-go"); await wait(p, 400);
  const t6 = await toast(p);
  ok((await day(p)).counts?.r2 === 6 && t6.startsWith("「読書」を6にしました") && !UNIT.test(t6), "6. 6 put in: 「読書」を 6 にしました", { t6, d: await day(p) });
  ok((await count(p)).text === "6 / 10", "6. 「6 / 10」 on the row", await count(p));
  // 7. the record: 最近30日の平均 in 回 (as for one with no unit), no ページ
  const ch = await chart(p);
  ok(/^最近30日の平均 \d+\.\d回（10回まで）$/.test(ch.label || "") && !UNIT.test((ch.label || "") + (ch.sub || "")), "7. 最近30日の平均 …回（10回まで）, no ページ", ch);
  ok(!p.errs.length && !p.real.length, "7. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  // 8. after a reload: the same; its ページ still kept
  await p.reload(); await wait(p, 900);
  ok((await count(p)).text === "6 / 10" && !UNIT.test(await txt(p, "#rtList")), "8. after a reload: 「6 / 10」, no ページ", await rowText(p, "r2"));
  await openItem(p, "r2");
  ok(!(await sheet(p)).unit && (await p.inputValue("#rtiMemo")) === "例のメモ", "8. no 単位 in the settings; メモ kept");
  await p.keyboard.press("Escape"); await wait(p, 300);
  ok((await item(p, "r2")).unit === "ページ", "8. its ページ still kept", await item(p, "r2"));
  ok(!p.errs.length && !p.real.length, "8. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 9. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  ok((await count(q)).text === "3 / 8" && !UNIT.test(await txt(q, "#rtList")), "9. 320 wide, dark: 「3 / 8」, no ページ", await rowText(q, "r2"));
  await openItem(q, "r2");
  const s9 = await sheet(q);
  ok(!s9.unit && s9.fields && !s9.wide, "9. 320 wide, dark: no 単位, no sideways scroll", s9);
  ok(!q.errs.length && !q.real.length, "9. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
