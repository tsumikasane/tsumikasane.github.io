// バイト's 期間の目標 (the user's call, 2026-11-30: 「家計簿のバイトページの「期間の目標 足す 夏休み・春休みなど、期間を決めて、
// 稼ぎたい額を入れられます。」を削除して」, asked twice): its card taken out (期間の目標, 足す and its form, each goal with its
// bar and ×, the words when there is none). None on the page; the goal put in before and a card hidden before kept as
// they were; 月の目標 kept; the cards round it in the order they had (月の目標, 月の上限・週の日数, 目標に届く入れ方,
// 時給アップまで); カードを選ぶ without it, the other 20 there (21 till 次の給料日までのやりくり was taken out, 2026-11-30); no errors
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-30";
const T0 = Date.parse("2026-04-01T09:00:00+09:00");
const S = (id, date, start, end) => ({ id, date, start, end, rest: 0, jobId: "j1", createdAt: T0 });
const GOAL = { id: "bt13Goal", items: [{ id: "g1", name: "冬休み", from: "2026-12-20", to: "2027-01-07", amount: 50000 }], updatedAt: T0 };
const DATA = {
  shifts: [S("s1", "2026-11-07", "17:00", "22:00"), S("s2", "2026-11-14", "17:00", "22:00"), S("s3", "2026-11-21", "17:00", "22:00"), S("s4", "2026-12-05", "17:00", "22:00")],
  settings: [
    { id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, cutoff: 0, payday: 25, color: "blue" }], updatedAt: T0 },
    { id: "bt3", aim: 50000, updatedAt: T0 },
    GOAL,
    { id: "bt16", hide: ["bt13Goal"], updatedAt: T0 },
  ],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id) || null;
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1 });
  await seed(p, DATA, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await p.waitForTimeout(900);
  // 1. no 期間の目標: its card, 足す, the goals with their bars, nor its words
  const gone = await p.evaluate(() => ({ els: [...document.querySelectorAll("#bt13Goal, #bt13GoalAdd, .bt13-goal-card, .bt13-goal, .bt13-bar, [data-goal]")].length,
    text: (document.getElementById("moneyJob").innerText.match(/期間の目標|夏休み・春休み|稼ぎたい額を入れ|冬休み/) || [null])[0], shown: !document.getElementById("moneyJob").hidden }));
  ok(gone.shown && !gone.els && !gone.text, "1. バイト: no 期間の目標 (its card, 足す, a goal's bar, its words)", gone);
  // 2. 月の目標 kept
  const aim = await p.evaluate(() => { const a = document.getElementById("bt3Aim2"); return a && !a.hidden ? a.innerText.replace(/\s+/g, " ") : null; });
  ok(!!aim && aim.includes("11月分の目標 50,000 円"), "2. 月の目標 kept", aim);
  // 3. the cards round it in the order they had, 時給アップまで where 期間の目標 was
  const order = await p.evaluate(() => { const ids = [...document.getElementById("bt3Aim2").parentElement.children].map((e) => e.id), i = ids.indexOf("bt3Aim2"); return ids.slice(i, i + 4); });
  ok(JSON.stringify(order) === JSON.stringify(["bt3Aim2", "bt17Caps", "bt15Reach", "bt17Raise"]), "3. 月の目標, 月の上限・週の日数, 目標に届く入れ方, 時給アップまで (in a row)", order);
  await p.locator("#bt3Aim2").screenshot({ path: out + "/baitogoal-aim.png" }).catch(() => {});
  // 4. the goal put in, and the card hidden before: kept as they were
  const g = await setting(p, "bt13Goal"), h = await setting(p, "bt16");
  ok(JSON.stringify(g) === JSON.stringify(GOAL) && JSON.stringify(h && h.hide) === JSON.stringify(["bt13Goal"]), "4. the goal (冬休み) and the hidden mark kept", [g, h]);
  // 5. 設定's カードを選ぶ: not there, the other 21 are; the old hidden one not counted
  await p.click("#moneySettings"); await p.waitForTimeout(500);
  await p.click("#bt16CardsBox summary"); await p.waitForTimeout(300);
  const cards = await p.evaluate(() => ({ ids: [...document.querySelectorAll("#bt16Cards [data-card]")].map((x) => x.dataset.card), names: document.getElementById("bt16Cards").innerText, head: document.getElementById("bt16CardsHead").textContent }));
  ok(!cards.ids.includes("bt13Goal") && !cards.names.includes("期間の目標") && cards.ids.length === 20 && ["bt3Aim2", "bt17Caps", "bt15Reach", "bt17Raise"].every((id) => cards.ids.includes(id)) && cards.head === "カードを選ぶ", "5. カードを選ぶ: no 期間の目標, the other 20 (次の給料日までのやりくり taken out too, 2026-11-30)", cards);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
