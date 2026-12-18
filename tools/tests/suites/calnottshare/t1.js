// カレンダー (the user's call, 2026-12-18: 「21をお願い」, the pending 修正案 21, tools/REMOVED.md): 「この週を画像で」 (a day's
// 文字で送る), 「時間割を文字で送る」 and 「時間割を画像で送る」 (under the timetable) taken out with what they did. A day's
// 文字で送る: この日の予定・この週の予定・空き時間（7日）・この月の予定 alone, この週の予定 still sent as words; the timetable:
// its classes, 土曜日も使う and 時限の時刻を変える as before, nothing under it to send; the classes kept as they were; the
// gear's 来週の予定のお知らせ kept (19 and 20, not asked for); nothing ever saved as a picture. Dark, 320 wide: the same, no
// sideways scroll; no errors; the real notification server never asked. (The classes and the plan here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-18";
const EVENTS = [{ id: "e1", title: "例の予定A", date: "2026-12-18", time: "18:00", endTime: "19:00", createdAt: 1 }];
const TT = { id: "timetable", items: [{ id: "k1", wd: 2, p: 1, name: "英語" }, { id: "k2", wd: 4, p: 2, name: "数学" }], updatedAt: T0 };
const KEEP = ["day", "week", "free", "month"];
const GONE = /この週を画像で|時間割を文字で送る|時間割を画像で送る/;
const wait = (p, ms) => p.waitForTimeout(ms);
const J = (x) => JSON.stringify(x);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wide = (p) => p.evaluate(() => { const s = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, s && s.open ? s.scrollWidth - s.clientWidth : 0); });
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
async function device(b, o = {}) {
  const p = await phone(b, at("10:30", today), { deviceScaleFactor: 1, ...o });
  p.real = []; p.errs = p.errs || []; p.saved = [];
  p.on("download", (d) => p.saved.push(d.suggestedFilename()));
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    window.__shared = [];
    Object.defineProperty(navigator, "share", { configurable: true, value: (d) => { window.__shared.push(d); return Promise.resolve(); } });
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, settings: [{ id: "calendar", updatedAt: T0 }, TT] }, "calendar"); await wait(p, 900);
  return p;
}
// a day's 文字で送る, opened
async function shareBox(p) {
  await p.click('#calGrid .cal-day[aria-label^="12月18日"]'); await wait(p, 900);
  await p.click("#dayShare"); await wait(p, 400);
  return p.evaluate(() => { const box = document.getElementById("dayShareBox"); return { shown: !box.hidden, chips: [...box.querySelectorAll("[data-share]")].map((x) => x.dataset.share), words: box.innerText.replace(/\s+/g, " ").trim() }; });
}
// the gear's 授業の時間割
async function timetable(p) {
  await p.click("#calSettings"); await wait(p, 900);
  const week = await p.evaluate(() => [...document.querySelectorAll("#daySheet h3.group-head")].some((h) => h.textContent.trim() === "来週の予定のお知らせ") && !!document.getElementById("cal5WeekForm"));
  await p.locator("#calTTOpen").scrollIntoViewIfNeeded(); await p.click("#calTTOpen"); await wait(p, 900);
  const t = await p.evaluate(() => {
    const body = document.getElementById("calPanelBody");
    return { title: document.getElementById("sheetTitle")?.textContent ?? null, text: body.innerText.replace(/\s+/g, " ").trim(),
      share: !!document.querySelector("#cal8TTShare, #cal15TTImg, .tt-share"), card: !!body.querySelector(".tt-card .tt-grid"),
      sat: !!document.getElementById("ttSat") && !!body.querySelector('label[for="ttSat"]'), times: body.querySelector("details.tt-times > summary")?.textContent ?? null };
  });
  return { ...t, week };
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  // a day's 文字で送る
  let s = await shareBox(p);
  ok(s.shown && J(s.chips) === J(KEEP), "1. 文字で送る: この日の予定・この週の予定・空き時間（7日）・この月の予定 alone (no この週を画像で)", s);
  ok(!GONE.test(s.words) && !/画像/.test(s.words), "2. 文字で送る: no 「この週を画像で」", s.words);
  await p.click('#dayShareBox [data-share="week"]'); await wait(p, 600);
  const sh = await p.evaluate(() => window.__shared.slice());
  ok(sh.length === 1 && sh[0].title === "1週間の予定" && /例の予定A/.test(sh[0].text || ""), "3. この週の予定: still sent as words, as before", sh);
  await closeSheet(p);
  // the timetable
  let t = await timetable(p);
  ok(t.title === "授業の時間割" && !t.share && !GONE.test(t.text), "4. the timetable: no 時間割を文字で送る・時間割を画像で送る under it", t);
  ok(t.card && ["英語", "数学"].every((w) => t.text.includes(w)) && t.sat && t.times === "時限の時刻を変える", "5. the timetable: its classes, 土曜日も使う and 時限の時刻を変える as before", t);
  ok(t.week, "6. the gear's 来週の予定のお知らせ kept");
  await closeSheet(p);
  const tt = (await ls(p, "settings")).find((x) => x.id === "timetable");
  ok(tt && J(tt.items.map((x) => x.name)) === J(["英語", "数学"]), "7. the classes kept as they were", tt);
  ok(!p.saved.length, "8. nothing saved as a picture", p.saved);
  ok(!(await wide(p)), "9. no sideways scroll");
  ok(p.errs.length === 0 && p.real.length === 0, "10. no errors, the real server never asked", { e: p.errs, r: p.real });
  await p.context().close();
  // dark, 320 wide
  p = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 640 } });
  s = await shareBox(p);
  ok(s.shown && J(s.chips) === J(KEEP) && !GONE.test(s.words) && !(await wide(p)), "11. dark, 320 wide: 文字で送る the same, no sideways scroll", s);
  await closeSheet(p);
  t = await timetable(p);
  ok(!t.share && !GONE.test(t.text) && t.card && t.sat && !(await wide(p)), "12. dark, 320 wide: the timetable the same, no sideways scroll", t);
  ok(p.errs.length === 0 && p.real.length === 0 && !p.saved.length, "13. dark: no errors, the real server never asked, nothing saved", { e: p.errs, r: p.real, s: p.saved });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
