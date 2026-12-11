// つみかさね's settings, 実績バッジ (the user's call, 2026-12-11): the words under each badge's name gone, all nine (「7日つづけて
// 積む」「30日つづけて積む」…「チャレンジをやりとげる」, and the won one's 「○/○ にもらった」), the words alone: each badge its
// circle and its name, no room left where the words were; the nine, their names, icons, the won ones gold, 実績バッジ（2 / 9）
// and what VoiceOver reads as before; the records kept. 320 wide and dark: the same, no sideways scroll. No errors; the
// real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-11";
const D = (i) => new Date(Date.parse(`${DAY}T12:00:00+09:00`) - i * 864e5).toISOString().slice(0, 10);
const T = (d, h, m = 0) => Date.parse(`${d}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+09:00`);
// seven days on end (12/5〜12/11), one of them before 7 in the morning: 7日連続 and 早起き won
const DATA = { meals: Array.from({ length: 7 }, (_, i) => ({ id: "m" + i, date: D(i), slot: "朝食", text: "例のメモ", createdAt: T(D(i), i === 3 ? 6 : 8, i === 3 ? 30 : 0) })) };
const NAMES = ["7日連続", "30日連続", "100日連続", "1日で5種類", "1日で全種類", "1日で20こ", "早起き", "夜ふかし", "チャレンジ達成"];
const ICONS = ["flame", "medal", "trophy", "layers", "rainbow", "blocks", "sunrise", "moon-star", "flag"];
const WORDS = ["7日つづけて積む", "30日つづけて積む", "100日つづけて積む", "1日に5種類の記録を積む", "9種類を1日で積む", "1日に20こ積む", "朝7時より前に積む", "夜11時すぎに積む", "チャレンジをやりとげる", "にもらった", "もらった"];
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("tsumiBadges");
  if (!box) return null;
  const r = box.getBoundingClientRect(), cs = getComputedStyle(box);
  return { head: document.getElementById("tsumiBadgeHead")?.textContent, text: box.innerText, side: document.documentElement.scrollWidth - innerWidth,
    padT: parseFloat(cs.paddingTop), padB: parseFloat(cs.paddingBottom), top: r.top, bottom: r.bottom, left: r.left, right: r.right,
    bs: [...box.querySelectorAll(".ts-badge")].map((b) => {
      const q = b.getBoundingClientRect(), nm = b.querySelector(".nm").getBoundingClientRect(), mk = b.querySelector(".mark").getBoundingClientRect();
      return { name: b.querySelector(".nm")?.textContent, kids: [...b.children].map((c) => c.className).join(), sub: !!b.querySelector(".sub"), text: b.innerText.trim(),
        on: b.classList.contains("on"), gold: getComputedStyle(b.querySelector(".mark")).backgroundImage !== "none", icon: b.querySelector(".mark use")?.getAttribute("href"),
        aria: b.getAttribute("aria-label"), top: q.top, bottom: q.bottom, left: q.left, right: q.right, nmBottom: nm.bottom, mkTop: mk.top };
    }) };
});
const same = (g) => !!g && g.head === "実績バッジ（2 / 9）" && g.bs.map((b) => b.name).join() === NAMES.join() && g.bs.every((b, i) => b.icon === "#lc-" + ICONS[i])
  && g.bs.filter((b) => b.on).map((b) => b.name).join() === "7日連続,早起き" && g.bs.every((b) => b.on === b.gold)
  && g.bs[0].aria === "7日連続：もらいました" && g.bs[1].aria === "30日連続：30日つづけて積む" && g.bs[6].aria === "早起き：もらいました" && g.bs[8].aria === "チャレンジ達成：チャレンジをやりとげる";
const gone = (g) => !!g && g.bs.length === 9 && g.bs.every((b) => !b.sub && b.kids === "mark,nm" && b.text === b.name) && WORDS.every((w) => !g.text.includes(w));
// no room left: each badge ends at its name; the last row's room under it as the card's room over the first
const tight = (g) => !!g && g.bs.every((b) => Math.abs(b.bottom - b.nmBottom) <= 1 && Math.abs(b.top - b.mkTop) <= 1)
  && Math.abs((g.bottom - Math.max(...g.bs.map((b) => b.bottom))) - (Math.min(...g.bs.map((b) => b.top)) - g.top)) <= 1
  && g.bs.every((b) => b.left >= g.left && b.right <= g.right);
async function device(b, o = {}) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "tsumi"); await wait(p, 1500);
  await p.click("#tsumiSettings"); await wait(p, 900);
  await p.locator("#tsumiBadges").scrollIntoViewIfNeeded(); await wait(p, 300);
  return p;
}
(async () => {
  const b = await chromium.launch(), all = [];

  // 1. the words under the names gone, all nine; the rest as before; no room left
  const p = await device(b); all.push(p);
  let g = await look(p);
  ok(gone(g), "1. no words under the names (「7日つづけて積む」…「チャレンジをやりとげる」, 「○/○ にもらった」): each badge its circle and its name", g && { text: g.text, bs: g.bs.map((x) => [x.kids, x.text]) });
  ok(same(g), "1. the nine, their names and icons, the won ones gold, 実績バッジ（2 / 9）, what VoiceOver reads, as before", g && { head: g.head, bs: g.bs.map((x) => [x.name, x.icon, x.on, x.gold, x.aria]) });
  ok(tight(g), "1. no room left where the words were: each badge ends at its name, the card's room under as over", g && { top: g.top, bottom: g.bottom, bs: g.bs.map((x) => [x.top, x.bottom, x.mkTop, x.nmBottom]) });
  ok(await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "meals") || "[]").length === 7, P), "1. the records kept");

  // 2. 320 wide and dark: the same, no sideways scroll
  const s = await device(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  g = await look(s);
  ok(gone(g) && same(g) && tight(g) && g.side <= 0, "2. 320 wide and dark: the same, no sideways scroll", g && { side: g.side, text: g.text });

  for (const x of all) ok(!x.errs.length && !x.real.length, "no errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
