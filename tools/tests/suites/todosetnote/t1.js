// ToDo: いつものセット taken out at the user's call, 2026-12-03 (「全部やって」 to the offers; its words under it in the gear,
// 「「旅行の持ち物」のような決まった何件かを、…期限の日から逆算して置きます。」, taken out before, 2026-12-01). In the gear:
// no いつものセット (its heading, the sets' rows, セットを追加), ページに出すもの right under the labels' card, as far as ラベル
// under the lists' card (that card gone with the lists' section in the gear, taken out at the user's call, 2026-12-09: as
// far as the head under ページに出すもの's list now); ラベル and ページに出すもの as before, リスト gone from the gear. In the new ToDo's sheet: no set's chips, with no 期限
// nor with one. The sets made before kept with the account's settings as they were, a switch of the gear changed too. No
// sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-03", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const SETS = { id: "todoSets", list: [
  { id: "s1", name: "レポート提出", items: [{ text: "資料を集める", off: 7 }, { text: "見直す", off: 1 }, { text: "提出する" }] },
  { id: "s2", name: "旅行の準備", items: [{ text: "宿を予約" }, { text: "荷物をまとめる" }] },
], updatedAt: T0 };
const DATA = {
  todoLists: [{ id: "l-uni", name: "授業", order: 0, createdAt: T0 }],
  todoLabels: [{ id: "tl1", name: "大学", color: "blue", createdAt: T0 }],
  settings: [SETS],
};
const wait = (p, ms) => p.waitForTimeout(ms);
const closeSheet = async (p) => {
  for (let i = 0; i < 6 && (await p.evaluate(() => document.getElementById("daySheet")?.open || [...document.querySelectorAll("dialog[open]")].length > 0)); i++) {
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) await p.click("#discardYes"); else await p.keyboard.press("Escape");
    await wait(p, 600);
  }
};
const look = (p) => p.evaluate(() => {
  const g = document.getElementById("todoLabelsGroup"), labels = document.getElementById("todoLabelList")?.closest(".card"), shows = document.getElementById("td9ShowList"); // (the lists' card, measured against before, taken out 2026-12-09)
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const next = vis(labels?.nextElementSibling), refHead = vis(shows?.nextElementSibling);
  return { shown: shown(g), text: g?.innerText || "", heads: [...(g?.querySelectorAll("h3.group-head") || [])].map((h) => h.textContent),
    rows: !!document.getElementById("tdSetRows"), add: !!document.getElementById("tdSetAdd"),
    next: next ? `${next.tagName}:${next.textContent.trim().slice(0, 40)}` : null, gap: gap(labels, next), ref: { at: refHead ? `${refHead.tagName}:${refHead.textContent.trim()}` : null, gap: gap(shows, refHead) },
    wide: document.documentElement.scrollWidth > innerWidth };
});
const sheetLook = (p) => p.evaluate(() => {
  const f = document.getElementById("todoForm");
  return { pick: !!document.getElementById("todoSetPick"), sets: ["レポート提出", "旅行の準備", "いつものセット"].filter((w) => f.innerText.includes(w)), wide: document.documentElement.scrollWidth > innerWidth };
});
async function device(b, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); return x.abort(); });
  await seed(p, DATA, "todo"); await wait(p, 600);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. the gear
  await p.click("#todoSettings"); await wait(p, 900);
  let s = await look(p);
  ok(s.shown && !s.heads.includes("いつものセット") && !s.rows && !s.add && !s.text.includes("セットを追加"), "1a. no いつものセット: its heading, the sets' rows and セットを追加 gone", { heads: s.heads, rows: s.rows, add: s.add });
  ok(!s.text.includes("レポート提出") && !s.text.includes("旅行の準備") && !s.text.includes("「旅行の持ち物」のような決まった何件かを、"), "1b. the sets made before nowhere in the gear, nor its words");
  ok(s.next === "H3:ページに出すもの" && /^H3:/.test(s.ref.at || "") && s.gap === s.ref.gap, "1c. ページに出すもの right under the labels' card, as far as the head under ページに出すもの's list (the lists' card taken out, 2026-12-09)", { next: s.next, gap: s.gap, ref: s.ref });
  ok(["ラベル", "ページに出すもの"].every((h) => s.heads.includes(h)) && !s.heads.includes("リスト") && !s.wide, "1d. ラベル and ページに出すもの as before (リスト gone from the gear, 2026-12-09); no sideways scroll", s.heads);
  await p.locator("#todoLabelList").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.screenshot({ path: out + "/todosetnote.png" });
  // 2. a switch of the gear changed (ページに出すもの): the sets kept as they were
  const sw = p.locator("#td9ShowList input[type=checkbox]").first();
  const was = await sw.isChecked();
  await sw.click(); await wait(p, 500);
  const mid = (await ls(p, "settings")).find((x) => x.id === "todoSets");
  await sw.click(); await wait(p, 500);
  ok((await sw.isChecked()) === was && JSON.stringify(mid) === JSON.stringify(SETS), "2. a switch changed and back: the sets kept as they were", mid);
  await closeSheet(p);
  // 3. the new ToDo's sheet: no set's chips, with no 期限 nor with one
  await p.click("#td23Fab:visible, #todoAdd:visible"); await wait(p, 800);
  await p.fill("#todoDue", ""); await p.dispatchEvent("#todoDue", "change"); await wait(p, 200);
  let t = await sheetLook(p);
  ok(!t.pick && !t.sets.length && !t.wide, "3a. no 期限: no set's chips (いつものセット taken out, 2026-12-03)", t);
  await p.fill("#todoDue", "2026-12-10"); await p.dispatchEvent("#todoDue", "change"); await wait(p, 200);
  t = await sheetLook(p);
  ok(!t.pick && !t.sets.length, "3b. with a 期限: no set's chips", t);
  await closeSheet(p);
  ok(!(await ls(p, "todos")).some((x) => ["資料を集める", "見直す", "提出する", "宿を予約", "荷物をまとめる"].includes(x.text)), "3c. none of the sets' ToDos added");
  // 4. after a reload: the sets still kept as they were
  await p.reload(); await wait(p, 900);
  ok(JSON.stringify((await ls(p, "settings")).find((x) => x.id === "todoSets")) === JSON.stringify(SETS), "4. reloaded: the sets kept as they were");
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  // 5. at 320 wide: the gear and the new ToDo's sheet without sideways scroll
  const q = await device(b, 320);
  await q.click("#todoSettings"); await wait(q, 900);
  const s5 = await look(q);
  await closeSheet(q);
  await q.click("#td23Fab:visible, #todoAdd:visible"); await wait(q, 800);
  const t5 = await sheetLook(q);
  ok(!s5.wide && !t5.wide && !s5.rows && !t5.pick, "5. at 320 wide: no sideways scroll, no いつものセット", { s5: s5.wide, t5: t5.wide });
  ok(!q.errs.length && !q.real.length, "5. no page errors there", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
