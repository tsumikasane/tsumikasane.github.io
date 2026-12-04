// カレンダー (the user's call, 2026-12-03, asked twice): a plan's URL taken out, the whole of it — the field to put it in
// (新しい予定 and the plan opened, under 費用, with 開く beside it), its line in 文字で送る, its URL in the .ics the plan goes
// out as (カレンダーのファイル（.ics）で送る), and 「URL」 in カレンダーでできること (tools/REMOVED.md). None of it in the forms:
// the phone number right under 費用 (支度の時間 since 費用 was taken out, 2026-12-04), as far from it as the rows are from
// each other there; a new plan saved without one. A
// plan with a URL from before: nothing of it shown (no 開く, no link to it), 文字で送る and the .ics without it, the rest
// there (its name, place and memo); a change saved from the form keeping its URL (the data as it was); 複製 and よく使う
// making new plans without it. Kept: 場所's 地図 and 経路 (as tall as the field, their words in the middle) and メモのリンク.
// カレンダーでできること: 「場所・締め切り」 (電話 out of it with the phone number, 2026-12-04), nothing found by 「URL」, 「写真・リンク」 by 「リンク」. The other plans as
// they were; 320 wide, no sideways scroll; no errors; the real notification server never asked
// (電話番号 taken out too, at the user's call, 2026-12-04, calnotel: 締め切り right under 支度の時間 now; a new plan saved
// without a phone number; 面接's kept as it was)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const fs = require("fs");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const URL1 = "https://example.com/info", URL3 = "https://example.net/lesson", MEMO = "持ち物の案内 https://example.org/guide";
const EVENTS = [
  { id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", place: "研究棟", createdAt: 1 },
  { id: "e2", title: "面接", date: "2026-12-08", time: "14:00", endTime: "15:00", place: "本社", tel: "03-1234-5678", url: URL1, memo: MEMO, createdAt: 2 },
  { id: "e3", title: "英会話", date: "2026-11-20", time: "18:00", endTime: "19:00", place: "駅前", url: URL3, createdAt: 3 },
  { id: "e4", title: "英会話", date: "2026-11-27", time: "18:00", endTime: "19:00", place: "駅前", url: URL3, createdAt: 4 },
];
const ROW = ["予定を入れる", "場所・締め切り", "地図や経路を開く、申込や支払いの締め切り。"]; // (電話, 電話をかける: taken out with the phone number, 2026-12-04)
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const setVal = (p, id, v) => p.evaluate(({ id, v }) => { const t = document.getElementById(id); t.value = v; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); }, { id, v });
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
// a form (plan / ed) from its 支度の時間 down (from its 費用 till that was taken out, 2026-12-04): each shown row, what is
// in it and the room above it; a URL anywhere in it (a
// field for one, 開く, a link to the plan's)
const form = (p, f, href) => p.evaluate(({ f, href }) => {
  const top = document.getElementById(f + "Prep")?.closest(".ffield"), box = top?.parentElement, sheet = document.getElementById("daySheet");
  const shown = (x) => x.getClientRects().length > 0, kids = box ? [...box.children].filter(shown) : [], i = kids.indexOf(top);
  const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
  const fields = box ? [...box.querySelectorAll("input, select, textarea")] : [];
  return { rows: i < 0 ? [] : kids.slice(i, i + 4).map((x, k, a) => ({ what: x.id || [...x.querySelectorAll("input, select")].map((y) => y.id).join(","), gap: k ? gapOf(a[k - 1], x) : null })),
    url: !!document.getElementById(f + "Url") || !!document.getElementById(f + "UrlOpen") || fields.some((x) => /url/i.test((x.placeholder || "") + (x.getAttribute("aria-label") || "") + x.id + (x.getAttribute("inputmode") || "")))
      || (box ? [...box.querySelectorAll("a")].some((a) => a.textContent.trim() === "開く") : false) || (!!href && [...sheet.querySelectorAll("a[href]")].some((a) => a.getAttribute("href") === href)),
    wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
}, { f, href: href || null });
const help = (p) => p.evaluate(() => [...document.querySelectorAll("#cal18HelpList section")].filter((s) => s.getClientRects().length).flatMap((s) =>
  [...s.querySelectorAll("dt")].filter((dt) => dt.getClientRects().length).map((dt) => [s.querySelector("h4")?.textContent, dt.textContent, dt.nextElementSibling?.matches("dd") ? dt.nextElementSibling.textContent : null])));
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);
  return p;
}
const openDay = async (p, md) => { await p.click(`#calGrid .cal-day[aria-label^="${md}"]`); await wait(p, 800); };
const openPlan = async (p, md, title) => { await openDay(p, md); await p.locator("#calDayList .row-btn", { hasText: title }).first().click(); await wait(p, 800); };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1–3. 新しい予定: no URL; 締め切り right under 支度の時間 (費用 and the phone number between them taken out, 2026-12-04);
  // saved without one
  await p.click("#calAdd"); await wait(p, 800);
  let f = await form(p, "plan");
  ok(!f.url, "1. 新しい予定: no URL (no field, no 開く)", f);
  ok(JSON.stringify(f.rows.slice(0, 3).map((r) => r.what)) === JSON.stringify(["planPrep", "planDueKind,planDueDay", "planChecks"]) && f.rows[1].gap > 0 && f.rows[1].gap === f.rows[2].gap,
    "2. 新しい予定: 締め切り right under 支度の時間 (the phone number taken out), as far from it as the rows are from each other", f.rows);
  await p.fill("#planTitle", "説明会"); await setVal(p, "planDate", "2026-12-15"); await wait(p, 200);
  await p.fill("#planPlace", "ホール"); // (and its phone number till that was taken out, 2026-12-04)
  await p.evaluate(() => document.getElementById("planDueKind").scrollIntoView({ block: "center" })); await wait(p, 300);
  await p.screenshot({ path: out + "/calnourl.png" });
  await p.click("#planSave"); await wait(p, 900);
  const made = (await ls(p, "events")).find((e) => e.title === "説明会");
  ok(made && made.date === "2026-12-15" && made.place === "ホール" && !("tel" in made) && !("url" in made), "3. saved: its place, no URL (nor a phone number: taken out)", made);
  await closeSheet(p);

  // 4–6. 面接, with a URL from before: nothing of it shown; 地図 and 経路, メモのリンク kept
  await openPlan(p, "12月8日", "面接");
  f = await form(p, "ed", URL1);
  const shown = await txt(p, "#daySheet");
  ok(!f.url && !shown.includes("example.com/info") && (await p.inputValue("#edPlace")) === "本社" && !(await p.$("#edTel")),
    "4. the plan opened: no URL (no field, no 開く, no link to it); its place there (no phone number: taken out)", { f, shown });
  ok(JSON.stringify(f.rows.slice(0, 3).map((r) => r.what)) === JSON.stringify(["edPrep", "edDueKind,edDueDay", "edChecks"]) && f.rows[1].gap === f.rows[2].gap, "5. its form: 締め切り right under 支度の時間 (the phone number taken out)", f.rows);
  const kept = await p.evaluate(() => {
    const look = (id) => { const a = document.getElementById(id), cs = getComputedStyle(a), r = a.getBoundingClientRect(), box = a.parentElement.querySelector("input").getBoundingClientRect();
      return { shown: a.getClientRects().length > 0, href: a.getAttribute("href") || "", display: cs.display, align: cs.alignItems, h: Math.round(r.height), field: Math.round(box.height) }; };
    return { map: look("edPlaceMap"), route: look("edPlaceRoute"), links: [...document.querySelectorAll(".cal13-links a")].map((a) => a.getAttribute("href")) };
  });
  ok(kept.map.shown && kept.route.shown && kept.map.href.includes("%E6%9C%AC%E7%A4%BE") && [kept.map, kept.route].every((x) => x.display === "flex" && x.align === "center" && x.h >= 44 && Math.abs(x.h - x.field) <= 1)
    && JSON.stringify(kept.links) === JSON.stringify(["https://example.org/guide"]), "6. kept: 場所's 地図 and 経路 (as tall as the field, words in the middle), メモのリンク", kept);

  // 7. カレンダーのファイル（.ics）で送る: no URL; its name, place and memo there
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 5000 }).catch(() => null), p.click("#cal6Ics")]);
  const ics = dl ? fs.readFileSync(await dl.path(), "utf8") : "";
  ok(ics.includes("SUMMARY:面接") && ics.includes("LOCATION:本社") && ics.includes("DESCRIPTION:" + MEMO) && !/^URL[:;]/m.test(ics) && !ics.includes("example.com/info"),
    "7. .ics: no URL; SUMMARY, LOCATION and DESCRIPTION there", ics);

  // 8. 文字で送る: no URL; name, place and memo there
  await p.evaluate(() => { window.__shared = []; navigator.share = (d) => { window.__shared.push(d); return Promise.resolve(); }; });
  await p.click("#edShare"); await wait(p, 300);
  const said = (await p.evaluate(() => window.__shared))[0]?.text || "";
  ok(said.startsWith("面接\n") && said.includes("\n場所：本社") && said.includes(MEMO) && !said.includes("example.com/info"), "8. 文字で送る: no URL; name, place and memo there", said);

  // 9. a change saved from the form: its URL kept as it was
  await p.fill("#edPlace", "本社 3階"); await p.click("#sheetSave"); await wait(p, 900);
  const e2 = (await ls(p, "events")).find((e) => e.id === "e2");
  ok(e2 && e2.place === "本社 3階" && e2.url === URL1 && e2.tel === "03-1234-5678" && e2.memo === MEMO, "9. saved from the form: its URL kept as it was", e2);
  await closeSheet(p);

  // 10. 複製: 新しい予定 without a URL, saved without one
  await openPlan(p, "12月8日", "面接");
  await p.click("#edCopy"); await wait(p, 800);
  f = await form(p, "plan", URL1);
  ok((await p.inputValue("#planTitle")) === "面接" && (await p.inputValue("#planPlace")) === "本社 3階" && !f.url, "10. 複製: 新しい予定 with its name and place, no URL", f);
  await p.click("#planSave"); await wait(p, 900);
  const copy = (await ls(p, "events")).find((e) => e.title === "面接" && e.id !== "e2");
  ok(copy && copy.date === "2026-12-08" && copy.place === "本社 3階" && !("url" in copy), "10a. the copy saved: no URL", copy);
  await closeSheet(p);

  // 11. よく使う (英会話, twice before): one more on 12/10 at a press, without a URL
  await openDay(p, "12月10日");
  const chip = p.locator("#dayOften .chip-btn.often", { hasText: "英会話" });
  ok(await chip.count() === 1, "11. よく使う: 英会話 there", await txt(p, "#dayOften"));
  await chip.click(); await wait(p, 900);
  const one = (await ls(p, "events")).find((e) => e.title === "英会話" && e.date === "2026-12-10");
  ok(one && one.time === "18:00" && one.endTime === "19:00" && one.place === "駅前" && !("url" in one), "11a. よく使う: 英会話 on 12/10, no URL", one);
  await closeSheet(p);

  // 12–13. カレンダーでできること: 「場所・締め切り」 (電話: taken out, 2026-12-04); nothing found by 「URL」, 写真・リンク by 「リンク」
  await p.click("#calSettings"); await wait(p, 900);
  await p.evaluate(() => document.getElementById("cal18Help").scrollIntoView()); await wait(p, 200);
  await p.click("#cal18HelpOpen"); await wait(p, 400);
  const rows = await help(p);
  ok(rows.some((r) => JSON.stringify(r) === JSON.stringify(ROW)) && !rows.some((r) => /URL/i.test(r[1] + r[2])), "12. カレンダーでできること: 「場所・締め切り」, no URL in it", rows.filter((r) => /場所|URL/i.test(r[1] + r[2])));
  await p.fill("#cal18HelpFind", "URL"); await wait(p, 300);
  const none = await txt(p, "#cal18HelpList");
  await p.fill("#cal18HelpFind", "リンク"); await wait(p, 300);
  const links = (await help(p)).map((r) => r[1]);
  ok(none.includes("に合うものはありません") && links.includes("写真・リンク"), "13. 「URL」: nothing found; 「リンク」: 写真・リンク", { none, links });
  await closeSheet(p);

  // 14. the other plans as they were
  const evs = await ls(p, "events");
  ok(["e1", "e3", "e4"].every((id, k) => JSON.stringify(evs.find((e) => e.id === id)) === JSON.stringify(EVENTS[[0, 2, 3][k]])), "14. ゼミ and the two 英会話 as they were (their URLs too)", evs.filter((e) => ["e1", "e3", "e4"].includes(e.id)));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 15. 320 wide: 新しい予定 and the plan opened, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await q.click("#calAdd"); await wait(q, 800);
  await q.evaluate(() => document.getElementById("planDueKind").scrollIntoView({ block: "center" })); await wait(q, 200);
  const nf = await form(q, "plan");
  await closeSheet(q);
  await openPlan(q, "12月8日", "面接");
  const ef = await form(q, "ed", URL1);
  ok(!nf.wide && !ef.wide && !nf.url && !ef.url, "15. 320 wide: no sideways scroll, no URL", { nf, ef });
  ok(!q.errs.length && !q.real.length, "320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
