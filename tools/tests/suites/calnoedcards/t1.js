// カレンダー：開いた予定のカードとカウントダウンの文言 (the user's calls, 2026-12-07: 「カレンダーのカウントダウンの「これからの
// 予定はありません。予定の「カウントダウン」をオンにすると、ここに出ます。」の文言を削除して」, the words alone; 「カレンダーの
// 予定の編集の「写真 / 写真を追加 / チケットやチラシ、地図など。写真はこの端末だけに保存されます（ほかの端末には送られません）」
// 機能を削除して」; 「カレンダーの予定の編集の「この予定を文字で送る」「日にち未定に戻す（延期）」「カレンダーのファイル（.ics）
// で送る」機能を全て削除して」; 「カレンダーのカウントダウンの「この予定を複製」機能を削除して」, tools/REMOVED.md).
// カウントダウン with no plan: none of the words, 「予定はまだありません」 alone on its page (the user's call, 2026-12-08: test
// calcdnoplan), still the countdowns' page. A plan reached from it (its
// day over the page, the plan pressed) and from the calendar: no 写真 (写真を追加, its words), この予定を文字で送る, 日にち未定に
// 戻す（延期）, カレンダーのファイル（.ics）で送る nor この予定を複製 — この予定を削除 alone under its form. Kept: 複製 and 文字で
// 送る in the long press on a plan in the day's list; a photo put in before, on the device and in 予定's 写真のある予定 (no
// 「写真 ○枚」 in the day's list); a plan put off before, in 予定's 日にち未定の予定. 320 wide, no sideways scroll; no errors;
// the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-07", T0 = Date.parse("2026-12-01T09:00:00+09:00");
const EVENTS = [
  { id: "e1", title: "ライブ", date: "2026-12-20", time: "18:00", endTime: "20:00", place: "ホール", count: true, createdAt: T0 },
  { id: "e2", title: "ゼミ", date: today, time: "13:00", endTime: "14:30", createdAt: T0 },
];
const CAL = { id: "calendar", someday: [{ id: "s1", t: "歯医者", at: T0 }], updatedAt: T0 };
const DATA = { events: EVENTS, settings: [CAL] };
const WORDS = ["写真", "チケットやチラシ", "この端末だけに保存", "文字で送る", "日にち未定", "延期", ".ics", "カレンダーのファイル", "複製"];
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const pressPlan = async (p, title) => { await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
// the plan opened: its name; the cards under its form (a row each); the parts taken out and their words anywhere in the
// sheet; sideways scroll
const opened = (p) => p.evaluate((WORDS) => {
  const sheet = document.getElementById("daySheet"), seen = (x) => x.getClientRects().length > 0, text = sheet.innerText;
  return { title: document.getElementById("edTitle")?.value ?? null, edit: seen(document.getElementById("edTitle")),
    cards: [...sheet.querySelectorAll(".card > button.link-btn, .card > a.link-btn")].filter(seen).map((x) => x.textContent.trim()),
    els: ["edShare", "edCopy", "cal14LaterCard", "cal14Later", "cal6Ics", "cal13PhFile"].filter((id) => document.getElementById(id)).concat(sheet.querySelector(".cal13-ph") ? ["cal13-ph"] : []),
    said: WORDS.filter((w) => text.includes(w)), wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, WORDS);
const bare = (o) => o.title === "ライブ" && o.edit && JSON.stringify(o.cards) === '["この予定を削除"]' && !o.els.length && !o.said.length && !o.wide;
// カウントダウン's page: whether it shows, the name over it, the plans on it, what it says
const cdPage = (p) => p.evaluate(() => { const sec = document.getElementById("sec-countdown"), page = document.getElementById("cdPage");
  return { tab: document.documentElement.dataset.tab, shown: !!sec && !sec.hidden && sec.getClientRects().length > 0, title: document.getElementById("navTitle")?.textContent ?? null,
    n: page ? page.querySelectorAll("[data-cd]").length : -1, page: page?.textContent.trim() ?? null,
    said: /これからの予定はありません|カウントダウン」をオンにすると/.test(document.body.innerText) }; });
const photos = (p) => p.evaluate(() => new Promise((res) => { const q = indexedDB.open("tsumikasane-plan-photos", 1); q.onupgradeneeded = () => q.result.createObjectStore("photos", { keyPath: "id" });
  q.onsuccess = () => { const g = q.result.transaction("photos", "readonly").objectStore("photos").getAll(); g.onsuccess = () => { res(g.result.map((x) => x.planId)); q.result.close(); }; }; q.onerror = () => res(null); }));
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "calendar"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();

  // 1. カウントダウン, no plan at all: no 「これからの予定はありません。…ここに出ます。」; 「予定はまだありません」 alone (2026-12-08)
  const e = await device(b, {});
  await e.click("#calCd"); await wait(e, 900);
  const v = await cdPage(e);
  ok(v.tab === "countdown" && v.shown && v.title === "カウントダウン" && !v.n && v.page === "予定はまだありません" && !v.said, "1. カウントダウン, no plan: none of the words, 「予定はまだありません」 alone", v);

  // 2. from カウントダウン: ライブ pressed, its day over the page, ライブ pressed: none of 写真, この予定を文字で送る, 日にち未定に
  // 戻す（延期）, カレンダーのファイル（.ics）で送る, この予定を複製 (この予定を削除 alone under its form)
  const p = await device(b, DATA);
  await p.click("#calCd"); await wait(p, 900);
  await p.click("#cdPage .cd-hero"); await wait(p, 800);
  await pressPlan(p, "ライブ");
  let o = await opened(p);
  ok(bare(o), "2. ライブ from カウントダウン: none of 写真, 文字で送る, 日にち未定に戻す（延期）, .ics, この予定を複製; この予定を削除 alone", o);
  await closeSheet(p);

  // 3. from the calendar: the same
  await p.click('.menu button[data-tab="calendar"]').catch(() => {}); await wait(p, 600);
  if (await p.evaluate(() => document.documentElement.dataset.tab !== "calendar")) { await p.click("#backBtn"); await wait(p, 800); }
  await openDay(p, "12月20日"); await pressPlan(p, "ライブ");
  o = await opened(p);
  ok(bare(o), "3. ライブ from the calendar: the same", o);
  await closeSheet(p);

  // 4. kept: the long press on ライブ in the day's list, 文字で送る and 複製
  await p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
  await openDay(p, "12月20日");
  await p.locator("#calDayList li[data-ev]", { hasText: "ライブ" }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  const menu = await p.evaluate(() => [...document.querySelectorAll("#cal16Menu [data-k]")].filter((x) => x.getClientRects().length).map((x) => x.dataset.k));
  await p.click('#cal16Menu [data-k="m-share"]'); await wait(p, 800);
  const said = (await p.evaluate(() => window.__shared))[0]?.text || "";
  ok(menu.includes("m-copy") && menu.includes("m-share") && said.startsWith("ライブ\n") && said.includes("場所：ホール"), "4. the long press: 複製 and 文字で送る kept; 文字で送る sends ライブ", { menu, said });
  await wait(p, 600); // (the click a long press ends in is let go for a moment)
  await p.locator("#calDayList li[data-ev]", { hasText: "ライブ" }).first().dispatchEvent("contextmenu"); await wait(p, 400);
  await p.click('#cal16Menu [data-k="m-copy"]'); await wait(p, 800);
  const copy = await p.evaluate(() => ({ title: document.getElementById("planTitle")?.value ?? null, shown: document.getElementById("planTitle")?.getClientRects().length > 0 }));
  ok(copy.shown && copy.title === "ライブ", "4. 複製 (the long press): 新しい予定 with ライブ in it", copy);
  await closeSheet(p);
  ok((await ls(p, "events")).length === 2, "4. nothing added by 複製 alone (not saved)", (await ls(p, "events")).map((x) => x.title));

  // 5–7. a photo put in before (ライブ's): none of 写真 in ライブ opened, no 「写真 1枚」 in the day's list; on the device still,
  // and in 予定's 写真のある予定; 歯医者 (put off before) in 予定's 日にち未定の予定
  await p.evaluate(async (b64) => {
    const blob = new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" });
    await new Promise((res, rej) => {
      const q = indexedDB.open("tsumikasane-plan-photos", 1);
      q.onupgradeneeded = () => q.result.createObjectStore("photos", { keyPath: "id" });
      q.onsuccess = () => { const tx = q.result.transaction("photos", "readwrite"); tx.objectStore("photos").put({ id: "ph1", planId: "e1", blob, createdAt: Date.now() });
        tx.oncomplete = () => { q.result.close(); res(); }; tx.onerror = () => rej(tx.error); };
      q.onerror = () => rej(q.error);
    });
  }, PNG);
  await p.reload(); await wait(p, 900);
  await openDay(p, "12月20日");
  const list = await p.evaluate(() => document.getElementById("calDayList")?.innerText || "");
  await pressPlan(p, "ライブ");
  o = await opened(p);
  ok(bare(o) && !list.includes("写真"), "5. with a photo put in before: none of 写真 in ライブ opened, no 「写真 1枚」 in the day's list", { o, list });
  await closeSheet(p);
  await p.click("#calFind"); await wait(p, 1200);
  const find = await p.evaluate(() => { const f = document.getElementById("findView");
    return { album: [...document.querySelectorAll(".cal17-album-item")].map((x) => x.getAttribute("data-plan")), heads: [...(f?.querySelectorAll("h3.group-head") || [])].map((h) => h.textContent),
      some: [...(f?.querySelectorAll(".cal5-some-row .text") || [])].map((x) => x.textContent) }; });
  ok(JSON.stringify(find.album) === '["e1"]', "6. 予定's 写真のある予定: ライブ still", find);
  ok(find.heads.includes("日にち未定の予定（1）") && JSON.stringify(find.some) === '["歯医者"]', "6. 予定's 日にち未定の予定（1）: 歯医者 still", find);
  await closeSheet(p);
  ok(JSON.stringify(await photos(p)) === '["e1"]', "7. the photo put in before kept on the device", await photos(p));
  const evs = await ls(p, "events"), cal = (await ls(p, "settings")).find((x) => x.id === "calendar");
  ok(JSON.stringify(evs) === JSON.stringify(EVENTS) && JSON.stringify(cal?.someday) === JSON.stringify(CAL.someday), "7. the plans and 日にち未定 as they were", { evs, someday: cal?.someday });

  // 8. 320 wide: ライブ from カウントダウン, as at 2; no sideways scroll
  const w = await device(b, DATA, { viewport: { width: 320, height: 700 } });
  await w.click("#calCd"); await wait(w, 900);
  await w.click("#cdPage .cd-hero"); await wait(w, 800);
  await pressPlan(w, "ライブ");
  o = await opened(w);
  ok(bare(o), "8. 320 wide: as at 2; no sideways scroll", o);
  await closeSheet(w);

  // 9. no errors; the real notification server never asked
  const all = [e, p, w];
  ok(all.every((x) => !x.errs.length && !x.real.length), "9. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
