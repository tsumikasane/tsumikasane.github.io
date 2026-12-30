// ルーティーン (the user's call, 2026-12-05: 「ルーティーンページのルーティーンが完了した時間を表示する機能を削除して」): the
// times shown taken out, 「7:14にやった」 under an item checked (pressed, it put the time right) and 「7:20に」 before
// ぜんぶできました. The times kept as before, put right from a row's menu (a long press, or a right-click: やった時刻を
// 直す); no line under an item left empty (its ひとこと: taken out, 2026-12-12); the like kept (きょうのタイムライン; かかった
// 時間 under the list: taken out at the user's call, 2026-12-19). No errors, the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-05", T = (hm) => Date.parse(`${DAY}T${hm}:00+09:00`);
const flat = (s) => (s ?? "").replace(/[\s　 ]+/g, "");
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText ?? null, sel).then(flat);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p) => (await ls(p, "routineDays")).find((x) => x.id === DAY) || {};
const row = (p, id) => p.locator(`#rtList li[data-rt="${id}"]`);
const rowText = async (p, id) => flat(await row(p, id).innerText());
const isOpen = (p, id) => p.evaluate((id) => !!document.getElementById(id)?.open, id);
const TIME = /\d{1,2}:\d\d(にやった|にぜんぶ)/;
const data = { routines: [{ id: "r1", name: "読書", createdAt: Date.parse("2026-12-01T09:00:00+09:00") }, { id: "r2", name: "ストレッチ", createdAt: Date.parse("2026-12-01T09:01:00+09:00") }] };
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T07:14:00+09:00`), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "routine"); await p.waitForTimeout(900);

  // 1. 読書 checked at 7:14: no time under it (nor ひとこと: taken out, 2026-12-12), no empty line; the time kept
  await row(p, "r1").locator(".check").click(); await p.waitForTimeout(400);
  let r1 = await rowText(p, "r1");
  ok(!TIME.test(r1) && !(await row(p, "r1").locator(".rt2-at").count()), "1. checked: no 「7:14にやった」 under it", r1);
  const emptySub = (id) => p.evaluate((id) => [...document.querySelectorAll(`#rtList li[data-rt="${id}"] .rt-sub`)].some((s) => !s.innerText.trim()), id);
  ok(!(await row(p, "r1").locator(".rt4-note-add").count()) && !r1.includes("ひとこと") && !(await emptySub("r1")), "1. no ひとこと, no empty line under it", r1);
  ok((await day(p)).at?.r1 === T("07:14"), "1. the time it was checked kept", (await day(p)).at);

  // 2. ストレッチ checked at 7:20, all done: no time (「ぜんぶできました」 itself taken out at the user's call, 2026-12-13); the timeline kept (かかった時間: taken out, 2026-12-19)
  await p.context().clock.setFixedTime(new Date(`${DAY}T07:20:00+09:00`));
  await row(p, "r2").locator(".check").click(); await p.waitForTimeout(600);
  ok(!(await p.locator("#rtFoot .rt-all").count()) && !(await txt(p, "#rtFoot")).includes("ぜんぶできました") && !TIME.test(await txt(p, "#rtFoot")), "2. all done: no 「ぜんぶできました」, no time", await txt(p, "#rtFoot"));
  ok(!TIME.test(await rowText(p, "r2")) && (await day(p)).at?.r2 === T("07:20"), "2. ストレッチ: no time under it, its time kept", { row: await rowText(p, "r2"), at: (await day(p)).at });
  const took = await p.evaluate(() => document.querySelector("#rtFoot .rt6-took")?.textContent || "");
  ok(took === "" && !/かかった時間|7:14〜7:20/.test(await txt(p, "#rtFoot")), "2. no かかった時間 (taken out, 2026-12-19)", took);
  const line = await p.evaluate(() => { const c = document.getElementById("rt5LineCard"); return c && !c.hidden ? [...c.querySelectorAll("li")].map((li) => li.innerText.replace(/\s+/g, "")) : null; });
  ok(!!line && line.some((x) => x.startsWith("7:14読書やった")) && line.some((x) => x.startsWith("7:20ストレッチやった")), "2. きょうのタイムライン kept", line);

  // 3. the time put right from the row's menu: 7:10, kept; still no time under it, nor かかった時間
  await row(p, "r1").locator(".check").click({ button: "right" }); await p.waitForTimeout(400);
  ok(await isOpen(p, "rt6Menu") && (await p.locator("#rt6MenuGroup .ask-btn", { hasText: "やった時刻を直す" }).count()) === 1, "3. the row's menu: やった時刻を直す there");
  await p.click("#rt6MenuGroup .ask-btn:has-text('やった時刻を直す')"); await p.waitForTimeout(300);
  ok(await isOpen(p, "rt2AtAsk") && (await p.inputValue("#rt2AtInput")) === "07:14", "3. its time asked", await p.inputValue("#rt2AtInput").catch(() => null));
  ok(await isOpen(p, "timeDlg"), "3. on the wheels at once"); await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  await p.fill("#rt2AtInput", "07:10"); await p.click("#rt2AtSave"); await p.waitForTimeout(500);
  r1 = await rowText(p, "r1");
  ok(!(await isOpen(p, "rt2AtAsk")) && (await day(p)).at?.r1 === T("07:10") && !TIME.test(r1), "3. put right as 7:10, kept, not shown", { at: (await day(p)).at, r1 });
  ok((await p.evaluate(() => document.querySelector("#rtFoot .rt6-took")?.textContent || "")) === "" && !(await p.locator("#rtFoot .rt-all").count()), "3. no かかった時間, ぜんぶできました still not there", await txt(p, "#rtFoot"));

  // 4. ストレッチ done: no ひとこと on it (taken out, 2026-12-12), no box for it; no empty line, no time
  const r2 = await p.evaluate(() => { const li = document.querySelector('#rtList li[data-rt="r2"]'); return { subs: [...li.querySelectorAll(".rt-sub")].map((s) => s.innerText.trim()), text: li.innerText.replace(/\s+/g, "") }; });
  ok(!r2.text.includes("ひとこと") && !(await p.$("#rt4NoteAsk")) && !r2.subs.some((s) => !s) && !TIME.test(r2.text), "4. no ひとこと; no empty line, no time", r2);

  // 5. reloaded: the same
  await p.reload(); await p.waitForTimeout(900);
  ok(!TIME.test(await txt(p, "#rtList")) && !(await p.locator("#rtFoot .rt-all").count()) && (await day(p)).at?.r1 === T("07:10"), "5. reloaded: no times shown, kept", await txt(p, "#rtFoot"));
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
