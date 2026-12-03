// カレンダー (the user's call, 2026-12-03, asked twice): the words under the gear's ほかのカレンダー taken out, the words
// alone — 「iPhoneやGoogleのカレンダー、時間割などの .ics ファイルから予定を取り込めます。」「書き出したファイルは、ほかの
// カレンダーに取り込めます。」「表（CSV）は、Excelなどで開けます。」「表から読み込むときは、1行目の「日付」「開始」「終了」
// 「予定」「場所」「メモ」などの列で読み取ります。」. None of them in the gear, no paragraph under the list; its four buttons
// kept in their order, each still working (.ics and the table written out; a table with those columns and an .ics read
// in); 最近削除した予定 just under the list, as far from it as the cards are from each other; 記録's own words under its
// 表にして書き出す（CSV） kept; the plans there kept as they were; no sideways scroll; no errors; the real notification
// server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const fs = require("fs");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03";
const EVENTS = [
  { id: "e1", title: "ゼミ", date: "2026-12-03", time: "10:00", endTime: "11:30", place: "研究棟", createdAt: 1 },
  { id: "e2", title: "映画", date: "2026-12-05", time: "18:00", endTime: "20:00", createdAt: 2 },
];
const GONE = /iPhoneやGoogleのカレンダー|ファイルから予定を取り込めます|ほかのカレンダーに取り込めます|Excelなどで開けます|表から読み込むときは|などの列で読み取ります/;
const BUTTONS = [".ics の予定を読み込む", "予定を .ics で書き出す", "予定を表（CSV）で書き出す", "表（CSV）から予定を読み込む"];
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

  // 1–4. the gear: ほかのカレンダー
  await p.click("#calSettings"); await wait(p, 900);
  const g = await p.evaluate(() => {
    const ul = document.getElementById("icsExport").closest("ul"), next = ul.nextElementSibling, group = ul.parentElement, sheet = document.getElementById("daySheet");
    const trash = document.getElementById("cal9Trash")?.closest(".card");
    const cards = [...group.children].filter((x) => x.matches(".card") && x.getBoundingClientRect().height);
    const gapOf = (a, c) => Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom);
    return { said: (sheet.innerText.match(/iPhoneやGoogleのカレンダー|ファイルから予定を取り込めます|ほかのカレンダーに取り込めます|Excelなどで開けます|表から読み込むときは|などの列で読み取ります/) || [null])[0],
      next: next ? (next.id || next.className || next.tagName) : null, foot: !!next && next.matches("p.group-foot"),
      head: ul.previousElementSibling?.textContent || null,
      buttons: [...ul.querySelectorAll("li")].map((li) => li.textContent.replace(/\s+/g, " ").trim()),
      trashNext: !!trash && trash === next, gap: trash ? gapOf(ul, trash) : null, rowGap: parseFloat(getComputedStyle(group).rowGap) || 0,
      wide: document.documentElement.scrollWidth > innerWidth || sheet.scrollWidth > sheet.clientWidth };
  });
  ok(!g.said, "1. none of the words under ほかのカレンダー in the gear", g.said);
  ok(!g.foot && g.head === "ほかのカレンダー" && JSON.stringify(g.buttons) === JSON.stringify(BUTTONS),
    "2. no paragraph under the list; its four buttons kept, in their order", { next: g.next, head: g.head, buttons: g.buttons });
  ok(g.trashNext && Math.abs(g.gap - g.rowGap) <= 1, "3. 最近削除した予定 just under the list, the room between them as between the cards", { trashNext: g.trashNext, gap: g.gap, rowGap: g.rowGap, next: g.next });
  ok(!g.wide, "4. no sideways scroll");
  await p.locator("#icsExport").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calnoicsfoot.png" });

  // 5. .ics written out
  const [d1] = await Promise.all([p.waitForEvent("download", { timeout: 5000 }), p.click("#icsExport")]);
  const ics = fs.readFileSync(await d1.path(), "utf8");
  ok(d1.suggestedFilename().endsWith(".ics") && ics.includes("BEGIN:VCALENDAR") && ics.includes("SUMMARY:ゼミ") && ics.includes("SUMMARY:映画"), "5. 予定を .ics で書き出す: written out", d1.suggestedFilename());
  // 6. the table written out
  const [d2] = await Promise.all([p.waitForEvent("download", { timeout: 5000 }), p.click("#cal15Csv")]);
  const csvOut = fs.readFileSync(await d2.path(), "utf8");
  ok(d2.suggestedFilename().endsWith(".csv") && csvOut.includes("日付") && csvOut.includes("ゼミ") && csvOut.includes("映画"), "6. 予定を表（CSV）で書き出す: written out", d2.suggestedFilename());
  // 7. a table read in, by its first line's 日付・開始・終了・予定・場所・メモ (what the words said; read as before)
  const csv = "日付,開始,終了,予定,場所,メモ\r\n2026-12-10,10:00,11:00,面談,本社,資料を持つ\r\n";
  await p.setInputFiles("#cal16CsvFile", { name: "plans.csv", mimeType: "text/csv", buffer: Buffer.from(csv, "utf8") }); await wait(p, 800);
  const men = (await ls(p, "events")).find((e) => e.title === "面談");
  ok(men && men.date === "2026-12-10" && men.time === "10:00" && men.endTime === "11:00" && men.place === "本社" && men.memo === "資料を持つ", "7. 表（CSV）から予定を読み込む: 面談 read in, each column where it was", men);
  // 8. an .ics read in
  const icsIn = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//test//EN", "BEGIN:VEVENT", "UID:abc-1@example.test", "DTSTART:20261212T130000", "DTEND:20261212T140000",
    "SUMMARY:歯医者", "LOCATION:駅前クリニック", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
  await p.setInputFiles("#icsFile", { name: "plans.ics", mimeType: "text/calendar", buffer: Buffer.from(icsIn, "utf8") }); await wait(p, 800);
  const ha = (await ls(p, "events")).find((e) => e.title === "歯医者");
  ok(ha && ha.date === "2026-12-12" && ha.time === "13:00" && ha.endTime === "14:00" && ha.place === "駅前クリニック", "8. .ics の予定を読み込む: 歯医者 read in", ha);
  // 9. still none of the words, after all that
  ok(!GONE.test(await p.evaluate(() => document.getElementById("daySheet").innerText)), "9. still none of the words in the gear");

  // 10. 記録's own words under its 表にして書き出す（CSV）, kept
  const rec = await p.evaluate(() => [...document.querySelectorAll("p.group-foot")].some((x) => x.textContent.includes("Excel・Numbers・Googleスプレッドシートで開けます。")));
  ok(rec, "10. 記録's 表にして書き出す（CSV）: its words kept");
  // 11. the plans there, as they were
  const evs = await ls(p, "events");
  ok(EVENTS.every((e) => JSON.stringify(evs.find((x) => x.id === e.id)) === JSON.stringify(e)) && evs.length === 4, "11. the plans there kept as they were (and the two read in)", evs.map((e) => e.title));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
