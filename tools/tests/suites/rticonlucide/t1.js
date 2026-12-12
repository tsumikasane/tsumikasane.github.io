// ルーティーン (the user's call, 2026-12-12: 「ルーティーンのアイコンにLucideアイコンを使用して」): the 16 picks of 絵文字 in an
// item's 項目の設定, each one of Lucide's icons (in the sprite as lc-…), no emoji's mark shown; picked, its icon in the field
// and kept by its mark as before (the data the same). なし and one typed as before (shown as it is). The name's icon on the
// row, the week's table, 項目ごとの記録, きのうのチェック忘れ and 1つずつ進める, those picked before too, on the name's line.
// After a reload the same; 320 wide and dark: the text's colour, inside the buttons, no sideways scroll; no errors; the real
// notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [
  { id: "r1", name: "ストレッチ", emoji: "🧘", order: 0, createdAt: T("2026-10-01") },
  { id: "r2", name: "水を飲む", emoji: "💧", order: 1, createdAt: T("2026-10-01") },
  { id: "r3", name: "日記", emoji: "😀", order: 2, createdAt: T("2026-10-01") },
  { id: "r4", name: "読書", order: 3, createdAt: T("2026-10-01") },
  { id: "r5", name: "単語", emoji: "✏", order: 4, createdAt: T("2026-10-01") }];
const DAYS = [{ id: "2026-12-01", date: "2026-12-01", done: ["r1", "r2"], updatedAt: T("2026-12-01") }];
const PICKS = [["💧", "droplet", "しずく"], ["📖", "book-open", "本"], ["🧘", "flower-2", "花"], ["🦷", "toothbrush", "歯ブラシ"], ["💊", "pill", "薬"], ["🚶", "footprints", "足あと"], ["🏃", "sport-shoe", "運動ぐつ"], ["💪", "biceps-flexed", "力こぶ"],
  ["🧹", "broom", "ほうき"], ["📝", "notebook-pen", "ノート"], ["✏️", "pencil", "えんぴつ"], ["😴", "bed", "ベッド"], ["⏰", "alarm-clock", "目覚まし時計"], ["🎵", "music", "音符"], ["🍎", "apple", "りんご"], ["🌱", "sprout", "芽"]];
const MARKS = /[💧📖🧘🦷💊🚶🏃💪🧹📝✏😴⏰🎵🍎🌱]/u;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}
const openItem = async (p, id) => { await p.locator(`#rtList li[data-rt="${id}"] .rt-opts`).click(); await wait(p, 600); };
// the sheet's 絵文字: its label, the picks (icon, words read, any mark shown, inside), the field and what is over it
const sheet = (p) => p.evaluate(() => {
  const f = document.getElementById("rtiEmoji"), lab = document.querySelector('#recForm label[for="rtiEmoji"]'), box = f?.closest(".rt4-emoji-box"), shown = box?.querySelector(".rt4-emoji-shown");
  const picks = [...document.querySelectorAll("#recForm .rt4-emoji-pick")].map((b) => { const r = b.getBoundingClientRect(), v = b.querySelector("svg.lc")?.getBoundingClientRect();
    return { ico: b.querySelector("svg.lc use")?.getAttribute("href") || null, label: b.getAttribute("aria-label"), text: b.textContent.trim(), inside: !v || (v.left >= r.left && v.right <= r.right && v.top >= r.top && v.bottom <= r.bottom),
      colour: b.querySelector("svg.lc") ? getComputedStyle(b.querySelector("svg.lc")).color === getComputedStyle(document.getElementById("recForm")).color : true }; });
  return { label: lab?.textContent.replace(/\s+/g, ""), value: f?.value, iconOver: shown && !shown.hidden ? shown.querySelector("svg.lc use")?.getAttribute("href") || null : null,
    clear: f ? getComputedStyle(f).color === "rgba(0, 0, 0, 0)" : null, picks, wide: document.documentElement.scrollWidth > innerWidth };
});
// the page: each row's icon (or mark), the week's names, 項目ごとの記録, きのうのチェック忘れ, and the marks anywhere in it
const page = (p) => p.evaluate(() => {
  const ico = (n) => n?.querySelector("svg.lc use")?.getAttribute("href") || (n?.textContent.trim() || "");
  const oneLine = (n) => { const i = n?.querySelector(".rt4-ico"); if (!i) return true; const a = i.getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(n); const rs = [...t.getClientRects()].filter((x) => x.height > 0);
    return rs.every((x) => Math.abs(x.top - rs[0].top) < 12) && Math.abs(a.top - rs[0].top) < 12; };
  const rows = Object.fromEntries([...document.querySelectorAll("#rtList > li[data-rt]")].map((li) => [li.dataset.rt, ico(li.querySelector(".rt4-emoji"))]));
  const week = [...document.querySelectorAll("#rtWeek tbody th")].map((th) => [ico(th.querySelector(".rt4-ico")), th.textContent.trim()]);
  const stats = [...document.querySelectorAll("#rtStats .rt-stat-name")].map((n) => [ico(n.querySelector(".rt4-ico")), n.textContent.trim()]);
  const yday = [...document.querySelectorAll("#rt3YdayCard li .body")].map((n) => [ico(n.querySelector(".rt4-ico")), n.textContent.trim(), oneLine(n)]);
  const sec = document.getElementById("sec-routine");
  return { rows, week, stats, yday, marks: (sec?.innerText || "").match(/[💧📖🧘🦷💊🚶🏃💪🧹📝✏😴⏰🎵🍎🌱]/gu) || [], wide: document.documentElement.scrollWidth > innerWidth };
});
const stored = async (p) => Object.fromEntries((await ls(p, "routines")).map((r) => [r.id, r.emoji ?? null]));

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. the page: the icons on the rows, in the week's table, 項目ごとの記録 and きのうのチェック忘れ; one typed (😀) as it is
  const g1 = await page(p);
  ok(g1.rows.r1 === "#lc-flower-2" && g1.rows.r2 === "#lc-droplet" && g1.rows.r3 === "😀" && g1.rows.r4 === "" && g1.rows.r5 === "#lc-pencil", "1. the rows: 🧘 花, 💧 しずく, ✏ えんぴつ (icons); 😀 as typed; none, none", g1.rows);
  ok(JSON.stringify(g1.week.slice(0, 2)) === JSON.stringify([["#lc-flower-2", "ストレッチ"], ["#lc-droplet", "水を飲む"]]) && JSON.stringify(g1.stats.slice(0, 2)) === JSON.stringify([["#lc-flower-2", "ストレッチ"], ["#lc-droplet", "水を飲む"]]) && !g1.marks.length,
    "1. the week's table and 項目ごとの記録: the icons before the names; no mark of the 16 on the page", { week: g1.week, stats: g1.stats, marks: g1.marks });
  ok(g1.yday.length >= 2 && g1.yday.some((x) => x[0] === "#lc-flower-2" && x[1] === "ストレッチ" && x[2]) && g1.yday.every((x) => x[2]), "1. きのうのチェック忘れ: the icon on the name's line", g1.yday);
  // 2. 項目の設定 of 読書 (none): 絵文字, the 16 as Lucide's icons, named, no mark; なし kept
  await openItem(p, "r4");
  const s2 = await sheet(p);
  const want = PICKS.map(([, n, w]) => ["#lc-" + n, "絵文字 " + w]).concat([[null, null]]);
  ok(s2.label === "絵文字任意" && JSON.stringify(s2.picks.map((x) => [x.ico, x.label])) === JSON.stringify(want) && s2.picks.slice(0, 16).every((x) => x.text === "") && s2.picks[16].text === "なし",
    "2. 絵文字: the 16 as Lucide's icons (しずく…芽), no mark shown; なし kept", s2.picks.map((x) => [x.ico, x.label, x.text]));
  ok(s2.value === "" && s2.iconOver === null && s2.picks.every((x) => x.inside && x.colour), "2. the field: empty (なし); the icons inside their buttons, the text's colour", s2);
  // 3. しずく picked: its icon in the field; saved as 💧 (as before); the row's icon
  await p.locator('.rt4-emoji-pick[aria-label="絵文字 しずく"]').click(); await wait(p, 200);
  const s3 = await sheet(p);
  ok(s3.value === "💧" && s3.iconOver === "#lc-droplet" && s3.clear, "3. しずく picked: its icon in the field, the mark under it unseen", s3);
  await p.locator("#recSave").click(); await wait(p, 600);
  const k3 = await stored(p), g3 = await page(p);
  ok(k3.r4 === "💧" && k3.r1 === "🧘" && k3.r3 === "😀" && k3.r5 === "✏" && g3.rows.r4 === "#lc-droplet", "3. saved as 💧 (the others as they were); the row: its icon", { k3, rows: g3.rows });
  // 4. one typed as before (shown as it is); なし takes it off
  await openItem(p, "r4");
  await p.fill("#rtiEmoji", "🍙"); await wait(p, 200);
  const s4 = await sheet(p);
  ok(s4.value === "🍙" && s4.iconOver === null && !s4.clear, "4. one typed: as it is in the field", s4);
  await p.locator("#recSave").click(); await wait(p, 600);
  ok((await stored(p)).r4 === "🍙" && (await page(p)).rows.r4 === "🍙", "4. saved, the row: 🍙", await stored(p));
  await openItem(p, "r4");
  await p.locator("#recForm .rt4-emoji-pick.none").click(); await p.locator("#recSave").click(); await wait(p, 600);
  ok((await stored(p)).r4 === null && (await page(p)).rows.r4 === "", "4. なし: none again", await stored(p));
  // 5. 1つずつ進める: the name with its icon
  await p.locator("#sec-routine button", { hasText: "1つずつ進める" }).click(); await wait(p, 600);
  const st = await p.evaluate(() => { const n = document.getElementById("rt2StepName"); return { ico: n?.querySelector("svg.lc use")?.getAttribute("href") || null, text: n?.textContent.trim() }; });
  ok(st.ico === "#lc-flower-2" && st.text === "ストレッチ", "5. 1つずつ進める: 花 and ストレッチ", st);
  await p.keyboard.press("Escape"); await wait(p, 400);
  ok(!p.errs.length && !p.real.length, "5. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  // 6. after a reload: the same icons, the data as it was
  await p.reload(); await wait(p, 900);
  const g6 = await page(p), k6 = await stored(p);
  ok(g6.rows.r1 === "#lc-flower-2" && g6.rows.r2 === "#lc-droplet" && g6.rows.r3 === "😀" && g6.rows.r5 === "#lc-pencil" && k6.r1 === "🧘" && k6.r2 === "💧" && !g6.marks.length, "6. after a reload: the same; kept as 🧘 💧", { rows: g6.rows, k6 });
  await p.context().close();

  // 7. 320 wide, dark: the picks inside, the text's colour, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const g7 = await page(q);
  await openItem(q, "r2");
  const s7 = await sheet(q);
  ok(s7.iconOver === "#lc-droplet" && s7.picks.length === 17 && s7.picks.every((x) => x.inside && x.colour) && !s7.wide && !g7.wide && g7.rows.r1 === "#lc-flower-2", "7. 320 wide, dark: the field's icon, the picks inside, the text's colour, no sideways scroll", { s7, wide: g7.wide });
  ok(!q.errs.length && !q.real.length, "7. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
