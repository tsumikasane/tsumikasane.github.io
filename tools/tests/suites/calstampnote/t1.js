// カレンダー (the user's call, 2026-11-30): under 日のスタンプ in the gear, 「日のシートに出す10個を選びます（押すと入る・外れる）。
// 付けてあるスタンプはそのままです。」 taken out. Kept: 10 / 10 個 and the stamps to pick, one pressed out (9 / 10) and another
// in (10 / 10, kept); 授業の時間割 after it at the usual distance; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? "", sel);
const DAY = "2026-11-30";
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T09:00:00+09:00`), { deviceScaleFactor: 1 });
  await seed(p, {}, "calendar"); await p.waitForTimeout(800);
  await p.click("#calSettings"); await p.waitForTimeout(900);
  const g = await p.evaluate(() => {
    const box = document.querySelector(".cal10-stamps"), hs = [...document.querySelectorAll("h3.group-head")], next = hs.find((h) => h.textContent === "授業の時間割");
    return { text: document.body.innerText, head: hs.some((h) => h.textContent === "日のスタンプ"), count: box?.querySelector(".sub")?.textContent || "", stamps: box ? box.querySelectorAll(".cal10-palette [data-s]").length : 0,
      gap: box && next ? Math.round(next.getBoundingClientRect().top - box.getBoundingClientRect().bottom) : null };
  });
  ok(!/日のシートに出す10個を選びます|付けてあるスタンプはそのままです/.test(g.text), "1. no 「日のシートに出す10個を選びます（押すと入る・外れる）。付けてあるスタンプはそのままです。」");
  ok(g.head && g.count === "10 / 10 個" && g.stamps > 10, "2. 日のスタンプ with 10 / 10 個 and the stamps to pick kept", g);
  ok(g.gap !== null && g.gap <= 30, "3. 授業の時間割 after it at the usual distance", g.gap);
  await p.locator(".cal10-stamps").scrollIntoViewIfNeeded();
  await p.screenshot({ path: out + "/calstampnote.png" });
  // 4. one pressed out, another in
  const on = await p.evaluate(() => [...document.querySelectorAll('.cal10-palette [data-s][aria-pressed="true"]')].map((x) => x.dataset.s));
  const off = await p.evaluate(() => [...document.querySelectorAll('.cal10-palette [data-s]:not([aria-pressed="true"])')].map((x) => x.dataset.s));
  await p.click(`.cal10-palette [data-s="${on[0]}"]`); await p.waitForTimeout(300);
  const c9 = await txt(p, ".cal10-stamps .sub");
  await p.click(`.cal10-palette [data-s="${off[0]}"]`); await p.waitForTimeout(300);
  const c10 = await txt(p, ".cal10-stamps .sub"), set = (await ls(p, "settings")).find((x) => x.id === "calendar")?.stampSet || [];
  ok(c9 === "9 / 10 個" && c10 === "10 / 10 個" && set.length === 10 && !set.includes(on[0]) && set.includes(off[0]), "4. one pressed out (9 / 10), another in (10 / 10), kept", { c9, c10, set });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
