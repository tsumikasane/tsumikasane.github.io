// つみかさね's 記録 page, its 「○○のページを開く」 (ダイエット's kinds: 「ダイエットの○○を開く」) a light green capsule (the
// user's call, 2026-12-14: 「日記のページを開く」 and the other kinds' 「薄緑色に修正して」). On each kind (日記, 食事, 運動,
// からだ, 勉強, ルーティーン, 家計簿): btn tint, the accent's colour on its tint, as long as its words, to the left, 40 tall with
// a 44 reach, its words whole; pressed, that kind's page. The list's other tools (数でしぼる…選んで削除) light green too.
// The same at 320 wide, dark. No sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-14", Y = "2026-12-13";
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = {
  journal: [{ id: Y, date: Y, text: "例のメモ", createdAt: T(Y, "21:00") }, { id: "2026-12-12", date: "2026-12-12", text: "例のメモB", createdAt: T("2026-12-12", "21:00") }],
  study: [{ id: "s1", date: Y, minutes: 60, note: "英語", createdAt: T(Y, "20:00") }],
};
const TOOLS = ["数でしぼる", "期間・曜日でしぼる", "記録のない日も出す", "選んで削除"];
const DIET = ["食事", "運動", "からだ"];
const wait = (p, ms) => p.waitForTimeout(ms);
const toList = async (p) => {
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 800);
  await p.locator('#sumCards .sum-open[data-kind="journal"]').click(); await wait(p, 800);
};
const pick = async (p, label) => {
  await p.evaluate((label) => [...document.querySelectorAll("#rec6Kinds button")].find((x) => x.textContent === label)?.click(), label);
  await wait(p, 600);
};
// the button (classes, colour and tint, size, reach, roundness, where, words whole), the accent, the kinds, the other tools
const look = (p) => p.evaluate((TOOLS) => {
  const R = Math.round, b = document.getElementById("recListPage");
  const probe = document.createElement("span"); probe.style.color = "var(--accent)"; document.body.append(probe);
  const accent = getComputedStyle(probe).color; probe.remove();
  const kinds = [...document.querySelectorAll("#rec6Kinds button")].map((x) => ({ text: x.textContent, on: x.getAttribute("aria-current") === "page" }));
  const tools = [...document.querySelectorAll("#sec-reclist button")].filter((x) => TOOLS.includes(x.textContent.trim()) && x.getClientRects().length)
    .map((x) => ({ text: x.textContent.trim(), cls: x.className, color: getComputedStyle(x).color, bg: getComputedStyle(x).backgroundColor }));
  const out = { accent, kinds, tools, tab: document.documentElement.dataset.tab, wide: document.documentElement.scrollWidth > innerWidth };
  if (!b || !b.getClientRects().length) return { ...out, btn: null };
  const r = b.getBoundingClientRect(), cs = getComputedStyle(b), af = getComputedStyle(b, "::after"), pr = b.parentElement.getBoundingClientRect();
  const g = document.createRange(); g.selectNodeContents(b); const q = g.getBoundingClientRect();
  return { ...out, btn: { text: b.textContent, cls: b.className, color: cs.color, bg: cs.backgroundColor, left: R(r.left), right: R(r.right), w: R(r.width), h: R(r.height),
    reach: R(r.height - parseFloat(af.top || 0) - parseFloat(af.bottom || 0)), round: parseFloat(cs.borderTopLeftRadius) >= Math.min(r.height / 2, 20) - 1,
    cut: q.left < r.left - 0.5 || q.right > r.right + 0.5 || q.top < r.top - 0.5 || q.bottom > r.bottom + 0.5,
    toLeft: Math.abs(r.left - pr.left) <= 1, short: Math.abs(r.width - q.width - 32) <= 2 && r.width < innerWidth - 40, inView: r.left >= 0 && r.right <= innerWidth } };
}, TOOLS);
// (the tint read as rgba(…, 0.13) or color(srgb … / 0.13): the accent at 13%)
const capsule = (x, g) => !!x && x.color === g.accent && x.bg !== x.color && /[ ,]0\.13\)$/.test(x.bg) && /\bbtn\b/.test(x.cls) && /\btint\b/.test(x.cls)
  && !/chip-btn|link-btn/.test(x.cls) && x.h >= 40 && x.reach >= 44 && x.round && !x.cut && x.toLeft && x.short && x.inView;
const words = (label) => (DIET.includes(label) ? `ダイエットの${label}を開く` : `${label}のページを開く`);
async function device(b, size, dark) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...(size ? { viewport: size } : {}), ...(dark ? { colorScheme: "dark" } : {}) });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "tsumi");
  await wait(p, 1200);
  return p;
}
async function everyKind(p, tag) {
  await toList(p);
  const first = await look(p);
  const labels = first.kinds.map((k) => k.text);
  ok(labels.join(",") === "日記,食事,運動,からだ,勉強,ルーティーン,家計簿", `${tag}: 記録のページ、種類が前のとおり並ぶ`, labels);
  for (const label of labels) {
    await pick(p, label);
    const g = await look(p);
    ok(g.kinds.find((k) => k.on)?.text === label, `${tag} ${label}: その種類が開いている`, g.kinds);
    ok(capsule(g.btn, g), `${tag} ${label}: 「${words(label)}」が薄緑のカプセル（高さ40・押せる幅44・文字の長さ・左寄せ・切れない）`, { btn: g.btn, accent: g.accent });
    ok(g.btn?.text === words(label), `${tag} ${label}: 文字は「${words(label)}」のまま`, g.btn?.text);
    ok(!g.wide, `${tag} ${label}: 横にはみ出さない`);
  }
  return first;
}
(async () => {
  const b = await chromium.launch();
  // ① 393 wide, light: every kind
  const p = await device(b);
  const g0 = await everyKind(p, "393");
  // ② the list's other tools as before: green words, not capsules
  await pick(p, "日記");
  const g1 = await look(p);
  // (2026-12-14: these too a light green capsule since the user's call; rectoolstint has the rest)
  ok(g1.tools.length >= 3 && g1.tools.every((t) => /\btint\b/.test(t.cls) && !/\blink-btn\b/.test(t.cls) && t.color === g1.accent && /[ ,]0\.13\)$/.test(t.bg)),
    "393: 「数でしぼる」なども薄緑のボタン", g1.tools);
  // ③ pressed: 日記 opens the 日記 page; からだ (a ダイエット kind) the ダイエット page
  await p.click("#recListPage"); await wait(p, 900);
  ok((await look(p)).tab === "journal", "393: 「日記のページを開く」を押すと日記のページが開く", (await look(p)).tab);
  await toList(p); await pick(p, "からだ");
  await p.click("#recListPage"); await wait(p, 900);
  ok((await look(p)).tab === "diet", "393: 「ダイエットのからだを開く」を押すとダイエットのページが開く", (await look(p)).tab);
  await toList(p); await pick(p, "勉強");
  await p.click("#recListPage"); await wait(p, 900);
  ok((await look(p)).tab === "study", "393: 「勉強のページを開く」を押すと勉強のページが開く", (await look(p)).tab);
  ok(!p.errs.length, "393: エラーなし", p.errs);
  ok(!p.real.length, "393: 本物の通知サーバーには何も聞かない", p.real);
  await p.close();
  // ④ 320 wide, dark: every kind the same
  const q = await device(b, { width: 320, height: 700 }, true);
  await everyKind(q, "320ダーク");
  ok(!q.errs.length, "320ダーク: エラーなし", q.errs);
  ok(!q.real.length, "320ダーク: 本物の通知サーバーには何も聞かない", q.real);
  await q.close();
  await b.close();
  void g0;
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
