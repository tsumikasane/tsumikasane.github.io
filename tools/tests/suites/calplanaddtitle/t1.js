// カレンダー (the user's call, 2026-12-10: 「「新しい予定」の名前を「予定を追加」に変更して」): a new plan's sheet named 予定を
// 追加 (新しい予定 till then), from the ＋ by the gear and from the day's ＋ 予定を追加; the sheet read out by that name. Kept:
// the name field's grey words 新しい予定, キャンセル and 追加 on its bar, 複製 (the long press) named 予定を複製, a plan opened
// not named so; a plan put in as before. Dark, 320 wide: on one line between キャンセル and 追加. No errors; the real
// notification server never asked. (The plans here are made up; no labels)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10";
const EVENTS = [
  { id: "e1", title: "打ち合わせ", date: "2026-12-16", time: "14:00", endTime: "15:00", place: "会議室", createdAt: 1 },
  { id: "e2", title: "英会話", date: "2026-12-11", time: "10:30", endTime: "11:30", createdAt: 2 },
];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// the sheet's bar: its name, the name it is read out by, the buttons on it, on one line and clear of them; the name
// field's grey words; 新しい予定 as a heading anywhere
const head = (p) => p.evaluate(() => {
  const sheet = document.getElementById("daySheet"), t = document.getElementById("sheetTitle"), shown = (x) => !!x && x.getClientRects().length > 0;
  const by = (sheet.getAttribute("aria-labelledby") || "").split(" ").map((id) => document.getElementById(id)?.textContent.trim() || "").join(" ").trim();
  const r = t.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(t);
  const words = range.getBoundingClientRect(), lh = parseFloat(getComputedStyle(t).lineHeight) || 24;
  const btns = ["sheetCancel", "planSave"].map((id) => document.getElementById(id)).filter(shown).map((b) => b.getBoundingClientRect());
  return { title: t.textContent, by, open: sheet.open, cancel: shown(document.getElementById("sheetCancel")) ? document.getElementById("sheetCancel").textContent.trim() : null,
    save: shown(document.getElementById("planSave")) ? document.getElementById("planSave").textContent.trim() : null,
    oneLine: r.height > 0 && words.height < lh * 1.6, clear: btns.every((b) => words.right <= b.left + 1 || words.left >= b.right - 1),
    grey: document.getElementById("planTitle").placeholder, oldHead: [...sheet.querySelectorAll("h1, h2, h3")].some((h) => shown(h) && h.textContent.trim() === "新しい予定"),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
async function device(b, o = {}) {
  const p = await phone(b, at("13:10", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. the ＋ by the gear: 予定を追加, read out so; キャンセル and 追加 on its bar; the name field's grey words 新しい予定
  await p.click("#calAdd"); await wait(p, 800);
  let h = await head(p);
  ok(h.open && h.title === "予定を追加" && h.by === "予定を追加" && h.cancel === "キャンセル" && h.save === "追加" && h.grey === "新しい予定" && !h.oldHead && h.oneLine && h.clear && !h.wide,
    "1. the ＋: the sheet named 予定を追加 (read out so), キャンセル and 追加 on its bar, 新しい予定 the name field's grey words only", h);

  // 2. a plan put in as before
  await p.fill("#planTitle", "説明会"); await p.click("#planSave"); await wait(p, 1000);
  const made = (await ls(p, "events")).filter((e) => e.title === "説明会");
  ok(made.length === 1 && made[0].date === today, "2. 追加: 説明会 put in, on the day picked", made);
  await closeSheet(p);

  // 3. the day's ＋ 予定を追加: the same name; back on the day, its own name again
  await p.click('#calGrid .cal-day[aria-label^="12月16日"]'); await wait(p, 800);
  const dayName = await p.evaluate(() => document.getElementById("sheetTitle").textContent);
  await p.click("#dayAdd"); await wait(p, 800);
  h = await head(p);
  ok(h.title === "予定を追加" && h.by === "予定を追加" && h.save === "追加" && h.grey === "新しい予定" && h.oneLine && h.clear, "3. the day's ＋ 予定を追加: the sheet named 予定を追加", h);
  await p.click("#sheetCancel"); await wait(p, 800);
  if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  const back = await p.evaluate(() => document.getElementById("sheetTitle").textContent);
  ok(back === dayName && back !== "予定を追加", "3a. キャンセル: back on the day, its own name", { back, dayName });

  // 4. a plan opened: not named 予定を追加; 複製 (the long press): 予定を複製, as before
  await p.locator("#calDayList .row-btn", { hasText: "打ち合わせ" }).first().click(); await wait(p, 800);
  const edName = await p.evaluate(() => document.getElementById("sheetTitle").textContent);
  ok(edName !== "予定を追加" && edName !== "新しい予定", "4. a plan opened: not named 予定を追加", edName);
  await closeSheet(p);
  await p.click('#calGrid .cal-day[aria-label^="12月16日"]'); await wait(p, 800);
  await p.locator("#calDayList li[data-ev]", { hasText: "打ち合わせ" }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  // (複製 in the long press: taken out at the user's call, 2026-12-18, tools/REMOVED.md; the menu has none now, test calnoplancopy)
  const menu4 = await p.evaluate(() => ({ ks: [...document.querySelectorAll("#cal16MenuGroup [data-k]")].map((b) => b.dataset.k), words: document.getElementById("cal16Menu").innerText }));
  ok(menu4.ks.includes("m-share") && !menu4.ks.includes("m-copy") && !menu4.words.includes("複製"), "4. the long press: no 複製 (taken out, 2026-12-18)", menu4);
  await p.click("#cal16MenuNo"); await wait(p, 400);
  await closeSheet(p);

  // 5. the other plans as they were
  const evs = await ls(p, "events");
  ok(EVENTS.every((e) => same(evs.find((y) => y.id === e.id), e)) && evs.length === 3, "5. 打ち合わせ and 英会話 as they were; nothing else made", evs);
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. dark, 320 wide: 予定を追加 on one line, clear of キャンセル and 追加; no sideways scroll
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  h = await head(q);
  const dark = await q.evaluate(() => [getComputedStyle(document.getElementById("sheetTitle")).color, getComputedStyle(document.getElementById("daySheet")).backgroundColor]);
  ok(h.title === "予定を追加" && h.oneLine && h.clear && !h.wide && dark[0] !== dark[1], "6. dark, 320 wide: 予定を追加 on one line, clear of キャンセル and 追加", { h, dark });
  ok(!q.errs.length && !q.real.length, "dark: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
