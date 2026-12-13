// カレンダー (the user's call, 2026-12-09: 「カレンダーの設定の「カレンダーでできること一覧を開く（35）」の目次機能を削除して。
// この目次に書いてある機能を削除しないで」): the gear's カレンダーでできること taken out, the whole of it — its heading,
// 「一覧を開く（○）」, the list it opened (月・週, 予定を入れる, 日のリスト, 開いた予定, 予定（虫めがね）, 時間割, お知らせ（設定）,
// 設定・ほか, with what each does), its できることを探す and 閉じる; nothing of できること left in the gear. The gear's foot:
// 最近削除した予定 its last, after 家計簿のバイト as far as the cards are from each other, nothing after it; pressed, 記録's
// page with the plan deleted. What it listed stays: a few of them tried (週's 7日・5日・3日・1日, the countdown at 月・週's
// right, 予定を探す, 前後のゆとり in the gear). ToDo's できることの一覧 kept (from その他, looked for). Dark and 320 wide: the
// same foot, no sideways scroll. The plans as they were; no page errors; the real notification server never asked. (The
// plans here are made up)
// (最近削除した予定: taken out too at the user's call, 2026-12-09, tools/REMOVED.md, calnodeleted: the gear's foot now
// 家計簿のバイト, nothing after it; the plan deleted still in 記録's 最近削除した項目)
const { chromium } = require("playwright");
const { P, URL0, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = (x) => JSON.stringify(x);
const today = "2026-12-09";
const EVENTS = [
  { id: "e1", title: "歯医者", date: "2026-12-15", time: "10:00", endTime: "11:00", createdAt: T0 },
  { id: "e2", title: "英会話", date: "2026-12-02", time: "19:00", endTime: "20:00", repeat: "weekly", createdAt: T0 + 1 },
];
const DELETED = [{ id: "events/x1", store: "events", rid: "x1", at: Date.parse("2026-12-08T12:00:00+09:00"), data: { id: "x1", title: "研究発表", date: "2026-12-18", time: "13:00", createdAt: T0 + 2 } }];
const FOOT = ["h3:家計簿のバイト", "cjBox"]; // (最近削除した予定 after it till that was taken out, 2026-12-09)
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
// the gear: anything of カレンダーでできること in it, and its foot from 家計簿のバイト down (each shown one, with the room above it)
const gear = (p) => p.evaluate(() => {
  const group = document.getElementById("labelsGroup"), sheet = document.getElementById("daySheet"), shown = (x) => x.getClientRects().length > 0;
  const kids = [...group.children].filter(shown), i = kids.findIndex((x) => x.matches("h3.group-head") && x.textContent === "家計簿のバイト");
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom), last = kids[kids.length - 1];
  return { open: sheet.open, heads: [...sheet.querySelectorAll("h3.group-head")].map((h) => h.textContent),
    ids: ["cal18Help", "cal18HelpOpen", "cal18HelpFind", "cal18HelpList", "cal18HelpClose"].filter((id) => document.getElementById(id)),
    said: (sheet.innerText.match(/できること|一覧を開く|に合うものはありません/) || [null])[0],
    foot: i < 0 ? [] : kids.slice(i).map((x, k, a) => ({ what: x.matches("h3") ? "h3:" + x.textContent : x.id || x.className, gap: k ? gapOf(a[k - 1], x) : null })),
    last: last ? (last.id || last.className) : null, under: last ? Math.round(group.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null,
    pad: !!document.getElementById("cal18Pad"),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
const footOk = (g) => J(g.foot.map((x) => x.what)) === J(FOOT) && g.last === "cjBox" && g.under <= 1;
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, deleted: DELETED }, "calendar"); await wait(p, 900);
  return p;
}

(async () => {
  const b = await chromium.launch();
  const errs = [], real = [];
  let p = await device(b);

  // 1–2. the gear: nothing of カレンダーでできること; its foot 家計簿のバイト, the last (最近削除した予定 after it till that was
  // taken out, 2026-12-09)
  await p.click("#calSettings"); await wait(p, 900);
  let g = await gear(p);
  ok(g.open && !g.heads.includes("カレンダーでできること") && !g.ids.length && !g.said, "1. the gear: no カレンダーでできること (no heading, no 一覧を開く, no list, no できることを探す, no 閉じる, no words)", { heads: g.heads, ids: g.ids, said: g.said });
  ok(footOk(g), "2. the gear's foot: 家計簿のバイト, nothing after it (最近削除した予定: taken out, 2026-12-09)", { foot: g.foot, last: g.last, under: g.under });

  // 3. 最近削除した予定: taken out at the user's call (2026-12-09, tools/REMOVED.md, calnodeleted): not in the gear; the
  // plan deleted still in 記録's 最近削除した項目
  const gone = await p.evaluate(() => !document.querySelector("#cal9Trash, .cal9-trash") && !/最近削除/.test(document.getElementById("daySheet").innerText));
  await closeSheet(p);
  await p.evaluate(() => document.getElementById("trashBtn").click()); await wait(p, 1000);
  const tab = await p.evaluate(() => document.documentElement.dataset.tab), list = await txt(p, "#trashList");
  ok(gone && tab === "trash" && (list || "").includes("研究発表"), "3. no 最近削除した予定 in the gear (taken out, 2026-12-09); 研究発表 still in 記録's 最近削除した項目", { gone, tab, list });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // 4–7. what the list named, kept: 週's 7日・5日・3日・1日, the countdown at 月・週's right, 予定を探す, 前後のゆとり
  p = await device(b);
  const cd = await p.evaluate(() => { const x = document.getElementById("calCd"); return x && x.getClientRects().length ? x.textContent.replace(/\s+/g, "") : null; });
  ok(!!cd && cd.includes("英会話") && cd.includes("きょう"), "4. the countdown at 月・週's right: the nearest plan, 英会話 (weekly, きょう)", cd);
  await p.click('#calViews [data-view="week"]'); await wait(p, 800);
  const days0 = await p.evaluate(() => { const s = document.getElementById("calDays"); return s && !s.hidden ? [...s.querySelectorAll("button")].map((x) => x.textContent) : null; });
  await p.click('#calDays [data-days="3"]'); await wait(p, 600);
  const three = await p.evaluate(() => document.querySelector('#calDays [data-days="3"]').getAttribute("aria-pressed"));
  await p.click('#calDays [data-days="7"]'); await wait(p, 600);
  ok(J(days0) === '["7日","5日","3日","1日"]' && three === "true", "5. 週: 7日・5日・3日・1日, 3日 picked", { days0, three });
  await p.click('#calViews [data-view="month"]'); await wait(p, 800);
  await p.click("#calFind"); await wait(p, 800);
  await p.fill("#findText", "歯医者"); await wait(p, 500);
  const found = await txt(p, "#findList");
  ok((found || "").includes("歯医者"), "6. 予定を探す: 歯医者 found", found);
  await closeSheet(p);
  await p.click("#calSettings"); await wait(p, 900);
  g = await gear(p);
  ok(g.pad, "7. 前後のゆとり in the gear, kept");
  await closeSheet(p);

  // 8. ToDo's できることの一覧 kept: from その他, looked for
  await p.goto(URL0 + "#todo"); await p.reload(); await wait(p, 900);
  await p.click("#todoMore"); await wait(p, 300);
  await p.locator("#todoMenuGroup button", { hasText: "できることの一覧" }).first().click(); await wait(p, 700);
  const tdAll = await p.locator(".td9-guide li:visible").count();
  await p.fill("#td21GuideFind", "お知らせを止める"); await wait(p, 300);
  const tdHit = await p.evaluate(() => [...document.querySelectorAll(".td9-guide li")].filter((li) => !li.hidden).map((li) => li.querySelector("strong")?.textContent));
  ok(tdAll > 5 && tdHit.includes("リストのお知らせを止める") && tdHit.length < tdAll, "8. ToDo's できることの一覧: opened from その他, looked for", { tdAll, tdHit });
  await closeSheet(p);

  // 9. the plans as they were (and the one deleted)
  ok(J(await ls(p, "events")) === J(EVENTS) && J(await ls(p, "deleted")) === J(DELETED), "9. the plans as they were (and the one deleted)", await ls(p, "events"));
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // 10. dark, 320 wide: the same foot, no sideways scroll
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await p.click("#calSettings"); await wait(p, 900);
  await p.locator("#cjBox").scrollIntoViewIfNeeded(); await wait(p, 300);
  g = await gear(p);
  ok(!g.ids.length && !g.said && footOk(g) && !g.wide, "10. dark, 320 wide: no カレンダーでできること, the same foot, no sideways scroll", { ids: g.ids, said: g.said, foot: g.foot.map((x) => x.what), last: g.last, under: g.under, wide: g.wide });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + (e && e.stack || e)); process.exit(1); });
