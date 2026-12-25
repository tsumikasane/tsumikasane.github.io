// 目標 (the user's call, 2026-12-17: 「79、80、81をお願い」, tools/REMOVED.md): in a goal's sheet, 見直しをする（この1週間）
// taken out, the feature with it (前回の見直し under it, 「見直しから ○日」 over the goal in the list), and each goal's own
// お知らせ: しばらく進めていないお知らせ and 取り組む時間のお知らせ (with the hint under よく進める曜日・時間帯 that pointed to it).
// None of them there, in the sheet or the list. Kept: 週のノルマ, マスの期限 (よく進める曜日・時間帯 taken out since, 2026-12-25), and the goal's data as it
// was (when it was last looked over, its お知らせ's settings). 320 wide and dark: no sideways scroll; no errors; the real
// notification server never asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-11";
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = /見直しをする|前回の見直し|見直しから|しばらく進めていない(お知らせ|と)|取り組む時間のお知らせ|続けやすいかもしれません/;
const IDS = ["mReviewCard", "mReviewOpen", "mReview", "mReviewFoot", "mNudge", "mNudgeFoot", "mRemindDays", "mRemindAt", "mRemindFoot"];
const G1 = { id: "g1", title: "例の目標", criterion: "例の基準 10回", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-11-01", "09:00"),
  reviewedAt: T("2026-12-01", "10:00"), nudge: 7, remind: { days: [1, 3], at: "20:00" }, quota: 2,
  mandala: [{ t: "例の要素", due: "2026-12-20", c: [{ t: "例のマス", d: true, at: T("2026-12-07", "20:10") }, { t: "例のマス2", d: true, at: T("2026-12-08", "20:30") },
    { t: "例のマス3", d: true, at: T("2026-12-09", "21:00") }, { t: "例のマス4" }] }] };
const KEEP = ["reviewedAt", "nudge", "remind", "quota"];
const wait = (p, ms) => p.waitForTimeout(ms);
const goals = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "goals") || "[]"), P);
// the list as it shows, then the goal's sheet as it shows: what is left of them, their words, the kept ones, the sideways scroll
const list = (p) => p.evaluate((src) => { const t = [...document.querySelectorAll(".goal-open")].map((x) => x.closest("li, .goal, .card")?.innerText || x.innerText).join("\n");
  return { n: document.querySelectorAll(".goal-open").length, said: t.match(new RegExp(src))?.[0] ?? null }; }, GONE.source);
const look = (p) => p.evaluate(({ src, ids }) => {
  const s = document.getElementById("daySheet"), shown = (n) => !!n && !n.hidden && n.getClientRects().length > 0;
  const heads = [...s.querySelectorAll("h3.group-head")].filter(shown).map((h) => h.textContent.trim());
  return { open: shown(s), heads, left: ids.filter((id) => document.getElementById(id)), said: s.innerText.match(new RegExp(src))?.[0] ?? null,
    quota: shown(document.getElementById("mQuota")), spread: !!document.getElementById("mSpread"), when: !!document.getElementById("mWhen"),
    side: Math.max(document.documentElement.scrollWidth - innerWidth, s.scrollWidth - s.clientWidth) };
}, { src: GONE.source, ids: IDS });
(async () => {
  const b = await chromium.launch();
  for (const [i, o] of [{}, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }].entries()) {
    const n = i + 1, w = n === 2 ? " (320 wide, dark)" : "";
    const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
    p.real = [];
    await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
    await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
    await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
    await seed(p, { goals: [G1] }, "goal"); await wait(p, 900);
    const l = await list(p);
    ok(l.n > 0 && !l.said, `${n}. the list${w}: no 「見直しから ○日」 over the goal`, l);
    await p.locator(".goal-open", { hasText: "例の目標" }).first().click(); await wait(p, 900);
    const s = await look(p);
    ok(s.open && !s.left.length, `${n}. the sheet${w}: no 見直しをする, しばらく進めていないお知らせ, 取り組む時間のお知らせ`, s.left);
    ok(!s.said && !s.heads.some((h) => GONE.test(h)), `${n}. nor their words (前回の見直し, the hint under よく進める曜日・時間帯)`, s);
    ok(s.heads.includes("週のノルマ") && s.quota && s.heads.includes("マスの期限") && s.spread && !s.when, `${n}. kept: 週のノルマ, マスの期限 (よく進める曜日・時間帯 taken out since, 2026-12-25)`, s);
    ok(s.side <= 0, `${n}. no sideways scroll`, s.side);
    await p.click("#sheetDone"); await wait(p, 600);
    const g = (await goals(p)).find((x) => x.id === "g1") || {};
    ok(KEEP.every((k) => JSON.stringify(g[k]) === JSON.stringify(G1[k])), `${n}. the goal's data kept as it was`, Object.fromEntries(KEEP.map((k) => [k, g[k]])));
    ok(!p.errs.length && !p.real.length, `${n}. no page errors; the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `${fails} FAIL` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
