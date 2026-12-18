// カレンダー (the user's call, 2026-12-09: 「授業の時間割の「出欠\n授業の予定を開くと、その回の出席・遅刻・欠席をつけられます。
// 授業を選んで「休める回数」を入れると、あと何回休めるかが出ます。」の文言を削除して」): in 授業の時間割 (the sheet opened from
// the calendar's gear), 出欠's words taken out, and 出欠 itself while no class has counts to go under it — the words alone: a
// turn marked 出席・遅刻・欠席 in its class's plan, 休める回数 in the class's own fields and the classes' counts under 出欠 all
// kept. In the sheet: with no class, and with a class with neither 休める回数 nor a turn marked, neither 出欠 nor any of the
// words; 時間割を文字で送る・画像で送る・印刷 (a gap apart from what was over them) taken out since (印刷 2026-12-16, the other two
// 2026-12-18): their card not there. 休める回数 3 put in: 出欠 back, over the class's counts (月1 統計学 … あと 3回 休めます), none of the words still, the card
// under it apart from it. A past turn (12月7日（月）) opened: 出欠（12/7）, 出席・遅刻・欠席 and これまで as before; 欠席 pressed:
// これまで's counts move on (欠席 1回・あと 2回), and the counts under 出欠 the same. After a reload, and dark at 320 wide: the
// same, nothing in the sheet going out sideways. No page errors; the real notification server never asked. (The class's name
// is made up; the term and the periods' times are the app's own, read off the sheet where needed, not written here)
const { chromium } = require("playwright");
const { P, URL0, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = (x) => JSON.stringify(x);
const today = "2026-12-09", PAST = "2026-12-07";
const LABELS = [{ id: "l1", name: "ゼミ", color: "blue", createdAt: T0 }];
const EVENTS = [{ id: "e1", title: "研究発表", date: "2026-12-15", time: "19:00", endTime: "20:00", labelId: "l1", createdAt: T0 }];
// the words taken out, piece by piece
const WORDS = ["授業の予定を開くと", "その回の出席・遅刻・欠席をつけられます", "授業を選んで", "「休める回数」を入れると", "あと何回休めるかが出ます"];
const MORE = ["cal8TTShare", "cal15TTImg"]; // (時間割を印刷, cal18TTPrint: taken out at the user's call, 2026-12-16, tools/REMOVED.md)
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
const closeSheet = async (p) => { for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
const openTT = async (p) => {
  await p.click("#calSettings"); await wait(p, 900);
  await p.locator("#calTTOpen").scrollIntoViewIfNeeded(); await p.click("#calTTOpen"); await wait(p, 900);
};
// 時限の時刻を変える opened or closed
const times = async (p, open) => {
  if ((await p.evaluate(() => !!document.querySelector("#calPanelBody details.tt-times")?.open)) !== open) { await p.click("#calPanelBody details.tt-times > summary"); await wait(p, 400); }
};
// the sheet 授業の時間割: its words, 出欠 and the classes' counts under it, the card of 送る・印刷 and how far it is from what is
// over it, and anything in the sheet going out sideways
const sheet = (p) => p.evaluate(({ WORDS, MORE }) => {
  const s = document.getElementById("daySheet"), body = document.getElementById("calPanelBody");
  const shown = (x) => !!x && x.getClientRects().length > 0, sr = s.getBoundingClientRect();
  const kids = [...body.children].filter(shown);
  const head = kids.find((x) => x.matches("h3") && x.textContent.trim() === "出欠"), list = head ? kids[kids.indexOf(head) + 1] : null;
  const share = document.getElementById("cal8TTShare")?.closest(".card"), i = kids.indexOf(share), over = i > 0 ? kids[i - 1] : null;
  return { open: s.open, title: document.getElementById("sheetTitle")?.textContent ?? null,
    said: WORDS.filter((w) => s.innerText.includes(w)), att: !!head,
    rows: list && list.matches("ul.list") ? [...list.children].map((x) => x.innerText.replace(/\s+/g, " ").trim()) : null,
    periods: body.querySelectorAll(".tt-card .tt-grid .tt-p").length, times: body.querySelector("details.tt-times > summary")?.textContent ?? null,
    more: MORE.filter((id) => shown(document.getElementById(id))),
    over: over ? over.tagName.toLowerCase() + "." + [...over.classList].join(".") : null,
    gap: share && over ? Math.round(share.getBoundingClientRect().top - over.getBoundingClientRect().bottom) : null,
    wide: document.documentElement.scrollWidth > innerWidth || [...body.querySelectorAll("*")].filter(shown).some((x) => { const r = x.getBoundingClientRect(); return r.right > sr.right + 0.5 || r.left < sr.left - 0.5; }) };
}, { WORDS, MORE });
const kept = (t) => t.open && t.title === "授業の時間割" && t.periods > 0 && t.times === "時限の時刻を変える";
// (時間割を文字で送る・画像で送る taken out at the user's call, 2026-12-18, tools/REMOVED.md: their card, a gap apart from what
// was over it, gone; checked as gone)
const apart = (t) => !t.more.length && t.gap === null && t.over === null;
// the plan opened: 出欠（M/D）, the three buttons, which is pressed, and これまで
const plan = (p) => p.evaluate(() => {
  const c = document.querySelector(".cal3-att"), seg = c ? [...c.querySelectorAll(".cal3-att-seg button")] : [];
  return c ? { head: c.previousElementSibling?.textContent ?? null, seg: seg.map((x) => x.textContent), pressed: seg.filter((x) => x.getAttribute("aria-pressed") === "true").map((x) => x.textContent),
    sub: c.querySelector("p.sub")?.innerText.replace(/\s+/g, " ").trim() ?? "" } : null;
});
const notYet = (x) => Number((/まだつけていない (\d+)回/.exec(x?.sub || "") || [])[1]);
// the term's first Monday (the class's first turn), counted in UTC so the day never slips
const firstMonday = (from) => { const [y, m, d] = from.split("-").map(Number), x = new Date(Date.UTC(y, m - 1, d)); while (x.getUTCDay() !== 1) x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS }, "calendar"); await wait(p, 900);
  return p;
}
// a class put in: 月曜 1限, 統計学; and its 休める回数
const putIn = async (p) => { await p.click("#tt-1-1"); await wait(p, 300); await p.fill("#ttName", "統計学"); await p.click("#ttSave"); await wait(p, 800); };
const limit = async (p, n) => {
  await p.click("#tt-1-1"); await wait(p, 300);
  const row = await p.evaluate(() => document.getElementById("ttLimit")?.closest("form")?.innerText.includes("休める回数") ?? false);
  await p.fill("#ttLimit", String(n)); await p.click("#ttSave"); await wait(p, 800);
  return row;
};

(async () => {
  const b = await chromium.launch();
  const errs = [], real = [];
  let p = await device(b);

  // 1. no class: neither 出欠 nor any of its words
  await openTT(p);
  const term = await p.evaluate(() => ({ from: document.getElementById("ttFrom").value, to: document.getElementById("ttTo").value }));
  let t = await sheet(p);
  ok(kept(t) && !t.said.length && !t.att && !t.more.length, "1. no class: neither 出欠 nor any of its words (授業の予定を開くと…あと何回休めるかが出ます); the timetable and 時限の時刻を変える kept",
    { said: t.said, att: t.att, more: t.more, periods: t.periods, times: t.times });

  // 2–3. a class (統計学), neither 休める回数 nor a turn marked: the same; 送る・印刷 apart from 時限の時刻を変える, closed and opened
  await putIn(p);
  const said = await toast(p);
  t = await sheet(p);
  ok(said.includes("月曜 1限に「統計学」を入れました") && kept(t) && !t.said.length && !t.att && apart(t),
    "2. a class, nothing marked: neither 出欠 nor its words; 時間割を文字で送る・画像で送る・印刷 not there (taken out)", { said, words: t.said, att: t.att, more: t.more, over: t.over, gap: t.gap });
  await times(p, true);
  const t3 = await sheet(p);
  await times(p, false);
  ok(!t3.said.length && !t3.att && apart(t3), "3. 時限の時刻を変える opened: 送る・印刷's card not there (taken out)", { over: t3.over, gap: t3.gap });

  // 4–5. 休める回数 3: 出欠 back, over the class's counts; none of the words still; the card under it apart from it
  const lim = await limit(p, 3);
  t = await sheet(p);
  const row = (t.rows || [])[0] || "";
  ok(lim && t.att && t.rows?.length === 1 && row.startsWith("月1 統計学") && row.includes("出席 0回") && row.includes("欠席 0回") && row.includes("あと 3回 休めます") && !t.said.length,
    "4. 休める回数 3 (its own field kept): 出欠 back, over 月1 統計学 … あと 3回 休めます; none of the words", { lim, att: t.att, rows: t.rows, said: t.said });
  ok(apart(t) && t.att, "5. the classes' counts; 送る・印刷's card not there (taken out)", { over: t.over, gap: t.gap });
  await closeSheet(p);

  // 6–8. a past turn (12月7日（月）) opened: 出欠（12/7）, 出席・遅刻・欠席 and これまで as before; 欠席 pressed: the counts move on,
  // in the plan and under 出欠
  const turn = term.from <= PAST && PAST <= term.to && firstMonday(term.from) <= PAST;
  await p.evaluate((d) => [...document.querySelectorAll(".cal-day")].find((x) => (x.getAttribute("aria-label") || "").startsWith(d)).click(), "12月7日"); await wait(p, 800);
  await p.locator("#calDayList .row-btn", { hasText: "統計学" }).first().click(); await wait(p, 800);
  const before = await plan(p);
  ok(turn && before && before.head === "出欠（12/7）" && J(before.seg) === J(["出席", "遅刻", "欠席"]) && !before.pressed.length && before.sub.startsWith("これまで：") && before.sub.includes("欠席 0回") && before.sub.includes("あと 3回 休めます"),
    "6. 12月7日's 統計学 opened: 出欠（12/7）, 出席・遅刻・欠席 and これまで：… あと 3回 休めます, as before", { turn, before });
  await p.click('.cal3-att-seg [data-k="att-out"]'); await wait(p, 800);
  const after = await plan(p), cls = (await ls(p, "events")).filter((e) => e.cls);
  ok(after && J(after.pressed) === J(["欠席"]) && after.sub.includes("欠席 1回") && after.sub.includes("あと 2回 休めます") && notYet(after) === notYet(before) - 1 && cls.length === 1 && cls[0].att?.[PAST] === "out",
    "7. 欠席 pressed: marked, これまで：欠席 1回・あと 2回 休めます, one fewer まだつけていない; kept on the class", { after, att: cls.map((e) => e.att) });
  await closeSheet(p);
  await openTT(p);
  t = await sheet(p);
  const row2 = (t.rows || [])[0] || "";
  ok(t.att && t.rows?.length === 1 && row2.startsWith("月1 統計学") && row2.includes("欠席 1回") && row2.includes("あと 2回 休めます") && !t.said.length && apart(t),
    "8. the timetable: 出欠 over 月1 統計学 … 欠席 1回・あと 2回 休めます; none of the words; 送る・印刷 not there", { rows: t.rows, said: t.said, over: t.over, gap: t.gap });
  await closeSheet(p);

  // 9. after a reload: the same
  await p.goto(URL0 + "#calendar"); await p.reload(); await wait(p, 1000);
  await openTT(p);
  t = await sheet(p);
  ok(kept(t) && t.att && J(t.rows) === J([row2]) && !t.said.length && apart(t), "9. after a reload: the same", { rows: t.rows, said: t.said, over: t.over, gap: t.gap });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // 10–11. dark, 320 wide: a class with nothing marked, then 休める回数 3: the same, nothing going out sideways
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await openTT(p);
  await putIn(p);
  t = await sheet(p);
  ok(kept(t) && !t.att && !t.said.length && apart(t) && !t.wide, "10. dark, 320 wide, a class: neither 出欠 nor its words, 送る・印刷 not there, nothing going out sideways",
    { att: t.att, said: t.said, over: t.over, gap: t.gap, wide: t.wide });
  await limit(p, 3);
  t = await sheet(p);
  ok(t.att && ((t.rows || [])[0] || "").includes("あと 3回 休めます") && !t.said.length && apart(t) && !t.wide, "11. dark, 320 wide, 休める回数 3: 出欠 over the counts, none of the words, 送る not there, nothing going out sideways",
    { rows: t.rows, said: t.said, over: t.over, gap: t.gap, wide: t.wide });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + (e && e.stack || e)); process.exit(1); });
