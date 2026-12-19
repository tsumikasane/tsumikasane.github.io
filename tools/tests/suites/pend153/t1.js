// ルーティーン (the user's call, 2026-12-19: 「151,152,153をお願い」, the pending 修正案 153): in an item's 項目の設定 (⋯) the
// heading 「絵文字」 is 「アイコン」 (任意 as before), and the 16 picks are read as 「アイコン しずく」 and so on (they were
// 「絵文字 …」); the group named by it. Picked and saved as before (kept as the same emoji), なし as before; the sheet says
// 絵文字 nowhere. Dark and 320 wide too, nothing out sideways; no errors; the real
// notification server never asked. (The items are made up)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const ITEMS = [{ id: "r1", name: "ストレッチ", emoji: "🧘", order: 0, createdAt: T("2026-11-01") },
  { id: "r2", name: "読書", order: 1, createdAt: T("2026-11-01") }];
const NAMES = ["しずく", "本", "花", "歯ブラシ", "薬", "足あと", "運動ぐつ", "力こぶ", "ほうき", "ノート", "えんぴつ", "ベッド", "目覚まし時計", "音符", "りんご", "芽"];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem("tsumikasane:" + k) || "[]"), k);
const kept = async (p) => Object.fromEntries((await ls(p, "routines")).map((r) => [r.id, r.emoji ?? null]));
async function device(b, o = {}) {
  const p = await phone(b, at("07:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, { routines: ITEMS }, "routine"); await wait(p, 900);
  return p;
}
const openItem = async (p, id) => { await p.locator(`#rtList li[data-rt="${id}"] .rt-opts`).click(); await wait(p, 600); };
const sheet = (p) => p.evaluate(() => {
  const form = document.getElementById("recForm"), lab = document.getElementById("rtiEmojiLabel"), group = form.querySelector(".rt4-emoji-picks");
  const picks = [...form.querySelectorAll(".rt4-emoji-pick")];
  const lr = lab?.getBoundingClientRect(), gr = group?.getBoundingClientRect();
  return { open: document.getElementById("daySheet").open, label: lab ? lab.textContent.replace(/\s+/g, "") : null, named: group?.getAttribute("aria-labelledby") === "rtiEmojiLabel",
    reads: picks.map((b) => b.getAttribute("aria-label")), last: picks.at(-1)?.textContent.trim(), on: picks.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.getAttribute("aria-label") || b.textContent.trim()),
    says: (form.innerText + " " + [...form.querySelectorAll("[aria-label]")].map((e) => e.getAttribute("aria-label")).join(" ")).includes("絵文字"),
    over: lr && gr ? lr.bottom <= gr.top + 2 : null, wide: document.documentElement.scrollWidth > document.documentElement.clientWidth };
});

(async () => {
  const b = await chromium.launch(), all = [];
  let p = await device(b); all.push(p);
  // 1. 項目の設定 of ストレッチ: アイコン (任意), the 16 read as アイコン …, なし last; 花 marked; 絵文字 said nowhere
  await openItem(p, "r1");
  let s = await sheet(p);
  ok(s.open && s.label === "アイコン任意" && s.named, "1. the heading 「アイコン 任意」, the picks' group named by it", s);
  ok(JSON.stringify(s.reads.slice(0, 16)) === JSON.stringify(NAMES.map((n) => "アイコン " + n)) && s.reads.length === 17 && s.last === "なし", "1. the 16 read as 「アイコン しずく」…「アイコン 芽」; なし last", s.reads);
  ok(JSON.stringify(s.on) === JSON.stringify(["アイコン 花"]) && !s.says, "1. 花 marked (as before); 絵文字 said nowhere in the sheet", s);
  // 2. 本 picked and saved: kept as 📖 (as before); the row its icon
  await p.locator('#recForm .rt4-emoji-pick[aria-label="アイコン 本"]').click(); await wait(p, 200);
  s = await sheet(p);
  ok(JSON.stringify(s.on) === JSON.stringify(["アイコン 本"]), "2. 本 picked: it alone marked", s.on);
  await p.locator("#recSave").click(); await wait(p, 700);
  let k = await kept(p);
  const row = await p.evaluate(() => document.querySelector('#rtList li[data-rt="r1"] .rt4-emoji svg.lc use')?.getAttribute("href") || null);
  ok(k.r1 === "📖" && k.r2 === null && row === "#lc-book-open", "2. saved as 📖 (as before), the row's icon 本", { k, row });
  // 3. なし on 読書 as before: none kept
  await openItem(p, "r2");
  s = await sheet(p);
  ok(s.label === "アイコン任意" && JSON.stringify(s.on) === JSON.stringify(["なし"]), "3. 読書 (none): アイコン, なし marked", s);
  await p.locator('#recForm .rt4-emoji-pick[aria-label="アイコン しずく"]').click(); await p.locator("#recForm .rt4-emoji-pick.none").click(); await wait(p, 200);
  await p.locator("#recSave").click(); await wait(p, 700);
  ok((await kept(p)).r2 === null, "3. しずく then なし, saved: none", await kept(p));
  // 4. dark, 320 wide: the heading アイコン over the picks, nothing out sideways
  p = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } }); all.push(p);
  await openItem(p, "r2");
  s = await sheet(p);
  ok(s.label === "アイコン任意" && s.over && !s.says && !s.wide, "4. dark, 320 wide: アイコン over the picks, 絵文字 nowhere, nothing out sideways", s);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
