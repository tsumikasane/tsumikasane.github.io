// つみかさね：バックアップと記録の設定の写真とファイル (the user's call, 2026-12-09: 「つみかさねぺーじのバックアップと記録の設定の
// 「日記の写真・絵・声や、からだ・食事・ToDo・目標・予定・バイトの写真、ToDoのファイルは、この端末の中だけにあり、記録の書き出しや
// 同期には入りません。1つのファイル（ZIP）にして、別の端末で読み込めます。パソコンで開くと、写真を見ることもできます。」の文言を
// 削除して」, the words alone): with none here, nothing under the buttons (the line not there at all), 表にして書き出す（CSV） right
// under them, 24px, as バックアップ under カード's list; the words nowhere (in the sheet, nor on the page). With some here, how many
// alone under the buttons (「いまこの端末に 2 個（およそ 1 KB）。」), 8px under them as before, 表にして書き出す 24px under it (counted
// though the line was hidden till then). Kept, as before: 写真とファイルを書き出す (a ZIP of them and their list; with none, said
// so), 写真とファイルを読み込む on a device without them (asked first, put back; opened again, counted there). Dark and 320 wide:
// the same, nothing out sideways. No errors; the real notification server never asked. The records are made up
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const os = require("os"), path = require("path");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = ["日記の写真・絵・声や、からだ・食事・ToDo・目標・予定・バイトの写真、ToDoのファイルは、この端末の中だけにあり、記録の書き出しや同期には入りません。",
  "1つのファイル（ZIP）にして、別の端末で読み込めます。", "パソコンで開くと、写真を見ることもできます。"];
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
// a 日記 of today and a ToDo, on each device (a photo or file comes back only where its record is)
const data = () => ({
  journal: [{ id: today, date: today, text: "本を読んだ", createdAt: T(today, "08:00") }],
  todos: [{ id: "t1", text: "レポートを出す", createdAt: T(today, "09:00") }],
});
async function device(b, o = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, acceptDownloads: true, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data(), "tsumi"); await wait(p, 1200);
  return p;
}
// 日記's photo and the ToDo's file, kept on this device; the page opened again (it counts them as the sheet shows)
async function keep(p) {
  await p.evaluate(async ({ PNG, today }) => {
    const open = (name, store) => new Promise((res, rej) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore(store, { keyPath: "id" }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
    const put = async (name, store, xs) => { const db = await open(name, store); await new Promise((res, rej) => { const tx = db.transaction(store, "readwrite"); for (const x of xs) tx.objectStore(store).put(x); tx.oncomplete = res; tx.onerror = () => rej(tx.error); }); db.close(); };
    const png = new Blob([Uint8Array.from(atob(PNG), (c) => c.charCodeAt(0))], { type: "image/png" }), now = Date.now();
    await put("tsumikasane-photos", "photos", [{ id: "jp1", jnDay: today, blob: png, w: 1, h: 1, createdAt: now }]);
    await put("tsumikasane-files", "files", [{ id: "f1", todoId: "t1", name: "メモ.pdf", type: "application/pdf", size: 9, blob: new Blob(["%PDF-1.4\n"], { type: "application/pdf" }), createdAt: now }]);
  }, { PNG, today });
  await p.reload(); await wait(p, 1200);
}
const gear = async (p) => {
  await p.click("#recSettings"); await wait(p, 1200);
  await p.evaluate(() => document.getElementById("rec8PhRow").scrollIntoView({ block: "center" })); await wait(p, 400);
};
const shut = async (p) => { await p.locator("#sheetDone").click(); await wait(p, 700); };
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// the sheet's 写真とファイル: its heading and buttons, the line under them (null when not there), what shows right after the
// buttons and how far, what after that and how far, against how far バックアップ is under カード's list; the words anywhere
// (the page as it shows, and the group's words, those hidden too); the line within the sheet; sideways scroll
const look = (p) => p.evaluate((GONE) => {
  const g = document.getElementById("backupGroup"), row = document.getElementById("rec8PhRow"), foot = document.getElementById("rec8PhFoot"), sh = g.closest("dialog");
  const vis = (e) => { while (e && !e.getClientRects().length) e = e.nextElementSibling; return e; };
  const gap = (a, c) => (a && c ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const name = (e) => (e ? e.tagName + ":" + e.textContent.trim() : null);
  const next = vis(row.nextElementSibling), after = next ? vis(next.nextElementSibling) : null;
  const card = document.getElementById("recCardList"), bk = vis(card.nextElementSibling);
  const said = (document.body.innerText + "\n" + g.textContent).replace(/\s+/g, "");
  const fr = foot.getBoundingClientRect(), gr = g.getBoundingClientRect();
  return { open: !!sh?.open && !g.hidden, head: row.previousElementSibling?.textContent.trim() ?? null, btns: [...row.querySelectorAll("button")].map((x) => x.textContent.trim()),
    foot: foot.hidden || !foot.getClientRects().length ? null : foot.textContent, inside: fr.left >= gr.left - 1 && fr.right <= gr.right + 1,
    next: name(next), gap: gap(row, next), after: name(after), afterGap: gap(next, after), ref: gap(card, bk),
    words: GONE.filter((w) => said.includes(w.replace(/\s+/g, ""))), side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
}, GONE);
const CSV = "H3:表にして書き出す（CSV）", BTNS = J(["写真とファイルを書き出す", "写真とファイルを読み込む"]);
// none here: nothing under the buttons, 表にして書き出す 24px under them, as バックアップ under カード's list
const bare = (s) => !!s && s.open && s.head === "写真とファイル" && J(s.btns) === BTNS && s.foot === null && s.next === CSV
  && s.ref >= 20 && s.ref <= 28 && Math.abs(s.gap - s.ref) <= 1 && !s.words.length && s.side <= 0;
// some here: how many alone, 8px under the buttons, 表にして書き出す 24px under it
const COUNT = "いまこの端末に 2 個（およそ 1 KB）。";
const counted = (s) => !!s && s.open && s.head === "写真とファイル" && J(s.btns) === BTNS && s.foot === COUNT && s.inside && s.next === "P:" + COUNT
  && Math.abs(s.gap - 8) <= 1 && s.after === CSV && s.ref >= 20 && s.ref <= 28 && Math.abs(s.afterGap - s.ref) <= 1 && !s.words.length && s.side <= 0;

(async () => {
  const b = await chromium.launch();

  // ---- 1–2. light, 393 wide, none here
  const p = await device(b);
  await gear(p);
  let s = await look(p);
  ok(bare(s), "1. none here: nothing under the buttons (no 「日記の写真・絵・声や、…」), 表にして書き出す（CSV） 24px under them, as バックアップ under カード's list", s);
  await p.click("#rec8PhOut"); await wait(p, 600);
  ok((await toast(p)).includes("書き出す写真やファイルはありません。") && bare(await look(p)), "2. 写真とファイルを書き出す with none: said so, as before", await toast(p));
  await shut(p);

  // ---- 3–4. some here (日記's photo, the ToDo's file): how many alone; written out as a ZIP, as before
  await keep(p); await gear(p);
  s = await look(p);
  ok(counted(s), "3. some here: 「いまこの端末に 2 個（およそ 1 KB）。」 alone under the buttons, 8px, 表にして書き出す 24px under it", s);
  const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#rec8PhOut")]);
  const zipPath = path.join(os.tmpdir(), "recphotonote.zip");
  await dl.saveAs(zipPath); await wait(p, 300);
  const z = JSON.parse(execFileSync("python3", ["-c", "import sys, zipfile, json; z = zipfile.ZipFile(sys.argv[1]); print(json.dumps({'bad': z.testzip(), 'names': z.namelist(), 'list': json.loads(z.read('tsumikasane-photos.json'))}))", zipPath]).toString());
  ok(dl.suggestedFilename() === `tsumikasane-photos-${today}.zip` && z.bad === null && z.names.length === 3 && z.names.some((n) => n.startsWith("日記の写真/")) && z.names.some((n) => n.startsWith("ToDoのファイル/") && n.endsWith("メモ.pdf"))
    && z.list.items.length === 2 && (await toast(p)).includes(`「tsumikasane-photos-${today}.zip」（写真とファイル 2 個）を書き出しました`), "4. 写真とファイルを書き出す: a ZIP of the two and their list, said, as before", { name: dl.suggestedFilename(), names: z.names, toast: await toast(p) });
  ok(counted(await look(p)), "4. after: the sheet as it was");
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 5–6. another device, none there: read in (asked first, put back); opened again, counted
  const q = await device(b);
  await gear(q);
  ok(bare(await look(q)), "5. the other device, none there: nothing under the buttons");
  await q.setInputFiles("#rec8PhFile", zipPath); await wait(q, 900);
  const ask = await txt(q, "#rec8PhAskText");
  ok(await q.isVisible("#rec8PhAsk") && (await txt(q, "#rec8PhAskHead")) === "写真とファイルを読み込みますか？" && ask.startsWith("このファイルの 2 個のうち、この端末にない 2 個（") && !(await look(q)).words.length,
    "5. 写真とファイルを読み込む: asked first, as before (the words nowhere)", ask);
  await q.click("#rec8PhGo"); await wait(q, 1500);
  ok((await txt(q, "#rec8PhAskText")) === "写真とファイル 2 個を戻しました。アプリを開き直すと、それぞれのページに出ます。" && (await txt(q, "#rec8PhGo")) === "開き直す", "6. put back, said, with 開き直す", await txt(q, "#rec8PhAskText"));
  await Promise.all([q.waitForEvent("load"), q.click("#rec8PhGo")]); await wait(q, 1500);
  await gear(q);
  ok(counted(await look(q)), "6. opened again: 「いまこの端末に 2 個（およそ 1 KB）。」 alone under the buttons", await look(q));
  ok(!q.errs.length && !q.real.length, "no page errors there, the real notification server never asked", { errs: q.errs, real: q.real });

  // ---- 7. dark: the same
  const d = await device(b, { colorScheme: "dark" });
  await gear(d);
  ok(bare(await look(d)), "7. dark, none here: nothing under the buttons, 表にして書き出す 24px under them", await look(d));
  await shut(d); await keep(d); await gear(d);
  ok(counted(await look(d)), "7. dark, some here: how many alone", await look(d));
  ok(!d.errs.length && !d.real.length, "no page errors there, the real notification server never asked", { errs: d.errs, real: d.real });

  // ---- 8. 320 wide: the same, nothing out sideways
  const n = await device(b, { viewport: { width: 320, height: 700 } });
  await gear(n);
  ok(bare(await look(n)), "8. 320 wide, none here: nothing under the buttons, 表にして書き出す 24px under them, nothing out sideways", await look(n));
  await shut(n); await keep(n); await gear(n);
  ok(counted(await look(n)), "8. 320 wide, some here: how many alone, within the sheet", await look(n));
  ok(!n.errs.length && !n.real.length, "no page errors there, the real notification server never asked", { errs: n.errs, real: n.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
