// 目標 (the user's call, 2026-12-17: 「79、80、81をお願い」, tools/REMOVED.md): 目標's 設定's お知らせ taken out, the features with
// them: マスの期限のお知らせ, 期限のお知らせを増やす and これから届くお知らせ (and each goal's 期限の通知). Before: under これから届くお知らせ, 「お知らせを届けるには、この端末で通知を
// 受け取れるようにしてください。」 taken out first (the words alone, 2026-12-11); now the whole of it, its list too.
// Now 目標's 設定 starts at マスを押したとき, none of them there, whether this device gets the notifications or not, or they are
// not allowed; none of their notifications sent. Kept: the data (a cell's 期限, the settings as they were), マスを押したとき and
// タブの数, 始める日's notification. 320 wide and dark: no sideways scroll; no errors; the real notification server never
// asked. (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-11";
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const GONE = /マスの期限のお知らせ|期限のお知らせを増やす|これから届くお知らせ|お知らせを届けるには|この順に届きます|目標の期限まで/;
const IDS = ["goalDueForm", "goalDueOn", "goalDueAt", "goalDueFoot", "goalDueMore", "goalDueMoreFoot", "goalUpcoming", "goalUpcomingFoot"];
const G1 = { id: "g1", title: "例の目標", criterion: "例の基準 10回", deadline: "2026-12-25", depth: 2, done: false, createdAt: T("2026-11-20", "09:00"),
  mandala: [{ t: "例の要素", due: "2026-12-15", c: [] }] };
const G2 = { id: "g2", title: "例の目標2", criterion: "例の基準 5回", deadline: "2027-03-31", startOn: "2026-12-20", depth: 2, done: false, createdAt: T("2026-12-01", "09:00"), mandala: [] };
const SET = [{ id: "goalCellDue", on: true, at: "09:30" }, { id: "goalDueMore", days: [30, 0] }];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// 目標's 設定 as it shows: its heads, what is left of the three, their words, the sideways scroll
const look = (p) => p.evaluate(({ src, ids }) => {
  const g = document.getElementById("goalSetGroup"), box = g.closest("dialog") || document.body;
  const shown = (n) => !!n && !n.hidden && n.getClientRects().length > 0;
  return { open: shown(g), heads: [...g.querySelectorAll("h3.group-head")].filter(shown).map((h) => h.textContent.trim()), left: ids.filter((id) => document.getElementById(id)),
    said: g.innerText.match(new RegExp(src))?.[0] ?? null, side: Math.max(document.documentElement.scrollWidth - innerWidth, box.scrollWidth - box.clientWidth) };
}, { src: GONE.source, ids: IDS });
// a phone; mode: "on" (this device getting the notifications, the test's own server), "off" (not yet), "denied" (not
// allowed). 目標's 設定 opened. What reaches the test's server kept
async function device(b, mode, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = []; p.sent = [];
  await p.context().addInitScript((perm) => { window.__pushServer = "https://push.example.test"; try { Object.defineProperty(Notification, "permission", { get: () => perm }); } catch {} }, mode === "denied" ? "denied" : "granted");
  await p.context().route("https://push.example.test/**", (r) => { p.sent.push({ method: r.request().method(), body: r.request().postData() || "" }); return r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { goals: [G1, G2], settings: SET }, "goal"); await wait(p, 900);
  if (mode === "on") { // (as the app is open again: its alarms sent)
    await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
    await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await wait(p, 3500);
  }
  await p.click("#goalSettings"); await wait(p, 900);
  return p;
}
const sentAlarms = (p) => p.sent.filter((x) => x.method === "PUT").flatMap((x) => { try { return JSON.parse(x.body).alarms || []; } catch { return []; } });
const kept = async (p) => {
  const gs = await ls(p, "goals"), st = await ls(p, "settings");
  return JSON.stringify(gs.find((g) => g.id === "g1")?.mandala) === JSON.stringify(G1.mandala) && gs.find((g) => g.id === "g2")?.startOn === "2026-12-20" &&
    st.find((x) => x.id === "goalCellDue")?.at === "09:30" && JSON.stringify(st.find((x) => x.id === "goalDueMore")?.days) === "[30,0]";
};
(async () => {
  const b = await chromium.launch();
  const runs = [["off", {}], ["on", {}], ["denied", {}], ["off", { viewport: { width: 320, height: 700 }, colorScheme: "dark" }]];
  for (const [i, [mode, o]] of runs.entries()) {
    const n = i + 1, p = await device(b, mode, o), s = await look(p);
    ok(s.open && s.heads[0] === "マスを押したとき" && s.heads.includes("タブの数") && !s.heads.some((h) => GONE.test(h)), `${n}. ${mode}${n === 4 ? " (320 wide, dark)" : ""}: 設定 starts at マスを押したとき; これから届くお知らせ not there`, s.heads);
    ok(!s.left.length && !s.said, `${n}. none of the three, nor their words`, s);
    ok(await kept(p), `${n}. the data kept: the cell's 期限, 始める日, the settings as they were`, { goals: await ls(p, "goals"), settings: await ls(p, "settings") });
    if (mode === "on") {
      const al = sentAlarms(p);
      ok(al.some((a) => a.tag === "goal-start:g2:2026-12-20") && !al.some((a) => /^goal:|^goal-(celldue|time|nudge)/.test(a.tag)), `${n}. sent: 始める日's notification as before; none for the 期限, nor the cell's 期限`, al.map((a) => a.tag));
    }
    if (n === 4) ok(s.side <= 0, "4. no sideways scroll", s.side);
    ok(!p.errs.length && !p.real.length, `${n}. no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
