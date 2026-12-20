// 全体：すべてのデータを削除 (the user's call, 2026-12-07: 「データ削除機能は本当にデータ全てを削除してほしい。あの日からとか
// 体重設定とかも諸々含めて全部」; before, 記録をまとめて削除: the records alone, the kinds ticked). Signed out (no account):
// at the end of 記録's settings, データの削除 and すべてのデータを削除 (in red); pressed, すべてのデータを削除しますか？ alone
// (the words under it taken out at the user's call, 2026-12-10), すべて削除 and やめる; no kinds to tick. やめる: nothing goes. すべて削除: the page starts again with
// nothing kept: every record and setting (あの日から, からだの設定, 目標体重, 固定費, 時間割 and all), the labels, the lists,
// the 科目 and ルーティーン's items, 最近削除した項目, the photos, and what this device keeps for itself; said so; 固定費 not
// put in again. At the notification server, this device and ヘルスケアの歩数's days let go of (the test version: this device
// alone, as its ヘルスケアの歩数 may be the real account's: tools/make-test.py). The row there again (the app itself stays).
// 320 wide: no sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-07", Y1 = "2026-12-06", Y2 = "2026-12-05", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const KEY = "steplinkkey-for-the-test-0001"; // (ヘルスケアの歩数's key at the notification server)
const DATA = {
  todos: [
    { id: "t1", text: "部屋の片づけ", done: true, doneAt: T(Y1, "20:00"), createdAt: T(Y1, "09:00") },
    { id: "t2", text: "レポートを出す", due: "2026-12-10", labelId: "tl1", listId: "L1", createdAt: T(Y1, "10:00") },
  ],
  journal: [{ id: Y1, date: Y1, text: "きのうの日記", createdAt: T(Y1, "21:00") }],
  meals: [{ id: "m1", date: DAY, slot: "朝食", text: "パン", kcal: 300, createdAt: T(DAY, "08:15") }],
  workouts: [{ id: "w1", date: Y1, type: "ランニング", km: 5, minutes: 30, createdAt: T(Y1, "08:30") }],
  weights: [{ id: Y1, date: Y1, kg: 62.2, createdAt: T(Y1, "07:30") }],
  expenses: [{ id: "x1", date: DAY, kind: "out", category: "食費", amount: 900, memo: "パン", createdAt: T(DAY, "08:20") }],
  goals: [{ id: "g1", title: "TOEIC 800点", criterion: "TOEIC 800点", deadline: "2027-01-31", depth: 2, done: false, createdAt: T("2026-10-01", "09:00"),
    mandala: [{ t: "単語", c: [{ t: "単語帳1周", d: true, at: T(Y1, "20:00") }, null, null, null, null, null, null, null] }, null, null, null, null, null, null, null] }],
  events: [
    { id: "e1", title: "歯医者", date: "2026-12-09", time: "10:00", endTime: "11:00", labelId: "l1", createdAt: T(Y1, "11:00") },
    { id: "tt1", title: "英語", date: "2026-10-06", time: "09:00", endTime: "10:30", repeat: "weekly", repeatUntil: "2027-01-31", cls: "c1", createdAt: T("2026-10-01", "09:00") },
  ],
  study: [{ id: "s1", date: Y1, subjectId: "sub1", minutes: 60, createdAt: T(Y1, "19:00") }],
  routineDays: [{ id: Y1, date: Y1, done: ["r1"], createdAt: T(Y1, "07:00") }],
  shifts: [{ id: "sh1", date: Y2, start: "10:00", end: "15:00", rest: 0, jobId: "j1", createdAt: T(Y2, "09:00") }],
  bodyDays: [{ id: Y1, date: Y1, water: 1500, createdAt: T(Y1, "22:00") }],
  labels: [{ id: "l1", name: "病院", color: "red", createdAt: 1 }],
  todoLabels: [{ id: "tl1", name: "大学", color: "blue", createdAt: 1 }],
  todoLists: [{ id: "L1", name: "買い物", createdAt: 1 }],
  subjects: [{ id: "sub1", name: "英語", createdAt: 1 }],
  routines: [{ id: "r1", name: "ストレッチ", createdAt: T("2026-10-01", "09:00") }],
  settings: [
    { id: "h5since", items: [{ id: "a1", name: "入学", date: "2026-04-01" }], updatedAt: T(Y1, "10:00") }, // (あの日から)
    { id: "body", height: 170, age: 20, sex: "m", updatedAt: T(Y1, "10:00") }, // (からだの設定: 身長・年齢・性別)
    { id: "weight", target: 60, updatedAt: T(Y1, "10:00") }, // (目標体重)
    { id: "timetable", items: [{ id: "c1", wd: 2, p: 1, name: "英語" }], from: "2026-10-01", to: "2027-01-31", updatedAt: T("2026-10-01", "09:00") },
    { id: "fixed", items: [{ id: "f1", name: "家賃", kind: "out", category: "住居費", amount: 50000, day: 1, method: "", since: "2026-11-01" }], updatedAt: T("2026-11-01", "09:00") },
    { id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 10 }], updatedAt: 1 },
    { id: "stepLink", on: true, key: KEY, updatedAt: T(Y1, "10:00") }, // (ヘルスケアの歩数)
  ],
  deleted: [{ id: "todos/old1", store: "todos", rid: "old1", at: T(Y1, "12:00"), data: { id: "old1", text: "古いToDo", createdAt: T(Y2, "09:00") } }],
  push: { id: "devA", serverKey: "server-key" }, // (this device at the notification server)
};
const KINDS = ["todos", "journal", "meals", "workouts", "weights", "expenses", "goals", "events", "study", "routineDays", "shifts", "bodyDays", "labels", "todoLabels", "todoLists", "subjects", "routines", "deleted"];
const OWN = ["todoLabelSplit", "todoListSplit"]; // (the settings the app makes for itself as it starts, with nothing in it)
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "null"), { P, k });
// what is kept: each kind's ids, the settings' ids, the keys of this device's own, the photos
const kept = (p) => p.evaluate(async (P) => {
  const get = (k) => { try { return JSON.parse(localStorage.getItem(P + k) || "null"); } catch { return null; } };
  const photos = await new Promise((ok) => {
    const req = indexedDB.open("tsumikasane-photos", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("photos", { keyPath: "id" });
    req.onsuccess = () => { const db = req.result, r = db.transaction("photos").objectStore("photos").getAllKeys(); r.onsuccess = () => { db.close(); ok(r.result); }; r.onerror = () => { db.close(); ok(null); }; };
    req.onerror = () => ok(null);
  });
  return { stores: Object.fromEntries(["todos", "journal", "meals", "workouts", "weights", "expenses", "goals", "events", "study", "routineDays", "shifts", "bodyDays", "labels", "todoLabels", "todoLists", "subjects", "routines", "deleted"].map((k) => [k, (get(k) || []).map((x) => x.id).sort()])),
    settings: (get("settings") || []).map((x) => x.id).sort(), own: ["dietPart", "td10Fold", "push", "wipe"].filter((k) => localStorage.getItem(P + k) !== null),
    session: sessionStorage.getItem(P + "test") !== null, photos };
}, P);
const said = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join(" / ").replace(/\s+/g, " "));
// the sheet's end: the group's head, its row (words, colour as 最近削除した項目's すべて完全に削除), the card
const look = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && getComputedStyle(n).display !== "none" && n.offsetHeight > 0;
  const b = document.getElementById("wipeBtn"), list = b.closest("ul"), card = document.getElementById("wipeAsk");
  const heads = [...document.querySelectorAll("#backupGroup > h3.group-head")].map((h) => h.textContent.trim());
  return { head: list.previousElementSibling?.textContent.trim() ?? null, row: b.textContent.trim(), red: getComputedStyle(b).color === getComputedStyle(document.getElementById("trashPurgeAll")).color,
    heads, card: shown(card), expanded: b.getAttribute("aria-expanded"), ask: document.getElementById("wipeAskHead").textContent.trim(),
    words: [...card.children].filter((x) => x.id !== "wipeAskHead" && !x.classList.contains("notice-actions")).map((x) => x.textContent.trim()), oldWords: !!document.getElementById("wipeAskText"), go: document.getElementById("wipeGo").textContent.trim(), goOff: document.getElementById("wipeGo").disabled,
    cancel: document.getElementById("wipeCancel").textContent.trim(), boxes: card.querySelectorAll("input").length + (document.getElementById("wipeKinds") ? 1 : 0),
    focus: document.activeElement?.id || "", side: document.documentElement.scrollWidth - innerWidth,
    within: (() => { const r = card.getBoundingClientRect(); return [...card.querySelectorAll("button, span, strong")].every((x) => { const q = x.getBoundingClientRect(); return q.left >= r.left - 0.5 && q.right <= r.right + 0.5; }); })() };
});
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = []; p.calls = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); p.calls.push(`${q.method()} ${new URL(q.url()).pathname}`); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "records"); await wait(p, 900);
  // this device's own: a page's place, a fold, a draft of this visit; a photo kept on it alone
  await p.evaluate(async (P) => {
    localStorage.setItem(P + "dietPart", "workout"); localStorage.setItem(P + "td10Fold", "[]"); sessionStorage.setItem(P + "test", "1");
    await new Promise((ok, no) => {
      const req = indexedDB.open("tsumikasane-photos", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("photos", { keyPath: "id" });
      req.onsuccess = () => { const db = req.result, tx = db.transaction("photos", "readwrite"); tx.objectStore("photos").put({ id: "ph1", date: "2026-12-06", blob: new Blob(["x"], { type: "image/jpeg" }), createdAt: Date.now() }); tx.oncomplete = () => { db.close(); ok(); }; tx.onerror = () => no(tx.error); };
      req.onerror = () => no(req.error);
    });
  }, P);
  return p;
}
async function gear(p) { await p.click("#recSettings"); await wait(p, 800); await p.locator("#wipeBtn").scrollIntoViewIfNeeded(); await wait(p, 200); }
async function ask(p) { await p.click("#wipeBtn"); await wait(p, 300); await p.locator("#wipeAsk").scrollIntoViewIfNeeded(); await wait(p, 200); }
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  const before = await kept(p);
  ok(KINDS.every((k) => before.stores[k].length >= 1) && ["h5since", "body", "weight", "timetable", "fixed", "jobs", "stepLink"].every((k) => before.settings.includes(k)) && J(before.own) === J(["dietPart", "td10Fold", "push"]) && before.session && J(before.photos) === J(["ph1"]),
    "0. opened: every kind, the settings (あの日から, からだの設定, 目標体重…), this device's own and a photo kept", before);
  ok(J(before.stores.expenses) === J(["fx-f1-2026-11", "fx-f1-2026-12", "x1"]), "0. 固定費 put in for 11/1 and 12/1", before.stores.expenses);

  // 1. 記録's settings: at the end, データの削除 and すべてのデータを削除 in red; nothing asked yet
  await gear(p);
  let s = await look(p);
  ok(s.head === "データの削除" && s.row === "すべてのデータを削除" && s.red && s.heads.at(-1) === "データの削除" && s.heads.at(-2) === "はじめに" && s.heads.at(-3) === "Claudeに送る", "1. the sheet's last group: データの削除, すべてのデータを削除 in red (under Claudeに送る, put in before it 2026-12-12, and はじめに, between them since 2026-12-20)", { head: s.head, row: s.row, red: s.red, heads: s.heads.slice(-3) });
  ok(!s.card && s.expanded === "false", "1. nothing asked yet", { card: s.card, expanded: s.expanded });

  // 2. pressed: asked, the question alone (its words taken out, 2026-12-10), すべて削除 and やめる (やめる in focus); nothing to tick
  await ask(p);
  s = await look(p);
  ok(s.card && s.expanded === "true" && s.ask === "すべてのデータを削除しますか？" && s.words.length === 0 && !s.oldWords, "2. asked: すべてのデータを削除しますか？ alone (no words under it)", { ask: s.ask, words: s.words, oldWords: s.oldWords });
  ok(s.go === "すべて削除" && !s.goOff && s.cancel === "やめる" && s.focus === "wipeCancel" && s.boxes === 0, "2. すべて削除 and やめる (in focus); no kinds to tick", { go: s.go, cancel: s.cancel, focus: s.focus, boxes: s.boxes });
  ok(s.side <= 0 && s.within, "2. no sideways scroll; all in the card", { side: s.side, within: s.within });

  // 3. やめる: the card goes, nothing deleted, nothing asked of the server
  await p.click("#wipeCancel"); await wait(p, 300);
  s = await look(p);
  ok(!s.card && s.expanded === "false" && s.focus === "wipeBtn" && J(await kept(p)) === J(before) && !p.calls.some((c) => c.startsWith("DELETE")), "3. やめる: nothing deleted, the row in focus", { card: s.card, focus: s.focus, calls: p.calls });

  // 4. すべて削除: the page starts again with nothing kept; said so
  await ask(p);
  p.calls.length = 0;
  await Promise.all([p.waitForEvent("load", { timeout: 20000 }), p.click("#wipeGo")]); await wait(p, 1500);
  ok((await said(p)).includes("すべてのデータを削除しました。"), "4. said: すべてのデータを削除しました。", await said(p));
  const after = await kept(p);
  ok(KINDS.every((k) => after.stores[k].length === 0), "4. every kind empty: records, labels, lists, 科目, ルーティーン's items, 最近削除した項目 (固定費 not put in again)", after.stores);
  ok(after.settings.every((id) => OWN.includes(id)), "4. no setting left (あの日から, からだの設定, 目標体重, 時間割, 固定費, バイト…): only what the app makes as it starts", after.settings);
  ok(after.own.length === 0 && !after.session && after.photos && after.photos.length === 0, "4. this device's own gone (its page, a fold, its notification id, the draft of the visit), the photo gone", { own: after.own, session: after.session, photos: after.photos });
  const TEST = await p.evaluate(() => document.title.includes("テスト版"));
  ok(p.calls.includes("DELETE /d/devA") && (TEST ? !p.calls.some((c) => c.startsWith("DELETE /s/")) : p.calls.includes(`DELETE /s/${KEY}`)) && !p.calls.some((c) => c.startsWith("PUT /d/")),
    TEST ? "4. at the notification server: this device let go of (the test version: ヘルスケアの歩数's days left alone); nothing sent for other devices" : "4. at the notification server: this device and ヘルスケアの歩数's days let go of; nothing sent for other devices", p.calls);
  await wait(p, 2000);
  const later = await kept(p);
  ok(KINDS.every((k) => later.stores[k].length === 0) && later.settings.every((id) => OWN.includes(id)), "4. a moment later: still nothing (固定費・給料 not put in again)", { stores: later.stores, settings: later.settings });

  // 5. the app itself stays: 記録's settings and the row as before
  await gear(p);
  s = await look(p);
  ok(s.row === "すべてのデータを削除" && s.heads.at(-1) === "データの削除" && !s.card, "5. the app as before: the row there, nothing asked", { row: s.row, heads: s.heads.slice(-2) });

  // 6. 320 wide: the card in it; no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await gear(q); await ask(q);
  s = await look(q);
  ok(s.card && s.side <= 0 && s.within, "6. 320 wide: all in the card, no sideways scroll", { side: s.side, within: s.within });

  // 7. no errors; the real notification server never asked
  ok(!p.errs.length && !q.errs.length && !p.real.length && !q.real.length, "7. no page errors, the real notification server never asked", { errs: [...p.errs, ...q.errs], real: [...p.real, ...q.real] });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
