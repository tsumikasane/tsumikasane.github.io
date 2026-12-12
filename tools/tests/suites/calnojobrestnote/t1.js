// カレンダー (the user's call, 2026-12-03, asked twice): the words under 休憩を長さから in the gear's 家計簿のバイト before
// it is linked taken out, the words alone — 「6時間をこえると45分、8時間45分をこえると60分にします（家計簿のバイトの設定と
// 同じ）。」. Not in the gear: what つなぐ will do right under the switch, as far from it as the form's rows are; the switch
// kept, turned on kept with 家計簿のバイト's setting, and つなぐ giving the shifts their rest by their length (45分 over 6
// hours, 60分 over 8 hours 45, none under); つなぐのをやめる: still no words, the switch turned off kept; 家計簿のバイト's
// own 休憩の目安 words taken out too (the user's call, 2026-12-03: 「全部やって」 to the offers), its heading and switch
// kept (till they were taken out too, the user's call, 2026-12-12, baitonorest: 休憩を長さから still sets autoRest); the other plan as it was; no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const LABELS = [{ id: "l1", name: "バイト", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", labelId: "l2", createdAt: 1 },
  { id: "e2", title: "バイト", date: "2026-12-04", time: "10:00", endTime: "17:00", labelId: "l1", createdAt: 2 },
  { id: "e3", title: "バイト", date: "2026-12-05", time: "10:00", endTime: "19:00", labelId: "l1", createdAt: 3 },
  { id: "e4", title: "バイト", date: "2026-12-06", time: "16:00", endTime: "21:00", labelId: "l1", createdAt: 4 },
];
const GONE = /6時間をこえると45分|8時間45分をこえると60分にします|家計簿のバイトの設定と同じ/;
const BT_WORDS = "勤務を入れるとき、休憩の欄が空なら、6時間をこえる勤務は45分、8時間45分をこえる勤務は60分を入れておきます（あとから変えられます）。";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || {};
const wait = (p, ms) => p.waitForTimeout(ms);
const sheetText = (p) => p.evaluate(() => document.getElementById("daySheet").innerText);
// the gear's 家計簿のバイト before つなぐ: 休憩を長さから and what comes right after it, the room under its row, and the
// room between the form's rows (どの予定 and 休憩を長さから)
const look = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), sw = document.getElementById("cjRest"), f = sw?.closest("form");
  const lab = f?.querySelector('label[for="cjRest"]'), cell = sw?.closest(".ffield"), by = f?.querySelector('label[for="cjBy"]'), byCell = document.getElementById("cjBy")?.closest(".ffield");
  const bottom = (...xs) => Math.max(...xs.map((x) => x.getBoundingClientRect().bottom)), top = (...xs) => Math.min(...xs.map((x) => x.getBoundingClientRect().top));
  const after = cell?.nextElementSibling;
  return { label: lab ? lab.textContent : null, on: sw ? sw.checked : null, after: after ? (after.id || after.tagName.toLowerCase() + "." + after.className) : null,
    afterText: after ? after.innerText.replace(/\s+/g, " ").trim().slice(0, 60) : null,
    room: lab && cell && after ? Math.round(top(after) - bottom(lab, cell)) : null,
    ref: by && byCell && lab && cell ? Math.round(top(lab, cell) - bottom(by, byCell)) : null, gap: f ? Math.round(parseFloat(getComputedStyle(f).rowGap)) : null,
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

  // 1–4. a バイト先 made in the gear, not yet linked
  await p.click("#calSettings"); await wait(p, 900);
  await p.fill("#cjNewName", "カフェ"); await p.fill("#cjNewWage", "1100"); await p.click("#cjNewMake"); await wait(p, 700);
  const job = ((await setting(p, "jobs")).items || []).find((j) => j.name === "カフェ");
  let g = await look(p);
  ok(!!job && !GONE.test(await sheetText(p)), "1. before つなぐ: the words under 休憩を長さから not in the gear", (await sheetText(p)).match(GONE)?.[0]);
  ok(g.label === "休憩を長さから" && g.on === false && g.after === "cjPreview" && /^いまの予定から、3回分が勤務になります。/.test(g.afterText || ""),
    "2. 休憩を長さから kept (off); what つなぐ will do right under it", g);
  ok(Number.isFinite(g.room) && Number.isFinite(g.ref) && Math.abs(g.room - g.gap) <= 1 && Math.abs(g.ref - g.gap) <= 1,
    "3. the room under 休憩を長さから as between the form's rows", { room: g.room, ref: g.ref, gap: g.gap });
  ok(!g.wide, "4. no sideways scroll");
  await p.locator("#cjBox").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnojobrestnote.png" });

  // 5–6. turned on: kept with 家計簿のバイト's setting; つなぐ: the shifts' rest by their length
  await p.click("#cjRest"); await wait(p, 600);
  ok((await setting(p, "bt4")).autoRest === true && (await look(p)).on === true && !GONE.test(await sheetText(p)), "5. 休憩を長さから on: kept; still no words", await setting(p, "bt4"));
  await p.click("#cjOn"); await wait(p, 900);
  const sh = Object.fromEntries((await ls(p, "shifts")).filter((s) => s.id.startsWith("cj-")).map((s) => [s.id, [s.start, s.end, s.rest]]));
  ok(JSON.stringify(sh["cj-e2-2026-12-04"]) === JSON.stringify(["10:00", "17:00", 45]) && JSON.stringify(sh["cj-e3-2026-12-05"]) === JSON.stringify(["10:00", "19:00", 60])
    && JSON.stringify(sh["cj-e4-2026-12-06"]) === JSON.stringify(["16:00", "21:00", 0]), "6. つなぐ: 7時間 45分, 9時間 60分, 5時間 none", sh);

  // 7–8. つなぐのをやめる: still no words; the switch turned off kept
  await p.click("#cjOff"); await wait(p, 900);
  g = await look(p);
  ok(!(await setting(p, "calendar")).jobLink && g.label === "休憩を長さから" && g.on === true && g.after === "cjPreview" && !GONE.test(await sheetText(p)), "7. つなぐのをやめる: 休憩を長さから on, no words", g);
  await p.click("#cjRest"); await wait(p, 600);
  ok((await setting(p, "bt4")).autoRest === false && (await look(p)).on === false && !GONE.test(await sheetText(p)), "8. 休憩を長さから off: kept; still no words", await setting(p, "bt4"));

  // 9. 家計簿のバイト's own 休憩の目安: its words taken out too (2026-12-03), then its heading and switch (2026-12-12)
  const bt = await p.evaluate((w) => ({ words: [...document.querySelectorAll("p.group-foot")].map((x) => x.textContent).filter((t) => t.includes("休憩の欄が空なら")),
    head: [...document.querySelectorAll("h3.group-head")].some((h) => h.textContent === "休憩の目安"), sw: !!document.getElementById("bt4AutoRest"), all: document.body.innerText.includes(w) }), BT_WORDS);
  ok(!bt.words.length && !bt.all && !bt.head && !bt.sw, "9. 家計簿のバイトの設定's 休憩の目安: no words, no heading, no switch", bt);

  // 10. the other plan, as it was
  const evs = await ls(p, "events");
  ok(evs.length === 1 && JSON.stringify(evs[0]) === JSON.stringify(EVENTS[0]), "10. ゼミ kept as it was", evs.map((e) => e.id));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
