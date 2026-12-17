// からだ's バッジ (the user's call, 2026-12-08: 「からだページのバッジのサブタイトルのような「もらった」「あと○日」「あと○日」の
// ようなものを全部削除して」, 数字は○にしています, tools/REMOVED.md): each of the 16 is its ★ or ☆ and its name, nothing under it (no もらった, no
// あと ○ 日・kg・km・回, nor 目標達成's 「7日平均が目標体重に届く」), and no room left where the words were. One had is yellow
// with its ★ as before, and the count (1 / 16) kept; a new one is said (「バッジ「7日続けて」をもらいました」) and turns yellow
// with its ★. A screen reader hears each by its name alone (「：もらった」「：○○（あと ○ 日）」 after it taken out at the
// user's call, 2026-12-17, tools/REMOVED.md). At 320px nothing out sideways; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const today = "2026-12-08", NOW = new Date(`${today}T09:40:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const T = (d, h = 7) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const Wt = (d, kg) => ({ id: d, date: d, kg, createdAt: T(d) });
const NAMES = ["はじめの一歩", "7日続けて", "30日続けて", "−1 kg", "−3 kg", "−5 kg", "目標達成", "食事を7日", "食事を30日", "運動10日", "運動50日", "フルマラソン分", "100 km", "自己ベスト5回", "1万歩", "よく寝た1週間"];
const GONE = /もらった|あと\s*[\d.,]+|7日平均が目標体重に届く|続けて記録|減らす|運動した日が|ランの合計|自己ベストを|1日に1万歩|7時間睡眠を/;
const GOLD = "rgb(245, 164, 0)";
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const flashes = (p) => p.evaluate(() => window.__flashes || []);
// the card: its head, its words, and each badge: had or not, what it holds, its words, its ★'s color, its background, its name
// for a screen reader, its height against its own icon, gap, name and padding, how far it sticks out, and its row
const card = (p) => p.evaluate(() => {
  const box = document.getElementById("dt9Badges"), r = (e) => e.getBoundingClientRect();
  return { head: box.querySelector(".card-head")?.innerText.replace(/\s+/g, " ").trim(), text: box.innerText.replace(/\s+/g, " "), subs: box.querySelectorAll(".dt9-badge-sub").length,
    items: [...box.querySelectorAll(".dt9-badge-grid > li")].map((li) => {
      const ic = li.querySelector(".dt9-badge-ic"), nm = li.querySelector(".dt9-badge-name"), cs = getComputedStyle(li);
      return { ok: li.classList.contains("ok"), kids: li.children.length, text: li.innerText.replace(/\s+/g, " ").trim(), ic: ic?.textContent, name: nm?.textContent,
        icColor: ic ? getComputedStyle(ic).color : null, bg: cs.backgroundColor, aria: li.getAttribute("aria-label"), h: r(li).height,
        inner: parseFloat(cs.paddingTop) + (ic ? r(ic).height : 0) + parseFloat(cs.rowGap || 0) + (nm ? r(nm).height : 0) + parseFloat(cs.paddingBottom),
        over: li.scrollWidth - li.clientWidth, row: Math.round(r(li).top) };
    }) };
});
// each badge as tall as the tallest in its row needs, no more (nothing left under a name)
const snug = (items) => items.every((x) => Math.abs(x.h - Math.max(...items.filter((y) => y.row === x.row).map((y) => y.inner))) < 1);
async function open(p, data) {
  await seed(p, data, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P);
  await p.reload(); await p.waitForTimeout(1500);
}
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  // (what is said at the bottom, from the page's first moment: a badge is said as the app starts)
  await p.context().addInitScript(() => { window.__flashes = []; new MutationObserver(() => { const t = document.getElementById("status")?.textContent; if (t && window.__flashes[window.__flashes.length - 1] !== t) window.__flashes.push(t); }).observe(document, { childList: true, subtree: true, characterData: true }); });
  const real = [];
  await p.context().route("https://push.example.test/**", (route) => route.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (route) => { real.push(route.request().url()); return route.abort(); });
  // 3 days in a row up to today: はじめの一歩 had, 7日続けて あと 4 日 and 30日続けて あと 27 日 before
  await open(p, { weights: [Wt(addDays(today, -2), 65), Wt(addDays(today, -1), 65), Wt(today, 65)] });

  // 1. each badge its ★ or ☆ and its name, nothing under it
  let c = await card(p);
  ok(J(c.items.map((x) => x.name)) === J(NAMES), "1. the 16 badges, in order", c.items.map((x) => x.name));
  ok(!c.subs && c.items.every((x) => x.kids === 2 && x.text === `${x.ic} ${x.name}`), "1. each its ★ or ☆ and its name, nothing under it", c.items.filter((x) => x.kids !== 2 || x.text !== `${x.ic} ${x.name}`));
  ok(!GONE.test(c.text), "1. no もらった, no あと ○, nor 「7日平均が目標体重に届く」", c.text);
  // 2. the one had as before: ★ in gold on yellow; the rest ☆ in grey; the count kept
  const first = c.items[0], rest = c.items.slice(1);
  ok(first.ok && first.ic === "★" && first.icColor === GOLD && rest.every((x) => !x.ok && x.ic === "☆" && x.bg !== first.bg && x.icColor !== GOLD), "2. はじめの一歩 ★ on yellow, the rest ☆", { first, other: rest[0] });
  ok(c.head === "バッジ 1 / 16", "2. the count: 1 / 16", c.head);
  // 3. no room left where the words were
  ok(snug(c.items), "3. no room left under the names", c.items.map((x) => [x.name, Math.round(x.h), Math.round(x.inner), x.row]));
  // 4. a screen reader hears each by its name alone (no もらった, no あと ○ after it)
  ok(c.items.every((x) => x.aria === x.name) && !c.items.some((x) => GONE.test(x.aria || "") || /：/.test(x.aria || "")),
    "4. each read out by its name alone", c.items.slice(0, 3).map((x) => x.aria));

  // 5. a new one (7 days in a row, はじめの一歩 seen before): said, yellow with its ★, still nothing under it. (Put in and the
  // app opened once: it is said as the app starts, and kept as seen there)
  await p.evaluate(({ P, data }) => { localStorage.clear(); for (const [k, v] of Object.entries(data)) localStorage.setItem(P + k, JSON.stringify(v)); localStorage.setItem(P + "dietPart", "weight"); },
    { P, data: { weights: Array.from({ length: 7 }, (_, i) => Wt(addDays(today, i - 6), 65)), settings: [{ id: "dietBadgesSeen", ids: ["w1"], updatedAt: T("2026-12-01") }] } });
  await p.reload(); await p.waitForTimeout(1500);
  c = await card(p);
  const w7 = c.items[1];
  ok((await flashes(p)).includes("バッジ「7日続けて」をもらいました"), "5. said: バッジ「7日続けて」をもらいました", await flashes(p));
  ok(w7.ok && w7.ic === "★" && w7.icColor === GOLD && w7.bg === c.items[0].bg && w7.text === "★ 7日続けて" && c.head === "バッジ 2 / 16", "5. 7日続けて: ★ on yellow, its name alone; 2 / 16", { w7, head: c.head });
  ok(!c.subs && !GONE.test(c.text) && snug(c.items), "5. nothing under any, no room left", c.text);
  ok(((await ls(p, "settings")).find((x) => x.id === "dietBadgesSeen")?.ids || []).includes("w7"), "5. kept as seen");

  // 6. at 320px: nothing out sideways, still nothing under the names
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(500);
  c = await card(p);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 320 && c.items.every((x) => x.over <= 0), "6. 320px: nothing out sideways", { wide, over: c.items.filter((x) => x.over > 0).map((x) => x.name) });
  ok(!c.subs && !GONE.test(c.text) && snug(c.items), "6. 320px: nothing under the names, no room left", c.items.map((x) => [x.name, Math.round(x.h), Math.round(x.inner), x.row]));

  ok(!p.errs.length && !real.length, "no page errors, the real notification server never asked", { errs: p.errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
