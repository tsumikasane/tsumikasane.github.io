// カレンダー (the user's call, 2026-12-09: 「カレンダーの設定にある「最近削除した予定」の機能を削除して」): the gear's
// 最近削除した予定（○件）, at its foot — pressed, 記録's 最近削除した項目 with the plans alone, back to the calendar from there —
// taken out, the whole of it: no button, no card, no words of it in the gear, a plan deleted or not. The gear's foot:
// 家計簿のバイト, its last, nothing after it. The plans deleted kept: a plan deleted now (この予定を削除, pressed twice) goes
// to 記録's 最近削除した項目 as before, with the one deleted before; put back (戻す) from there, it is a plan again, on its
// day. The other plans as they were. Dark and 320 wide: the same foot, no sideways scroll. No page errors; the real
// notification server never asked. (The plans here are made up)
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
const FOOT = ["h3:家計簿のバイト", "cjBox"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const openDayOf = async (p, md) => { await p.evaluate((md) => [...document.querySelectorAll(".cal-day")].find((x) => x.getAttribute("aria-label").startsWith(md)).click(), md); await wait(p, 800); };
const dayList = (p) => p.evaluate(() => document.getElementById("calDayList")?.innerText.replace(/\s+/g, " ").trim() ?? "");
// the gear: anything of 最近削除した予定 in it, and its foot from 家計簿のバイト down (each shown one, with the room above it)
const gear = (p) => p.evaluate(() => {
  const group = document.getElementById("labelsGroup"), sheet = document.getElementById("daySheet"), shown = (x) => x.getClientRects().length > 0;
  const kids = [...group.children].filter(shown), i = kids.findIndex((x) => x.matches("h3.group-head") && x.textContent === "家計簿のバイト");
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const last = kids[kids.length - 1];
  return { open: sheet.open, heads: [...sheet.querySelectorAll("h3.group-head")].map((h) => h.textContent),
    there: !!document.querySelector("#cal9Trash, .cal9-trash"), said: (sheet.innerText.match(/最近削除[^\n]*/) || [null])[0],
    foot: i < 0 ? [] : kids.slice(i).map((x, k, a) => ({ what: x.matches("h3") ? "h3:" + x.textContent : x.id || x.className, gap: k ? gapOf(a[k - 1], x) : null })),
    last: last ? (last.id || last.className) : null, under: last ? Math.round(group.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null,
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
});
const footOk = (g) => J(g.foot.map((x) => x.what)) === J(FOOT) && g.last === "cjBox" && g.under <= 1;
// 記録's 最近削除した項目: shown, what it is called, its rows
const bin = (p) => p.evaluate(() => ({ shown: !document.getElementById("sec-trash").hidden, what: document.querySelector("#sec-trash .page-mark")?.getAttribute("aria-label") ?? null,
  rows: [...document.querySelectorAll("#trashList li[data-key]")].map((li) => li.innerText.replace(/\s+/g, " ").trim()) }));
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

  // 1–2. the gear, a plan deleted before: no 最近削除した予定; its foot 家計簿のバイト, the last
  await p.click("#calSettings"); await wait(p, 900);
  let g = await gear(p);
  ok(g.open && !g.there && !g.said, "1. the gear (a plan deleted before): no 最近削除した予定 (no button, no card, no words)", { there: g.there, said: g.said });
  ok(footOk(g), "2. the gear's foot: 家計簿のバイト, the last, nothing after it", { foot: g.foot, last: g.last, under: g.under });
  await closeSheet(p);

  // 3. a plan deleted now (この予定を削除, pressed twice): out of the plans, into 最近削除した項目; the gear still without it
  await openDayOf(p, "12月15日");
  await p.locator("#calDayList .row-btn", { hasText: "歯医者" }).first().click(); await wait(p, 800);
  if (!(await p.isVisible("#edDelete"))) { await p.locator("#daySheet button", { hasText: "編集" }).first().click(); await wait(p, 700); }
  await p.click("#edDelete"); await wait(p, 250); await p.click("#edDelete"); await wait(p, 800);
  await closeSheet(p);
  const del = (await ls(p, "deleted")).find((x) => x.store === "events" && x.rid === "e1");
  ok(!(await ls(p, "events")).some((e) => e.id === "e1") && del?.data?.title === "歯医者", "3. 歯医者 deleted: out of the plans, into 最近削除した項目", { del });
  await p.click("#calSettings"); await wait(p, 900);
  g = await gear(p);
  ok(!g.there && !g.said && footOk(g), "3. the gear after it: still no 最近削除した予定, the same foot", { there: g.there, said: g.said, foot: g.foot.map((x) => x.what) });
  await closeSheet(p);

  // 4. 記録's 最近削除した項目: the two plans deleted there
  await p.evaluate(() => document.getElementById("trashBtn").click()); await wait(p, 900);
  let t = await bin(p);
  ok(t.shown && t.what === "最近削除した項目" && ["研究発表", "歯医者"].every((w) => t.rows.some((r) => r.includes(w))), "4. 記録's 最近削除した項目: 研究発表 and 歯医者 there", t);

  // 5. 歯医者 put back (戻す): a plan again, out of 最近削除した項目, on its day
  await p.locator("#trashList li[data-key]", { hasText: "歯医者" }).locator("button", { hasText: "戻す" }).first().click(); await wait(p, 900);
  const back = (await ls(p, "events")).find((e) => e.id === "e1"), left = (await ls(p, "deleted")).filter((x) => x.store === "events").map((x) => x.rid);
  ok(back?.title === "歯医者" && back.date === "2026-12-15" && J(left) === '["x1"]', "5. 歯医者 put back: a plan again, out of 最近削除した項目 (研究発表 still there)", { back, left });
  await p.goto(URL0 + "#calendar"); await p.reload(); await wait(p, 900);
  await openDayOf(p, "12月15日");
  ok((await dayList(p)).includes("歯医者"), "5. on 12月15日 again", await dayList(p));
  await closeSheet(p);

  // 6. the other plans as they were
  ok(J((await ls(p, "events")).find((e) => e.id === "e2")) === J(EVENTS[1]), "6. 英会話 as it was", (await ls(p, "events")).find((e) => e.id === "e2"));
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // 7. dark, 320 wide: the same foot, no sideways scroll
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await p.click("#calSettings"); await wait(p, 900);
  await p.locator("#cjBox").scrollIntoViewIfNeeded(); await wait(p, 300);
  g = await gear(p);
  ok(!g.there && !g.said && footOk(g) && !g.wide, "7. dark, 320 wide: no 最近削除した予定, the same foot, no sideways scroll", { there: g.there, said: g.said, foot: g.foot.map((x) => x.what), last: g.last, under: g.under, wide: g.wide });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + (e && e.stack || e)); process.exit(1); });
