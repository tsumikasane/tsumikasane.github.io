// 日記: taken out at the user's call (2026-12-19: 「86、87、88、89をお願い」, tools/REMOVED.md) — 86 the head above 変更の履歴's
// list (「前の版 ○ つ（この端末の中だけ）」), 「写真はこの端末の中だけに保存されます。」 under the photos and 「声はこの端末の中だけに
// 保存されます。」 under the voices; 87 「日記を書くと、お気に入りにできます」 from ☆ on a day not written (it does nothing there);
// 88 the words under テンプレート in 日記の設定; 89 the きょう beside today's date. None of them shows, nor a gap for them.
// Kept: 変更の履歴 (この版に戻す), the photos, the voices, ☆ on a written day, テンプレート (saved, put in by its chip), the
// day on the wheels. 320 wide and dark: nothing wider than the page. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (d, hm = "21:00") => Date.parse(`${d}T${hm}:00+09:00`);
const PNG64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
const DATA = {
  journal: [{ id: today, text: "例の日記A", updatedAt: T(today, "20:00") }, { id: "2026-12-17", text: "例の日記B", updatedAt: T("2026-12-17") }],
  jnHist: { [today]: [{ t: "例の日記Aの古い文", at: T(today, "18:30"), kept: T(today, "19:00") }] },
};
const wait = (p, ms) => p.waitForTimeout(ms);
const WORDS = /この端末の中だけ|前の版|日記を書くと、お気に入りにできます|ここに書いた文が入ります/;
const row = (p) => p.evaluate(() => { const n = document.querySelector("#sec-journal .datenav");
  return n ? [...n.children].map((x) => x.tagName.toLowerCase() + (x.classList.contains("dp-btn") ? ".dp-btn" : "") + ":" + (x.textContent.trim() || "")).join("|") : null; });
const words = (p) => p.evaluate((re) => { const r = new RegExp(re); return [...document.querySelectorAll("#sec-journal, #status, #jnSetGroup")].map((n) => n.textContent).filter((t) => r.test(t)).map((t) => t.match(r)[0]); }, WORDS.source);
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const status = (p) => p.evaluate(() => { const s = document.querySelector("#status"); return s && s.classList.contains("show") ? s.textContent.trim() : ""; });
const putMedia = (p, list) => p.evaluate(({ list, b64 }) => new Promise((res, rej) => {
  const png = () => new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "image/png" });
  const wav = () => {
    const n = 800, buf = new ArrayBuffer(44 + n), v = new DataView(buf), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
    s(0, "RIFF"); v.setUint32(4, 36 + n, true); s(8, "WAVE"); s(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); s(36, "data"); v.setUint32(40, n, true);
    for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
    return new Blob([buf], { type: "audio/wav" });
  };
  const r = indexedDB.open("tsumikasane-photos", 1);
  r.onupgradeneeded = () => r.result.createObjectStore("photos", { keyPath: "id" });
  r.onerror = () => rej(r.error);
  r.onsuccess = () => {
    const tx = r.result.transaction("photos", "readwrite");
    list.forEach((x, i) => tx.objectStore("photos").put({ id: "t" + i + Math.random().toString(36).slice(2, 8), createdAt: Date.now() + i, ...(x.jnVoiceDay ? { blob: wav(), dur: 1 } : { blob: png(), w: 1, h: 1 }), ...x }));
    tx.oncomplete = () => { r.result.close(); res(); };
    tx.onerror = () => rej(tx.error);
  };
}), { list, b64: PNG64 });
async function device(b, o = {}) {
  const p = await phone(b, at("21:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await seed(p, DATA, "journal"); await wait(p, 1000);
  // 1. (89) today: the day alone on the row, no きょう beside it
  const r = await row(p);
  ok(r === "button.dp-btn:2026/12/19" && !(await p.$("#sec-journal .datenav .rel")) && (await p.inputValue("#journalText")) === "例の日記A",
    "1. today: the day alone, no きょう beside it; today's 日記", r);
  // 2. (86) 変更の履歴: the list alone, no head; この版に戻す puts it back
  await p.click("#jn3HistBtn"); await wait(p, 500);
  const h = await p.evaluate(() => { const box = document.querySelector("#jn3Hist");
    return { shown: !box.hidden, first: box.firstElementChild?.className || "", text: box.textContent, head: !!box.querySelector(".jn3-hist-head") }; });
  ok(h.shown && h.first === "jn3-hist-list" && !h.head && h.text.includes("18:30 の版") && !/前の版|この端末の中だけ/.test(h.text),
    "2. 変更の履歴: the list first, its 18:30 の版; no 「前の版 ○ つ（この端末の中だけ）」", h);
  await p.click("#jn3Hist button:has-text('この版に戻す')"); await wait(p, 900);
  ok((await p.inputValue("#journalText")) === "例の日記Aの古い文" && (await status(p)).includes("18:30 の版に戻しました"), "2. この版に戻す: that version back in the 日記, as before",
    { t: await p.inputValue("#journalText"), s: await status(p) });
  // 3. (86) a photo and a voice on today: there, with no words under them
  await putMedia(p, [{ jnDay: today }, { jnVoiceDay: today }]); await p.reload(); await wait(p, 1400);
  const m = await p.evaluate(() => {
    const ph = document.querySelector("#jn2Photos"), vo = document.querySelector("#jn4Voices");
    return { thumbs: ph.querySelectorAll(".td-thumb").length, phShown: !ph.hidden, audio: vo.querySelectorAll("audio").length, voShown: !vo.hidden,
      note: !!document.querySelector(".jn2-photo-note"), phText: ph.textContent.trim(), voExtra: [...vo.children].filter((x) => !x.classList.contains("jn4-voice")).length };
  });
  ok(m.phShown && m.thumbs === 1 && !m.note && !/この端末/.test(m.phText), "3. the photo: there, no 「写真はこの端末の中だけに保存されます。」 under it", m);
  ok(m.voShown && m.audio === 1 && !m.voExtra, "3. the voice: there, no 「声はこの端末の中だけに保存されます。」 under it", m);
  // 4. (87) ☆ on a day not written: hidden as before; pressed all the same, nothing (no words, no お気に入り)
  await goDay(p, "2026-12-18", "#sec-journal"); await wait(p, 600);
  const hid = await p.evaluate(() => document.querySelector("#jn2Fav").hidden);
  await p.evaluate(() => { document.querySelector("#jn2Fav").hidden = false; }); await p.click("#jn2Fav"); await wait(p, 900);
  const st = await status(p), fav18 = await p.evaluate(() => (JSON.parse(localStorage.getItem("tsumikasane:journal") || "[]") || []).find((x) => x && x.id === "2026-12-18") || null);
  ok(hid && !/お気に入り/.test(st) && !fav18?.fav, "4. ☆ on a day not written: hidden; pressed, no 「日記を書くと、お気に入りにできます」, not お気に入り", { hid, st, fav18 });
  // ☆ on a written day: as before
  await goDay(p, "2026-12-17", "#sec-journal"); await wait(p, 600);
  await p.click("#jn2Fav"); await wait(p, 900);
  ok((await p.textContent("#jn2Fav")).includes("★") && (await status(p)).includes("お気に入りにしました"), "4. ☆ on a written day: ★, お気に入りにしました, as before",
    { b: await p.textContent("#jn2Fav"), s: await status(p) });
  // 5. (88) 日記の設定: テンプレート with no words under it; saved, and put in by its chip
  await goDay(p, today, "#sec-journal"); await wait(p, 600);
  await p.click("#jnSettings"); await wait(p, 700);
  const s = await p.evaluate(() => { const g = document.querySelector("#jnSetGroup"), card = document.querySelector("#jnTpl").closest(".card");
    return { shown: !g.hidden && !!g.offsetParent, next: card.nextElementSibling ? card.nextElementSibling.tagName + ":" + card.nextElementSibling.textContent.trim().slice(0, 20) : "", text: g.textContent }; });
  ok(s.shown && s.next === "" && !/ここに書いた文が入ります/.test(s.text), "5. テンプレート: the field, the last thing (週のふりかえりのお知らせ after it: taken out, 2026-12-19, jnnoweeksend); no words under it", s);
  await p.fill("#jnTpl", "例のテンプレートA"); await p.dispatchEvent("#jnTpl", "change"); await wait(p, 400);
  ok((await p.textContent("#jnTplState")) === "保存しました", "5. テンプレート: saved, as before", await p.textContent("#jnTplState"));
  await p.click("#sheetDone"); await wait(p, 700);
  await p.click("#jnTools button:has-text('テンプレート')"); await wait(p, 600);
  ok((await p.inputValue("#journalText")).includes("例のテンプレートA"), "5. its chip puts it in the 日記, as before", await p.inputValue("#journalText"));
  ok(!(await words(p)).length && (await wide(p)) <= 0, "the words nowhere on 日記; nothing wider than the page", { w: await words(p), wide: await wide(p) });
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 6. 320 wide, dark: the row, 変更の履歴 open and 日記の設定 not wider than the page
  const q = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  await seed(q, DATA, "journal"); await wait(q, 1000);
  await q.click("#jn3HistBtn"); await wait(q, 500);
  const w1 = await wide(q), r6 = await row(q);
  await q.click("#jnSettings"); await wait(q, 700);
  const w2 = await wide(q);
  ok(r6 === "button.dp-btn:2026/12/19" && w1 <= 0 && w2 <= 0 && !(await words(q)).length, "6. 320 wide, dark: the day alone; nothing wider than the page; no such words", { r6, w1, w2, w: await words(q) });
  ok(!q.errs.length && !q.real.length, "no page errors at 320 dark, the real notification server never asked", { errs: q.errs, real: q.real });
  await q.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
