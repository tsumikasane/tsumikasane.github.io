// カレンダー (the user's call, 2026-12-03, asked twice): the words under the gear's 家計簿のバイト before it is linked taken
// out, the words alone — 「つなぐと、その予定は家計簿のバイトの勤務になり、給料の見込みに入ります。」「くり返しの予定は、
// 2か月先までの回が勤務になります（日がたつと、その先も）。」. Not in the gear and no line under it then, with no バイト先
// in 家計簿 and with one: 最近削除した予定 right under it (ほかのカレンダー, there till it was taken out, 2026-12-03), as far
// from it as the cards are from each other there.
// Making a バイト先 there, つなぐ (the plan of the label バイト a shift) and つなぐのをやめる (the shift kept) as before; the
// other plan as it was; no sideways scroll; no errors; the real notification server never asked
// (the words under it once linked, 「バイトの予定は、保存すると勤務になります。」「勤務は、日のリストから開いて直せます
// （休憩や、実際に働いた時刻も）。」, kept here till then: taken out too at the user's call, 2026-12-10, tools/REMOVED.md,
// calnojoblinkfoot: no line under it, linked or not)
// (最近削除した予定: taken out too at the user's call, 2026-12-09, tools/REMOVED.md, calnodeleted: nothing under 家計簿のバイト
// now, the gear's foot)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const LABELS = [{ id: "l1", name: "バイト", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", labelId: "l2", createdAt: 1 },
  { id: "e2", title: "バイト", date: "2026-12-04", time: "17:00", endTime: "21:00", labelId: "l1", createdAt: 2 },
];
const GONE = /つなぐと、その予定は|給料の見込みに入ります。|2か月先までの回が勤務になります|日がたつと、その先も/;
const LINKED = /保存すると勤務になります。|日のリストから開いて直せます|実際に働いた時刻も/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || {};
const wait = (p, ms) => p.waitForTimeout(ms);
const sheetText = (p) => p.evaluate(() => document.getElementById("daySheet").innerText);
// the gear's 家計簿のバイト: its line under it, what shows right under its box, and the room under its box to the gear's foot
// (最近削除した予定, which came after it: taken out, 2026-12-09; ほかのカレンダー, there before that: taken out, 2026-12-03)
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("cjBox"), foot = document.getElementById("cjFoot"), sheet = document.getElementById("daySheet");
  const shown = (x) => !!x && x.getClientRects().length > 0;
  let next = box?.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
  return { head: box?.previousElementSibling?.textContent || null, footShown: shown(foot), foot: foot ? foot.textContent : null,
    next: next ? next.textContent : null, trash: !!document.querySelector("#cal9Trash, .cal9-trash"),
    under: box ? Math.round(document.getElementById("labelsGroup").getBoundingClientRect().bottom - box.getBoundingClientRect().bottom) : null,
    say: box ? box.innerText.replace(/\s+/g, " ").trim().slice(0, 120) : null,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", updatedAt: T0 }] }, "calendar"); await wait(p, 900);

  // 1–3. no バイト先 in 家計簿 yet
  await p.click("#calSettings"); await wait(p, 900);
  let g = await look(p);
  ok(!GONE.test(await sheetText(p)), "1. no バイト先 yet: none of the words in the gear", (await sheetText(p)).match(GONE)?.[0]);
  ok(g.head === "家計簿のバイト" && !g.footShown && g.next === null && !g.trash && (await p.$("#cjNewMake")) && g.say.startsWith("家計簿に、バイト先がまだありません。"),
    "2. no line under 家計簿のバイト, nothing under it (最近削除した予定, right under it till it was taken out, 2026-12-09); making a バイト先 there kept", g);
  ok(Number.isFinite(g.under) && g.under <= 1, "3. 家計簿のバイト the gear's foot: no room left under it", { under: g.under });

  // 4–6. a バイト先 made there, not yet linked
  await p.fill("#cjNewName", "カフェ"); await p.fill("#cjNewWage", "1100"); await p.click("#cjNewMake"); await wait(p, 700);
  const jobs = (await setting(p, "jobs")).items || [], job = jobs.find((j) => j.name === "カフェ");
  g = await look(p);
  const pre = await p.evaluate(() => document.getElementById("cjPreview")?.innerText.replace(/\s+/g, " ").trim() ?? null);
  ok(!!job && job.wage === 1100 && (await p.inputValue("#cjBy")) === "label:l1" && !!(await p.$("#cjOn")) && /^いまの予定から、1回分が勤務になります。/.test(pre || ""),
    "4. カフェ made; どの予定: the label バイト, 1回分 to be a shift, つなぐ there", { job, pre });
  ok(!GONE.test(await sheetText(p)) && !g.footShown && g.next === null, "5. before つなぐ: none of the words, no line under it", g);
  ok(g.under <= 1 && !g.wide, "6. still the gear's foot; no sideways scroll", { under: g.under, wide: g.wide });
  await p.locator("#cjBox").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnojobfoot.png" });

  // 7–8. つなぐ: the plan of バイト a shift; no line under it then either (taken out, 2026-12-10)
  await p.click("#cjOn"); await wait(p, 900);
  let link = (await setting(p, "calendar")).jobLink, evs = await ls(p, "events"), shifts = await ls(p, "shifts");
  const sh = shifts.find((s) => s.id === "cj-e2-2026-12-04");
  ok(link && link.by === "label" && link.label === "l1" && link.job === job.id && !evs.some((e) => e.id === "e2") && sh && sh.date === "2026-12-04" && sh.start === "17:00" && sh.end === "21:00" && sh.jobId === job.id,
    "7. つなぐ: linked, the plan of バイト a shift of カフェ", { link, sh, evs: evs.map((e) => e.id) });
  g = await look(p);
  ok(!g.footShown && g.foot === null && g.next === null && g.under <= 1 && !GONE.test(await sheetText(p)) && !LINKED.test(await sheetText(p)) && (await p.$("#cjOff")) && (await p.$("#cjOpenJob")),
    "8. linked: no line under it either (taken out, 2026-12-10), still the gear's foot", g);

  // 9. つなぐのをやめる: unlinked, the shift kept, no words again
  await p.click("#cjOff"); await wait(p, 900);
  link = (await setting(p, "calendar")).jobLink; shifts = await ls(p, "shifts");
  g = await look(p);
  ok(!link && shifts.some((s) => s.id === "cj-e2-2026-12-04") && !g.footShown && !GONE.test(await sheetText(p)) && !LINKED.test(await sheetText(p)) && g.next === null && (await p.$("#cjBy")),
    "9. つなぐのをやめる: unlinked, the shift kept, still no line under it", { link, g });

  // 10. the other plan, as it was
  evs = await ls(p, "events");
  ok(evs.length === 1 && JSON.stringify(evs[0]) === JSON.stringify(EVENTS[0]), "10. ゼミ kept as it was", evs);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
