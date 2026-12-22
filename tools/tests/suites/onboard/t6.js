// すべてのデータを削除, then the app killed while the setup it brings is up (the user's call, 2026-12-22: 「つみかさねのアプリデータを
// 削除し、またはじめの設定の画面に移るのはいいけど、一度タスクを落とすとそのはじめの設定の画面が継続しないのを修正して」): the page
// closed (its sessionStorage gone with it) and the app opened anew. On つみかさねへようこそ, signed in to 同期 or not: there
// again, at every launch till it is through or shut; on a later step: at that step, the kinds picked kept. とじる: gone for
// good. 同期's この端末の記録を消す, killed after: no setup, as ever. The account's records don't come down again. No errors;
// the real notification server never asked
const { chromium } = require("playwright");
const { URL0, P, J, wait, device, open, again, ls, flag, signedIn, st, next, T } = require("./kit");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + J(x) : "")); if (!c) fails++; };
const HELLO = "つみかさねへようこそ", WORDS = "すべてのデータを削除しました。";
const TODO = [{ id: "t1", text: "例のToDoA", createdAt: T("2026-12-19", "09:00") }];
const ids = async (p) => ((await ls(p, "todos")) || []).map((x) => x.id);
const doc = (s, x, n) => ({ s, i: x.id, j: J(x), t: x.updatedAt || x.createdAt, from: "devX", st: 1e12 + n * 10000 });
const IN = () => ({ "__fake:server": { users: { u1: { email: "hanako@example.com", pw: "secret12", verified: true, docs: { "todos~t1": doc("todos", TODO[0], 1) } } }, seq: 1e12 + 20000 }, "__fake:auth": "u1" });
async function wipe(p) {
  await again(p, "tsumi");
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator("#wipeBtn").scrollIntoViewIfNeeded(); await wait(p, 200);
  await p.click("#wipeBtn"); await wait(p, 300);
  await p.locator("#wipeGo").scrollIntoViewIfNeeded(); await wait(p, 200);
  await Promise.all([p.waitForEvent("load", { timeout: 20000 }), p.click("#wipeGo")]); await wait(p, 1800);
}
(async () => {
  const b = await chromium.launch(), all = [];
  const seen = (p, from) => { p.errs = from?.errs || p.errs; p.real = from?.real || p.real; if (!from) all.push(p); return p; };
  const dev = async () => seen(await device(b));
  // the app killed: its page gone, then opened anew from its icon
  const kill = async (p) => { const c = p.context(); await p.close(); const q = await c.newPage(); q.on("pageerror", (e) => p.errs.push(e.message)); await q.goto(URL0); await wait(q, 1500); return seen(q, p); };

  // ---- 1. signed in to 同期 (the account, emptied, stays signed in), killed on its first step
  const one = async () => {
    let p = await dev();
    await open(p, { todos: TODO }, IN()); await wait(p, 1200);
    const TEST = await p.evaluate(() => document.title.includes("テスト版"));
    ok(!(await st(p)).open && (await ls(p, "sync"))?.uid === "u1", "1. signed in, a device in use: no setup");
    await wipe(p);
    let s = await st(p);
    ok(s.open && s.title === HELLO && s.say === WORDS && J(await flag(p)) === J({ step: "hello" }), "1. すべてのデータを削除: the setup, saying what was done; still to be done, kept", { s, flag: await flag(p) });
    p = await kill(p);
    s = await st(p);
    ok(s.open && s.title === HELLO && !s.say, "1. killed on it and opened anew: the setup again (the words on the deletion not said again)", { s, flag: await flag(p) });
    ok((await signedIn(p)) === (TEST ? null : "u1") && !(await ids(p)).length, "1. the account as the deletion left it, no record come down again", await signedIn(p));
    p = await kill(p);
    ok((await st(p)).title === HELLO && (await st(p)).open, "1. killed again: the setup again", await st(p));
    // on: a later step
    await next(p); await next(p);
    s = await st(p);
    ok(s.open && s.title === "記録するもの", "1. はじめる, then on: 記録するもの", s);
    await p.click("#obKind_money"); await next(p);
    ok((await st(p)).title === "月の予算", "1. 家計簿 picked, 次へ: 月の予算", await st(p));
    p = await kill(p);
    s = await st(p);
    ok(s.open && s.title === "月の予算" && J(await flag(p)) === J({ step: "money", kinds: ["money"] }), "1. killed there: opened anew at 月の予算", { s, flag: await flag(p) });
    await p.click("#obShut"); await wait(p, 500);
    p = await kill(p);
    s = await st(p);
    ok(!s.open && !s.tour && typeof (await flag(p))?.done === "number", "1. とじる, killed: no setup any more", { s, flag: await flag(p) });
  };

  // ---- 2. not signed in
  const two = async () => {
    let p = await dev();
    await open(p, { todos: TODO });
    await wipe(p);
    p = await kill(p);
    let s = await st(p);
    ok(s.open && s.title === HELLO && !(await ids(p)).length, "2. not signed in, killed on its first step: the setup again", s);
    await p.click("#obShut"); await wait(p, 500);
    p = await kill(p);
    s = await st(p);
    ok(!s.open && !s.tour && typeof (await flag(p))?.done === "number", "2. とじる, killed: no setup any more", { s, flag: await flag(p) });
  };

  // ---- 3. killed before the setup had time to show: as the page starts, the deletion just done
  const three = async () => {
    let p = await dev();
    await open(p, { todos: TODO }, IN()); await wait(p, 1000);
    await p.evaluate((P) => localStorage.setItem(P + "wipe", "all"), P);
    await p.reload({ waitUntil: "commit" });
    await p.waitForFunction((P) => !localStorage.getItem(P + "wipe"), P, { polling: 5 });
    p = await kill(p);
    const s = await st(p);
    ok(s.open && s.title === HELLO, "3. killed as the page came back from the deletion: the setup at the next launch", { s, flag: await flag(p) });
  };

  // ---- 4. 同期's この端末の記録を消す: none, then or after
  const four = async () => {
    let p = await dev();
    await open(p, { todos: TODO }, { [P + "wipe"]: "1" });
    ok(!(await st(p)).open && typeof (await flag(p))?.done === "number", "4. 同期's この端末の記録を消す: no setup", await flag(p));
    p = await kill(p);
    ok(!(await st(p)).open, "4. killed: none", await st(p));
  };

  await Promise.all([one(), two(), three(), four()]);
  ok(all.every((x) => x.errs.length === 0), "no errors", all.map((x) => x.errs));
  ok(all.every((x) => x.real.length === 0), "the real notification server never asked", all.map((x) => x.real));
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
