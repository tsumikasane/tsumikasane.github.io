// つみかさね's page: 天気・きょうのタイムライン・メモ・リンク, moved there from つみあげる's tiles (the user's calls, 2026-12-09:
// 「つみあげるページのメモタイルとリンクタイルをつみかさねページのほうに移して」「天気タイルをつみかさねぺーじのほうに移して」
// 「きょうのタイムラインのタイルをつみかさねぺーじのほうに移して」). Under the year's ring, in that order, each a whole row as
// つみかさね's others are, and each as it was: 天気's 天気を出す (the place got, the day's weather and the week on the tile
// there), its head opening 天気's page over つみかさね; きょうのタイムライン's next big with the minutes to it, the others to
// come under it, the one over on the band alone (案C since the user's call, 2026-12-10: tsumilinec), its head opening the
// calendar at today; メモ written, kept, put right (the caret after what is written), let be (やめる) and taken
// away; リンク put in by ＋ and by Enter (the list there at once), taken away by ×, the form shut by キャンセル. Dark and 320
// wide: as they are, no sideways scroll. And 目標, moved there on 2026-12-22 (「つみあげるページの目標タイルをつみかさねページに移して」),
// last: the days left to the goal due soonest, its next step checked there, its head opening 目標's page. No errors; the real notification server never asked (the records made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const W = require("../weather2/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const flat = (s) => (s ?? "").replace(/[\s  ]+/g, "");
// きょうのタイムライン at 14:15, 案C (2026-12-10, tsumilinec): the next big, the band's hours, the one to come after it (the
// plan over, on the band alone). (The minutes to it, 「あと45分」, taken out at the user's call, 2026-12-17, tools/REMOVED.md)
const LINE = "きょうのタイムライン15:00テストのToDo612182418:30夜の予定〜20:00";
const DAY = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const ORDER = "h3recs,tssum,h5since,h3streak,h3time,weather,h3line,h4memo,h5links,goal"; // (goal, 目標: 2026-12-22) (tssum, まとめ: 今週・今月・ことしのまとめ in one, 2026-12-10, tsumisum)
const MOVED = [["weather", "天気"], ["h3line", "きょうのタイムライン"], ["h4memo", "メモ"], ["h5links", "リンク"], ["goal", "目標"]];
// two plans today (one over), a ToDo at 15:00, a record (no つみかさね's empty card)
const DATA = {
  events: [{ id: "e1", date: DAY, title: "テストの予定", time: "10:00", endTime: "11:00", createdAt: T("2026-12-01", "09:00") }, { id: "e2", date: DAY, title: "夜の予定", time: "18:30", endTime: "20:00", createdAt: T("2026-12-01", "09:00") }],
  todos: [{ id: "t1", text: "テストのToDo", done: false, due: DAY, time: "15:00", createdAt: T("2026-12-01", "09:00") }],
  journal: [{ id: "2026-12-08", date: "2026-12-08", text: "書いた" }],
};
async function device(b, when, data, o = {}, hash = "tsumi") {
  const p = await phone(b, when, { deviceScaleFactor: 1, ...o });
  p.real = []; p.wx = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.context().route("https://api.open-meteo.com/**", (r) => { p.wx.push(r.request().url()); return r.fulfill(json(W.forecast())); });
  await p.context().route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json(W.air())));
  await p.context().route(/gsi\.go\.jp/, (r) => r.fulfill(json([])));
  await p.context().route(/firebase|googleapis|gstatic/, (r) => r.abort());
  await seed(p, data, hash); await wait(p, 1200);
  return p;
}
// つみかさね's tiles: their keys, and the four moved: name, head, width and left beside きょうの記録's, their words
const look = (p) => p.evaluate((MOVED) => {
  const box = document.getElementById("tsTiles"), first = box?.querySelector(':scope > .tile[data-tile="h3recs"]'), R = (e) => e.getBoundingClientRect();
  const fr = first ? R(first) : null;
  return { tab: document.documentElement.dataset.tab, order: box ? [...box.children].map((x) => x.dataset.tile).join() : null, side: document.documentElement.scrollWidth - innerWidth,
    tiles: MOVED.map(([k]) => { const t = box?.querySelector(`:scope > .tile[data-tile="${k}"]`); if (!t) return null; const r = R(t), h = t.querySelector(".tile-head");
      return { k, name: h?.querySelector(".lbl")?.textContent ?? null, button: h?.tagName === "BUTTON", wide: t.classList.contains("wide"), w: Math.round(r.width) - Math.round(fr.width), l: Math.round(r.left) - Math.round(fr.left), right: Math.round(r.right), text: t.innerText.replace(/[\s  ]+/g, "") }; }) };
}, MOVED);
const tileTxt = (p, k) => p.evaluate((k) => document.querySelector(`#tsTiles > .tile[data-tile="${k}"]`)?.innerText ?? null, k).then(flat);
const kept = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]")).find((x) => x.id === id) ?? null, { P, id });
const placed = (g) => !!g && g.order === ORDER && g.tiles.every((t, i) => t && t.name === MOVED[i][1] && t.wide && Math.abs(t.w) <= 1 && t.l === 0) && g.side <= 0;
(async () => {
  const b = await chromium.launch();

  // ---- 1–3. where they are: under the year's ring, in that order, each a whole row; 天気's head and きょうのタイムライン's
  // open their pages (buttons), メモ's and リンク's don't (as on つみあげる)
  const p = await device(b, new Date(T(DAY, "14:15")), DATA);
  const g = await look(p);
  ok(g.tab === "tsumi" && g.order === ORDER, "1. つみかさね's tiles: 天気・きょうのタイムライン・メモ・リンク・目標 under the year's ring, in that order", g.order);
  ok(placed(g), "2. each a whole row as きょうの記録 is, its name as on つみあげる", g.tiles);
  ok(g.tiles[0]?.button && g.tiles[1]?.button && !g.tiles[2]?.button && !g.tiles[3]?.button && g.tiles[4]?.button, "3. 天気's, きょうのタイムライン's and 目標's heads open their pages; メモ's and リンク's are names alone", g.tiles.map((t) => t && t.button));

  // ---- 4–5. きょうのタイムライン (案C since 2026-12-10, tsumilinec): the ToDo next, big, the minutes to it; the plan to come
  // under it; the one over faded on the band alone; its head opening the calendar at today
  const ln = await tileTxt(p, "h3line");
  ok(ln === LINE, "4. きょうのタイムライン: the next big (no minutes to it, 2026-12-17), the one to come under it", ln);
  ok(await p.$$eval('#tsTiles > .tile[data-tile="h3line"] .h3-day-blk', (l) => l.map((x) => x.classList.contains("past")).join() === "true,false"), "4. the one over faded (on the band)");
  await p.click('#tsTiles > .tile[data-tile="h3line"] .tile-head'); await wait(p, 900);
  const cal = await p.evaluate(() => ({ tab: document.documentElement.dataset.tab, month: document.getElementById("calMonthName")?.textContent ?? null }));
  ok(cal.tab === "calendar" && /12月/.test(cal.month || ""), "5. its head: the calendar, at today's month", cal);
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 900);

  // ---- 6–10. メモ
  ok(await tileTxt(p, "h4memo") === "メモ書く", "6. メモ with nothing written: 書く alone", await tileTxt(p, "h4memo"));
  await p.click('#tsTiles .tile[data-tile="h4memo"] .h4-memo-write'); await wait(p, 300);
  const f0 = await p.evaluate(() => { const f = document.getElementById("h4MemoIn"); return { focus: document.activeElement === f, tab: document.documentElement.dataset.tab, in: !!f?.closest("#tsTiles") }; });
  ok(f0.focus && f0.in && f0.tab === "tsumi", "7. 書く: its field on つみかさね's page, the caret in it", f0);
  await p.keyboard.type("テストのメモ"); await p.keyboard.press("Enter"); await p.keyboard.type("2行目");
  await p.click("#tsTiles .h4-memo-save"); await wait(p, 400);
  const m1 = { text: await tileTxt(p, "h4memo"), kept: (await kept(p, "h4memo"))?.text ?? null };
  ok(m1.text === "メモテストのメモ2行目なおす消す" && m1.kept === "テストのメモ\n2行目", "8. 保存: written on the tile and kept, なおす and 消す under it", m1);
  await p.click('#tsTiles .tile[data-tile="h4memo"] .h4-memo-write'); await wait(p, 300);
  const f1 = await p.evaluate(() => { const f = document.getElementById("h4MemoIn"); return { focus: document.activeElement === f, value: f?.value ?? null, at: f?.selectionStart, len: f?.value.length }; });
  ok(f1.focus && f1.value === "テストのメモ\n2行目" && f1.at === f1.len, "9. なおす: what is written in the field, the caret after it", f1);
  await p.keyboard.type("（書きかけ）");
  // (the page drawn again meanwhile, as the app is brought back: the field and what is typed left as they are)
  await p.evaluate(() => { const b = document.querySelector('#tsTiles .tile[data-tile="h4memo"]'); b.dataset.mark = "1"; });
  await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await wait(p, 400);
  const f2 = await p.evaluate(() => ({ same: document.querySelector('#tsTiles .tile[data-tile="h4memo"]')?.dataset.mark === "1", value: document.getElementById("h4MemoIn")?.value ?? null }));
  ok(f2.same && f2.value === "テストのメモ\n2行目（書きかけ）", "9. being typed in: left as it is while the page is drawn again", f2);
  await p.click('#tsTiles .tile[data-tile="h4memo"] .h3-btns .link-btn'); await wait(p, 400);
  ok(await tileTxt(p, "h4memo") === "メモテストのメモ2行目なおす消す" && (await kept(p, "h4memo"))?.text === "テストのメモ\n2行目", "10. やめる: as it was, what was typed let go", await tileTxt(p, "h4memo"));
  await p.click("#tsTiles .h4-memo-clear"); await wait(p, 400);
  ok(await tileTxt(p, "h4memo") === "メモ書く" && !(await kept(p, "h4memo")), "10. 消す: 書く alone again, nothing kept", await tileTxt(p, "h4memo"));

  // ---- 11–14. リンク
  ok(await tileTxt(p, "h5links") === "リンク" && !!(await p.$('#tsTiles .tile[data-tile="h5links"] .h5-plus')), "11. リンク with none: its ＋ alone", await tileTxt(p, "h5links"));
  await p.click('#tsTiles .tile[data-tile="h5links"] .h5-edit-btn'); await wait(p, 300);
  ok(await p.evaluate(() => document.activeElement?.id === "h5LinkName" && !!document.activeElement.closest("#tsTiles")), "12. ＋: its form on つみかさね's page, the caret in 名前");
  await p.fill("#h5LinkName", "れい"); await p.fill("#h5LinkUrl", "example.com"); await p.click("#tsTiles .h5-add-go"); await wait(p, 400);
  const rows = () => p.$$eval('#tsTiles .tile[data-tile="h5links"] .h5-link-rows li', (l) => l.map((x) => x.innerText.replace(/[\s  ]+/g, "")));
  const r1 = await rows();
  ok(JSON.stringify(r1) === '["れいexample.com/"]' && (await p.inputValue("#h5LinkName")) === "" && (await p.inputValue("#h5LinkUrl")) === "", "12. ＋ pressed: the link in the list at once, the fields empty", r1);
  await p.fill("#h5LinkName", "ふたつめ"); await p.fill("#h5LinkUrl", "https://example.org/a"); await p.press("#h5LinkUrl", "Enter"); await wait(p, 400);
  const r2 = await rows(), k2 = (await kept(p, "h5links"))?.items?.map((x) => x.name + " " + x.url) ?? null;
  ok(JSON.stringify(r2) === '["れいexample.com/","ふたつめexample.org/a"]' && JSON.stringify(k2) === '["れい https://example.com/","ふたつめ https://example.org/a"]', "13. Enter in アドレス: put in, in the list at once, kept", { r2, k2 });
  await p.click('#tsTiles .tile[data-tile="h5links"] .h5-del'); await wait(p, 400);
  ok(JSON.stringify(await rows()) === '["ふたつめexample.org/a"]', "13. ×: that one gone from the list at once", await rows());
  await p.fill("#h5LinkName", "やめるもの"); await p.click('#tsTiles .tile[data-tile="h5links"] .h5-done'); await wait(p, 400);
  const lk = await p.$$eval('#tsTiles .tile[data-tile="h5links"] a.h5-link', (l) => l.map((a) => [a.textContent, a.getAttribute("href"), a.target]));
  ok(JSON.stringify(lk) === '[["ふたつめ","https://example.org/a","_blank"]]' && (await tileTxt(p, "h5links")) === "リンクふたつめ編集" && !(await p.$("#h5LinkName")), "14. キャンセル: the form shut, the link there (what was typed let go), 編集 under it", { lk, t: await tileTxt(p, "h5links") });
  ok(placed(await look(p)), "14. the four as they were placed");
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 15–17. 天気: 天気を出す with no place; pressed, the place got and the day's weather on the tile there, the week
  // under it (a whole row); its head opening 天気's page over つみかさね
  const w = await device(b, new Date(T(W.DAY, "10:00")), DATA, { geolocation: { latitude: 35.01, longitude: 135.02 }, permissions: ["geolocation"] });
  ok(await tileTxt(w, "weather") === "天気天気を出す" && !w.wx.length, "15. 天気 with no place: 天気を出す alone, nothing asked", await tileTxt(w, "weather"));
  await w.click('#tsTiles .tile[data-tile="weather"] .wx-ask'); await wait(w, 1500);
  const wt = await tileTxt(w, "weather"), wk = await w.$$eval('#tsTiles .tile[data-tile="weather"] .wx-week li', (l) => l.filter((x) => x.getClientRects().length > 0).length);
  ok(wt.startsWith("天気雨16°/8°降水確率70%") && wk === 7 && w.wx.length >= 1 && (await w.evaluate(() => document.documentElement.dataset.tab)) === "tsumi", "16. 天気を出す: the day's weather on the tile on つみかさね's page, the week under it", { wt, wk, asked: w.wx.length });
  await w.click('#tsTiles .tile[data-tile="weather"] .tile-head'); await wait(w, 1200);
  const sh = await w.evaluate(() => ({ title: document.getElementById("sheetTitle")?.textContent ?? null, open: !!document.querySelector("dialog[open]"), tab: document.documentElement.dataset.tab }));
  ok(sh.title === "天気" && sh.open && sh.tab === "tsumi", "17. its head: 天気's page, over つみかさね", sh);
  ok(!w.errs.length && !w.real.length, "no page errors there, the real notification server never asked", { errs: w.errs, real: w.real });

  // ---- 18. dark: as they are
  const d = await device(b, new Date(T(DAY, "14:15")), DATA, { colorScheme: "dark" });
  const dg = await look(d);
  ok(placed(dg) && dg.tiles[1].text === LINE, "18. dark: as they are", dg);
  ok(!d.errs.length && !d.real.length, "no page errors there, the real notification server never asked", { errs: d.errs, real: d.real });

  // ---- 19. 320 wide: within the page, no sideways scroll
  const n = await device(b, new Date(T(DAY, "14:15")), DATA, { viewport: { width: 320, height: 700 } });
  const ng = await look(n);
  ok(placed(ng) && ng.tiles.every((t) => t.right <= 320), "19. 320 wide: as they are, within the page, no sideways scroll", ng);
  ok(!n.errs.length && !n.real.length, "no page errors there, the real notification server never asked", { errs: n.errs, real: n.real });

  // ---- 20–22. 目標 (2026-12-22): the goal due soonest, its days left and its next step, checked on the tile; its head
  const cell = (t, d) => ({ t, ...(d ? { d: true, at: T("2026-12-05", "09:00") } : {}) });
  const GOALS = [{ id: "g1", title: "例の目標A", deadline: "2026-12-19", criterion: "例の基準", depth: 1, mandala: [cell("例のマス1", 1), cell("例のマス2"), cell("例のマス3")], done: false, createdAt: T("2026-12-01", "09:00") },
    { id: "g2", title: "例の目標B", deadline: "2027-03-31", criterion: "例の基準", depth: 1, mandala: [cell("例のマス4")], done: false, createdAt: T("2026-12-01", "09:00") }];
  const go = await device(b, new Date(T(DAY, "14:15")), { ...DATA, goals: GOALS });
  const gt = await tileTxt(go, "goal");
  ok(gt === "目標10日「例の目標A」の期限まで例のマス2次の一歩・例の目標A", "20. 目標: the days left to the goal due soonest, and its next step", gt);
  await go.click('#tsTiles .tile[data-tile="goal"] .gl-tile .rt-row'); await wait(go, 700);
  const cells = await go.evaluate((P) => JSON.parse(localStorage.getItem(P + "goals")).find((x) => x.id === "g1").mandala.map((c) => !!c?.d), P);
  ok(JSON.stringify(cells.slice(0, 3)) === "[true,true,false]" && (await tileTxt(go, "goal")).includes("例のマス3次の一歩"), "21. the step pressed: done, the next one on the tile", { cells, t: await tileTxt(go, "goal") });
  await go.click('#tsTiles .tile[data-tile="goal"] .tile-head'); await wait(go, 900);
  ok((await go.evaluate(() => document.documentElement.dataset.tab)) === "goal", "22. its head: 目標's page");
  ok(!go.errs.length && !go.real.length, "no page errors there, the real notification server never asked", { errs: go.errs, real: go.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
