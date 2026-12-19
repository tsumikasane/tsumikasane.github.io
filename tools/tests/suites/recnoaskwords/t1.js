// つみかさね：全体の設定 (the user's call, 2026-12-19: 「121,122,123をお願い」, the words alone, tools/REMOVED.md).
// 121: another account signed in where one's records are, 「この端末の記録をどうしますか？」 without 「写真とファイルは同期されない
// ので、消すと戻せません。」; the rest of its words kept. 122: a file chosen, 「記録を読み込みますか？」 with no words under it
// (「…から、この端末にない記録を ○ 件（…）足します。いまある記録は変わりません。」 gone), its buttons 10px under the heading, as its
// ticks are; 読み込む still brings the records in. A copy opened, 「このコピーから戻しますか？」 the same (「… 時点のコピー（○ 件）から、
// この端末にない記録を ○ 件（…）戻します。…」 gone); 戻す still brings them back. 123: 「アカウントを消しますか？」 with no words
// under it (「○○ のアカウントと、サーバーにあるこのアカウントの記録をすべて消します。…パスワードを入れてください。」 gone), パスワード
// as far under the heading as パスワードを変える's; no password still said. Dark and 320 wide: nothing out sideways. No errors;
// the accounts are a fake server's (sync1's, on every device here), Firebase and the real notification server never
// reached. The records are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const FAKE = require("../sync1/fake");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms = 400) => p.waitForTimeout(ms);
const today = "2026-12-19", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "null"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => (document.querySelector(sel)?.textContent || "").replace(/\s+/g, " ").trim(), sel);
const toast = (p) => p.evaluate(() => ["status", "sheetStatus"].map((id) => document.getElementById(id)?.textContent || "").join(" / "));
const PHOTOS = "写真とファイルは同期されないので、消すと戻せません。";
const ADD = "この端末にない記録を", SAME = "いまある記録は変わりません。";
const LEAVE = "のアカウントと、サーバーにあるこのアカウントの記録をすべて消します。消したものは戻せません。ほかの端末にある記録は、その端末に残ります（同期はできなくなります）。確かめるため、パスワードを入れてください。";
const GONE = [PHOTOS, "同期されないので", ADD, "足します。", "戻します。", "時点のコピー", "に書き出した", LEAVE, "サーバーにあるこのアカウントの記録", "確かめるため、パスワード"];
const data = () => ({
  journal: [{ id: today, date: today, text: "本を読んだ", createdAt: T(today, "08:00") }],
  todos: [{ id: "t1", text: "レポートを出す", createdAt: T(today, "09:00") }],
});
async function device(b, o = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(FAKE);
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }));
  for (const host of ["https://tsumikasane-push.tsumikasane-app.workers.dev/**", "https://*.googleapis.com/**", "https://www.gstatic.com/firebasejs/**", "https://*.firebaseapp.com/**", "https://*.firebaseio.com/**"])
    await p.context().route(host, (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data(), "tsumi"); await wait(p, 1200);
  return p;
}
// a card: shown, its heading, the words under the heading (none now), the heading to what comes next, what that is, those
// sideways, the words anywhere (the card, the page as it shows, the elements' own text whatever their state)
const card = (p, id) => p.evaluate(({ id, GONE }) => {
  const c = document.getElementById(id), seen = (e) => !!e && !!e.getClientRects().length;
  const head = c.querySelector("strong"), top = head.closest("p") || head;
  let next = top.nextElementSibling; while (next && !seen(next)) next = next.nextElementSibling;
  const vw = document.documentElement.clientWidth, all = [...document.querySelectorAll("body *")].filter(seen);
  return {
    shown: seen(c), head: head.textContent.trim(),
    words: [...c.querySelectorAll(".nudge-text, .sync-lead")].map((e) => e.textContent.trim()),
    gap: next ? Math.round(next.getBoundingClientRect().top - top.getBoundingClientRect().bottom) : null,
    next: next ? next.className : null, mine: c.textContent,
    out: all.filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > vw + 1); }).map((e) => e.id || e.className).slice(0, 5),
    seen: GONE.filter((w) => document.body.innerText.includes(w) || c.textContent.includes(w)),
  };
}, { id, GONE });
// the ids the buttons are described by, all there
const described = (p) => p.evaluate(() => [...document.querySelectorAll("[aria-describedby]")].flatMap((e) => e.getAttribute("aria-describedby").split(/\s+/)).filter((x) => x && !document.getElementById(x)));
// a copy of 12月17日 with a 日記 not here, and the copies' IndexedDB as the app keeps it
const copy = (p) => p.evaluate(async ({ T }) => {
  const db = await new Promise((res, rej) => { const r = indexedDB.open("tsumikasane-copies", 1); r.onupgradeneeded = () => r.result.createObjectStore("copies", { keyPath: "day" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  await new Promise((res, rej) => { const tx = db.transaction("copies", "readwrite"); tx.objectStore("copies").put({ day: "2026-12-17", savedAt: T, count: 3, data: { journal: [{ id: "2026-12-17", date: "2026-12-17", text: "コピーの日記", createdAt: 1 }] } }); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
  db.close();
}, { T: T("2026-12-17", "21:30") });
const FILE = { app: "tsumikasane", version: 1, exportedAt: new Date(T("2026-12-10", "10:00")).toISOString(), data: {
  meals: [{ id: "f1", date: "2026-12-03", slot: "夕食", text: "例のごはん", kcal: 500, createdAt: T("2026-12-03", "19:00") }],
  study: [{ id: "s1", date: "2026-12-02", subject: "英語", minutes: 45, createdAt: T("2026-12-02", "20:00") }],
} };
async function importAndCopy(b, o, tag) {
  const p = await device(b, o);
  await copy(p); await p.reload(); await wait(p, 1500);
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 800);
  await p.click("#recSettings"); await wait(p, 1000);
  // 122: a file chosen
  await p.setInputFiles("#importFile", { name: "tsumikasane-2026-12-10.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(FILE)) }); await wait(p, 800);
  let s = await card(p, "importAsk");
  ok(s.shown && s.head === "記録を読み込みますか？" && !s.words.length && !(await p.$("#importAskText")), `${tag}122: 記録を読み込みますか？ with no words under it`, s);
  ok(s.next === "notice-actions" && s.gap === 10, `${tag}122: 読み込む・やめる 10px under the heading`, s);
  ok(!s.seen.length && !s.out.length && !s.mine.includes(SAME), `${tag}122: the words nowhere, nothing out sideways`, s);
  ok(!(await described(p)).length, `${tag}122: no button described by something gone`, await described(p));
  await p.click("#importGo"); await wait(p, 900);
  ok((await ls(p, "meals") || []).some((m) => m.id === "f1") && (await ls(p, "study") || []).some((x) => x.id === "s1") && await p.isHidden("#importAsk"), `${tag}122: 読み込む still brings them in`, await toast(p));
  // 122: a copy opened
  await p.click("#copiesBtn"); await wait(p, 1000);
  await p.locator("#copiesList button", { hasText: "12月17日" }).first().click(); await wait(p, 900);
  s = await card(p, "copyAsk");
  ok(s.shown && s.head === "このコピーから戻しますか？" && !s.words.length && !(await p.$("#copyAskText")), `${tag}122: このコピーから戻しますか？ with no words under it`, s);
  ok(s.next === "notice-actions" && s.gap === 10, `${tag}122: 戻す・やめる… 10px under the heading`, s);
  ok(!s.seen.length && !s.out.length && !s.mine.includes(SAME), `${tag}122: the words nowhere, nothing out sideways`, s);
  await p.click("#copyGo"); await wait(p, 900);
  ok((await ls(p, "journal") || []).some((j) => j.id === "2026-12-17" && j.text === "コピーの日記") && await p.isHidden("#copyAsk"), `${tag}122: 戻す still brings it back`, await toast(p));
  ok(!p.errs.length && !p.real.length, `${tag}no errors; Firebase and the real notification server never reached`, { errs: p.errs, real: p.real });
  await p.context().close();
}
async function account(b, o, tag) {
  const p = await device(b, o);
  // two accounts at the fake server (none made from the app: the test version has no 新しく登録する)
  await p.evaluate(() => localStorage.setItem("__fake:server", JSON.stringify({ users: { u1: { email: "a@example.com", pw: "secret1", docs: {}, mails: 1, verified: true }, u2: { email: "b@example.com", pw: "secret1", docs: {}, mails: 1, verified: true } }, seq: 1e12 })));
  await p.reload(); await wait(p, 1500);
  const signIn = async (email) => { await p.fill("#syncEmail", email); await p.fill("#syncPassword", "secret1"); await p.click("#syncSignIn"); await wait(p, 1500); };
  await p.evaluate(() => document.getElementById("syncBtn").click()); await wait(p, 600);
  await signIn("a@example.com");
  ok((await ls(p, "sync"))?.uid === "u1", `${tag}A signed in`, await ls(p, "sync"));
  await p.click("#syncSignOut"); await wait(p, 150); await p.click("#syncSignOut"); await wait(p, 1000);
  await signIn("b@example.com");
  // 121: the records here are A's
  let s = await card(p, "syncSwitch");
  const said = await txt(p, "#syncSwitchText");
  ok(s.shown && s.head === "この端末の記録をどうしますか？", `${tag}121: asked`, s);
  ok(said.startsWith("b@example.com でログインしました。この端末には、前にログインしていた別のアカウントの記録があります。")
    && said.includes("「消して、切りかえる」は、この端末の記録と、写真・ファイル・端末の中のコピーを消してから、b@example.com の記録を受け取ります。「このアカウントに入れる」は、この端末の記録を b@example.com に送ります。")
    && !said.includes(PHOTOS) && !said.includes("同期されないので"), `${tag}121: no 「写真とファイルは同期されないので、消すと戻せません。」, the rest kept`, said);
  ok(!s.seen.length && !s.out.length, `${tag}121: the words nowhere, nothing out sideways`, s);
  await p.click("#syncSwitchJoin"); await wait(p, 150); await p.click("#syncSwitchJoin"); await wait(p, 1800);
  ok((await ls(p, "sync"))?.uid === "u2", `${tag}121: このアカウントに入れる still does`, await ls(p, "sync"));
  // 123: アカウントを消しますか？ (opened as its link would; the test version hides the link), against パスワードを変える
  await p.evaluate(() => document.getElementById("syncPwOpen").click()); await wait(p, 500);
  const pw = await card(p, "syncPw");
  await p.evaluate(() => document.getElementById("syncPwCancel")?.click()); await wait(p, 300);
  await p.evaluate(() => document.getElementById("syncLeaveOpen").click()); await wait(p, 600);
  s = await card(p, "syncLeave");
  ok(s.shown && s.head === "アカウントを消しますか？" && !s.words.length && !(await p.$("#syncLeaveText")), `${tag}123: アカウントを消しますか？ with no words under it`, s);
  ok(s.next === "add" && pw.next === "add" && s.gap === pw.gap && s.gap > 0, `${tag}123: パスワード as far under the heading as パスワードを変える's`, { leave: s.gap, pw: pw.gap, next: s.next });
  ok(!s.seen.length && !s.out.length, `${tag}123: the words nowhere, nothing out sideways`, s);
  ok(await p.isChecked("#syncLeaveWipe") && await p.isVisible("#syncLeaveGo") && await p.isVisible("#syncLeaveCancel"), `${tag}123: この端末の記録も消す, アカウントを消す, やめる kept`);
  await p.click("#syncLeaveGo"); await wait(p, 500);
  ok((await txt(p, "#syncLeaveError")) === "パスワードを入れてください。" && (await ls(p, "sync"))?.uid === "u2", `${tag}123: no password: said, nothing gone`, await txt(p, "#syncLeaveError"));
  await p.click("#syncLeaveCancel"); await wait(p, 400);
  ok(await p.isHidden("#syncLeave"), `${tag}123: やめる`);
  ok(!p.errs.length && !p.real.length, `${tag}no errors; Firebase and the real notification server never reached`, { errs: p.errs, real: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await importAndCopy(b, {}, "");
  await account(b, {}, "");
  await importAndCopy(b, { colorScheme: "dark" }, "dark: ");
  await account(b, { colorScheme: "dark" }, "dark: ");
  await importAndCopy(b, { viewport: { width: 320, height: 640 } }, "320: ");
  await account(b, { viewport: { width: 320, height: 640 } }, "320: ");
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL crashed: " + e.message); process.exit(1); });
