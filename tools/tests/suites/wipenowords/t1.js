// 記録の設定：すべてのデータを削除の文言を消す (the user's call, 2026-12-10: 「記録・設定・写真をすべて削除します。同期して
// いるアカウントのデータも削除します。元に戻せません。の文言を削除して」). Pressed, すべてのデータを削除しますか？ alone, すべて
// 削除 and やめる close under it; none of those words on the page (nor the test version's own in the account's place),
// signed out or signed in to 同期 as far as it knows; すべて削除 described by the question. やめる: nothing goes. すべて削除:
// everything goes as before, said so. 320 wide: all in the card, no sideways scroll. No errors; the real notification
// server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-08", Y1 = "2026-12-07", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  todos: [{ id: "t1", text: "レポートを出す", due: "2026-12-11", createdAt: T(Y1, "10:00") }],
  journal: [{ id: Y1, date: Y1, text: "きのうの日記", createdAt: T(Y1, "21:00") }],
  labels: [{ id: "l1", name: "遊び", color: "green", createdAt: 1 }],
  settings: [{ id: "body", height: 170, age: 20, sex: "m", updatedAt: T(Y1, "10:00") }],
};
const WORDS = ["記録・設定・写真をすべて削除します。", "同期しているアカウントのデータも削除します。", "元に戻せません。", "テスト版なので、本番のアカウントのデータは削除しません（ログアウトします）。"];
const ASKED = "すべてのデータを削除しますか？ すべて削除 やめる";
const OWN = ["todoLabelSplit", "todoListSplit"]; // (the settings the app makes for itself as it starts)
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "null"), { P, k });
const ids = async (p, k) => ((await ls(p, k)) || []).map((x) => x.id).sort();
const said = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join(" / ").replace(/\s+/g, " "));
// the card: what is in it, its words, the page's words, the gap from the question to the buttons
const look = (p) => p.evaluate((WORDS) => {
  const card = document.getElementById("wipeAsk"), head = document.getElementById("wipeAskHead"), acts = card.querySelector(".notice-actions"), go = document.getElementById("wipeGo");
  const r = card.getBoundingClientRect(), h = head.getBoundingClientRect(), a = acts.getBoundingClientRect(), page = document.body.innerText;
  return { shown: !card.hidden && card.offsetHeight > 0, kids: [...card.children].map((x) => x.id || x.className), ask: head.textContent.trim(),
    text: card.innerText.replace(/\s+/g, " ").trim(), words: WORDS.filter((w) => page.includes(w)), old: !!document.getElementById("wipeAskText"),
    described: go.getAttribute("aria-describedby"), by: document.getElementById(go.getAttribute("aria-describedby") || "-")?.textContent.trim() ?? null,
    gap: Math.round(a.top - h.bottom), focus: document.activeElement?.id || "", side: document.documentElement.scrollWidth - innerWidth,
    within: [...card.querySelectorAll("button, strong")].every((x) => { const q = x.getBoundingClientRect(); return q.left >= r.left - 0.5 && q.right <= r.right + 0.5; }) };
}, WORDS);
async function device(b, o = {}, extra) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = []; p.calls = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  if (extra) await p.context().addInitScript(extra);
  await p.context().route("https://push.example.test/**", (r) => { const q = r.request(); p.calls.push(`${q.method()} ${new URL(q.url()).pathname}`); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.context().route(/firebase|googleapis|gstatic/, (r) => r.abort());
  return p;
}
async function gear(p) { await p.click("#recSettings"); await wait(p, 800); await p.locator("#wipeBtn").scrollIntoViewIfNeeded(); await wait(p, 200); }
async function ask(p) { await p.click("#wipeBtn"); await wait(p, 300); await p.locator("#wipeAsk").scrollIntoViewIfNeeded(); await wait(p, 200); }
(async () => {
  const b = await chromium.launch();

  // 1. signed out, 393 wide: pressed, the question alone, すべて削除 and やめる close under it
  const p = await device(b);
  await seed(p, DATA, "records"); await wait(p, 900);
  await gear(p);
  let s = await look(p);
  ok(!s.shown && s.words.length === 0, "1. nothing asked yet, none of the words", { shown: s.shown, words: s.words });
  await ask(p);
  s = await look(p);
  ok(s.shown && s.ask === "すべてのデータを削除しますか？" && J(s.kids) === J(["wipeAskHead", "notice-actions"]) && s.text === ASKED, "1. pressed: すべてのデータを削除しますか？ alone, then すべて削除 and やめる", { kids: s.kids, text: s.text });
  ok(s.words.length === 0 && !s.old, "1. none of the words on the page (記録・設定・写真を…, 同期している…, 元に戻せません。, the test version's テスト版なので…)", { words: s.words, old: s.old });
  ok(s.described === "wipeAskHead" && s.by === "すべてのデータを削除しますか？" && s.focus === "wipeCancel", "1. すべて削除 described by the question; やめる in focus", { described: s.described, by: s.by, focus: s.focus });
  ok(s.gap >= 4 && s.gap <= 12, "1. the buttons close under the question (no room left where the words were)", s.gap);
  ok(s.side <= 0 && s.within, "1. all in the card, no sideways scroll", { side: s.side, within: s.within });

  // 2. やめる: the card goes, nothing deleted
  await p.click("#wipeCancel"); await wait(p, 300);
  s = await look(p);
  ok(!s.shown && J(await ids(p, "todos")) === J(["t1"]) && J(await ids(p, "journal")) === J([Y1]) && !p.calls.some((c) => c.startsWith("DELETE")), "2. やめる: nothing deleted", { shown: s.shown, calls: p.calls });

  // 3. すべて削除: everything goes as before; said so
  await ask(p);
  await Promise.all([p.waitForEvent("load", { timeout: 20000 }), p.click("#wipeGo")]); await wait(p, 1500);
  const gone = { todos: await ids(p, "todos"), journal: await ids(p, "journal"), labels: await ids(p, "labels"), settings: (await ids(p, "settings")).filter((id) => !OWN.includes(id)) };
  const told = await said(p);
  ok(told.includes("すべてのデータを削除しました。") && Object.values(gone).every((x) => x.length === 0), "3. すべて削除: everything gone as before, said: すべてのデータを削除しました。", { told, gone });

  // 4. signed in to 同期 as far as it knows (the server not reached): still the question alone; asking changes nothing
  const q = await device(b, {}, () => { window.__syncRemote = async () => { throw new Error("unreachable"); }; });
  await seed(q, { ...DATA, sync: { uid: "u1", owner: "u1", email: "a@example.com", device: "devD", pending: {} } }, "records"); await wait(q, 1200);
  await gear(q); await ask(q);
  s = await look(q);
  ok(s.shown && s.text === ASKED && s.words.length === 0 && !s.old, "4. signed in: the question alone, no account's words", { text: s.text, words: s.words });
  ok((await ls(q, "sync"))?.uid === "u1" && J(await ids(q, "todos")) === J(["t1"]), "4. asking changes nothing (still signed in, the records kept)", { sync: await ls(q, "sync"), todos: await ids(q, "todos") });

  // 5. 320 wide: the question alone, all in the card, no sideways scroll
  const r = await device(b, { viewport: { width: 320, height: 700 } });
  await seed(r, DATA, "records"); await wait(r, 900);
  await gear(r); await ask(r);
  s = await look(r);
  ok(s.shown && s.text === ASKED && s.words.length === 0 && s.side <= 0 && s.within, "5. 320 wide: the question alone, all in the card, no sideways scroll", s);

  // 6. no errors; the real notification server never asked
  ok([p, q, r].every((x) => !x.errs.length && !x.real.length), "6. no page errors, the real notification server never asked", { errs: [...p.errs, ...q.errs, ...r.errs], real: [...p.real, ...q.real, ...r.real] });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
