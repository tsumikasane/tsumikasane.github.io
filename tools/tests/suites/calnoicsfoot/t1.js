// カレンダー (the user's call, 2026-12-03, asked twice): the words under the gear's ほかのカレンダー taken out, the words
// alone — 「iPhoneやGoogleのカレンダー、時間割などの .ics ファイルから予定を取り込めます。」「書き出したファイルは、ほかの
// カレンダーに取り込めます。」「表（CSV）は、Excelなどで開けます。」「表から読み込むときは、1行目の「日付」「開始」「終了」
// 「予定」「場所」「メモ」などの列で読み取ります。」. None of them in the gear, no paragraph there. (ほかのカレンダー itself,
// its four buttons — .ics の予定を読み込む, 予定を .ics で書き出す, 予定を表（CSV）で書き出す, 表（CSV）から予定を読み込む —
// taken out at the user's call the same day, tools/REMOVED.md: none of them there; calnoothercal looks at that.)
// 最近削除した予定, which came just under the list, left at the gear's foot: after 家計簿のバイト, as far from it as the
// cards are from each other, カレンダーでできること after it; 記録's own words under its 表にして書き出す（CSV）, kept then,
// taken out too at the user's call, 2026-12-09 (recnocsvnote): not there, its list kept; the plans there kept as they were;
// no sideways scroll; no errors; the real notification server never asked
// (カレンダーでできること: taken out at the user's call, 2026-12-09, tools/REMOVED.md, calnohelp: where this looked into it,
// it now finds none of it in the gear)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const EVENTS = [
  { id: "e1", title: "ゼミ", date: "2026-12-03", time: "10:00", endTime: "11:30", place: "研究棟", createdAt: 1 },
  { id: "e2", title: "映画", date: "2026-12-05", time: "18:00", endTime: "20:00", createdAt: 2 },
];
const BUTTONS = /\.ics の予定を読み込む|予定を \.ics で書き出す|予定を表（CSV）で書き出す|表（CSV）から予定を読み込む/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS }, "calendar"); await wait(p, 900);

  // 1–4. the gear's foot
  await p.click("#calSettings"); await wait(p, 900);
  const g = await p.evaluate(() => {
    const group = document.getElementById("labelsGroup"), sheet = document.getElementById("daySheet"), shown = (x) => x.getClientRects().length > 0;
    const trash = document.getElementById("cal9Trash")?.closest(".card");
    let prev = trash?.previousElementSibling; while (prev && !shown(prev)) prev = prev.previousElementSibling;
    let next = trash?.nextElementSibling; while (next && !shown(next)) next = next.nextElementSibling;
    const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
    return { said: (sheet.innerText.match(/iPhoneやGoogleのカレンダー|ファイルから予定を取り込めます|ほかのカレンダーに取り込めます|Excelなどで開けます|表から読み込むときは|などの列で読み取ります/) || [null])[0],
      heads: [...group.querySelectorAll("h3.group-head")].map((h) => h.textContent), files: group.querySelectorAll('input[type="file"]').length,
      ids: ["icsFile", "icsExport", "cal15Csv", "cal16CsvIn", "cal16CsvFile"].filter((id) => document.getElementById(id)),
      text: group.innerText,
      prev: prev ? prev.id || prev.className : null, next: next ? next.textContent : null,
      gap: trash && prev ? gapOf(prev, trash) : null, rowGap: parseFloat(getComputedStyle(group).rowGap) || 0,
      wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
  });
  ok(!g.said, "1. none of the words under ほかのカレンダー in the gear", g.said);
  ok(!g.heads.includes("ほかのカレンダー") && !g.files && !g.ids.length && !BUTTONS.test(g.text),
    "2. no paragraph there: (ほかのカレンダー itself taken out too, 2026-12-03) no heading, none of its four buttons", { heads: g.heads, files: g.files, ids: g.ids });
  ok(g.prev === "cjBox" && g.next === null && Math.abs(g.gap - g.rowGap) <= 1,
    "3. 最近削除した予定 at the gear's foot: after 家計簿のバイト, the room between them as between the cards; nothing after it (カレンダーでできること, till it was taken out, 2026-12-09)", { prev: g.prev, next: g.next, gap: g.gap, rowGap: g.rowGap });
  ok(!g.wide, "4. no sideways scroll");
  await p.locator("#cal9Trash").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnoicsfoot.png" });
  // (5–9: the four buttons, each written out or read in, and the words after that: taken out with them, 2026-12-03)

  // 10. 記録's own words under its 表にして書き出す（CSV）: taken out too at the user's call, 2026-12-09 (recnocsvnote); its list kept
  const rec = await p.evaluate(() => ({ words: [...document.querySelectorAll("p.group-foot")].some((x) => x.textContent.includes("Excel・Numbers・Googleスプレッドシートで開けます。")),
    list: !!document.getElementById("csvList") }));
  ok(!rec.words && rec.list, "10. 記録's 表にして書き出す（CSV）: its words not there (taken out 2026-12-09), its list kept", rec);
  // 11. the plans there, as they were
  const evs = await ls(p, "events");
  ok(EVENTS.every((e) => JSON.stringify(evs.find((x) => x.id === e.id)) === JSON.stringify(e)) && evs.length === EVENTS.length, "11. the plans there kept as they were", evs.map((e) => e.title));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
