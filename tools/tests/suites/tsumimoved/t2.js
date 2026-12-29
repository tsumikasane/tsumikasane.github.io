// つみあげる after 天気・きょうのタイムライン・メモ・リンク went to つみかさね's page (the user's calls, 2026-12-09), and 同期する・
// 読み込む there too (「同期する・読み込むタイルをつみかさねページのほうに移して」): the four on neither part of つみあげる (まだ nor
// 完了), nor in the gear's つみあげるのタイル, nor brought back by タイルの見本 (シンプル now ToDo alone, 予定とToDo ToDo and
// バイト, ぜんぶ every tile つみあげる has); their keys left in the saved order, hidden, size, fold or 完了 passed over, つみあげる
// as before and the four on つみかさね's page still. With no records at all, 同期する・読み込む on つみかさね's page, under the
// stairs and over its tiles, ファイルから読み込む opening the file picker as before; none on つみあげる; with a record, none.
// The notification for the morning's weather (#weather): 天気's page over つみかさね. 320 wide: no sideways scroll. No
// errors; the real notification server never asked (the records made up)
// (家計簿's, 予算の残り's and バイト's tiles in one, お金, since the user's call, 2026-12-10, homeokane: 予定とToDo ToDo and お金;
// 予算の残り's key in the saved order, お金 in its place, before 睡眠 as saved, seen in the gear's list)
const { chromium } = require("playwright");
const { phone, seed } = require("./lib");
const { allTiles } = require("../homeparts/parts");
const W = require("../weather2/data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify, wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const KEYS = ["weather", "h3line", "h4memo", "h5links", "goal"], NAMES = ["天気", "きょうのタイムライン", "メモ", "リンク", "目標"], ALWAYS = ["tomorrow", "prep", "missed", "h5yday"];
const ONE = { journal: [{ id: "2026-12-08", date: "2026-12-08", text: "書いた" }] };
async function device(b, data = {}, o = {}, hash = "home", when = new Date(T(DAY, "14:15"))) {
  const p = await phone(b, when, { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.context().route("https://api.open-meteo.com/**", (r) => r.fulfill(json(W.forecast())));
  await p.context().route("https://air-quality-api.open-meteo.com/**", (r) => r.fulfill(json(W.air())));
  await p.context().route(/gsi\.go\.jp/, (r) => r.fulfill(json([])));
  await p.context().route(/firebase|googleapis|gstatic/, (r) => r.abort());
  await seed(p, data, hash); await wait(p, 1200);
  return p;
}
const tab = (p, k) => p.click(`.menu button[data-tab="${k}"]`).then(() => wait(p, 900));
const onTs = (p) => p.$$eval("#tsTiles > .tile", (l) => l.map((t) => t.dataset.tile).slice(-5).join());
// the gear's つみあげるのタイル: the tiles' rows, the sets' words; a set pressed, つみあげる's tiles then
async function gear(p) {
  await p.click("#homeSettings"); await wait(p, 700);
  return p.evaluate((NAMES) => ({ keys: [...document.querySelectorAll("#tileList li[data-key]")].map((x) => x.dataset.key),
    named: NAMES.filter((n) => [...document.querySelectorAll("#tileList li")].some((li) => li.textContent.replace(/\s+/g, "").includes(n))),
    sets: [...document.querySelectorAll("#h5Set [data-set]")].map((x) => x.textContent.replace(/\s+/g, "")) }), NAMES);
}
const shut = async (p) => { await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await wait(p, 700); };
async function set(p, id) { await p.click("#homeSettings"); await wait(p, 700); await p.click(`#h5Set [data-set="${id}"]`); await wait(p, 500); await shut(p); return allTiles(p); }
// つみかさね's empty card: shown, where (its page, after the stairs' card and before the tiles), its name and buttons; on
// つみあげる's page, the card or its name showing
const empty = (p) => p.evaluate(() => {
  const x = document.getElementById("emptyHint"), ts = document.getElementById("tsTiles"), st = document.querySelector("#sec-tsumi .tsumi-card"), home = document.getElementById("sec-home");
  return { tab: document.documentElement.dataset.tab, shown: !!x && !x.hidden && x.getClientRects().length > 0, page: x?.closest("section")?.id ?? null,
    afterStairs: !!st && !!x && !!(st.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING), beforeTiles: !!ts && !!x && !!(x.compareDocumentPosition(ts) & Node.DOCUMENT_POSITION_FOLLOWING),
    name: x?.querySelector("strong")?.textContent ?? null, file: !!x && !document.getElementById("emptyImport").hidden && document.getElementById("emptyImport").textContent === "ファイルから読み込む",
    onHome: !!home?.querySelector("#emptyHint") || (home?.innerText || "").includes("同期する・読み込む"), side: document.documentElement.scrollWidth - innerWidth };
});
(async () => {
  const b = await chromium.launch();

  // ---- 1–3. つみあげる: the four on neither part, not in the gear's list; タイルの見本's words
  const p = await device(b, ONE);
  const all = await allTiles(p), gr = await gear(p);
  ok(all.length >= 5 && KEYS.every((k) => !all.includes(k)), "1. つみあげる: 天気・きょうのタイムライン・メモ・リンク・目標 on neither まだ nor 完了", all);
  ok(gr.keys.length >= 5 && gr.keys.includes("todo") && gr.keys.includes("okane") && KEYS.every((k) => !gr.keys.includes(k)) && !gr.named.length, "2. the gear's つみあげるのタイル: none of the five", gr);
  ok(J(gr.sets) === J(["シンプルToDo", "ToDoとお金ToDo・お金", "記録をしっかりToDo・日記・勉強・ダイエット・ルーティーン・お金", "ぜんぶすべてのタイルを出す"]), "3. タイルの見本: シンプル ToDo, ToDoとお金 ToDo・お金 (予定とToDo before 2026-12-19) (天気 and きょうのタイムライン gone from their words; お金 since 2026-12-10)", gr.sets);
  await shut(p);

  // ---- 4–6. the sets pressed: none of the four comes back
  const simple = await set(p, "simple");
  ok(simple.includes("todo") && simple.every((k) => k === "todo" || ALWAYS.includes(k)), "4. シンプル: ToDo (and those that come when they have something to say)", simple);
  const plan = await set(p, "plan");
  ok(plan.includes("todo") && plan.every((k) => ["todo", "okane", ...ALWAYS].includes(k)), "5. ToDoとお金 (予定とToDo before 2026-12-19): ToDo and お金", plan);
  const every = await set(p, "all");
  // (six since 睡眠's was taken out, the user's call, 2026-12-29; seven since きょうの運動 went into ダイエット, 2026-12-22; eight before)
  ok(every.length >= 6 && every.includes("todo") && every.includes("okane") && every.includes("diet") && ["h4sleep", "move", ...KEYS].every((k) => !every.includes(k)), "6. ぜんぶ: every tile back, the five (nor きょうの運動, 睡眠) not among them", every);
  await tab(p, "tsumi");
  ok(await onTs(p) === KEYS.join(), "6. on つみかさね's page still", await onTs(p));
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 7. their keys kept from before (first in the saved order, hidden, sizes, folded, in 完了): passed over
  const KEEP = [{ id: "home", order: ["weather", "h4memo", "goal", "todo", "h3line", "h5links", "h3spend", "h4sleep"], hidden: ["h4memo", "h3line", "goal"], size: { weather: "wide", h5links: "wide" }, fold: ["h5links"], updatedAt: T(DAY, "09:00") },
    { id: "homeDone", day: DAY, keys: ["weather", "h3line", "h4memo", "goal"], updatedAt: T(DAY, "09:30") }];
  const q = await device(b, { ...ONE, settings: KEEP });
  const qa = await allTiles(q), qg = (await gear(q)).keys.filter((k) => !ALWAYS.includes(k)), ix = (k) => qg.indexOf(k); // (the gear's list: those that come when they have something to say first, then the saved order)
  await shut(q);
  ok(qa.length >= 5 && qa[0] === "todo" && qa.includes("okane") && ix("todo") === 0 && ix("okane") > 0 && ix("h4sleep") < 0 && KEYS.every((k) => !qa.includes(k) && !qg.includes(k)), "7. kept from before: passed over, つみあげる as before (ToDo first, the saved order kept: お金 in 予算の残り's place, in the gear's list; 睡眠's key passed over too)", { qa, qg });
  await tab(q, "tsumi");
  ok(await onTs(q) === KEYS.join(), "7. the five on つみかさね's page", await onTs(q));
  ok(!q.errs.length && !q.real.length, "no page errors there, the real notification server never asked", { errs: q.errs, real: q.real });

  // ---- 8–10. no records at all: 同期する・読み込む on つみかさね's page, under the stairs, over the tiles; ファイルから読み込む:
  // the file picker; none on つみあげる; with a record, none
  const e = await device(b, {}, {}, "tsumi");
  const e1 = await empty(e);
  ok(e1.tab === "tsumi" && e1.shown && e1.page === "sec-tsumi" && e1.afterStairs && e1.beforeTiles && e1.name === "同期する・読み込む" && e1.file && e1.side <= 0, "8. no records: 同期する・読み込む on つみかさね's page, under the stairs and over the tiles", e1);
  const [fc] = await Promise.all([e.waitForEvent("filechooser", { timeout: 4000 }).catch(() => null), e.click("#emptyImport")]);
  ok(!!fc, "9. ファイルから読み込む: the file picker, as before");
  await shut(e);
  await tab(e, "home");
  const e2 = await empty(e);
  ok(e2.tab === "home" && !e2.onHome && !e2.shown, "10. つみあげる: no such card", e2);
  const r = await device(b, ONE, {}, "tsumi");
  ok(!(await empty(r)).shown, "10. a record kept: none on つみかさね's page either", await empty(r));
  const n = await device(b, {}, { viewport: { width: 320, height: 700 } }, "tsumi");
  const n1 = await empty(n);
  ok(n1.shown && n1.afterStairs && n1.beforeTiles && n1.side <= 0, "10. 320 wide: the card there, no sideways scroll", n1);
  ok([e, r, n].every((x) => !x.errs.length && !x.real.length), "no page errors there, the real notification server never asked", [e, r, n].map((x) => ({ errs: x.errs, real: x.real })));

  // ---- 11. the morning's weather notification (#weather): 天気's page, over つみかさね
  const w = await device(b, { ...ONE, wxPlace: { lat: 35.01, lon: 135.02, at: T("2026-11-01", "09:00") } }, {}, "weather", new Date(T(W.DAY, "07:00")));
  const sh = await w.evaluate(() => ({ title: document.getElementById("sheetTitle")?.textContent ?? null, open: !!document.querySelector("dialog[open]"), tab: document.documentElement.dataset.tab }));
  ok(sh.title === "天気" && sh.open && sh.tab === "tsumi", "11. #weather: 天気's page over つみかさね (where its tile is)", sh);
  ok(!w.errs.length && !w.real.length, "no page errors there, the real notification server never asked", { errs: w.errs, real: w.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
