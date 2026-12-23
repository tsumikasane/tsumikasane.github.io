// つみかさね：バックアップと記録の設定のカード (the user's call, 2026-12-09: 「つみかさねぺーじのバックアップと記録の設定の「チェッ
// クを付けたカードが、つみかさねの階段の下に出ます。≡ を上下にドラッグすると、順番を変えられます。」の文言を削除して」, the words
// alone): the sheet's カード, its list with nothing under it, バックアップ right under it (24px, as Claudeに送る under
// バックアップ's list: 写真とファイル, there till 2026-12-09, taken out; 表にして書き出す（CSV）, there till 2026-12-19, taken out), the words nowhere (in the sheet, nor on the page). Kept, as before: a card's check taken off (日記), its card not under
// つみかさね's stairs, checked again, back; ≡ dragged up past the rows above (勉強 above 日記), that order in the list, kept, and on
// the page. Dark and 320 wide: the same, nothing out sideways. No errors; the real notification server never asked. The records
// are made up
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-09", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = ["チェックを付けたカードが、つみかさねの階段の下に出ます。", "≡ を上下にドラッグすると、順番を変えられます。"];
// 日記 and 勉強, so their cards are on つみかさね's page
const data = () => ({
  journal: [{ id: "2026-12-08", date: "2026-12-08", text: "よく歩いた", createdAt: T("2026-12-08", "21:00") }, { id: today, date: today, text: "本を読んだ", createdAt: T(today, "08:00") }],
  study: [{ id: "s1", date: "2026-12-08", minutes: 60, createdAt: T("2026-12-08", "20:00") }],
});
async function device(b, o = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data(), "tsumi"); await wait(p, 1200);
  return p;
}
// the sheet's カード: its heading, its rows, what shows right after its list and how far under it, against what shows after
// バックアップ's list (Claudeに送る) and how far; the words anywhere (the page as it shows, and the group's words, those hidden
// too); sideways scroll
const look = (p) => p.evaluate((GONE) => {
  const g = document.getElementById("backupGroup"), list = document.getElementById("recCardList"), sh = g.closest("dialog");
  const vis = (e) => { while (e && !e.getClientRects().length) e = e.nextElementSibling; return e; };
  const next = vis(list.nextElementSibling), bk = [...g.querySelectorAll(":scope > h3.group-head")].find((h) => h.textContent.trim() === "バックアップ");
  const bkList = bk ? bk.nextElementSibling : null, bkNext = bkList ? vis(bkList.nextElementSibling) : null;
  const said = (document.body.innerText + "\n" + g.textContent).replace(/ /g, " "); // (≡ and を had a no-break space between them)
  const gap = (a, c) => (a && c ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const name = (e) => (e ? e.tagName + ":" + e.textContent.trim() : null);
  return { open: !!sh?.open && !g.hidden, head: list.previousElementSibling?.textContent.trim() ?? null, rows: list.querySelectorAll(":scope > li").length,
    next: name(next), bkNext: name(bkNext), words: GONE.filter((w) => said.includes(w)), gap: gap(list, next), bkGap: gap(bkList, bkNext),
    side: Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0) };
}, GONE);
const bare = (s) => !!s && s.open && s.head === "カード" && s.rows === 12 && s.next === "H3:バックアップ" && s.bkNext === "H3:Claudeに送る" && !s.words.length
  && s.gap >= 20 && s.gap <= 28 && Math.abs(s.gap - s.bkGap) <= 1 && s.side <= 0;
const prefs = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "recordCards") || {}, P);
// the cards under つみかさね's stairs, in the order they show
const cards = (p) => p.$$eval("#sumCards > .card", (l) => l.map((c) => c.dataset.card || c.querySelector(".sum-open")?.dataset.kind || "days"));
const gear = async (p) => {
  await p.click("#recSettings"); await wait(p, 800);
  await p.evaluate(() => document.querySelector('#recCardList li[data-key="weight"]').scrollIntoView({ block: "center" })); await wait(p, 400);
};
const shut = async (p) => { await p.locator("#sheetDone").click(); await wait(p, 700); };
const listKeys = (p) => p.$$eval("#recCardList > li", (l) => l.map((x) => x.dataset.key));
const picked = (p, k) => p.evaluate((k) => document.querySelector(`#recCardList li[data-key="${k}"] .tile-pick`)?.getAttribute("aria-checked") ?? null, k);
const pick = async (p, k) => { await p.locator(`#recCardList li[data-key="${k}"] .tile-pick`).click(); await wait(p, 400); };

(async () => {
  const b = await chromium.launch();

  // 1. light, 393 wide: カード, its list, nothing under it; バックアップ 24px under it, as Claudeに送る under バックアップ's list
  const p = await device(b);
  const before = await cards(p);
  await gear(p);
  let s = await look(p);
  ok(before.includes("journal") && before.includes("study") && before.indexOf("journal") < before.indexOf("study"), "1. 日記's and 勉強's cards on つみかさね, 日記 first", before);
  ok(bare(s), "1. カード: its list, nothing under it (no 「チェックを付けたカードが、…」); バックアップ 24px under it, as Claudeに送る under バックアップ's list", s);

  // 2. a card's check taken off (日記): unchecked, kept hidden, its card not on つみかさね; checked again, back
  await pick(p, "journal");
  let was = await picked(p, "journal"), pr = await prefs(p);
  await shut(p);
  let shown = await cards(p);
  ok(was === "false" && (pr.hidden || []).includes("journal") && !shown.includes("journal") && shown.includes("study"), "2. 日記's check off: hidden, its card not on つみかさね", { was, hidden: pr.hidden, shown });
  await gear(p);
  await pick(p, "journal");
  was = await picked(p, "journal"); pr = await prefs(p);
  await shut(p);
  shown = await cards(p);
  ok(was === "true" && !(pr.hidden || []).includes("journal") && shown.includes("journal"), "2. checked again: 日記's card back on つみかさね", { was, hidden: pr.hidden, shown });

  // 3. ≡ dragged up, 勉強's grip to 日記's: 勉強 right above 日記 in the list, the rest as they were; kept; on つみかさね, 勉強 first
  await gear(p);
  const keys = await listKeys(p);
  const g1 = await p.locator('#recCardList li[data-key="study"] .grip').boundingBox(), g2 = await p.locator('#recCardList li[data-key="journal"] .grip').boundingBox();
  await p.mouse.move(g1.x + g1.width / 2, g1.y + g1.height / 2); await p.mouse.down();
  for (let k = 1; k <= 10; k++) { await p.mouse.move(g1.x + g1.width / 2, g1.y + g1.height / 2 + ((g2.y - g1.y) * k) / 10); await wait(p, 30); }
  await p.mouse.up(); await wait(p, 500);
  const keys2 = await listKeys(p);
  pr = await prefs(p);
  await shut(p);
  const after = await cards(p);
  const rest = (l) => J(l.filter((k) => k !== "study"));
  ok(keys.indexOf("journal") < keys.indexOf("study") && keys2.indexOf("study") + 1 === keys2.indexOf("journal") && rest(keys2) === rest(keys),
    "3. ≡ dragged: 勉強 right above 日記 in the list, the rest as they were", { keys, keys2 });
  ok((pr.order || []).indexOf("study") >= 0 && (pr.order || []).indexOf("study") < (pr.order || []).indexOf("journal"), "3. the order kept: 勉強, then 日記", pr.order);
  ok(after.indexOf("study") >= 0 && after.indexOf("study") < after.indexOf("journal"), "3. on つみかさね: 勉強's card, then 日記's", after);

  // 4. dark: the same
  const d = await device(b, { colorScheme: "dark" });
  await gear(d);
  s = await look(d);
  ok(bare(s), "4. dark: カード's list, nothing under it, バックアップ 24px under; nothing out sideways", s);

  // 5. 320 wide: the same
  const r = await device(b, { viewport: { width: 320, height: 700 } });
  await gear(r);
  s = await look(r);
  ok(bare(s), "5. 320 wide: カード's list, nothing under it, バックアップ 24px under; nothing out sideways", s);

  // 6. no errors; the real notification server never asked
  const all = [p, d, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "6. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
