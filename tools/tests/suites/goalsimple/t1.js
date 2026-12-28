// シンプルな目標 (the user's calls, 2026-12-28: a kind of goal with its name, its 達成基準 and how far each has got alone, chosen
// over the new goal's form; 案C: each 達成基準 a チェック or a 数字). The form, the goal open, 記録, 編集, 達成 and 書きかけ.
// (The values here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-28", SHOTS = process.env.SHOTS;
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const CHART = { id: "c1", title: "例の目標A", criterion: "例の基準 10回", deadline: "2027-03-26", depth: 2, done: false, createdAt: T("2026-12-16", 9), mandala: [{ t: "例の要素", c: [{ t: "例のマス1", d: true, at: T("2026-12-20", 20) }, { t: "例のマス2" }] }] };
const wait = (p, ms) => p.waitForTimeout(ms);
const goalsOf = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "goals") || "[]"), P);
const named = async (p, t) => (await goalsOf(p)).find((g) => g.title === t);
const open = async (p, name) => { await p.locator(".goal-open", { hasText: name }).first().click(); await wait(p, 700); };
const close = async (p) => { await p.click("#sheetDone"); await wait(p, 700); };
const li = (p, i) => p.locator("#goalCrits li").nth(i), edit = (p, i) => p.locator("#mSimple .sg-list > li").nth(i), row = (p, i) => p.locator("#mSimple .sg-rows > li").nth(i);
const form = (p) => p.evaluate(() => {
  const shown = (n) => !!n && n.getClientRects().length > 0, d = document.getElementById("daySheet");
  return { kinds: [...document.querySelectorAll("#goalKind button")].filter(shown).map((b) => b.textContent + (b.getAttribute("aria-pressed") === "true" ? "*" : "")),
    fields: ["goalTitle", "goalCriterion", "goalBegun", "goalDeadline", "goalSplitLabel", "goalCrits"].filter((id) => shown(document.getElementById(id))),
    rows: [...document.querySelectorAll("#goalCrits li")].filter(shown).map((l) => ({ t: l.querySelector(".sg-name").value, by: l.querySelector('.seg [aria-pressed="true"]').textContent, n: shown(l.querySelector(".sg-n")) ? l.querySelector(".sg-n").value : null, u: shown(l.querySelector(".sg-u")) ? l.querySelector(".sg-u").value : null, del: shown(l.querySelector(".td-step-del")) })),
    add: shown(document.querySelector("#goalCrits .sg-add")), off: document.getElementById("goalSave").disabled,
    // the switch's words on one line each
    lines: Math.max(0, ...[...document.querySelectorAll("#goalKind button, #goalCrits .seg button")].filter(shown).map((b) => { const r = document.createRange(); r.selectNodeContents(b); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size; })),
    side: Math.max(document.documentElement.scrollWidth - innerWidth, d.scrollWidth - d.clientWidth) };
});
const view = (p) => p.evaluate(() => {
  const shown = (n) => !!n && n.getClientRects().length > 0, d = document.getElementById("daySheet"), t = (n) => (shown(n) ? n.textContent.replace(/\s+/g, " ").trim() : null);
  return { title: t(document.getElementById("sheetTitle")), pct: t(document.querySelector("#mSimple .sg-big strong")), note: t(document.querySelector("#mSimple .sg-big > span")), wide: document.querySelector("#mSimple .card.pad .bar-track i")?.style.width,
    rows: [...document.querySelectorAll("#mSimple .sg-rows > li")].filter(shown).map((l) => ({ t: t(l.querySelector(".nm")), v: t(l.querySelector(".v")), rec: shown(l.querySelector('[data-role="rec"]')), chip: t(l.querySelector(".chip")), check: l.querySelector(".check") ? l.querySelector(".check").classList.contains("on") : null, w: l.querySelector(".bar-track i")?.style.width ?? null, form: shown(l.querySelector(".sg-rec")) })),
    btns: [...document.querySelectorAll("#mSimple button")].filter(shown).map((b) => b.textContent.trim()).filter(Boolean),
    chart: ["mGrid", "mEdit", "mDeadline", "mBegun", "mSplit", "mDelete", "mPath"].filter((id) => shown(document.getElementById(id))), mine: shown(document.getElementById("mSimpleBox")),
    side: Math.max(document.documentElement.scrollWidth - innerWidth, d.scrollWidth - d.clientWidth) };
});
const block = (p, name) => p.evaluate((name) => { const b = [...document.querySelectorAll(".goal-open")].find((x) => x.textContent.includes(name)); return b ? (b.closest("li") || b).textContent.replace(/\s+/g, " ").trim() : null; }, name);
(async () => {
  const b = await chromium.launch();
  for (const [i, o] of [{}, { viewport: { width: 320, height: 700 }, colorScheme: "dark" }].entries()) {
    const w = i ? "320, dark " : "", p = await phone(b, at("10:00", today), { deviceScaleFactor: SHOTS ? 2 : 1, ...o });
    p.setDefaultTimeout(8000); p.real = [];
    await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
    await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
    await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
    const shot = async (n) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${n}-${i ? "320" : "393"}.png` }); };
    await seed(p, { goals: [CHART] }, "goal");

    // 1. the kind is chosen at the top; マンダラチャート first, with its fields as before
    await p.click("#goalAdd"); await wait(p, 600);
    let f = await form(p);
    ok(f.kinds.join() === "マンダラチャート*,シンプル", `${w}1. マンダラチャート or シンプル, the chart first`, f.kinds);
    ok(f.fields.join() === "goalTitle,goalCriterion,goalBegun,goalDeadline,goalSplitLabel", `${w}1. the chart's fields as before`, f.fields);
    await p.click('#goalKind [data-kind="simple"]'); await wait(p, 200);
    f = await form(p);
    ok(f.kinds.join() === "マンダラチャート,シンプル*" && f.fields.join() === "goalTitle,goalCrits" && f.rows.length === 1 && f.rows[0].by === "チェック" && f.rows[0].n === null && !f.rows[0].del && f.add, `${w}1. シンプル: the name and the 達成基準 alone, one row, a チェック`, f);
    ok(f.off && f.lines === 1 && f.side <= 0, `${w}1. 追加 grey yet; the switches' words on one line; no sideways scroll`, f);
    await p.click('#goalKind [data-kind="chart"]'); await wait(p, 150);
    ok((await form(p)).fields.length === 5, `${w}1. and back to the chart's`);
    await p.click('#goalKind [data-kind="simple"]'); await wait(p, 150);

    // 2. each 達成基準 a チェック or a 数字
    await p.fill("#goalTitle", "例の目標S");
    ok((await form(p)).off, `${w}2. a name with no 達成基準: 追加 stays grey`);
    await li(p, 0).locator(".sg-name").fill("例の基準1");
    ok(!(await form(p)).off, `${w}2. one チェック is enough`);
    await li(p, 0).locator('[data-by="num"]').click();
    ok((await form(p)).off, `${w}2. a 数字 with no number: 追加 grey again`);
    await li(p, 0).locator(".sg-n").fill("0");
    ok((await form(p)).off, `${w}2. nor with 0`);
    await li(p, 0).locator(".sg-n").fill("30"); await li(p, 0).locator(".sg-u").fill("冊");
    await p.click("#goalCrits .sg-add"); await li(p, 1).locator(".sg-name").fill("例の基準2"); await p.keyboard.press("Enter"); await wait(p, 100);
    f = await form(p);
    ok(f.rows.length === 2 && f.rows[1].t === "例の基準2" && f.rows.every((r) => r.del), `${w}2. 改行 makes no line; × once there are two`, f.rows);
    for (let k = 2; k < 8; k++) await p.click("#goalCrits .sg-add");
    f = await form(p);
    ok(f.rows.length === 8 && !f.add, `${w}2. 8 at most`, f.rows.length);
    for (let k = 7; k > 2; k--) await li(p, k).locator(".td-step-del").click();
    await li(p, 2).locator(".sg-name").fill("例の基準3"); await li(p, 2).locator('[data-by="num"]').click(); await li(p, 2).locator(".sg-n").fill("4");
    await wait(p, 900); await shot("form");
    f = await form(p);
    ok(f.lines === 1 && f.side <= 0 && !f.off, `${w}2. three rows; nothing over the side`, f);

    // 3. 書きかけ: the app closed and opened again
    await p.reload(); await wait(p, 900);
    if (!(await p.locator("#goalForm").isVisible())) { await p.click("#goalAdd"); await wait(p, 700); }
    f = await form(p);
    ok(f.kinds[1] === "シンプル*" && f.rows.length === 3 && f.rows[0].t === "例の基準1" && f.rows[0].by === "数字" && f.rows[0].n === "30" && f.rows[0].u === "冊" && f.rows[2].n === "4" && !f.off, `${w}3. 書きかけ kept: the kind and the rows as typed`, f);

    // 4. added: kept as cells, no 期限; the goal opens
    await p.click("#goalSave"); await wait(p, 900);
    let g = await named(p, "例の目標S");
    ok(g && g.simple === true && g.depth === 1 && !("deadline" in g) && !g.done && g.criterion === "例の基準1・例の基準2・例の基準3" && g.mandala.length === 8 && g.mandala.filter(Boolean).length === 3, `${w}4. kept: シンプル, its 達成基準, no 期限`, g);
    ok(g && g.mandala[0].n === 30 && g.mandala[0].u === "冊" && !num(g.mandala[0].v) && !("n" in g.mandala[1]) && g.mandala[2].n === 4 && !g.mandala[2].u, `${w}4. each its own way`, g?.mandala);
    let v = await view(p);
    ok(v.mine && v.title === "例の目標S" && v.pct === "0%" && v.note === "3つの平均" && v.chart.length === 0, `${w}4. open: its %, nothing of the chart's`, v);
    ok(v.rows.length === 3 && v.rows[0].v === "0 / 30 冊" && v.rows[0].rec && v.rows[1].check === false && v.rows[1].v === null && v.rows[2].v === "0 / 4", `${w}4. its 達成基準: 数字 with 記録, チェック with its check`, v.rows);

    // 5. 記録: so many more; one by mistake put away; 0 and less not taken
    await row(p, 0).locator('[data-role="rec"]').click(); await wait(p, 200);
    ok(await row(p, 0).locator(".sg-rec input").evaluate((x) => x === document.activeElement && x.value === "1"), `${w}5. 記録 opens a field, 1 in it`);
    await row(p, 0).locator(".sg-rec .td-step-del").click(); await wait(p, 200);
    ok((await view(p)).rows[0].form === false && !num((await named(p, "例の目標S")).mandala[0].v), `${w}5. × puts it away, nothing recorded`);
    await row(p, 0).locator('[data-role="rec"]').click(); await row(p, 0).locator(".sg-rec input").fill("-3"); await row(p, 0).locator(".sg-rec [type=submit]").click(); await wait(p, 200);
    ok(!num((await named(p, "例の目標S")).mandala[0].v), `${w}5. a number under 0 isn't taken`);
    await row(p, 0).locator(".sg-rec input").fill("15"); await p.keyboard.press("Enter"); await wait(p, 400);
    v = await view(p); g = await named(p, "例の目標S");
    ok(g.mandala[0].v === 15 && g.mandala[0].log[today] === 15 && v.rows[0].v === "15 / 30 冊" && v.rows[0].w === "50%" && v.pct === "16%" && v.wide === "16%", `${w}5. 15 more: 15 / 30 冊, half its bar, 16% in all`, { v, c: g.mandala[0] });
    await row(p, 0).locator('[data-role="rec"]').click(); await row(p, 0).locator(".sg-rec input").fill("1.5"); await p.keyboard.press("Enter"); await wait(p, 300);
    ok((await view(p)).rows[0].v === "16.5 / 30 冊", `${w}5. 小数 too`, (await view(p)).rows[0]);

    // 6. チェック, there and back
    await row(p, 1).locator(".check").click(); await wait(p, 400);
    v = await view(p); g = await named(p, "例の目標S");
    ok(g.mandala[1].d === true && num(g.mandala[1].at) > 0 && v.rows[1].check === true && v.pct === "51%", `${w}6. checked: 51% in all`, { v, c: g.mandala[1] });
    await shot("open");
    ok(v.side <= 0, `${w}6. nothing over the side`, v.side);
    await row(p, 1).locator(".check").click(); await wait(p, 300);
    ok((await view(p)).rows[1].check === false && !(await named(p, "例の目標S")).mandala[1].d, `${w}6. and off again`);
    await row(p, 1).locator(".check").click(); await wait(p, 300);

    // 7. 編集: the name, the 達成基準, いまの数
    await p.click('#mSimple [data-role="edit"]'); await wait(p, 300);
    ok(await p.evaluate(() => !document.activeElement.matches("input, textarea")), `${w}7. 編集 opens with no field begun (the keyboard stays down)`);
    ok(await edit(p, 0).locator(".sg-v").inputValue() === "16.5" && !(await edit(p, 1).locator(".sg-v").isVisible()), `${w}7. いまの数 for a 数字 alone`);
    await p.locator("#mSimple form.sg-edit > textarea").fill("例の目標T");
    await edit(p, 0).locator(".sg-v").fill("12"); await edit(p, 0).locator(".sg-name").fill("例の基準1改"); await edit(p, 0).locator(".sg-n").fill("24");
    await shot("edit");
    ok(await p.evaluate(() => { const d = document.getElementById("daySheet"); return d.scrollWidth - d.clientWidth; }) <= 0, `${w}7. nothing over the side`);
    await p.locator("#mSimple form.sg-edit .actions .btn").click(); await wait(p, 500);
    g = await named(p, "例の目標T"); v = await view(p);
    ok(g && g.simple && g.criterion === "例の基準1改・例の基準2・例の基準3" && g.mandala[0].v === 12 && g.mandala[0].n === 24 && g.mandala[0].log[today] === 12 && g.mandala[1].d === true, `${w}7. saved; what was checked stays`, g);
    ok(v.title === "例の目標T" && v.rows[0].v === "12 / 24 冊" && v.rows[0].t === "例の基準1改", `${w}7. and shown`, v);

    // 8. 達成基準を追加 on the goal open; left without 保存 it is kept too
    await p.click('#mSimple [data-role="add"]'); await wait(p, 300);
    ok(await edit(p, 3).locator(".sg-name").evaluate((x) => x === document.activeElement), `${w}8. 達成基準を追加: a new row, ready to write`);
    await edit(p, 3).locator(".sg-name").fill("例の基準4"); await close(p);
    g = await named(p, "例の目標T");
    ok(g.mandala.filter(Boolean).length === 4 && g.mandala[3].t === "例の基準4" && g.mandala[0].v === 12, `${w}8. 完了 pressed: kept`, g.mandala);
    let s = await block(p, "例の目標T");
    ok(/達成 1\/4/.test(s) && /37%/.test(s) && !/達成基準|例の基準|期限|時間\d|ペース|要素/.test(s), `${w}8. its block in the list: %, 達成 1/4, no 達成基準 (2026-12-28), no 期限`, s);
    await shot("list");
    await open(p, "例の目標T");
    await p.click('#mSimple [data-role="edit"]'); await wait(p, 200); await edit(p, 3).locator(".td-step-del").click();
    await p.locator("#mSimple form.sg-edit .actions .btn").click(); await wait(p, 400);
    ok((await named(p, "例の目標T")).mandala.filter(Boolean).length === 3, `${w}8. × takes one out`);

    // 9. all of it reached: the goal is achieved, and goes under 達成
    for (const k of [0, 2]) { await row(p, k).locator('[data-role="rec"]').click(); await row(p, k).locator(".sg-rec input").fill("99"); await p.keyboard.press("Enter"); await wait(p, 500); }
    g = await named(p, "例の目標T"); v = await view(p);
    ok(g.mandala[0].v === 24 && g.mandala[0].d && g.mandala[2].v === 4 && g.mandala[2].d && g.done === true && num(g.doneAt) > 0, `${w}9. no more than its number; the goal achieved`, g);
    ok(v.pct === "100%" && /に達成$/.test(v.note || "") && v.rows[0].chip === "達成" && !v.rows[0].rec, `${w}9. 100%, the day, 達成 in 記録's place`, v);
    await wait(p, 600); await close(p); await wait(p, 300);
    ok((await block(p, "例の目標T")) === null, `${w}9. off 進行中`);
    await p.click('#goalFilters [data-filter="done"]'); await wait(p, 500);
    ok(/例の目標T/.test((await block(p, "例の目標T")) || ""), `${w}9. and under 達成`);
    await open(p, "例の目標T"); await row(p, 1).locator(".check").click(); await wait(p, 400);
    ok((await named(p, "例の目標T")).done === false, `${w}9. a check taken off: under way again`);

    // 10. deleted in two presses
    await p.click("#mSimpleDelete"); await wait(p, 200);
    ok(!!(await named(p, "例の目標T")), `${w}10. one press only asks`, await p.textContent("#mSimpleDelete"));
    await p.click("#mSimpleDelete"); await wait(p, 800);
    ok(!(await named(p, "例の目標T")) && (await goalsOf(p)).length === 1, `${w}10. the second deletes it, and it alone`);
    ok(JSON.stringify(await goalsOf(p)) === JSON.stringify([CHART]) || (await goalsOf(p))[0].mandala[0].c.length === 2, `${w}10. the chart is as it was`, await goalsOf(p));
    ok(p.errs.length === 0 && p.real.length === 0, `${w}no errors, the real push server not called`, { e: p.errs, r: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL threw " + e.message); process.exit(1); });
function num(x) { return Number.isFinite(x) ? x : 0; }
