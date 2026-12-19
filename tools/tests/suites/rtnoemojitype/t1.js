// ルーティーン (the user's call, 2026-12-13: 「「絵文字 任意」機能の、打ち込んだ文字の機能を削除して。lucide アイコンのやつは
// 残して」): 項目の設定 (⋯) has no field to type an 絵文字 in; it is picked from the 16 Lucide icons and なし, the one
// picked marked (なし while none of the 16 is). One typed before is shown nowhere (the row, the week's table, 項目ごとの
// 記録, 1つずつ進める) and kept with the item as it is when saved, till another or なし is picked. The icons as before.
// After a reload the same; 320 wide and dark: the picks inside, no sideways scroll; no errors; the real notification
// server never asked.
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
// ストレッチ with one of the 16 (🧘, 花); 読書 and 単語 with one typed before (😀, 🍙); 夜ふかし none
const ITEMS = [{ id: "r1", name: "ストレッチ", emoji: "🧘", order: 0, createdAt: T("2026-11-01") },
  { id: "r2", name: "読書", emoji: "😀", order: 1, createdAt: T("2026-11-01") },
  { id: "r3", name: "単語", emoji: "🍙", order: 2, createdAt: T("2026-11-01") },
  { id: "r4", name: "夜ふかし", order: 3, createdAt: T("2026-11-01") }];
const DAYS = [{ id: "2026-12-12", date: "2026-12-12", done: ["r1", "r2"], updatedAt: T("2026-12-12", "21:00") }];
const TYPED = /😀|🍙/u;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem("tsumikasane:" + k) || "[]"), k);
const kept = async (p) => Object.fromEntries((await ls(p, "routines")).map((r) => [r.id, r.emoji ?? null]));
const row = (p, id) => p.locator(`#rtList li[data-rt="${id}"]`);
const openItem = async (p, id) => { await row(p, id).locator(".rt-opts").click(); await wait(p, 600); };
const save = async (p) => { await p.locator("#recSave").click(); await wait(p, 600); };
// the page: each row's icon (none: ""), the week's table and 項目ごとの記録 (icon, name), any typed one shown
const page = (p) => p.evaluate(() => {
  const ico = (n) => n ? n.querySelector("svg.lc use")?.getAttribute("href") || n.textContent.trim() : "";
  const rows = Object.fromEntries([...document.querySelectorAll("#rtList > li[data-rt]")].map((li) => [li.dataset.rt, ico(li.querySelector(".rt4-emoji"))]));
  const week = [...document.querySelectorAll("#rtWeek tbody th")].map((th) => [ico(th.querySelector(".rt4-ico")), th.textContent.trim()]);
  const stats = [...document.querySelectorAll("#rtStats .rt-stat-name")].map((n) => [ico(n.querySelector(".rt4-ico")), n.textContent.trim()]);
  return { rows, week, stats, text: document.getElementById("sec-routine")?.innerText || "", wide: document.documentElement.scrollWidth > innerWidth };
});
// the sheet's 絵文字: its label, any field to type in, the picks (icon or text, pressed, inside), the one kept unseen
const sheet = (p) => p.evaluate(() => {
  const form = document.getElementById("recForm"), lab = document.getElementById("rtiEmojiLabel"), group = form.querySelector(".rt4-emoji-picks");
  const picks = [...form.querySelectorAll(".rt4-emoji-pick")].map((b) => { const r = b.getBoundingClientRect(), g = group.getBoundingClientRect();
    return { what: b.querySelector("svg.lc use")?.getAttribute("href") || b.textContent.trim(), on: b.getAttribute("aria-pressed") === "true", bg: getComputedStyle(b).backgroundColor, inside: r.left >= g.left - 1 && r.right <= g.right + 1 && r.right <= innerWidth }; });
  const kept = document.getElementById("rtiEmoji");
  return { label: lab?.textContent.replace(/\s+/g, ""), named: group?.getAttribute("role") === "group" && group?.getAttribute("aria-labelledby") === "rtiEmojiLabel",
    typed: !!form.querySelector(".rt4-emoji-field, .rt4-emoji-box, .rt4-emoji-shown") || [...form.querySelectorAll(".rt4-emoji-picks input")].some((x) => x.type !== "hidden"),
    keptType: kept?.type ?? null, kept: kept?.value ?? null, on: picks.filter((x) => x.on).map((x) => x.what), picks, wide: document.documentElement.scrollWidth > innerWidth };
});
async function device(b, o = {}) {
  const p = await phone(b, at("07:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. the page: 花 on ストレッチ (the week's table and 項目ごとの記録 too); the ones typed before shown nowhere
  const g1 = await page(p);
  ok(g1.rows.r1 === "#lc-flower-2" && g1.rows.r2 === "" && g1.rows.r3 === "" && g1.rows.r4 === "", "1. the rows: 花 on ストレッチ; the typed 😀 🍙 not shown; none", g1.rows);
  ok(JSON.stringify(g1.week) === JSON.stringify([["#lc-flower-2", "ストレッチ"], ["", "読書"], ["", "単語"], ["", "夜ふかし"]]) && JSON.stringify(g1.stats.slice(0, 2)) === JSON.stringify([["#lc-flower-2", "ストレッチ"], ["", "読書"]]) && !TYPED.test(g1.text),
    "1. the week's table and 項目ごとの記録: the icon as before, no typed one anywhere", { week: g1.week, stats: g1.stats });
  // 2. ⋯ of ストレッチ: アイコン (任意; 絵文字 till 2026-12-19) with no field to type in; the 16 icons and なし; 花 marked, it alone
  await openItem(p, "r1");
  const s2 = await sheet(p);
  ok(s2.label === "アイコン任意" && s2.named && !s2.typed && s2.keptType === "hidden" && !(await p.$("#recForm input[type=text]#rtiEmoji")), "2. 絵文字: no field to type in (the one kept, unseen)", s2);
  ok(s2.picks.length === 17 && s2.picks[16].what === "なし" && s2.picks.slice(0, 16).every((x) => x.what.startsWith("#lc-")) && JSON.stringify(s2.on) === JSON.stringify(["#lc-flower-2"]) && s2.kept === "🧘",
    "2. the 16 icons and なし; 花 marked, it alone", { on: s2.on, picks: s2.picks.map((x) => x.what) });
  ok(s2.picks.find((x) => x.on).bg !== s2.picks.find((x) => !x.on).bg, "2. the one marked: its own colour", s2.picks.slice(0, 3));
  // 3. 本 picked: it alone marked; saved as 📖 (as before), its icon on the row
  await p.locator('#recForm .rt4-emoji-pick[aria-label="アイコン 本"]').click(); await wait(p, 200);
  ok(JSON.stringify((await sheet(p)).on) === JSON.stringify(["#lc-book-open"]), "3. 本 picked: it alone marked", (await sheet(p)).on);
  await save(p);
  ok((await kept(p)).r1 === "📖" && (await page(p)).rows.r1 === "#lc-book-open", "3. saved as 📖; the row: 本", await kept(p));
  // 4. ⋯ of 読書 (😀 typed before): なし marked; saved as it is, the typed one kept, still shown nowhere
  await openItem(p, "r2");
  const s4 = await sheet(p);
  ok(JSON.stringify(s4.on) === JSON.stringify(["なし"]) && s4.kept === "😀" && !s4.typed, "4. one typed before: なし marked (kept unseen)", s4.on);
  await save(p);
  const k4 = await kept(p), g4 = await page(p);
  ok(k4.r2 === "😀" && k4.r3 === "🍙" && g4.rows.r2 === "" && !TYPED.test(g4.text), "4. saved: 😀 kept as it was; not shown", { k4, rows: g4.rows });
  // 5. しずく picked for 読書: in place of 😀; なし for ストレッチ: none
  await openItem(p, "r2");
  await p.locator('#recForm .rt4-emoji-pick[aria-label="アイコン しずく"]').click(); await wait(p, 200);
  await save(p);
  await openItem(p, "r1");
  await p.locator("#recForm .rt4-emoji-pick.none").click(); await wait(p, 200);
  ok(JSON.stringify((await sheet(p)).on) === JSON.stringify(["なし"]), "5. なし: it alone marked", (await sheet(p)).on);
  await save(p);
  const k5 = await kept(p), g5 = await page(p);
  ok(k5.r2 === "💧" && k5.r1 === null && g5.rows.r2 === "#lc-droplet" && g5.rows.r1 === "", "5. 読書: しずく (💧) in place of 😀; ストレッチ: none", { k5, rows: g5.rows });
  // 6. 1つずつ進める: 単語 (🍙 typed before) with no mark
  await p.locator("#sec-routine button", { hasText: "1つずつ進める" }).click(); await wait(p, 600);
  const steps = [];
  for (let i = 0; i < 4; i++) {
    const n = await p.evaluate(() => { const x = document.getElementById("rt2StepName"); return x ? { ico: x.querySelector("svg.lc use")?.getAttribute("href") || null, text: x.textContent.trim() } : null; });
    if (!n) break;
    steps.push(n);
    if (n.text === "単語") break;
    const done = p.locator("#rt2StepDone");
    if (!(await done.isVisible().catch(() => false))) break;
    await done.click(); await wait(p, 500);
  }
  const w6 = steps.find((x) => x.text === "単語");
  ok(w6 && w6.ico === null && steps.every((x) => !TYPED.test(x.text)), "6. 1つずつ進める: 単語 with no mark (🍙 not shown)", steps);
  await p.keyboard.press("Escape"); await wait(p, 400);
  ok(!p.errs.length && !p.real.length, "6. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  // 7. after a reload: the same; 🍙 still kept
  await p.reload(); await wait(p, 900);
  const g7 = await page(p), k7 = await kept(p);
  ok(g7.rows.r2 === "#lc-droplet" && g7.rows.r1 === "" && g7.rows.r3 === "" && k7.r3 === "🍙" && !TYPED.test(g7.text), "7. after a reload: the same; 🍙 kept, not shown", { rows: g7.rows, k7 });
  await p.context().close();

  // 8. 320 wide, dark: ⋯ of ストレッチ, 花 marked, the picks inside, no field, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const g8 = await page(q);
  await openItem(q, "r1");
  const s8 = await sheet(q);
  ok(JSON.stringify(s8.on) === JSON.stringify(["#lc-flower-2"]) && !s8.typed && s8.picks.length === 17 && s8.picks.every((x) => x.inside) && !s8.wide && !g8.wide && g8.rows.r2 === "",
    "8. 320 wide, dark: 花 marked, the picks inside, no field, no sideways scroll", { s8, wide: g8.wide });
  ok(!q.errs.length && !q.real.length, "8. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
