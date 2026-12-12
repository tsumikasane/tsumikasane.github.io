// ルーティーン's words with no item yet (the user's call, 2026-12-03): 「ルーティーンの「まだ項目がありません。下の欄から、毎日
// やることを追加してください。」の文言を削除して」. With no item at all, those words nowhere on the page and nothing in the
// list; the card's heading 「きょうのルーティーン」 alone, the same room under it as over it, and the form under the card
// (新しい項目, 追加) as before; the first item added
// shows in the list as before, kept. The words alike, taken out too (the user's call, 2026-12-03: 「全部やって」 to the
// offers): with only a paused item, 「この日の項目はありません。休止中の項目は、下の「休止中の項目」から再開できます。」 (the
// list empty, the card its heading alone, the paused one under 休止中の項目 with 再開); on a day before the items were added,
// 「この日は、まだ項目がありませんでした。」 (the list empty); the gear's list to put them in order with none, 「まだ項目があり
// ません。」 (nothing there, no empty box; the words under it kept). つみあげる's ルーティーン tile's 「まだ」 taken out too
// (2026-12-03, 「全部やって」 to the offers): its head alone. No sideways scroll; no errors; the real notification server
// never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = "まだ項目がありません。下の欄から、毎日やることを追加してください。";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
// the routine page: its list (rows and their words), the card's heading, its height, the form, the page's words
const look = (p) => p.evaluate(() => {
  const sec = document.getElementById("sec-routine"), ul = document.getElementById("rtList"), card = ul?.closest(".card");
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
  return { shown: vis(sec), rows: ul ? [...ul.children].map((li) => li.className + ":" + li.innerText.replace(/\s+/g, " ").trim()) : null,
    listH: ul ? Math.round(ul.getBoundingClientRect().height) : null, head: document.getElementById("rtHead")?.textContent ?? null,
    cardH: card ? Math.round(card.getBoundingClientRect().height) : null, room: (() => { const h = document.getElementById("rtHead"); if (!card || !h) return null;
      const c = card.getBoundingClientRect(), t = h.getBoundingClientRect(); return [Math.round(t.top - c.top), Math.round(c.bottom - t.bottom)]; })(), form: vis(document.getElementById("rtName")) && vis(document.querySelector("#rtForm button[type=submit]")),
    placeholder: document.getElementById("rtName")?.placeholder ?? null, text: sec ? sec.innerText : "", wide: document.documentElement.scrollWidth > innerWidth };
});
async function device(b, hm = "10:00") {
  const p = await phone(b, at(hm, today), { deviceScaleFactor: 1 });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
(async () => {
  const b = await chromium.launch();
  // ---- 1–4. no item at all
  const p = await device(b);
  await seed(p, {}, "routine"); await wait(p, 800);
  let g = await look(p);
  ok(g.shown && !g.text.includes(GONE) && !g.text.includes("毎日やることを追加") && JSON.stringify(g.rows) === "[]",
    "1. no item: no 「まだ項目がありません。下の欄から、毎日やることを追加してください。」, nothing in the list", { rows: g.rows, listH: g.listH, text: g.text.slice(0, 300) });
  ok(g.head === "きょうのルーティーン" && g.form && g.placeholder === "新しい項目", "2. the card's heading and the form under it (新しい項目, 追加) as before", { head: g.head, form: g.form, placeholder: g.placeholder });
  ok(g.cardH > 0 && g.cardH < 80 && g.room && g.room[0] >= 10 && Math.abs(g.room[0] - g.room[1]) <= 2 && !g.wide,
    "3. the card its heading alone (no empty space where the words were), the same room under the heading as over it, no sideways scroll", { cardH: g.cardH, room: g.room, wide: g.wide });
  await p.screenshot({ path: out + "/rtnoemptyword.png" });
  // 4. the first item added: in the list, kept
  await p.fill("#rtName", "ストレッチ"); await p.click("#rtForm button[type=submit]"); await wait(p, 500);
  g = await look(p);
  const names = await p.$$eval("#rtList .rt-name", (l) => l.map((i) => i.value ?? i.textContent));
  const kept = (await ls(p, "routines")).map((r) => r.name);
  ok(JSON.stringify(names) === '["ストレッチ"]' && JSON.stringify(kept) === '["ストレッチ"]' && !g.rows.some((r) => r.startsWith("empty")), "4. the first item added: in the list, kept", { names, kept, rows: g.rows });
  ok(!p.errs.length && !p.real.length, "no page errors there, the real notification server never asked", { errs: p.errs, real: p.real });

  // ---- 5. only a paused item: its words taken out too (2026-12-03), the list empty, the card its heading alone; the paused
  // one under 休止中の項目 with 再開, as before
  const q = await device(b);
  await seed(q, { routines: [{ id: "r1", name: "読書", createdAt: T("2026-11-01"), pauses: [{ from: "2026-11-20" }] }] }, "routine"); await wait(q, 800);
  g = await look(q);
  const paused = await q.evaluate(() => [...document.querySelectorAll("#rtPausedList > li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()));
  ok(JSON.stringify(g.rows) === "[]" && !g.text.includes("この日の項目はありません") && !g.text.includes("から再開できます") && !g.text.includes(GONE),
    "5. only a paused item: no 「この日の項目はありません。休止中の項目は、…から再開できます。」, nothing in the list", { rows: g.rows, text: g.text.slice(0, 200) });
  ok(g.cardH > 0 && g.cardH < 80 && g.room && Math.abs(g.room[0] - g.room[1]) <= 2 && paused.length === 1 && paused[0].startsWith("読書") && paused[0].includes("再開") && !g.wide,
    "5. the card its heading alone, the same room under it as over it; 読書 under 休止中の項目 with 再開", { cardH: g.cardH, room: g.room, paused });
  await q.screenshot({ path: out + "/rtnoemptyword-paused.png" });
  ok(!q.errs.length && !q.real.length, "no page errors there, the real notification server never asked", { errs: q.errs, real: q.real });

  // ---- 6. a day before the items were added: its words taken out too (2026-12-03), the list empty
  const r = await device(b);
  await seed(r, { routines: [{ id: "r1", name: "ストレッチ", createdAt: T(today, "08:00") }] }, "routine"); await wait(r, 800);
  await goDay(r, "2026-12-02"); // (the day before: on the wheels since 2026-12-03, 前日 taken out at the user's call)
  g = await look(r);
  ok(g.head === "12月2日（水）のルーティーン" && JSON.stringify(g.rows) === "[]" && !g.text.includes("まだ項目がありませんでした") && !g.text.includes(GONE) && g.room && Math.abs(g.room[0] - g.room[1]) <= 2,
    "6. the day before the item was added: no 「この日は、まだ項目がありませんでした。」, nothing in the list", { head: g.head, rows: g.rows, room: g.room });

  // ---- 7. the gear's list to put them in order, with none: its 「まだ項目がありません。」 taken out too (2026-12-03): nothing
  // there, no empty box; the words under it (「≡ を上下に…」) taken out too (2026-12-12): できた項目を下へ right under it
  const s = await device(b);
  await seed(s, {}, "routine"); await wait(s, 800);
  await s.click("#rtSettings"); await wait(s, 700);
  const order = await s.evaluate(() => { const u = document.getElementById("rtOrderList"); let f = u?.nextElementSibling; while (f && f.closest("[hidden]")) f = f.nextElementSibling;
    return { rows: [...u.children].map((li) => li.className + ":" + li.innerText.trim()), h: Math.round(u.getBoundingClientRect().height), gear: document.getElementById("rtGroup").innerText, next: !!f?.querySelector("#rt2DownOn") }; });
  ok(JSON.stringify(order.rows) === "[]" && order.h === 0 && !order.gear.includes("まだ項目がありません") && order.gear.includes("並べ替え") && !order.gear.includes("上下にドラッグすると") && order.next,
    "7. the gear's 並べ替え with none: no 「まだ項目がありません。」, no empty box; no words under it (2026-12-12), できた項目を下へ right under it", order);
  await s.click("#sheetCancel").catch(() => {}); await s.keyboard.press("Escape"); await wait(s, 500);

  // 8. つみあげる's ルーティーン tile with none: no 「まだ」 (taken out, 2026-12-03), its head alone
  await s.click('.menu button[data-tab="home"]'); await wait(s, 900);
  const tile = await s.evaluate(() => document.querySelector('#homeTiles > .tile[data-tile="routine"]')?.innerText.replace(/\s+/g, "") ?? null);
  ok(tile === "ルーティーン", "8. つみあげる's ルーティーン tile: no 「まだ」, its head alone", tile);
  ok(!r.errs.length && !s.errs.length && !r.real.length && !s.real.length, "no page errors there, the real notification server never asked", { errs: [...r.errs, ...s.errs], real: [...r.real, ...s.real] });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
