// ToDo (the user's call, 2026-11-30): under 片手で追加 in the gear, 「スマホで、ToDoのページの右下にも＋を出します。この端末だけの
// 設定です。」 taken out: not there. Kept: 下に＋を出す (this device's, on at first) and what it does, the ＋ at the page's foot on
// a phone; できることの一覧's 片手で追加; 一覧の文字の大きさ (its own 「…この端末だけの設定です。」 taken out too, 2026-12-01). No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-11-30";
const GONE = ["スマホで、ToDoのページの右下にも＋を出します。", "この端末だけの設定です。"];
const shown = (p, sel, t = 8000) => p.waitForSelector(sel, { state: "visible", timeout: t }).then(() => true, () => false);
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const on = document.getElementById("td23FabOn"), form = on?.closest("form"), head = form?.previousElementSibling, next = form?.nextElementSibling;
  const box = on?.closest("dialog") || document.body;
  let sec = ""; // (片手で追加, from its head to the next one)
  for (let n = head; n; n = n.nextElementSibling) { if (n !== head && n.matches("h3.group-head")) break; sec += n.innerText + "\n"; }
  return { on: !!on, checked: !!on?.checked, label: form?.querySelector("label.flabel")?.textContent || "", head: head?.textContent || "", foot: !!document.getElementById("td23FabFoot"),
    sec, text: box.innerText, next: next ? `${next.tagName}.${next.className}` : null, gap: next ? Math.round(next.getBoundingClientRect().top - form.getBoundingClientRect().bottom) : null };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "todo"); await p.waitForTimeout(600);
  ok(await shown(p, "#td23Fab"), "0. on a phone, ＋ at the page's foot (on at first)");
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  const s = await look(p);
  ok(s.on && s.checked && s.label === "下に＋を出す" && s.head === "片手で追加", "1a. 片手で追加 and 下に＋を出す (on) still there", { ...s, text: undefined });
  ok(!s.foot && GONE.every((w) => !s.sec.includes(w)) && !s.text.includes(GONE[0]), "1b. no 「スマホで、ToDoのページの右下にも＋を出します。この端末だけの設定です。」", { foot: s.foot, sec: s.sec, found: GONE.filter((w) => s.text.includes(w)) });
  ok(s.text.includes("一覧の文字の大きさ") && !s.text.includes("ToDoの一覧の文字と行の大きさです。"), "1d. 一覧の文字の大きさ still there (its own words taken out too, the user's call of 2026-12-01)");
  ok(s.next === null || s.gap >= 0, "1c. nothing over or into the switch's card under it", { next: s.next, gap: s.gap });
  await p.locator("#td23FabOn").scrollIntoViewIfNeeded(); await p.evaluate(() => scrollBy(0, 0)); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todofabnote.png" });
  // 2. it still works: off (kept on this device, still off once opened again), the ＋ gone; on, back
  await p.locator("#td23FabOn").uncheck(); await p.waitForTimeout(300);
  const k = await p.evaluate((P) => localStorage.getItem(P + "td23Fab"), P);
  await closeSheet(p);
  ok(k === "false" && await p.isHidden("#td23Fab"), "2a. off: kept on this device, no ＋", k);
  await p.reload(); await p.waitForTimeout(1500);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  const s2 = await look(p);
  ok(s2.on && !s2.checked && !s2.foot && GONE.every((w) => !s2.sec.includes(w)) && !s2.text.includes(GONE[0]), "2b. opened again: still off, still no words", { ...s2, text: undefined });
  await p.locator("#td23FabOn").check(); await p.waitForTimeout(300);
  const k2 = await p.evaluate((P) => localStorage.getItem(P + "td23Fab"), P);
  await closeSheet(p);
  ok(k2 === null && await shown(p, "#td23Fab"), "2c. on again: ＋ back", k2);
  // 3. できることの一覧's 片手で追加, kept
  await p.click("#todoMore"); await p.waitForTimeout(300);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await p.waitForTimeout(800);
  const g = await p.evaluate(() => document.getElementById("tdPanelBody")?.innerText || "");
  ok(g.includes("片手で追加") && g.includes("スマホでは右下の＋"), "3. できることの一覧: 片手で追加 still there", g.slice(0, 200));
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
