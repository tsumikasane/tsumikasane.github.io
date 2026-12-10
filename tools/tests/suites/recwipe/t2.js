// 全体：すべてのデータを削除, signed in to 同期 (through 同期's fake server in place of Firebase, sync1/fake.js, and a fake
// notification server). 本番: the question alone (its words, the account's too, taken out at the user's call, 2026-12-10); the server out of reach: nothing deleted, here or there,
// said so; pressed again: every record and setting of the account at the server marked deleted first, then everything here
// (as t1), still signed in, nothing coming back; the account's other device's alarms emptied at the notification server,
// this device and ヘルスケアの歩数's days let go of there; the other device lets go of its records and settings as it
// syncs (its records into its 最近削除した項目, as any deletion from another device). The test version (titled テスト版,
// tools/make-test.py) leaves the real account as it is (its words gone with the rest): signed out, this device's alone go, nothing sent for the
// other devices nor for ヘルスケアの歩数. Either: another account signed in and waiting (この端末の記録をどうしますか？):
// signed out of, this device's go, and that account's records don't come down; signed in but the server not reached at
// all: nothing goes, said so. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, at, phone } = require("./lib");
const FAKE = require("../sync1/fake");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms = 400) => p.waitForTimeout(ms);
const DAY = "2026-12-07", Y1 = "2026-12-06", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const KEY = "steplinkkey-for-the-test-0002"; // (ヘルスケアの歩数's key at the notification server)
const DATA = {
  todos: [{ id: "t1", text: "部屋の片づけ", createdAt: T(Y1, "09:00") }],
  journal: [{ id: Y1, date: Y1, text: "きのうの日記", createdAt: T(Y1, "21:00") }],
  weights: [{ id: Y1, date: Y1, kg: 62.2, createdAt: T(Y1, "07:30") }],
  expenses: [{ id: "x1", date: DAY, kind: "out", category: "食費", amount: 900, memo: "パン", createdAt: T(DAY, "08:20") }],
  labels: [{ id: "l1", name: "病院", color: "red", createdAt: 1 }],
  settings: [
    { id: "h5since", items: [{ id: "a1", name: "入学", date: "2026-04-01" }], updatedAt: T(Y1, "10:00") }, // (あの日から)
    { id: "body", height: 170, age: 20, sex: "m", updatedAt: T(Y1, "10:00") }, // (からだの設定)
    { id: "weight", target: 60, updatedAt: T(Y1, "10:00") }, // (目標体重)
    { id: "stepLink", on: true, key: KEY, updatedAt: T(Y1, "10:00") }, // (ヘルスケアの歩数)
    { id: "push:devB", name: "iPad", at: T(Y1, "10:00") }, // (the account's other device, its notifications on)
  ],
  push: { id: "devA", serverKey: "server-key" }, // (this device at the notification server)
};
const RECS = ["todos", "journal", "weights", "expenses", "labels"], SETS = DATA.settings.map((x) => x.id);
const OWN = ["todoLabelSplit", "todoListSplit"]; // (the settings the app makes for itself as it starts)
const doc = (s, x, st) => ({ s, i: x.id, j: J(x), t: x.createdAt, from: "devX", st });
// the fake server: A's account (u1), empty, and another (u2) with a record of its own
const SERVER = { users: { u1: { email: "a@example.com", pw: "secret1", docs: {}, verified: true },
  u2: { email: "b@example.com", pw: "secret1", verified: true, docs: { "todos~tb1": doc("todos", { id: "tb1", text: "Bのタスク", createdAt: T(Y1, "08:00") }, 1e12 + 10000) } } }, seq: 1e12 + 10000 };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "null"), { P, k });
const server = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("__fake:server") || "{}"));
const signedIn = (p) => p.evaluate(() => localStorage.getItem("__fake:auth"));
const said = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join(" / ").replace(/\s+/g, " "));
const ids = async (p, k) => ((await ls(p, k)) || []).map((x) => x.id).sort();
async function kept(p) { const o = {}; for (const k of [...RECS, "settings"]) o[k] = await ids(p, k); return o; }
const empty = (o) => RECS.every((k) => o[k].length === 0) && o.settings.every((id) => OWN.includes(id));
const askCard = (p) => p.evaluate(() => ({ shown: !document.getElementById("wipeAsk").hidden, ask: document.getElementById("wipeAskHead").textContent.trim(), words: [...document.getElementById("wipeAsk").children].filter((x) => x.id !== "wipeAskHead" && !x.classList.contains("notice-actions")).map((x) => x.textContent.trim()).join("") + (document.getElementById("wipeAskText") ? "#wipeAskText" : ""), go: document.getElementById("wipeGo").textContent.trim(), off: document.getElementById("wipeGo").disabled || document.getElementById("wipeCancel").disabled }));
async function device(b, extra) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1 });
  p.real = []; p.calls = [];
  await p.context().addInitScript(FAKE);
  if (extra) await p.context().addInitScript(extra);
  await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); p.calls.push(`${q.method()} ${new URL(q.url()).pathname}${q.postData() ? " " + q.postData() : ""}`); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
// the app opened with these kept: the app's own (under its name), and the fake server and its sign-in (Firebase's own)
async function open(p, data, raw = {}) {
  await p.goto(URL0);
  await p.evaluate(({ data, raw, P }) => { localStorage.clear(); for (const [k, v] of Object.entries(data)) localStorage.setItem(P + k, JSON.stringify(v)); for (const [k, v] of Object.entries(raw)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v)); }, { data, raw, P });
  await p.goto(URL0 + "#records"); await p.reload(); await wait(p, 1800);
}
async function signIn(p, email) {
  await p.evaluate(() => document.getElementById("syncBtn").click()); await wait(p, 600);
  await p.fill("#syncEmail", email); await p.fill("#syncPassword", "secret1");
  await p.click("#syncSignIn"); await wait(p, 2200);
}
async function gear(p) {
  await p.evaluate(() => document.querySelector('.menu button[data-tab="tsumi"]')?.click()); await wait(p, 600);
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator("#wipeBtn").scrollIntoViewIfNeeded(); await p.click("#wipeBtn"); await wait(p, 300);
}
// すべて削除, the page starting again
async function wipe(p) { await Promise.all([p.waitForEvent("load", { timeout: 25000 }), p.click("#wipeGo")]); await wait(p, 2200); }
// すべて削除, the page left as it is
async function wipeNot(p) { await p.evaluate(() => { window.__stay = 1; }); await p.click("#wipeGo"); await wait(p, 2000); return p.evaluate(() => window.__stay === 1); }
const SORRY = "アカウントのデータを削除できなかったので、何も削除していません。インターネットにつないで、もう一度押してください。";
async function until(f, ms = 8000) { const end = Date.now() + ms; while (Date.now() < end) { if (await f()) return true; await new Promise((ok) => setTimeout(ok, 200)); } return false; }
(async () => {
  const b = await chromium.launch();
  const pages = [];

  // ① A: signed in to the account (u1), the records going up
  const p = await device(b); pages.push(p);
  await open(p, DATA, { "__fake:server": SERVER });
  const TEST = await p.evaluate(() => document.title.includes("テスト版"));
  console.log(TEST ? "(the test version)" : "(本番)");
  await signIn(p, "a@example.com");
  let sv = await server(p);
  const upBefore = sv.users.u1.docs;
  ok(RECS.every((k) => DATA[k].every((x) => upBefore[`${k}~${x.id}`]?.j)) && SETS.every((id) => upBefore[`settings~${id}`]?.j) && (await signedIn(p)) === "u1", "① A signed in: its records and settings up in the account", Object.keys(upBefore));
  if (!TEST) ok(await until(async () => p.calls.some((c) => c.startsWith("PUT /d/devB"))), "① the other device (devB) gets A's alarms, as before", p.calls);
  else await wait(p, 2500);
  const stateA = await ls(p, "sync");

  // ② asked: the question alone, signed in too (its words, the account's and the test version's, taken out 2026-12-10)
  await gear(p);
  let c = await askCard(p);
  ok(c.shown && c.ask === "すべてのデータを削除しますか？" && c.words === "" && c.go === "すべて削除", "② asked: すべてのデータを削除しますか？ alone (no words under it, signed in too)", c);

  if (!TEST) {
    // ③ the server out of reach: nothing deleted, here or there, nothing let go of at the notification server; said so
    await p.evaluate(() => localStorage.setItem("__fake:down", "1"));
    const k0 = await kept(p);
    p.calls.length = 0;
    const stayed = await wipeNot(p);
    c = await askCard(p);
    ok(stayed && (await said(p)).includes(SORRY), "③ out of reach: the page as it was, said: " + SORRY, { stayed, said: await said(p) });
    ok(c.go === "すべて削除" && !c.off, "③ すべて削除 and やめる to press again", c);
    sv = await server(p);
    ok(J(await kept(p)) === J(k0) && k0.todos.includes("t1") && k0.settings.includes("h5since") && J(sv.users.u1.docs) === J(upBefore), "③ nothing deleted here, nor in the account", { before: k0, now: await kept(p) });
    ok(!p.calls.some((x) => /^(DELETE|PUT) \/d\/|^DELETE \/s\//.test(x)), "③ nothing asked of the notification server", p.calls);
    await p.evaluate(() => localStorage.removeItem("__fake:down"));
  }

  // ④ すべて削除: the page starts again with nothing kept; said so
  p.calls.length = 0;
  await wipe(p);
  ok((await said(p)).includes("すべてのデータを削除しました。"), "④ said: すべてのデータを削除しました。", await said(p));
  let k = await kept(p);
  ok(empty(k), "④ nothing kept here: the records, あの日から, からだの設定, 目標体重 and the rest", k);
  sv = await server(p);
  const upAfter = sv.users.u1.docs;
  if (!TEST) {
    const left = Object.keys(upBefore).filter((key) => upAfter[key]?.j != null && !OWN.some((id) => key === `settings~${id}`));
    ok(left.length === 0 && Object.keys(upBefore).every((key) => key in upAfter), "④ in the account: every record and setting marked deleted", left);
    ok((await signedIn(p)) === "u1" && (await ls(p, "sync"))?.uid === "u1", "④ still signed in, syncing (the account emptied)", await ls(p, "sync"));
    ok(p.calls.includes('PUT /d/devB {"alarms":[]}') && p.calls.includes("DELETE /d/devA") && p.calls.includes(`DELETE /s/${KEY}`), "④ at the notification server: the other device's alarms emptied, this device and ヘルスケアの歩数's days let go of", p.calls);
  } else {
    ok(J(upAfter) === J(upBefore), "④ the test version: the real account left as it was", Object.keys(upAfter).filter((key) => J(upAfter[key]) !== J(upBefore[key])));
    ok(!(await signedIn(p)) && !(await ls(p, "sync"))?.uid, "④ the test version: signed out", { auth: await signedIn(p), sync: await ls(p, "sync") });
    ok(p.calls.includes("DELETE /d/devA") && !p.calls.some((x) => x.startsWith("PUT /d/") || x.startsWith("DELETE /s/")), "④ the test version: its own device let go of; nothing for the real devices nor ヘルスケアの歩数", p.calls);
  }
  await wait(p, 2500);
  k = await kept(p);
  ok(empty(k) && J((await server(p)).users.u2.docs) === J(SERVER.users.u2.docs), "④ a moment later: nothing came back; the other account as it was", k);

  // ⑤ 本番: the account's other device (B, its records as A's were) lets go of them as it syncs
  if (!TEST) {
    const q = await device(b); pages.push(q);
    const { push, ...mine } = DATA; // (B's notifications not on)
    await open(q, { ...mine, sync: { ...stateA, device: "devB-own", pending: {} } }, { "__fake:server": await server(p), "__fake:auth": "u1" });
    await wait(q, 1500);
    const kq = await kept(q), trash = ((await ls(q, "deleted")) || []).filter((t) => t.data).map((t) => t.id).sort();
    ok(RECS.every((x) => kq[x].length === 0) && !kq.settings.some((id) => SETS.includes(id)), "⑤ the other device: its records and settings gone as it synced", kq);
    ok(J(trash) === J(RECS.flatMap((x) => DATA[x].map((r) => `${x}/${r.id}`)).sort()), "⑤ the other device: its records in its 最近削除した項目, as any deletion from another device", trash);
  }

  // ⑥ another account (u2) signed in, waiting: signed out of, this device's go, and u2's records don't come down
  const r = await device(b); pages.push(r);
  await open(r, { todos: [{ id: "tc1", text: "Cのタスク", createdAt: T(Y1, "09:00") }], sync: { owner: "u1", device: "devC", pending: {} } }, { "__fake:server": SERVER });
  await signIn(r, "b@example.com");
  ok((await ls(r, "sync"))?.ask?.uid === "u2", "⑥ u2 signed in, asked what becomes of the records here", await ls(r, "sync"));
  await gear(r);
  c = await askCard(r);
  ok(c.ask === "すべてのデータを削除しますか？" && c.words === "", "⑥ asked: the question alone", c);
  await wipe(r);
  const sr = await server(r);
  ok(!(await signedIn(r)) && !(await ls(r, "sync"))?.ask && !(await ls(r, "sync"))?.uid, "⑥ signed out", { auth: await signedIn(r), sync: await ls(r, "sync") });
  ok((await ids(r, "todos")).length === 0 && J(sr.users.u2.docs) === J(SERVER.users.u2.docs), "⑥ this device's gone; u2's not taken down, and left as it was in u2", { todos: await ids(r, "todos") });

  // ⑦ signed in, but the server not reached at all (Firebase not loaded): nothing goes; said so
  const d = await device(b, () => { window.__syncRemote = async () => { throw new Error("unreachable"); }; }); pages.push(d);
  await open(d, { todos: [{ id: "td1", text: "Dのタスク", createdAt: T(Y1, "09:00") }], sync: { uid: "u1", owner: "u1", email: "a@example.com", device: "devD", pending: {} } }, { "__fake:server": SERVER });
  await gear(d);
  c = await askCard(d);
  ok(c.ask === "すべてのデータを削除しますか？" && c.words === "", "⑦ asked: the question alone (signed in as far as it knows)", c);
  const stayed = await wipeNot(d);
  ok(stayed && (await said(d)).includes(SORRY) && J(await ids(d, "todos")) === J(["td1"]) && (await ls(d, "sync"))?.uid === "u1", "⑦ not reached: nothing deleted, said so", { stayed, said: await said(d), todos: await ids(d, "todos") });

  // ⑧ no errors; the real notification server never asked
  ok(pages.every((x) => !x.errs.length && !x.real.length), "⑧ no page errors, the real notification server never asked", pages.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
