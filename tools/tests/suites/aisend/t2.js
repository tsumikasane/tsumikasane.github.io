// つみかさね：「Claudeに送る」の送るものに「予定」(the user's call, 2026-12-12: 「足して」, to 「送るものにカレンダーの予定も
// 足しますか？」). The last of the kinds, checked at first. Each day's plans and shifts under its records, by time, as 記録's
// day page has them (13:00〜15:00 名前（仮・ラベル・場所）, 終日, a shift as バイト at its バイト先; a plan repeating on each
// of its days); added up in まとめ (days and plans). The next 7 days' after the days (【これからの予定】): taken out at the
// user's call, 2026-12-19 (「124、125,127をお願い」), so plans to come are not in the words; only plans to come: nothing to
// send, said. Those of a label hidden on the calendar left out. Unchecked: none of it. The records stay as they were. No errors; the real notification server never asked. The plans, labels and shifts are made up
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-12", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const data = (o = {}) => ({
  journal: [{ id: "2026-12-11", date: "2026-12-11", text: "本を読んだ", createdAt: T("2026-12-11", "22:00") }],
  labels: [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "green", createdAt: 2 }],
  events: [
    { id: "e1", title: "例の予定A", date: "2026-12-10", time: "13:00", endTime: "15:00", labelId: "l1", place: "例の場所", createdAt: T("2026-12-01", "09:00") },
    { id: "e2", title: "例の予定B", date: "2026-12-12", labelId: "l2", ten: true, createdAt: T("2026-12-01", "09:01") },
    { id: "e3", title: "例の予定C", date: "2026-12-01", time: "10:00", repeat: "weekly", createdAt: T("2026-12-01", "09:02") },
    { id: "e4", title: "例の予定D", date: "2026-12-14", time: "19:00", endTime: "20:30", createdAt: T("2026-12-01", "09:03") },
    { id: "e5", title: "例の予定E", date: "2026-12-20", time: "12:00", createdAt: T("2026-12-01", "09:04") },
  ],
  shifts: [
    { id: "h1", date: "2026-12-11", start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T("2026-12-01", "10:00") },
    { id: "h2", date: "2026-12-13", start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T("2026-12-01", "10:01") },
  ],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 0 }] }, ...(o.settings || [])],
});
const HEAD = "記録アプリ「つみかさね」の記録（2026年12月6日（日）〜2026年12月12日（土）、7日間）";
// (【これからの予定】 after the days, the shift on 12/13 and the plans on 12/14 and 12/15: taken out, 2026-12-19)
// the words, as they should come
const WEEK = [HEAD, "",
  "【まとめ】", "・日記：1 日", "・予定：4 日・4 件", "",
  "■ 12月8日（火）", "【予定】 1 件", "・10:00 例の予定C", "",
  "■ 12月10日（木）", "【予定】 1 件", "・13:00〜15:00 例の予定A（ゼミ・例の場所）", "",
  "■ 12月11日（金）", "【日記】", "本を読んだ", "【予定】 1 件", "・17:00〜22:00 カフェ（バイト）", "",
  "■ 12月12日（土）", "【予定】 1 件", "・終日 例の予定B（仮・遊び）", "",
].join("\n");
async function device(b, d) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1 });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    window.__shared = [];
    navigator.share = async (x) => { window.__shared.push(x); };
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, d, "tsumi"); await wait(p, 1200);
  await p.click("#recSettings"); await wait(p, 1200);
  await p.evaluate(() => document.getElementById("aiSend").scrollIntoView({ block: "center" })); await wait(p, 400);
  return p;
}
const press = async (p) => { await p.click("#aiSend"); await wait(p, 500); return p.evaluate(() => window.__shared.map((x) => x.text).at(-1) || ""); };
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
// the 予定 row (last, checked, the calendar's icon) and the count
const look = (p) => p.evaluate(() => {
  const lis = [...document.querySelectorAll("#aiKinds li")], li = lis.at(-1);
  return { n: lis.length, key: li?.dataset.key, name: li?.querySelector(".tname").textContent, on: li?.querySelector(".tile-pick").getAttribute("aria-checked"),
    icon: li?.querySelector(".ticon use")?.getAttribute("href"), count: document.getElementById("aiSendCount").textContent };
});
const kept = (p) => p.evaluate(() => ["events", "shifts", "labels", "journal"].map((k) => localStorage.getItem("tsumikasane:" + k)).join("|"));

(async () => {
  const b = await chromium.launch();
  let p = await device(b, data());
  // 1. 予定: the last kind, checked, the calendar's icon; 4 日分 (the days with plans counted)
  let s = await look(p);
  ok(s.n === 10 && s.key === "event" && s.name === "予定" && s.on === "true" && s.icon === "#i-calendar" && s.count === "4 日分", "1. 予定 last of the 10 kinds, checked, the calendar's icon; 4 日分", s);
  // 2. pressed: each day's plans under its records, まとめ with them; no 【これからの予定】 (12/13〜12/15 not in it), nor 12/1 before
  const before = await kept(p);
  let t = await press(p);
  ok(t === WEEK && !t.includes("これからの予定") && !t.includes("例の予定D"), "2. the words: the plans and shifts each day, by time, 予定 in まとめ; no 【これからの予定】 (taken out 2026-12-19)", t);
  ok((await kept(p)) === before, "3. the plans, shifts, labels and records as they were");
  // 4. 予定 unchecked: none of it
  await p.click('#aiKinds li[data-key="event"] .tile-pick'); await wait(p, 300);
  s = await look(p);
  t = await press(p);
  ok(s.on === "false" && s.count === "1 日分" && t === [HEAD, "", "【まとめ】", "・日記：1 日", "", "■ 12月11日（金）", "【日記】", "本を読んだ", ""].join("\n"),
    "4. 予定 unchecked: 1 日分, no plans in the words", { s, t });
  ok(!p.errs.length && !p.real.length, "5. no errors; the real server never asked", { e: p.errs, r: p.real });
  await p.context().close();

  // 6. 遊び hidden on the calendar: its plan left out (12/12 gone, as it had nothing else)
  p = await device(b, data({ settings: [{ id: "calendar", hidden: ["l2"] }] }));
  s = await look(p);
  t = await press(p);
  ok(s.count === "3 日分" && !t.includes("例の予定B") && !t.includes("■ 12月12日") && t.includes("・予定：3 日・3 件") && t.includes("・13:00〜15:00 例の予定A（ゼミ・例の場所）"),
    "6. a label hidden on the calendar: its plans left out, 3 日分", { s, t });
  await p.context().close();

  // 7. only a plan to come (nothing in the week): no count, nothing sent (【これからの予定】 taken out, 2026-12-19), said
  p = await device(b, { events: [data().events[3]] });
  s = await look(p);
  t = await press(p);
  ok(s.count === "" && t === "" && (await toast(p)) === "その期間に送る記録がありません",
    "7. only a plan to come: nothing sent, 「その期間に送る記録がありません」 (no 【これからの予定】)", { s, t, toast: await toast(p) });
  ok(!p.errs.length && !p.real.length, "8. no errors; the real server never asked", { e: p.errs, r: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0); })().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
