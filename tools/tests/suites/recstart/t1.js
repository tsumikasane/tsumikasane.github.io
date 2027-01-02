// 始める日 (the user's call, 2026-12-28): each of the records — 日記・からだ・睡眠・食事・運動・勉強・ルーティーン・家計簿・バイト・ToDo —
// begun on a day to come: 先の日から始める at the top of its page's gear (on: from tomorrow, the day on 年月 and 日（曜日）
// wheels; off: begun now), the day in a card at the page's top with 変える until it comes, 「1/1から」 on つみあげる's tiles and
// in きょうの記録 (not counted there). A record can still be put in before it. From the day on, as without one. 目標: a new
// goal's 始めた日 may be a day to come (始める日 then). (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "ok   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify, wait = (p, ms) => p.waitForTimeout(ms), DAY = "2026-12-28", T = (d) => Date.parse(d + "T08:00:00+09:00");
const span = (k, on, from = DAY) => ({ id: "recStart:" + k, spans: [{ from, on }], updatedAt: T(from) });
const KINDS = ["journal", "weight", "sleep", "meal", "workout", "study", "routine", "money", "job", "todo"];
// where each kind's card is: the page, its part, the words before the day, and its gear's heading
const WHERE = { journal: ["journal"], weight: ["diet", "weight", "", "からだを始める日"], sleep: ["diet", "sleep"], meal: ["diet", "meal"], workout: ["diet", "workout"], study: ["study"], routine: ["routine"],
  money: ["money", "book"], job: ["money", "job"], todo: ["todo"] };
const BASE = { subjects: [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-08-01") }], routines: [{ id: "r1", name: "例の習慣", order: 0, createdAt: T("2026-08-01") }],
  todos: [{ id: "t1", text: "例のToDo1", createdAt: T("2026-12-20"), done: false }] };
const conf = (...l) => ({ ...BASE, settings: l });
const kept = (p, k) => p.evaluate(([P, k]) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "recStart:" + k) || {}).spans || null, [P, k]);
async function open(b, o, day = DAY) {
  const p = await phone(b, at("10:00", day), { deviceScaleFactor: 1, ...o }); p.real = 0;
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real++; r.abort(); });
  p.setDefaultTimeout(8000);
  return p;
}
async function page(p, tab, part) {
  await p.evaluate(([P, tab, part]) => { if (part) localStorage.setItem(P + (tab === "money" ? "moneyPart" : "dietPart"), part); location.hash = tab; }, [P, tab, part]);
  await p.reload(); await wait(p, 700);
}
const seen = (p, q) => p.evaluate((q) => [...document.querySelectorAll(q)].filter((x) => x.getClientRects().length).map((x) => x.innerText.replace(/\s+/g, "")), q);
const cards = (p) => seen(p, ".rec-start-row p");
const side = (p) => p.evaluate(() => { const d = document.querySelector("dialog[open]"); return Math.max(document.documentElement.scrollWidth - innerWidth, d ? d.scrollWidth - d.clientWidth : 0); });
const gear = (p, k) => p.evaluate((k) => {
  const box = document.querySelector(`.rec-start-set[data-kind="${k}"]`), shown = (x) => !!x && x.getClientRects().length > 0;
  if (!box?.firstChild) return null;
  const pill = document.getElementById("recStartPill_" + k), sw = document.getElementById("recStartOn_" + k), pick = document.getElementById("recStartPick_" + k), first = [...box.parentElement.querySelectorAll(".group-head")].filter(shown)[0];
  return { head: box.querySelector(".group-head").textContent, first: first?.textContent, sw: shown(sw), on: sw.checked, day: shown(pill) ? pill.textContent : null, open: shown(pick), band: [...pick.querySelectorAll(".wheel-item.on")].map((x) => x.textContent),
    ends: [...pick.querySelectorAll(".wheel-col")].map((c) => { const l = [...c.querySelectorAll('[role="option"]')]; return [l[0]?.id.slice(-10), l.at(-1)?.id.slice(-10)]; }), cut: [...pick.querySelectorAll(".wheel-item")].some((x) => x.scrollWidth > x.parentElement.clientWidth + 1) };
}, k);
const turn = async (p, k, d) => { const there = await p.evaluate(([k, d]) => { const it = [...document.querySelectorAll(`#recStartPick_${k} [role="option"]`)].find((x) => x.id.endsWith(d)); if (!it) return false; const c = it.parentElement; c.scrollTop = it.offsetTop - (c.clientHeight - it.offsetHeight) / 2; return true; }, [k, d]); await wait(p, 900); return there; };
const close = async (p) => { await p.click("#sheetDone"); await wait(p, 700); };
const tile = async (p, k, q = "") => { await toTile(p, k); return (await seen(p, `.tile[data-tile="${k}"]${q}`))[0] ?? null; };

// 1. set from 日記's gear, turned to another day, changed from the page's card, and begun now
async function oneKind(b) {
  const p = await open(b);
  await seed(p, conf(), "journal");
  ok((await cards(p)).length === 0, "1. none set: no card on the page");
  await p.click("#sec-journal .sec-head button[aria-label*='設定']"); await wait(p, 800);
  let g = await gear(p, "journal");
  ok(g?.head === "始める日" && g.first === "始める日" && g.sw && !g.on && g.day === null && !g.open, "1. 日記's gear: 始める日 first, 先の日から始める off, nothing under it", g);
  await p.click("#recStartOn_journal"); await wait(p, 900);
  g = await gear(p, "journal");
  ok(g.on && g.day === "2026/12/29" && g.open && J(g.band) === J(["2026年12月", "29日（火）"]), "1. on: from tomorrow, the wheels open at it", g);
  ok(J(await kept(p, "journal")) === J([{ from: DAY, on: "2026-12-29" }]), "1. kept with the account", await kept(p, "journal"));
  ok(g.ends[1]?.[0] === "2026-12-29" && /2036-12$/.test(g.ends[0]?.[1] || ""), "1. no day before tomorrow; ten years on", g.ends);
  ok(await turn(p, "journal", "2027-01-01"), "1. 1月1日 on the days' wheel");
  g = await gear(p, "journal");
  ok(g.day === "2027/01/01" && J(g.band) === J(["2027年1月", "1日（金）"]) && g.open, "1. turned: 2027/01/01", g);
  ok(J(await kept(p, "journal")) === J([{ from: DAY, on: "2027-01-01" }]), "1. and kept", await kept(p, "journal"));
  await p.click("#recStartPill_journal"); await wait(p, 300);
  ok(!(await gear(p, "journal")).open, "1. the day pressed: the wheels shut");
  await close(p);
  ok(J(await cards(p)) === J(["1月1日（金）から始めます"]), "1. the page's card says it", await cards(p));
  ok((await tile(await (async () => { await page(p, "home"); return p; })(), "journal")) === "日記1/1から", "1. つみあげる's tile: 1/1から", await tile(p, "journal"));
  await page(p, "journal");
  ok(J(await cards(p)) === J(["1月1日（金）から始めます"]), "1. opened again: kept");
  await p.click("#sec-journal .rec-start .btn"); await wait(p, 900);
  g = await gear(p, "journal");
  ok(g.sw && g.open && J(g.band) === J(["2027年1月", "1日（金）"]), "1. 変える: the gear, the wheels open at the day", g);
  // a record before it can be put in, and says so
  await close(p);
  await p.fill("#journalText", "例の日記A"); await p.locator("#journalText").evaluate((x) => x.blur()); await wait(p, 900); await page(p, "home");
  ok((await tile(p, "journal")) === "日記記録済み", "1. written before the day: 記録済み", await tile(p, "journal"));
  await page(p, "journal"); await p.click("#sec-journal .rec-start .btn"); await wait(p, 800);
  await p.click("#recStartOn_journal"); await wait(p, 700);
  g = await gear(p, "journal");
  ok(!g.on && g.day === null && !g.open && (await kept(p, "journal")) === null, "1. off: begun now, nothing kept", { g, k: await kept(p, "journal") });
  await close(p);
  ok((await cards(p)).length === 0, "1. the card gone");
  ok(!p.errs.length && !p.real, "1. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
}
// 2. every kind: its card on its page, 変える to its gear; つみあげる's tiles
async function everyKind(b, o, w) {
  const p = await open(b, o);
  await seed(p, conf(...KINDS.map((k) => span(k, "2027-01-01"))), "home");
  if (!w) {
    const t = async (k, q) => tile(p, k, q);
    ok(/1\/1から$/.test((await t("journal")) || "") && /1\/1から$/.test((await t("study")) || "") && /1\/1から$/.test((await t("routine")) || ""), "2. 日記・勉強・ルーティーン: 1/1から", [await t("journal"), await t("study"), await t("routine")]);
    ok(/^ToDo1件1\/1から/.test((await t("todo")) || "") && /例のToDo1/.test((await t("todo")) || ""), "2. ToDo: its count and list, 1/1から", await t("todo"));
    const diet = await seen(p, '.tile[data-tile="weight"] .dt-val, .tile[data-tile="diet"] .dt-val');
    ok(diet.length === 4 && diet.every((x) => x === "1/1から"), "2. ダイエット: からだ・食事・睡眠・運動, 1/1から each", diet);
    const money = await tile(p, "okane");
    ok((money.match(/1\/1から/g) || []).length === 2, "2. お金: 家計簿・バイト, 1/1から", money);
    ok((await side(p)) <= 0, "2. つみあげる: no sideways scroll");
  }
  for (const k of KINDS) {
    const [tab, part, pre = "", head = "始める日"] = WHERE[k];
    await page(p, tab, part);
    const l = await cards(p);
    ok(l.includes(`${pre}1月1日（金）から始めます`) && l.length === 1 && (await side(p)) <= 0, `2. ${w}${k}: the day on its page, no other's`, { l, side: await side(p) });
    const btn = p.locator(`.rec-start-row[data-k="${k}"] .btn:visible`);
    const row = await btn.evaluate((x) => { const r = x.getBoundingClientRect(), c = x.closest(".card").getBoundingClientRect(); return { in: r.right <= c.right && r.left >= c.left, h: r.height }; });
    await btn.click(); await wait(p, 900);
    const g = await gear(p, k);
    ok(row.in && row.h >= 36 && g?.sw && g.head === head && g.on && g.open && J(g.band) === J(["2027年1月", "1日（金）"]) && !g.cut && (await side(p)) <= 0, `2. ${w}${k}: 変える, its gear's wheels at the day`, { row, g, side: await side(p) });
  }
  ok(!p.errs.length && !p.real, `2. ${w}no errors; the real server never asked`, { errs: p.errs, real: p.real });
  await p.context().close();
}
// 3. きょうの記録: the kind still to begin said, not counted; ルーティーン's page; the day come, all as ever
async function days(b) {
  const rem = { id: "recRemind", on: false, kinds: ["journal", "meal", "study"], times: ["21:00"], updatedAt: T(DAY) };
  let p = await open(b);
  const data = { ...conf(span("journal", "2027-01-01"), span("routine", "2027-01-01"), rem), journal: [], studyLogs: [] };
  await seed(p, data, "tsumi"); await wait(p, 500);
  const recs = () => p.evaluate(() => { const t = document.querySelector('.tile[data-tile="h3recs"]'); return t && { big: t.querySelector(".big")?.innerText.replace(/\s+/g, ""), rows: [...t.querySelectorAll(".h3-checks > li")].map((x) => [x.dataset.k, x.querySelector(".h3-check-note")?.textContent ?? null, !!x.querySelector("button"), x.className, x.querySelector(".sr-only")?.textContent]) }; });
  let r = await recs();
  ok(r?.big === "0/2" && J(r.rows.find((x) => x[0] === "journal")) === J(["journal", "1/1から", false, "wait", "（1/1から）"]) && r.rows.length === 3, "3. きょうの記録: 日記 1/1から, no button, the other two counted", r);
  await page(p, "routine");
  let l = await p.evaluate(() => ({ list: document.getElementById("rtList").getClientRects().length > 0, span: [...document.querySelectorAll("#rt5SpanList li .body")].map((x) => x.innerText.replace(/\s+/g, "")), yday: document.getElementById("rt3YdayCard")?.hidden }));
  ok(!l.list && J(l.span) === J(["例の習慣2027年1月1日（金）から"]), "3. ルーティーン: no list till then, the item with its day", l);
  ok(l.yday === undefined, "3. ルーティーン: yesterday's not asked", l); // (the card itself: taken out at the user's call, 2027-01-02, tools/REMOVED.md)
  await p.context().close();
  // the day itself
  p = await open(b, {}, "2027-01-01");
  await seed(p, data, "tsumi"); await wait(p, 500);
  r = await recs();
  ok(r?.big === "0/3" && r.rows.every((x) => x[3] === ""), "3. on 1月1日: counted again", r);
  await page(p, "journal");
  ok((await cards(p)).length === 0, "3. on 1月1日: no card");
  await p.click("#sec-journal .sec-head button[aria-label*='設定']"); await wait(p, 800);
  const g = await gear(p, "journal");
  ok(g && !g.on && g.day === null, "3. on 1月1日: the switch off", g);
  ok(J(await kept(p, "journal")) === J([{ from: DAY, on: "2027-01-01" }]), "3. the days it waited kept");
  await page(p, "routine");
  l = await p.evaluate(() => ({ list: [...document.querySelectorAll("#rtList li")].length, span: document.getElementById("rt5SpanCard").hidden, yday: document.getElementById("rt3YdayCard")?.hidden }));
  ok(l.list === 1 && l.span && l.yday === undefined, "3. ルーティーン on 1月1日: its item to do, the day before not asked", l);
  await p.context().close();
  // begun early, some days on: the days gone by stay
  p = await open(b, {}, "2026-12-30");
  await seed(p, conf(span("study", "2027-01-05")), "study");
  await p.click("#sec-study .rec-start .btn"); await wait(p, 800); await p.click("#recStartOn_study"); await wait(p, 600);
  ok(J(await kept(p, "study")) === J([{ from: DAY, on: "2026-12-30" }]) && (await cards(p)).length === 0, "3. begun early: the days it waited kept, the card gone", await kept(p, "study"));
  await p.click("#recStartOn_study"); await wait(p, 600);
  ok(J(await kept(p, "study")) === J([{ from: DAY, on: "2026-12-30" }, { from: "2026-12-30", on: "2026-12-31" }]), "3. set again: a second span", await kept(p, "study"));
  await p.context().close();
  // a year or more ahead: its year said
  p = await open(b);
  await seed(p, conf(span("journal", "2028-02-03"), span("study", "2027-12-27")), "home");
  const far = [await tile(p, "journal"), await tile(p, "study")];
  ok(/2028\/2\/3から$/.test(far[0]) && /勉強12\/27から$/.test(far[1]), "3. a year or more ahead: with its year", far);
  await page(p, "journal");
  ok(J(await cards(p)) === J(["2028年2月3日（木）から始めます"]), "3. and on the page", await cards(p));
  ok(!p.errs.length && !p.real, "3. no errors; the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
}
// 4. 目標を追加: a day to come
async function goal(b) {
  const p = await open(b);
  await seed(p, conf(), "goal");
  const put = async (q, v) => { await p.fill(q, v); await p.locator(q).dispatchEvent("change"); await wait(p, 150); };
  const label = () => p.evaluate(() => [...document.querySelectorAll('#goalForm label[for="goalBegun"]')].map((x) => x.textContent)[0]);
  await p.click("#goalFab:visible, #goalAdd:visible, [data-fab='goal']:visible, .fab:visible"); await wait(p, 800);
  ok((await label()) === "始めた日", "4. 目標を追加: 始めた日, today", await label());
  await p.fill("#goalTitle", "例の目標"); await p.fill("#goalCriterion", "例の基準 10回"); await put("#goalDeadline", "2027-03-31"); await put("#goalBegun", "2027-01-05");
  ok((await label()) === "始める日" && (await p.inputValue("#goalBegun")) === "2027-01-05", "4. a day to come: kept, 始める日", [await label(), await p.inputValue("#goalBegun")]);
  await put("#goalBegun", "2027-05-01");
  ok((await p.inputValue("#goalBegun")) === "2027-03-31", "4. past its 期限: put back to it", await p.inputValue("#goalBegun"));
  await put("#goalBegun", "2026-12-20");
  ok((await label()) === "始めた日", "4. a day gone: 始めた日 again");
  await put("#goalBegun", "2027-01-05");
  await p.evaluate(() => document.getElementById("goalForm").requestSubmit()); await wait(p, 900);
  const g = (await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "goals") || "[]"), P))[0];
  ok(g?.startOn === "2027-01-05", "4. kept with the goal", g);
  const txt = await p.evaluate(() => document.getElementById("sec-goal").innerText);
  ok(/これから/.test(txt), "4. under これから", txt.slice(0, 200));
  ok(!p.errs.length && !p.real, "4. no errors; the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  const run = (n, f) => f().catch((e) => ok(false, `${n}: stopped`, String(e.message).split("\n")[0]));
  await Promise.all([run("1", () => oneKind(b)), run("3", () => days(b)), run("4", () => goal(b))]);
  await Promise.all([run("2", () => everyKind(b, {}, "")), run("2, 320", () => everyKind(b, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }, "320, dark "))]);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})();
