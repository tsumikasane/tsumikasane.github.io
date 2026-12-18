// カレンダー (the user's call, 2026-12-10: 「「バイトの予定は、保存すると勤務になります。勤務は、日のリストから開いて直せ
// ます（休憩や、実際に働いた時刻も）。」カレンダーの予定の編集のこの文言を削除して」): the line under the gear's 家計簿の
// バイト once linked taken out, the words alone. Linked: the words nowhere in the gear, no line under its box, the box the
// gear's foot; its buttons (つなぐのをやめる, 家計簿のバイトを
// 開く) kept (what it said, ラベル「…」の予定は、…の勤務になります。: taken out 2026-12-18, looked for not there); the gear shut and opened again, the same. What they told of as it was: the plan of the label linked a shift;
// a new plan of it: (its line 保存すると、家計簿のバイト（…）の勤務になります under its labels: taken out, 2026-12-16) a shift once saved. つなぐのをやめる: the
// shifts kept, no line still. Dark, 320 wide: the same, no sideways scroll. The other plan as it was; no errors; the real
// notification server never asked. (The plans and the バイト先 here are made up; labels 遊び and ゼミ only. The pay to come
// in the box, taken out at the user's call 2026-12-13, is looked for not there)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10";
const LABELS = [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", labelId: "l2", createdAt: 1 },
  { id: "e2", title: "カフェ", date: "2026-12-11", time: "17:00", endTime: "21:00", labelId: "l1", createdAt: 2 },
];
const GONE = /保存すると勤務になります。|日のリストから開いて直せます|実際に働いた時刻も/;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || {};
const wait = (p, ms) => p.waitForTimeout(ms);
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// the gear's 家計簿のバイト: the words anywhere in the sheet, what shows right under its box, the room under its box to the
// gear's foot, what the box says, its buttons; a sideways scroll
const look = (p) => p.evaluate((src) => {
  const GONE = new RegExp(src), box = document.getElementById("cjBox"), sheet = document.getElementById("daySheet");
  const shown = (x) => !!x && x.getClientRects().length > 0;
  let next = box?.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  return { head: box?.previousElementSibling?.textContent || null, words: (sheet.innerText.match(GONE) || [null])[0], next: next ? next.className || next.tagName : null,
    under: box ? Math.round(document.getElementById("labelsGroup").getBoundingClientRect().bottom - box.getBoundingClientRect().bottom) : null,
    say: box ? box.querySelector(".cj-say")?.innerText.replace(/\s+/g, "") || null : null, text: box ? box.innerText.replace(/\s+/g, "") : "", pay: !!box?.querySelector(".cj-pay"),
    off: shown(document.getElementById("cjOff")), open: shown(document.getElementById("cjOpenJob")),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, GONE.source);
async function device(b, o = {}) {
  const p = await phone(b, at("13:10", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", updatedAt: T0 }] }, "calendar"); await wait(p, 900);
  return p;
}
// in the gear: カフェ made (1100 円), linked to the label 遊び (どの予定: ラベル「遊び」の予定)
async function link(p) {
  await p.click("#calSettings"); await wait(p, 900);
  await p.fill("#cjNewName", "カフェ"); await p.fill("#cjNewWage", "1100"); await p.click("#cjNewMake"); await wait(p, 700);
  await p.selectOption("#cjBy", "label:l1"); await wait(p, 500);
  const by = await p.inputValue("#cjBy");
  await p.click("#cjOn"); await wait(p, 900);
  return by;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. linked: the plan of 遊び a shift of カフェ; the words nowhere, no line under the box, the box the gear's foot
  const by = await link(p);
  const job = ((await setting(p, "jobs")).items || []).find((j) => j.name === "カフェ");
  let l = (await setting(p, "calendar")).jobLink, evs = await ls(p, "events"), shifts = await ls(p, "shifts");
  const sh = shifts.find((s) => s.id === "cj-e2-2026-12-11");
  ok(by === "label:l1" && !!job && l && l.by === "label" && l.label === "l1" && l.job === job.id && !evs.some((e) => e.id === "e2") && sh && sh.start === "17:00" && sh.end === "21:00",
    "1. つなぐ: linked to 遊び, its plan a shift of カフェ, as before", { by, l, sh });
  let g = await look(p);
  ok(g.head === "家計簿のバイト" && g.words === null && g.next === null && Number.isFinite(g.under) && g.under <= 1 && !g.wide,
    "2. linked: none of the words, no line under the box, the gear's foot", g);
  // (its pay to come, 「○月分（○/○〜○/○）の見込み ○ 円 ○回・○ 時間」, taken out at the user's call, 2026-12-13)
  ok(g.say === null && !/の勤務になります/.test(g.text) && !g.pay && g.off && g.open, "3. the box: no 「ラベル「遊び」の予定は、カフェの勤務になります。」 (taken out 2026-12-18); つなぐのをやめる, 家計簿のバイトを開く as before (no pay to come)", g);

  // 4. the gear shut and opened again: the same
  await closeSheet(p);
  await p.click("#calSettings"); await wait(p, 900);
  g = await look(p);
  ok(g.words === null && g.next === null && g.under <= 1 && g.off, "4. the gear opened again: still none of the words, nothing under the box", g);
  await closeSheet(p);

  // 5. a new plan of 遊び: no 保存すると、家計簿のバイト（カフェ）の勤務になります under its labels (taken out at the user's
  // call, 2026-12-16); saved, a shift as before
  await p.click("#calAdd"); await wait(p, 800);
  await p.fill("#planTitle", "カフェ"); await setVal(p, "planDate", "2026-12-12"); await setVal(p, "planTime", "17:00"); await setVal(p, "planEndTime", "21:00"); await wait(p, 300);
  await p.locator("#planLabels label", { hasText: "遊び" }).click(); await wait(p, 400);
  const hint = await p.evaluate(() => ({ el: !!document.getElementById("cjHint"), said: /家計簿のバイト（カフェ）の勤務になります|始まりと終わりの時刻を入れると/.test(document.getElementById("planForm").innerText) }));
  ok(!hint.el && !hint.said, "5. a new plan of 遊び: no line under the labels (taken out, 2026-12-16)", hint);
  await p.click("#planSave"); await wait(p, 1000);
  shifts = await ls(p, "shifts");
  ok(shifts.some((s) => s.date === "2026-12-12" && s.start === "17:00" && s.end === "21:00" && s.jobId === job.id), "5a. 追加: a shift of カフェ on 12/12, 17:00–21:00", shifts);
  await closeSheet(p);

  // 6. つなぐのをやめる: unlinked, the shifts kept, still no line
  await p.click("#calSettings"); await wait(p, 900);
  await p.click("#cjOff"); await wait(p, 900);
  const told = await p.evaluate(() => [...document.querySelectorAll(".toast")].map((t) => t.innerText).join(" "));
  ok(!/つなぐのをやめました/.test(told) && !/そのまま残ります/.test(told), "6a. つなぐのをやめる: no 「つなぐのをやめました。勤務になった分は、家計簿にそのまま残ります」 said (taken out 2026-12-18)", told);
  l = (await setting(p, "calendar")).jobLink; shifts = await ls(p, "shifts");
  g = await look(p);
  ok(!l && shifts.some((s) => s.id === "cj-e2-2026-12-11") && shifts.some((s) => s.date === "2026-12-12") && g.words === null && g.next === null && !!(await p.$("#cjBy")),
    "6. つなぐのをやめる: unlinked, the shifts kept, no line under it", { l, g });
  await closeSheet(p);

  // 7. the other plan as it was
  evs = await ls(p, "events");
  ok(same(evs.find((e) => e.id === "e1"), EVENTS[0]), "7. ゼミ as it was", evs);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 8. dark, 320 wide: linked, none of the words, nothing under the box; no sideways scroll
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await link(q);
  g = await look(q);
  ok(g.words === null && g.next === null && g.under <= 1 && g.off && g.open && !g.wide, "8. dark, 320 wide: linked, none of the words, the gear's foot; no sideways scroll", g);
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
