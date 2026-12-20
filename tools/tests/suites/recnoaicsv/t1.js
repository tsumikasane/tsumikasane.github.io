// つみかさね (the user's call, 2026-12-19: 「124、125,127をお願い」), three taken out (tools/REMOVED.md):
// 124, Claudeに送る's 【これからの予定】 (the next 7 days' plans and shifts at the end of the words): gone; each day's 【予定】,
// 予定 in まとめ and 【まだのToDo】 kept. 125, the toast under 勉強's 「よく記録する」 (「英語 30分を記録しました」): gone; the
// press still puts the record on the day. 127, バックアップと記録's 「表にして書き出す（CSV）」 (the span of days and the rows
// for each kind): gone, Claudeに送る right under バックアップ's list, as far as バックアップ under カード's list; 記録's list
// still writes out what was found as a table (#rec4CsvBtn). Dark and 320 wide: the same, nothing out sideways. The records
// stay. No errors; the real notification server never asked. The records are made up; no pictures taken
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-12", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  journal: [{ id: "2026-12-11", date: "2026-12-11", text: "本を読んだ", createdAt: T("2026-12-11", "22:00") }],
  events: [
    { id: "e1", title: "例の予定A", date: "2026-12-10", time: "13:00", endTime: "15:00", createdAt: T("2026-12-01", "09:00") },
    { id: "e4", title: "例の予定D", date: "2026-12-14", time: "19:00", endTime: "20:30", createdAt: T("2026-12-01", "09:03") },
    { id: "e5", title: "例の予定E", date: "2026-12-15", time: "12:00", createdAt: T("2026-12-01", "09:04") },
  ],
  shifts: [{ id: "h2", date: "2026-12-13", start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T("2026-12-01", "10:01") }],
  settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 0 }] }],
  todos: [{ id: "t1", text: "例のToDoA", done: false, createdAt: T("2026-12-05", "09:00") }],
  subjects: [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-08-01", "09:00") }],
  study: [
    { id: "s1", date: "2026-12-10", subjectId: "en", minutes: 30, createdAt: T("2026-12-10", "20:00") },
    { id: "s2", date: "2026-12-11", subjectId: "en", minutes: 30, createdAt: T("2026-12-11", "20:00") },
  ],
};
async function device(b, tab, o = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    window.__shared = [];
    navigator.share = async (x) => { window.__shared.push(x); };
    // every toast that shows, however short
    window.__toasts = [];
    new MutationObserver(() => {
      for (const t of document.querySelectorAll(".toast.show")) {
        const s = t.innerText.replace(/\s+/g, " ").trim();
        if (s && window.__toasts.at(-1) !== s) window.__toasts.push(s);
      }
    }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, tab); await wait(p, 1500);
  return p;
}
const side = (p) => p.evaluate(() => { const sh = document.querySelector("dialog[open]"); return Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0); });
const sheet = async (p) => {
  await p.click("#recSettings"); await wait(p, 1200);
  await p.evaluate(() => document.getElementById("exportBtn").scrollIntoView({ block: "center" })); await wait(p, 400);
};
const stored = (p) => p.evaluate(() => Object.fromEntries(["journal", "events", "shifts", "todos", "subjects", "study"].map((k) => [k, localStorage.getItem("tsumikasane:" + k)])));
const studyN = (p) => p.evaluate(() => { try { return JSON.parse(localStorage.getItem("tsumikasane:study") || "[]").length; } catch { return -1; } });
// バックアップと記録: the headings; the table's pieces (none now); what shows right after バックアップ's list and how far, against
// how far バックアップ is under カード's list; the words anywhere; 記録's table button there
const GONE = ["表にして書き出す", "書き出すのはこの日から", "期間をはずす", "期間を選ぶと、その間の記録だけを書き出します"];
const look = (p) => p.evaluate((GONE) => {
  const g = document.getElementById("backupGroup"), sh = g.closest("dialog");
  const vis = (e) => { while (e && !e.getClientRects().length) e = e.nextElementSibling; return e; };
  const gap = (a, c) => (a && c ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const name = (e) => (e ? e.tagName + ":" + e.textContent.trim() : null);
  const bkh = [...g.querySelectorAll(":scope > h3.group-head")].find((h) => h.textContent.trim() === "バックアップ"), list = bkh?.nextElementSibling;
  const next = list ? vis(list.nextElementSibling) : null, card = document.getElementById("recCardList"), bk = vis(card.nextElementSibling);
  const said = (document.body.innerText + "\n" + g.textContent).replace(/\s+/g, "");
  return { open: !!sh?.open && !g.hidden, heads: [...g.querySelectorAll(":scope > h3.group-head")].filter((h) => h.getClientRects().length).map((h) => h.textContent.trim()),
    ids: ["csvList", "rec3From", "rec3To", "rec3RangeClear", "rec3RangeFoot"].filter((id) => document.getElementById(id)),
    span: !!g.querySelector(".rec3-range, .ts-span, [data-csv]"), next: name(next), gap: gap(list, next), ref: gap(card, bk), bk: name(bk),
    words: GONE.filter((w) => said.includes(w.replace(/\s+/g, ""))), rec4: !!document.getElementById("rec4CsvBtn") };
}, GONE);
const HEADS = J(["カード", "バックアップ", "Claudeに送る", "はじめに", "データの削除"]); // (はじめに, はじめての設定と使い方: put in before データの削除, 2026-12-20)
const good = (s) => !!s && s.open && J(s.heads) === HEADS && !s.ids.length && !s.span && s.next === "H3:Claudeに送る" && s.bk === "H3:バックアップ"
  && s.ref >= 20 && s.ref <= 28 && Math.abs(s.gap - s.ref) <= 1 && !s.words.length && s.rec4;

(async () => {
  const b = await chromium.launch();

  // ---- 127 and 124: the sheet, light, 393 wide
  let p = await device(b, "tsumi");
  const before = await stored(p);
  p.downloads = []; p.on("download", (d) => p.downloads.push(d.suggestedFilename()));
  await sheet(p);
  let s = await look(p);
  ok(good(s) && (await side(p)) <= 0, "1. 127: no 表にして書き出す（CSV） (heading, span, rows); Claudeに送る right under バックアップ's list, as far as バックアップ under カード's list; 記録's table button kept; nothing out sideways", s);
  // 124: the words sent
  await p.evaluate(() => document.getElementById("aiSend").scrollIntoView({ block: "center" })); await wait(p, 300);
  await p.click("#aiSend"); await wait(p, 600);
  const t = await p.evaluate(() => window.__shared.map((x) => x.text).at(-1) || "");
  const has = (w) => t.includes(w);
  ok(has("【まとめ】") && has("・予定：") && has("■ 12月10日（木）") && has("【予定】 1 件") && has("・13:00〜15:00 例の予定A") && has("【まだのToDo】 1 件") && has("・例のToDoA"),
    "2. 124: each day's 【予定】, 予定 in まとめ and 【まだのToDo】 kept", t);
  ok(!has("これからの予定") && !has("例の予定D") && !has("例の予定E") && !has("12月13日") && !has("12月14日") && !has("12月15日"),
    "3. 124: no 【これからの予定】 (the shift on 12/13 and the plans on 12/14 and 12/15 not in the words)", t);
  ok(J(await stored(p)) === J(before) && !p.downloads.length, "4. the records as they were; nothing written out", { downloads: p.downloads });
  ok(!p.errs.length && !p.real.length, "5. no page errors in the sheet, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- 125: 勉強's 「よく記録する」, pressed: one more record on the day, no toast
  p = await device(b, "study");
  const chip = p.locator("#stOften .chip-btn").first();
  const shown = await p.isVisible("#stOften") && (await chip.count()) === 1 && (await chip.innerText()).includes("英語");
  const n0 = await studyN(p);
  await p.evaluate(() => { window.__toasts = []; });
  if (shown) { await chip.click(); }
  const seen = [];
  for (const ms of [120, 300, 600, 1200]) { await wait(p, ms); seen.push(...(await p.evaluate(() => window.__toasts.splice(0)))); }
  const n1 = await studyN(p);
  const day = await p.evaluate(() => document.getElementById("sec-study").innerText.replace(/\s+/g, " "));
  ok(shown, "6. 125: 「よく記録する」 shows 英語 (the same record twice in 90 days)");
  ok(shown && n1 === n0 + 1, "7. 125: pressed, one more record put on the day", { n0, n1 });
  ok(!seen.some((x) => x.includes("を記録しました")) && !seen.some((x) => x.includes("元に戻")), "8. 125: no 「…を記録しました」 toast (taken out 2026-12-19)", seen);
  ok(day.includes("英語"), "9. 125: the day's list has it");
  ok(!p.errs.length && !p.real.length, "10. no page errors on 勉強, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // ---- dark and 320 wide: the sheet the same
  for (const [label, o] of [["dark", { colorScheme: "dark" }], ["320 wide", { viewport: { width: 320, height: 700 } }]]) {
    const q = await device(b, "tsumi", o);
    await sheet(q);
    const r = await look(q);
    ok(good(r) && (await side(q)) <= 0, `${label}: no 表にして書き出す（CSV）; Claudeに送る right under バックアップ's list, as far as バックアップ under カード's list; nothing out sideways`, r);
    ok(!q.errs.length && !q.real.length, `${label}: no page errors, the real notification server never asked`, { errs: q.errs, real: q.real });
    await q.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
