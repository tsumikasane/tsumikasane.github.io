// プライバシーポリシー (the user's call, 2026-12-17: 「国土地理院の出典をプライバシーポリシーに書き足して」): the ランレベル map's
// source, taken out from under that page at the user's call the same day (保留中の修正案の116), said at this page's foot:
// 「ランレベルの地図：地球地図日本（国土地理院）を加工して作成」, after 9. お問い合わせ and right over 「つみかさねにもどる」, in
// the page's muted small type. The headings 1〜9 and the way back as they were. 393 light and 320 dark: no sideways
// scroll. ランレベル's own page still without the words (runs here made up)
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const SRC = "ランレベルの地図：地球地図日本（国土地理院）を加工して作成";
const HEADS = ["1. 集める情報", "2. 使い道", "3. 情報をあずけるサービス", "4. ほかの人にわたすこと", "5. 運営者が見られるもの", "6. 情報を消す", "7. 守るためにしていること", "8. このポリシーを変えるとき", "9. お問い合わせ"];
const CREDIT = /地球地図日本|国土地理院|加工して作成/;
const look = (p) => p.evaluate((SRC) => {
  const main = document.querySelector("main"), kids = [...main.children], feet = [...main.querySelectorAll("p.foot")];
  const src = feet.find((e) => e.textContent.trim() === SRC), at = kids.indexOf(src), cs = (e) => getComputedStyle(e);
  const shown = (e) => !!e && e.getClientRects().length > 0 && e.offsetHeight > 0;
  return { found: !!src, shown: shown(src), all: (main.innerText.match(/地球地図日本/g) || []).length,
    before: at > 0 ? kids[at - 1].querySelector("h2")?.textContent : null, after: kids[at + 1]?.querySelector("a")?.textContent ?? null, afterHref: kids[at + 1]?.querySelector("a")?.getAttribute("href") ?? null,
    last: kids[kids.length - 1] === kids[at + 1], color: src ? cs(src).color : null, muted: cs(document.querySelector(".date")).color, size: src ? cs(src).fontSize : null,
    gap: src ? Math.round(kids[at + 1].getBoundingClientRect().top - src.getBoundingClientRect().bottom) : null,
    heads: [...main.querySelectorAll("section h2")].map((h) => h.textContent), back: main.querySelector("a.back")?.textContent ?? null,
    side: document.documentElement.scrollWidth - innerWidth };
}, SRC);
async function policy(b, tag, o = {}) {
  const p = await phone(b, new Date("2026-12-17T21:00:00+09:00"), { deviceScaleFactor: 1, ...o });
  await p.goto(URL0 + "privacy.html"); await p.waitForTimeout(400);
  const s = await look(p);
  ok(s.found && s.shown && s.all === 1, `${tag}: 「${SRC}」 at the foot, once`, s);
  ok(s.before === "9. お問い合わせ" && s.after === "つみかさねにもどる" && s.afterHref === "./" && s.last && s.gap >= 6 && s.gap <= 10,
    `${tag}: after 9. お問い合わせ, right over 「つみかさねにもどる」 (the page's last)`, s);
  ok(s.color === s.muted && s.size === "15px", `${tag}: the page's muted small type`, { color: s.color, muted: s.muted, size: s.size });
  ok(JSON.stringify(s.heads) === JSON.stringify(HEADS) && s.back === "‹ つみかさねにもどる" && s.side <= 0, `${tag}: the headings and the way back as they were, no sideways scroll`, s);
  ok(!p.errs.length, `${tag}: no page errors`, p.errs);
  await p.close();
}
(async () => {
  const b = await chromium.launch();
  await policy(b, "393");
  await policy(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  // ランレベル's page: still no source under it
  const p = await phone(b, new Date("2026-12-17T21:00:00+09:00"), { deviceScaleFactor: 1 });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  const W = [0, 1, 2].map((i) => ({ id: "w" + i, date: `2026-12-1${i}`, type: "ランニング", km: 10, minutes: 60, createdAt: Date.parse(`2026-12-1${i}T07:00:00+09:00`) }));
  await seed(p, { workouts: W }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await p.waitForTimeout(900);
  await p.click("#runLevelCard"); await p.waitForTimeout(800);
  const r = await p.evaluate(() => { const sec = document.getElementById("sec-runlevel"); return { shown: !sec.hidden, text: sec.innerText, cr: !!sec.querySelector(".rl-credit") }; });
  ok(r.shown && !r.cr && !CREDIT.test(r.text), "ランレベル's page: no map's source under it (still taken out)", r.text.slice(-160));
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
