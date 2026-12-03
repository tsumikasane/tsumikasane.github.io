// カレンダー (the user's call, 2026-12-03): the gear's ほかのカレンダー taken out, the whole of it — its heading and its four,
// 「.ics の予定を読み込む」「予定を .ics で書き出す」「予定を表（CSV）で書き出す」「表（CSV）から予定を読み込む」
// (tools/REMOVED.md). None of it in the gear: no heading, no buttons, no file to choose. 最近削除した予定, which came after
// its list, left at the gear's foot: after 家計簿のバイト, as far from it as the cards are from each other, カレンダーでできること
// after it, as far as a heading is from the card before it; 最近削除した予定 still opens 記録's page with the plans deleted.
// カレンダーでできること: no ほかのカレンダー (nor its 「.ics と表（CSV）の書き出し・読み込み。」), its count the rows there,
// nothing found by 「.ics」「CSV」「読み込」. The plan opened still goes out as an .ics by itself (カレンダーのファイル（.ics）で
// 送る, その6 ⑦): the one read in from another calendar before, with its UID; a weekly one with its repeat. The plans as
// they were; 320 wide, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const fs = require("fs");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const EVENTS = [
  { id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", place: "研究棟", createdAt: 1 },
  { id: "e2", title: "旅行", date: "2026-12-12", endDate: "2026-12-13", icsUid: "trip-1@example.com", createdAt: 2 },
  { id: "e3", title: "英会話", date: "2026-12-01", time: "18:00", endTime: "19:00", repeat: "weekly", createdAt: 3 },
];
const DELETED = [{ id: "events/x1", store: "events", rid: "x1", at: Date.parse("2026-12-02T12:00:00+09:00"), data: { id: "x1", title: "歯医者", date: "2026-12-10", time: "15:00", createdAt: 4 } }];
const OLD = /ほかのカレンダー|\.ics の予定を読み込む|予定を \.ics で書き出す|予定を表（CSV）で書き出す|表（CSV）から予定を読み込む/;
const FOOT = ["h3:家計簿のバイト", "cjBox", "card cal9-trash", "h3:カレンダーでできること", "cal18Help"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
// the gear: what is in it, and its foot from 家計簿のバイト down, each shown one with the room above it
const gear = (p) => p.evaluate(() => {
  const group = document.getElementById("labelsGroup"), sheet = document.getElementById("daySheet"), shown = (x) => x.getClientRects().length > 0;
  const kids = [...group.children].filter(shown), i = kids.findIndex((x) => x.matches("h3.group-head") && x.textContent === "家計簿のバイト");
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  return { heads: [...group.querySelectorAll("h3.group-head")].map((h) => h.textContent), files: group.querySelectorAll('input[type="file"]').length,
    ids: ["icsFile", "icsExport", "cal15Csv", "cal16CsvIn", "cal16CsvFile"].filter((id) => document.getElementById(id)), text: group.innerText,
    foot: i < 0 ? [] : kids.slice(i).map((x, k, a) => ({ what: x.matches("h3") ? "h3:" + x.textContent : x.id || x.className, gap: k ? gapOf(a[k - 1], x) : null })),
    headRef: i > 0 ? gapOf(kids[i - 1], kids[i]) : null, rowGap: parseFloat(getComputedStyle(group).rowGap),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
const helpFind = async (p, w) => { await p.fill("#cal18HelpFind", w); await wait(p, 300); return txt(p, "#cal18HelpList"); };
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, deleted: DELETED }, "calendar"); await wait(p, 900);
  return p;
}
async function sent(p, md, title) {
  await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800);
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 5000 }).catch(() => null), p.click("#cal6Ics")]);
  await wait(p, 300);
  const said = await txt(p, "#sheetStatus.show, #status.show");
  const ics = dl ? fs.readFileSync(await dl.path(), "utf8") : "";
  await closeSheet(p);
  return { name: dl ? dl.suggestedFilename() : null, ics, said };
}
(async () => {
  const b = await chromium.launch();
  let p = await device(b);
  const errs = [], real = [];

  // 1–4. the gear
  await p.click("#calSettings"); await wait(p, 900);
  let g = await gear(p);
  ok(!g.heads.includes("ほかのカレンダー") && !g.files && !g.ids.length && !OLD.test(g.text), "1. no ほかのカレンダー in the gear: no heading, none of its four, no file to choose", { heads: g.heads, files: g.files, ids: g.ids, said: (g.text.match(OLD) || [null])[0] });
  ok(JSON.stringify(g.foot.map((x) => x.what)) === JSON.stringify(FOOT), "2. the gear's foot: 家計簿のバイト, 最近削除した予定, カレンダーでできること", g.foot);
  const trash = g.foot.find((x) => x.what === "card cal9-trash"), help = g.foot.find((x) => x.what === "h3:カレンダーでできること");
  ok(trash && Math.abs(trash.gap - g.rowGap) <= 1 && help && Math.abs(help.gap - g.headRef) <= 1, "3. the room above 最近削除した予定 as between the cards, above カレンダーでできること as above a heading after a card there",
    { trash: trash?.gap, rowGap: g.rowGap, help: help?.gap, headRef: g.headRef });
  ok(!g.wide, "4. no sideways scroll");
  await p.locator("#cal9Trash").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnoothercal.png" });

  // 5–7. カレンダーでできること
  await p.evaluate(() => document.getElementById("cal18Help").scrollIntoView()); await wait(p, 200);
  const openWords = await txt(p, "#cal18HelpOpen");
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const rows = await p.evaluate(() => [...document.querySelectorAll("#cal18HelpList section")].flatMap((s) => [...s.querySelectorAll("dt")].map((dt) => s.querySelector("h4")?.textContent + "/" + dt.textContent)));
  ok(rows.length > 0 && openWords === `一覧を開く（${rows.length}）` && !rows.some((r) => r.endsWith("/ほかのカレンダー")), "5. カレンダーでできること: no ほかのカレンダー; its count the rows there", { openWords, n: rows.length });
  ok(JSON.stringify(rows.filter((r) => r.startsWith("設定・ほか/"))) === JSON.stringify(["設定・ほか/表示", "設定・ほか/キーボード", "設定・ほか/家計簿のバイト"]), "6. 設定・ほか: 表示, キーボード, 家計簿のバイト", rows.filter((r) => r.startsWith("設定・ほか/")));
  const found = {};
  for (const w of [".ics", "CSV", "読み込", "ほかのカレンダー"]) found[w] = await helpFind(p, w);
  ok(Object.values(found).every((t) => t && t.includes("に合うものはありません")), "7. nothing found by 「.ics」「CSV」「読み込」「ほかのカレンダー」", found);
  await helpFind(p, "");
  await closeSheet(p);

  // 8–9. the plan opened, still out as an .ics by itself
  let s = await sent(p, "12月12日", "旅行");
  // (the name it was saved by, said in the message: the browser here keeps 「download」 for a name not in ASCII)
  ok(s.ics.split("BEGIN:VEVENT").length === 2 && s.ics.includes("SUMMARY:旅行") && s.ics.includes("UID:trip-1@example.com")
    && s.ics.includes("DTSTART;VALUE=DATE:20261212") && s.ics.includes("DTEND;VALUE=DATE:20261214") && (s.said || "").includes("「旅行.ics」を書き出しました"),
    "8. 旅行 (read in from another calendar before): カレンダーのファイル（.ics）で送る, with its UID", s);
  s = await sent(p, "12月8日", "英会話");
  ok(s.ics.split("BEGIN:VEVENT").length === 2 && s.ics.includes("SUMMARY:英会話") && s.ics.includes("RRULE:FREQ=WEEKLY") && s.ics.includes("DTSTART:20261201T180000") && (s.said || "").includes("「英会話.ics」を書き出しました"),
    "9. 英会話: out with its repeat", s);

  // 10. the plans as they were
  ok(JSON.stringify(await ls(p, "events")) === JSON.stringify(EVENTS) && JSON.stringify(await ls(p, "deleted")) === JSON.stringify(DELETED), "10. the plans as they were (and the one deleted)", await ls(p, "events"));

  // 11. 最近削除した予定: 記録's page with the plans deleted
  await p.click("#calSettings"); await wait(p, 900);
  const said = await txt(p, "#cal9Trash");
  await p.click("#cal9Trash"); await wait(p, 1000);
  const tab = await p.evaluate(() => document.documentElement.dataset.tab), list = await txt(p, "#trashList");
  ok(said === "最近削除した予定（1件）" && tab === "trash" && (list || "").includes("歯医者"), "11. 最近削除した予定 (1件): 記録's page with 歯医者", { said, tab, list });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // 12. 320 wide
  p = await device(b, { viewport: { width: 320, height: 640 } });
  await p.click("#calSettings"); await wait(p, 900);
  g = await gear(p);
  ok(!g.wide && JSON.stringify(g.foot.map((x) => x.what)) === JSON.stringify(FOOT) && !OLD.test(g.text), "12. 320 wide: the same foot, no sideways scroll", { wide: g.wide, foot: g.foot.map((x) => x.what) });
  await p.locator("#cal9Trash").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnoothercal-320.png" });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
