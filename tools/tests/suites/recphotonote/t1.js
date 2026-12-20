// つみかさね：バックアップと記録の設定の写真とファイル, taken out (the user's call, 2026-12-09: 「つみかさねぺーじのバックアップと
// 記録の設定の「写真とファイル ・写真とファイルを書き出す ・写真とファイルを読み込む」機能を削除して」; before it, 2026-12-09, the
// words under its buttons): no heading 写真とファイル, no 写真とファイルを書き出す nor 写真とファイルを読み込む, no count under them,
// no ask, no ZIP to choose; Claudeに送る (表にして書き出す（CSV） till 2026-12-19) right under バックアップ's list, 24px, as バックアップ under カード's list; the
// words nowhere (in the sheet, nor on the page). The photos and files kept on this device stay where they are (日記's photo
// and a ToDo's file), 日記's photo under its field as before. Dark and 320 wide: the same, nothing out sideways. No errors;
// the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { URL0, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = ["写真とファイルを書き出す", "写真とファイルを読み込む", "写真とファイルを読み込みますか？", "いまこの端末に"];
const IDS = ["rec8PhRow", "rec8PhOut", "rec8PhOutText", "rec8PhIn", "rec8PhAsk", "rec8PhAskHead", "rec8PhAskText", "rec8PhGo", "rec8PhCancel", "rec8PhFoot", "rec8PhFile"];
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const data = () => ({
  journal: [{ id: today, date: today, text: "本を読んだ", createdAt: T(today, "08:00") }],
  todos: [{ id: "t1", text: "レポートを出す", createdAt: T(today, "09:00") }],
});
// a device with 日記's photo and the ToDo's file kept on it (the page opened again)
async function device(b, o = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data(), "tsumi"); await wait(p, 1200);
  await p.evaluate(async ({ PNG, today }) => {
    const open = (name, store) => new Promise((res, rej) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore(store, { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const put = async (name, store, xs) => { const db = await open(name, store); await new Promise((res, rej) => { const tx = db.transaction(store, "readwrite"); for (const x of xs) tx.objectStore(store).put(x); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); db.close(); };
    const png = new Blob([Uint8Array.from(atob(PNG), (c) => c.charCodeAt(0))], { type: "image/png" }), now = Date.now();
    await put("tsumikasane-photos", "photos", [{ id: "jp1", jnDay: today, blob: png, w: 1, h: 1, createdAt: now }]);
    await put("tsumikasane-files", "files", [{ id: "f1", todoId: "t1", name: "メモ.pdf", type: "application/pdf", size: 9, blob: new Blob(["%PDF-1.4\n"], { type: "application/pdf" }), createdAt: now }]);
  }, { PNG, today });
  await p.reload(); await wait(p, 1200);
  return p;
}
const gear = async (p) => {
  await p.click("#recSettings"); await wait(p, 1200);
  await p.evaluate(() => [...document.querySelectorAll("#backupGroup > h3.group-head")].find((h) => h.textContent.trim() === "バックアップ")?.scrollIntoView({ block: "center" })); await wait(p, 400);
};
const shut = async (p) => { await p.locator("#sheetDone").click(); await wait(p, 700); };
// what this device keeps, as their pages left them
const kept = (p) => p.evaluate(async () => {
  const all = async (name, store) => { const db = await new Promise((res) => { const r = indexedDB.open(name); r.onsuccess = () => res(r.result); }); try { return db.objectStoreNames.contains(store) ? await new Promise((res) => { const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => res(r.result); }) : []; } finally { db.close(); } };
  return { photos: (await all("tsumikasane-photos", "photos")).map((x) => `${x.id}:${x.blob?.type}`), files: (await all("tsumikasane-files", "files")).map((x) => `${x.id}:${x.name}`) };
});
// the sheet: its headings as they show, the ids of 写真とファイル left in the page, a ZIP to choose; what shows right after
// バックアップ's list and how far, against how far バックアップ is under カード's list; バックアップ's buttons; the words anywhere
// (the page as it shows, and the group's words, those hidden too); sideways scroll
const look = (p) => p.evaluate(({ GONE, IDS }) => {
  const g = document.getElementById("backupGroup"), sh = g.closest("dialog");
  const vis = (e) => { while (e && !e.getClientRects().length) e = e.nextElementSibling; return e; };
  const gap = (a, c) => (a && c ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const name = (e) => (e ? e.tagName + ":" + e.textContent.trim() : null);
  const bk = [...g.querySelectorAll(":scope > h3.group-head")].find((h) => h.textContent.trim() === "バックアップ"), bkList = bk?.nextElementSibling, next = bkList ? vis(bkList.nextElementSibling) : null;
  const card = document.getElementById("recCardList"), ref = gap(card, vis(card.nextElementSibling));
  const said = (document.body.innerText + "\n" + g.textContent).replace(/\s+/g, "");
  const nr = next?.getBoundingClientRect(), gr = g.getBoundingClientRect();
  return { open: !!sh?.open && !g.hidden, heads: [...g.querySelectorAll(":scope > h3.group-head")].filter((h) => h.getClientRects().length).map((h) => h.textContent.trim()),
    ids: IDS.filter((id) => document.getElementById(id)), zip: !!document.querySelector('input[type="file"][accept*="zip"]'),
    btns: bkList ? [...bkList.querySelectorAll("button")].filter((x) => x.getClientRects().length).map((x) => x.textContent.trim()) : [],
    next: name(next), gap: gap(bkList, next), ref, inside: !!nr && nr.left >= gr.left - 1 && nr.right <= gr.right + 1,
    words: GONE.filter((w) => said.includes(w)), side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
}, { GONE, IDS });
// (Claudeに送る: put in before データの削除 at the user's call, 2026-12-12)
const HEADS = J(["カード", "バックアップ", "Claudeに送る", "はじめに", "データの削除"]); // (日記を1冊に: taken out at the user's call, 2026-12-16; 表にして書き出す（CSV）, 2026-12-19; はじめに, はじめての設定と使い方: put in before データの削除, 2026-12-20)
const bare = (s) => !!s && s.open && J(s.heads) === HEADS && !s.ids.length && !s.zip && s.btns.includes("記録を書き出す") && s.btns.includes("記録を読み込む")
  && s.next === "H3:Claudeに送る" && s.ref >= 20 && s.ref <= 28 && Math.abs(s.gap - s.ref) <= 1 && s.inside && !s.words.length && s.side <= 0;
const KEPT = J({ photos: ["jp1:image/png"], files: ["f1:メモ.pdf"] });

(async () => {
  const b = await chromium.launch();

  // ---- 1–3. light, 393 wide, 日記's photo and the ToDo's file here
  const p = await device(b);
  await gear(p);
  const s = await look(p);
  ok(bare(s), "1. no 写真とファイル (heading, 書き出す・読み込む, count, ask, ZIP); Claudeに送る 24px under バックアップ's list, as バックアップ under カード's list", s);
  ok(J(await kept(p)) === KEPT, "2. the photo and the file kept on this device, as they were", await kept(p));
  await shut(p);
  await p.goto(URL0 + "#journal"); await p.reload(); await wait(p, 1500);
  ok((await p.locator("#jn2Photos .td-thumb").count()) === 1, "3. 日記: its photo under the field, as before", await p.locator("#jn2Photos .td-thumb").count());
  await p.goto(URL0 + "#tsumi"); await p.reload(); await wait(p, 1200);
  await gear(p);
  ok(bare(await look(p)) && J(await kept(p)) === KEPT, "3. opened again: the sheet the same, the two still kept", await kept(p));
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 4. dark: the same
  const d = await device(b, { colorScheme: "dark" });
  await gear(d);
  ok(bare(await look(d)), "4. dark: no 写真とファイル, Claudeに送る 24px under バックアップ's list", await look(d));
  ok(!d.errs.length && !d.real.length, "no page errors there, the real notification server never asked", { errs: d.errs, real: d.real });

  // ---- 5. 320 wide: the same, nothing out sideways
  const n = await device(b, { viewport: { width: 320, height: 700 } });
  await gear(n);
  ok(bare(await look(n)), "5. 320 wide: no 写真とファイル, Claudeに送る 24px under バックアップ's list, nothing out sideways", await look(n));
  ok(!n.errs.length && !n.real.length, "no page errors there, the real notification server never asked", { errs: n.errs, real: n.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
