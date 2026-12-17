// 目標 (the user's call, 2026-12-17: 「76、77、78をお願い」, the pending proposals 76–78, tools/REMOVED.md): the words taken out —
// in 設定, マスの期限のお知らせ off: 「オンにすると、マスに付けた期限の日の朝に、その日が期限のマスを1つの通知でお知らせします。」;
// a 数値 with no record yet: 「目標 ○。まだ記録がありません」 (「まだ記録がありません」 with no 目標); under each badge's name: the day
// it came and 「・NEW」, 「手に入れました」, and for one not yet, how to get it. No room left where they were. Kept: the switch and
// 時刻, the 数値's name, 「目標 ○」 and where to record, 「いま ○」 once recorded, each badge's icon, name, the count and the
// colour of those got, and what VoiceOver reads. Nothing out sideways at 320 wide; no errors; the real notification server
// never asked. The goals are made up
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-17", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const N8 = (a) => [...a, ...Array(8 - a.length).fill(null)];
const GOAL = (metric) => ({ id: "g1", title: "例の目標", criterion: "例の目標", deadline: "2027-03-31", depth: 2, done: false, createdAt: T("2026-11-01"), metric,
  mandala: N8([{ t: "例の要素", c: N8([{ t: "例のマス", d: true, at: T("2026-12-15", "20:00") }, { t: "例のマス2" }]) }, { t: "例の要素2", c: N8([]) }]) });
const DONE = { id: "g2", title: "例の目標2", criterion: "例の目標2", deadline: "2026-11-30", depth: 2, done: true, createdAt: T("2026-10-01"), mandala: N8([{ t: "例の要素", c: N8([]) }]) };
const OFF = "オンにすると、マスに付けた期限の日の朝に";
const page = (p) => p.evaluate(() => document.body.innerText);
const side = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
const sheetShut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { if (await p.isVisible("#sheetDone")) await p.click("#sheetDone"); else await p.keyboard.press("Escape"); await wait(p, 700); } };
async function device(b, data, width = 393) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "goal"); await wait(p, 1000);
  return p;
}
const due = (p) => p.evaluate(() => { const f = document.getElementById("goalDueFoot"); return { hidden: f.hidden, shown: !!f.offsetParent, text: f.textContent, on: document.getElementById("goalDueOn").checked, at: !!document.getElementById("goalDueAt"), head: document.getElementById("goalDueForm").previousElementSibling?.textContent }; });
const metric = (p) => p.evaluate(() => { const b = document.getElementById("mMetric"); return { text: b.innerText.replace(/\s+/g, " ").trim(), read: b.querySelector(".m-metric-read")?.textContent ?? null, input: !!b.querySelector(".m-metric-add input.m-cnt-in"), head: b.querySelector(".m-metric-head")?.innerText.replace(/\s+/g, " ").trim() }; });
const badges = (p) => p.evaluate(() => [...document.querySelectorAll("#goalBadges .g13-badge")].map((li) => {
  const name = li.querySelector(".g13-name"), seen = [...li.children].filter((c) => !c.classList.contains("sr-only")).map((c) => c.textContent).join("");
  return { k: li.dataset.badge, name: name?.textContent, seen, sr: li.querySelector(".sr-only")?.textContent, got: li.classList.contains("got"), icon: !!li.querySelector(".g13-icon svg.lc use"), gap: Math.round(li.getBoundingClientRect().bottom - name.getBoundingClientRect().bottom) };
}));
(async () => {
  const b = await chromium.launch();
  // 1. 設定, マスの期限のお知らせ off: no words, the line hidden; the switch and 時刻 kept, saved as before
  let p = await device(b, { goals: [GOAL({ name: "例の数値", unit: "点", target: 80, log: [] }), DONE] });
  await p.click("#goalSettings"); await wait(p, 800);
  if ((await due(p)).on) { await p.locator("#goalDueOn").click({ force: true }); await wait(p, 600); }
  let d = await due(p);
  let set = (await ls(p, "settings")).find((x) => x.id === "goalCellDue");
  ok(!d.on && set?.on === false && d.hidden && !d.shown && d.text === "" && !(await page(p)).includes(OFF), "1. お知らせ off: no 「オンにすると、…」, the line hidden", { d, set });
  ok(d.head === "マスの期限のお知らせ" && d.at && (await p.isVisible("#goalDueOn")) && (await p.isVisible("#goalTapHead")), "1. its heading, お知らせ and 時刻 kept; マスを押したとき still under it", d);
  await p.locator("#goalDueOn").click({ force: true }); await wait(p, 600);
  d = await due(p); set = (await ls(p, "settings")).find((x) => x.id === "goalCellDue");
  ok(d.on && set?.on === true && !d.text.includes(OFF), "1. on again: saved, and the off words still not said", { d, set });
  await p.keyboard.press("Escape"); await wait(p, 700);

  // 2. バッジ: names alone, no words under them, no room left; the count, the colour of those got and what VoiceOver reads kept
  const bs = await badges(p);
  const by = Object.fromEntries(bs.map((x) => [x.k, x]));
  ok(bs.length === 12 && !(await p.$("#goalBadges .g13-when")) && bs.every((x) => x.seen === x.name && x.icon), "2. 12 badges, each its icon and name alone", bs.filter((x) => x.seen !== x.name || !x.icon));
  const seenAll = await p.evaluate(() => { const c = document.getElementById("goalBadges").cloneNode(true); c.querySelectorAll(".sr-only").forEach((x) => x.remove()); return c.textContent; });
  ok(!/NEW|手に入れました|達成する|12\/15/.test(seenAll), "2. none of 「12/15・NEW」「手に入れました」「マスを10こ達成する」 to be seen", seenAll);
  ok(bs.every((x) => x.gap <= 1), "2. no room left under the names", bs.map((x) => x.gap));
  ok((await p.innerText("#goalBadges .goal-head")).replace(/\s+/g, " ").trim() === "バッジ 2 / 12" && bs.filter((x) => x.got).map((x) => x.k).join() === "first,goal1", "2. 2 / 12, the two got as before", bs.filter((x) => x.got).map((x) => x.k));
  ok(by.first.sr === "12/15・NEW（手に入れました）" && by.goal1.sr === "手に入れました（手に入れました）" && by.c10.sr === "マスを10こ達成する（まだです）", "2. what VoiceOver reads kept as it was", [by.first.sr, by.goal1.sr, by.c10.sr]);

  // 3. 数値, no record yet: no 「…まだ記録がありません」, no empty line; the name, 目標 and where to record kept
  await p.locator(".goal-open", { hasText: "例の目標" }).first().click(); await wait(p, 1000);
  let m = await metric(p);
  ok(m.read === null && !m.text.includes("まだ記録がありません") && m.head === "例の数値 目標 80点" && m.input, "3. 数値 with no record: no words, no line; 例の数値 目標 80点 and where to record kept", m);
  // recorded: 「いま ○」 as before
  await p.fill("#mMetric .m-metric-add input.m-cnt-in", "70"); await p.click("#mMetric .m-metric-add button[type=submit]"); await wait(p, 900);
  m = await metric(p);
  const g1 = (await ls(p, "goals")).find((x) => x.id === "g1");
  ok(m.read === "いま 70点（目標 80点まで、あと 10点）" && g1?.metric?.log?.length === 1 && g1.metric.log[0].v === 70, "3. recorded 70: 「いま 70点（目標 80点まで、あと 10点）」 as before, saved", { m, log: g1?.metric?.log });
  await sheetShut(p);
  ok(!p.errs.length && !p.real.length, "1–3. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 4. a 数値 with no 目標 and no record: no 「まだ記録がありません」 either
  p = await device(b, { goals: [GOAL({ name: "例の数値", unit: "回", log: [] })] });
  await p.locator(".goal-open", { hasText: "例の目標" }).first().click(); await wait(p, 1000);
  m = await metric(p);
  ok(m.read === null && !m.text.includes("まだ記録がありません") && m.head === "例の数値" && m.input, "4. no 目標, no record: no words either", m);
  await sheetShut(p);
  await p.context().close();

  // 5. 320 wide: the page and the goal's sheet, nothing out sideways
  p = await device(b, { goals: [GOAL({ name: "例の数値", unit: "点", target: 80, log: [] }), DONE] }, 320);
  const s1 = await side(p);
  await p.locator(".goal-open", { hasText: "例の目標" }).first().click(); await wait(p, 1000);
  const s2 = await side(p);
  ok(s1 <= 0 && s2 <= 0, "5. 320 wide: nothing out sideways", { s1, s2 });
  ok(!p.errs.length && !p.real.length, "4–5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `${fails} FAIL` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
