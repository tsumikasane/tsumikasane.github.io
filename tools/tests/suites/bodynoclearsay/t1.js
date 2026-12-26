// からだ (the user's call, 2026-12-17, 保留中の修正案の89・90, 数字は○にしています): the バッジ read out by their names alone
// (「：もらった」 and 「：○○（あと ○ 日）」 after them taken out), each its ★ or ☆ and name as before, the count kept. The
// gear's ダイエットを始めた日: はずす (under the capsule while its wheels were open, with a day set) taken out, open or shut;
// the wheels straight under the capsule; a wheel turned still changes the day, kept as it is when shut; はじめてから
// counts from it. Light at 393, dark at 320: no sideways scroll. No errors; the real notification server never asked.
// (The records here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-08", T = (d, hm = "07:30") => Date.parse(`${d}T${hm}:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const START = { id: "dietStart", date: "2026-11-01", updatedAt: T("2026-11-01", "09:00") };
// 3 days in a row up to today: はじめの一歩 had, the rest not yet
const WEIGHTS = [-2, -1, 0].map((n, i) => { const d = addDays(DAY, n); return { id: d, date: d, kg: [62.6, 62.4, 62.2][i], createdAt: T(d) }; });
const setting = (p, id) => p.evaluate(({ P, id }) => (JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null), { P, id });
// the badges: the count, and each one's mark, name, had or not, and its name for a screen reader
const badges = (p) => p.evaluate(() => {
  const box = document.getElementById("dt9Badges");
  return { head: box?.querySelector(".card-head")?.innerText.replace(/\s+/g, " ").trim() ?? null,
    items: [...(box?.querySelectorAll(".dt9-badge-grid > li") || [])].map((li) => ({ ok: li.classList.contains("ok"), ic: li.querySelector(".dt9-badge-ic")?.textContent, name: li.querySelector(".dt9-badge-name")?.textContent, aria: li.getAttribute("aria-label") })),
    side: document.documentElement.scrollWidth - innerWidth };
});
// the gear's はじめた日: the capsule, はずす there or not (by its id or its words in its form), the wheels shown and how far under the
// capsule, sideways scroll
const start = (p) => p.evaluate(() => {
  const shown = (n) => !!n && !n.hidden && n.getClientRects().length > 0;
  const pill = document.getElementById("dt4StartPill"), pick = document.getElementById("dt4StartPick"), form = document.getElementById("dt4StartForm"), sheet = document.getElementById("daySheet");
  const w = pick.querySelector(".wheel")?.getBoundingClientRect(), pr = pill.getBoundingClientRect(), fr = form.getBoundingClientRect();
  return { pill: pill.textContent, open: pill.getAttribute("aria-expanded"), value: document.getElementById("dt4Start").value,
    clear: !!document.getElementById("dt4StartClear") || [...form.querySelectorAll("button")].some((x) => x.textContent.trim() === "はずす") || form.innerText.includes("はずす"),
    wheels: shown(pick) ? pick.querySelectorAll(".wheel-col").length : 0, gap: w ? Math.round(w.top - pr.bottom) : null, inside: w ? w.left >= fr.left - 1 && w.right <= fr.right + 1 : null,
    side: document.documentElement.scrollWidth - innerWidth, sheetSide: sheet.scrollWidth - sheet.clientWidth };
});
const since = (p) => p.evaluate(() => { const b = document.getElementById("dt4Since"); return b && !b.hidden ? b.innerText.replace(/\s+/g, "") : null; });
async function device(b, data, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "diet"); await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P); await p.reload(); await wait(p, 1500);
  return p;
}
async function turn(p, id) {
  await p.evaluate((id) => { const it = document.getElementById(id), col = it.parentElement; col.scrollTop = it.offsetTop - col.firstElementChild.offsetTop; }, id);
  await wait(p, 450);
}
const errs = [], real = [];

(async () => {
  const b = await chromium.launch();
  for (const [name, o] of [["393 light", {}], ["320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" }]]) {
    const p = await device(b, { weights: WEIGHTS, settings: [START] }, o);

    // 1. 89: each badge read out by its name alone; had or not, its ★ or ☆ and its name as before; the count kept
    const c = await badges(p);
    ok(c.items.length === 16 && c.head === "バッジ 1 / 16", `${name} 1. the 16 badges, 1 / 16`, { n: c.items.length, head: c.head });
    ok(c.items.every((x) => x.aria === x.name && x.name) && !c.items.some((x) => /：|もらった|あと\s*[\d.]/.test(x.aria || "")), `${name} 1. each read out by its name alone (no もらった, no あと ○)`, c.items.slice(0, 3).map((x) => x.aria));
    ok(c.items[0].ok && c.items[0].ic === "★" && c.items[0].aria === "はじめの一歩" && c.items.slice(1).every((x) => !x.ok && x.ic === "☆") && c.items[1].aria === "7日続けて", `${name} 1. はじめの一歩 ★, the rest ☆, as before`, c.items.slice(0, 2));
    ok(c.side <= 0, `${name} 1. no sideways scroll`, c.side);

    // 2. 90: the gear's はじめた日, a day set: no はずす, shut or open; open, the wheels straight under the capsule, inside the form
    await p.click("#wtSettings"); await wait(p, 900); await p.locator("#dt4StartPill").scrollIntoViewIfNeeded(); await wait(p, 200);
    let s = await start(p);
    ok(s.pill === "2026/11/01" && s.open === "false" && !s.clear && !s.wheels, `${name} 2. shut: 2026/11/01, no はずす`, s);
    await p.click("#dt4StartPill"); await wait(p, 600);
    s = await start(p);
    ok(s.open === "true" && s.wheels === 2 && !s.clear && s.gap >= 0 && s.gap <= 16 && s.inside && s.side <= 0 && s.sheetSide <= 0, `${name} 2. open: no はずす, the wheels straight under the capsule, no sideways scroll`, s);

    // 3. a wheel turned (10日): kept; shut: still 2026-11-10, still no はずす; はじめてから from 11月10日（火）, 29日目
    await turn(p, "dt4StartD-2026-11-10");
    await p.click("#dt4StartPill"); await wait(p, 400);
    s = await start(p);
    ok((await setting(p, "dietStart"))?.date === "2026-11-10" && s.value === "2026-11-10" && s.pill === "2026/11/10" && s.open === "false" && !s.clear, `${name} 3. turned to 10日 and shut: 2026-11-10 kept, no はずす`, { set: await setting(p, "dietStart"), s });
    await p.click("#sheetDone"); await wait(p, 700);
    const t = await since(p);
    ok(t && t.startsWith("はじめてから29日目") && t.includes("11月10日（火）から数えています。"), `${name} 3. はじめてから: from 11月10日（火）, 29日目`, t);
    errs.push(...p.errs); real.push(...p.real); await p.close();
  }
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
