// 全体：はじめての設定と使い方 (the user's call, 2026-12-20), its アカウント with an account already in use (through 同期's
// fake server in place of Firebase, sync1/fake.js). ログイン to an account with records: 記録を受け取っています… said while
// they come, they are on the device after, and what they hold is not asked again: 記録するもの and the steps of its kinds
// are passed over (次へ goes to 天気の場所, 戻る from there to アカウント), the address already confirmed not spoken of.
// 本番: 新しく登録する with an address in use says so (同期's own words); the test version has no such button. The
// account come from elsewhere while the step is up (signed in on 同期's own page, under it): the step shows who.
// Another account's records on the device (signed out of the first, the setup had again from 記録's 設定, ログイン to a
// second): the setup goes and 同期's page asks what becomes of the records, as it does from there; nothing sent
// meanwhile. ログイン to an account with its kinds picked and no record yet: 記録するもの comes with those picked, and 次へ
// leaves them as they were (2026-12-20: the steps of every part come after it, カレンダー, ToDo and the rest too). No errors; the real notification server never asked
const { chromium } = require("playwright");
const { URL0, J, wait, device, open, again, ls, flag, server, signedIn, st, next, seen, T } = require("./kit");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + J(x) : "")); if (!c) fails++; };
const doc = (s, x, n) => ({ s, i: x.id, j: J(x), t: x.updatedAt || x.createdAt, from: "devX", st: 1e12 + n * 10000 });
const TODO = { id: "t1", text: "例のToDoA", createdAt: T("2026-12-19", "09:00") };
const BODY = { id: "body", height: 160, age: 30, sex: "f", updatedAt: T("2026-12-19", "10:00") };
const KINDS = { id: "recRemind", on: false, kinds: ["journal", "money"], times: ["21:00"], known: ["journal", "weight", "meal", "workout", "study", "routine", "money", "todo", "goal", "sleep"], updatedAt: T("2026-12-19", "10:00") };
// the fake server: hanako's account, in use (a ToDo, からだ's settings, the kinds picked), jiro's, with a ToDo of its own,
// and saburo's
const SERVER = { users: {
  u1: { email: "hanako@example.com", pw: "secret12", verified: true, docs: { "todos~t1": doc("todos", TODO, 1), "settings~body": doc("settings", BODY, 2), "settings~recRemind": doc("settings", KINDS, 3) } },
  u2: { email: "jiro@example.com", pw: "secret34", verified: true, docs: { "todos~tb1": doc("todos", { id: "tb1", text: "例のToDoB", createdAt: T("2026-12-18", "08:00") }, 4) } },
  u3: { email: "saburo@example.com", pw: "secret56", verified: true, docs: { "settings~recRemind": doc("settings", KINDS, 5) } } }, seq: 1e12 + 50000 }; // (saburo's: the kinds picked, no record yet)
const ids = async (p, k) => ((await ls(p, k)) || []).map((x) => x.id).sort();

(async () => {
  const b = await chromium.launch();
  const all = [];
  const dev = async (o) => { const p = await device(b, o); all.push(p); return p; };

  // ---- 1. ログイン to an account in use
  let p = await dev();
  await p.goto(URL0);
  const TEST = await p.evaluate(() => document.title.includes("テスト版"));
  await open(p, {}, { "__fake:server": SERVER });
  await next(p);
  await p.fill("#obEmail", "hanako@example.com"); await p.fill("#obPassword", "secret12");
  await p.click("#obSignIn");
  await p.waitForSelector("#obWho", { timeout: 20000 }); await wait(p, 600);
  let s = await st(p);
  ok(s.title === "アカウント" && s.next === "次へ" && (await p.locator("#obWho").innerText()).trim() === "hanako@example.com でログインしています。" && !(await seen(p, "#obVerify")) && !s.say, "1. ログイン to an account in use: who is signed in (its address confirmed already: not spoken of)", s);
  ok(J(await ids(p, "todos")) === J(["t1"]) && ((await ls(p, "settings")) || []).some((x) => x.id === "body" && x.height === 160) && (await signedIn(p)) === "u1", "1. its records and settings are on the device", await ids(p, "settings"));
  ok(s.dots === 5 && s.at === 2, "1. five steps left in all (記録するもの and its kinds' steps passed over)", { dots: s.dots, at: s.at });
  await next(p);
  s = await st(p);
  ok(s.title === "天気の場所" && s.at === 3 && (await flag(p))?.step === "place", "1. 次へ: 天気の場所", s);
  await p.click("#obBack"); await wait(p);
  ok((await st(p)).title === "アカウント", "1. 戻る: アカウント", await st(p));
  const kept = ((await ls(p, "settings")) || []).find((x) => x.id === "recRemind");
  ok(J(kept?.kinds) === J(["journal", "money"]), "1. the kinds the account had picked, as they were", kept);

  // ---- 2. 新しく登録する with an address in use
  p = await dev();
  await open(p, {}, { "__fake:server": SERVER });
  await next(p);
  if (TEST) ok(!(await seen(p, "#obSignUp")), "2. テスト版: no 新しく登録する");
  else {
    await p.fill("#obEmail", "hanako@example.com"); await p.fill("#obPassword", "another1");
    await p.click("#obSignUp"); await wait(p, 600);
    s = await st(p);
    ok(s.title === "アカウント" && s.say === "このメールアドレスはもう登録されています。「ログイン」を押してください。" && (await signedIn(p)) === null && await seen(p, "#obEmail") && Object.keys((await server(p)).users).length === 3, "2. 新しく登録する with an address in use: said (同期's own words), no account made", s);
  }

  // ---- 3. the account come from elsewhere while the step is up
  await p.evaluate(() => { const $ = (id) => document.getElementById(id); $("syncEmail").value = "jiro@example.com"; $("syncPassword").value = "secret34"; $("syncSignIn").click(); });
  await p.waitForSelector("#obWho", { timeout: 20000 }); await wait(p, 500);
  s = await st(p);
  ok(s.open && s.title === "アカウント" && s.next === "次へ" && !s.ghost && (await p.locator("#obWho").innerText()).trim() === "jiro@example.com でログインしています。" && !(await seen(p, "#obEmail")), "3. signed in on 同期's own page while アカウント is up: the step shows who, 次へ", s);

  // ---- 4. another account's records on the device
  p = await dev();
  await open(p, {}, { "__fake:server": SERVER });
  await next(p);
  await p.fill("#obEmail", "hanako@example.com"); await p.fill("#obPassword", "secret12");
  await p.click("#obSignIn");
  await p.waitForSelector("#obWho", { timeout: 20000 }); await wait(p, 600);
  await p.click("#obShut"); await wait(p, 500);
  await again(p, "tsumi");
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator("#syncBtn").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.click("#syncBtn"); await wait(p, 800); // (同期's page)
  await p.click("#syncSignOut"); await wait(p, 300); await p.click("#syncSignOut"); await wait(p, 800); // (armed, then done)
  ok((await signedIn(p)) === null && J(await ids(p, "todos")) === J(["t1"]), "4. hanako signed out of on 同期's page: the records stay on the device", await signedIn(p));
  await again(p, "tsumi");
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator("#obOpen").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.click("#obOpen"); await wait(p, 600);
  await next(p);
  await p.fill("#obEmail", "jiro@example.com"); await p.fill("#obPassword", "secret34");
  await p.click("#obSignIn"); await wait(p, 1500);
  s = await st(p);
  const sync = await ls(p, "sync"), sv = await server(p);
  ok(!s.open && !s.tour && s.tab === "sync" && await seen(p, "#syncSwitch"), "4. the setup again, ログイン to jiro: the setup goes, 同期's page asks この端末の記録をどうしますか？", s);
  ok(sync?.ask?.uid === "u2" && J(await ids(p, "todos")) === J(["t1"]) && J(Object.keys(sv.users.u2.docs)) === J(["todos~tb1"]), "4. nothing sent nor taken in till it is chosen", { ask: sync?.ask, docs: Object.keys(sv.users.u2.docs) });
  // (the setup had once more without the app opened again: its buttons, held while it waited for the account, are let go)
  await p.locator("#menu").getByText("つみかさね", { exact: true }).click(); await wait(p, 700);
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator("#obOpen").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.click("#obOpen"); await wait(p, 600);
  const held = await p.evaluate(() => [...document.querySelectorAll("#obDlg button")].filter((x) => x.disabled).map((x) => x.id || x.textContent.trim()));
  s = await st(p);
  ok(s.open && s.title === "つみかさねへようこそ" && J(held) === "[]", "4. the setup had once more after it: none of its buttons left held", { s: s.title, held });
  await p.click("#obShut", { timeout: 3000 }).catch(() => {}); await wait(p, 400);
  ok(!(await st(p)).open, "4. … and とじる shuts it");

  // ---- 5. ログイン to an account with its kinds picked and no record yet
  p = await dev();
  await open(p, {}, { "__fake:server": SERVER });
  await next(p);
  await p.fill("#obEmail", "saburo@example.com"); await p.fill("#obPassword", "secret56");
  await p.click("#obSignIn");
  await p.waitForSelector("#obWho", { timeout: 20000 }); await wait(p, 600);
  await next(p);
  s = await st(p);
  const had = await p.evaluate(() => [...document.querySelectorAll('#obMain .ob-kind[aria-pressed="true"]')].map((x) => x.id.slice(7)));
  ok(s.title === "記録するもの" && J(had) === J(["journal", "money"]), "5. ログイン to an account with kinds picked and no record yet: 記録するもの comes, the account's kinds picked", { title: s.title, had });
  await next(p);
  const now = ((await ls(p, "settings")) || []).find((x) => x.id === "recRemind");
  ok((await st(p)).title === "日記のテンプレート" && J(now?.kinds) === J(["journal", "money"]), "5. 次へ: the first of its kinds' steps (日記のテンプレート), the kinds as the account had them", now);

  ok(all.every((x) => x.errs.length === 0), "no errors", all.map((x) => x.errs));
  ok(all.every((x) => x.real.length === 0), "the real notification server never asked", all.map((x) => x.real));
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
