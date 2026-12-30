// #959 (2026-12-30): a button held down never has its words picked out in blue (the user's call: 「19、20、21をお願い」, the held
// proposal 19: 「コピー・調べる」 came up over ToDoを追加 and the like as they were held). What is written in a field, and the
// words of the page that aren't pressed, are picked as before.
const { chromium } = require("playwright");
const { phone, seed, P, URL0 } = require("./lib");
const { NOW, data: mk } = require("../press950/seed");
let fails = 0;
const ok = (c, what, got) => { if (!c) { fails++; console.log("FAIL", what, got === undefined ? "" : JSON.stringify(got).slice(0, 400)); } };
const PRESS = 'button, summary, [role="button"], [role="tab"], label:has(> input:is([type="checkbox"], [type="radio"]))';
const look = (p) => p.evaluate((PRESS) => {
  const us = (e) => getComputedStyle(e).userSelect || getComputedStyle(e).webkitUserSelect, seen = (e) => e.getClientRects().length > 0;
  const bs = [...document.querySelectorAll(PRESS)].filter((e) => seen(e) && e.textContent.trim()), ins = [...document.querySelectorAll('input:is([type="text"], [type="number"], [type="search"], :not([type])), textarea')].filter(seen);
  const name = (e) => `${e.tagName}.${e.className}|${e.textContent.trim().slice(0, 16)}`;
  return { n: bs.length, bad: bs.filter((e) => us(e) !== "none").map(name).slice(0, 5), inner: bs.flatMap((e) => [...e.querySelectorAll("span, b, small, i")]).filter((e) => seen(e) && e.textContent.trim() && !["none", "auto"].includes(us(e))).map(name).slice(0, 5),
    ins: ins.length, dead: ins.filter((e) => us(e) === "none").map((e) => e.id || e.className).slice(0, 5) };
}, PRESS);
(async () => {
  const b = await chromium.launch(), d = mk(), p = await phone(b, NOW); p.setDefaultTimeout(8000);
  await seed(p, d, "home");
  const PAGES = [["home"], ["calendar"], ["todo"], ["goal"], ["tsumi"], ["journal"], ["diet", "dietPart", "body"], ["diet", "dietPart", "meal"], ["diet", "dietPart", "workout"], ["study"], ["routine"], ["money", "moneyPart", "book"], ["money", "moneyPart", "stats"], ["money", "moneyPart", "job"]];
  let all = 0, fields = 0;
  for (const [hash, k, v] of PAGES) {
    if (k) await p.evaluate(([k, v]) => localStorage.setItem(k, v), [P + k, v]);
    await p.goto(URL0 + "#" + hash); await p.reload(); await p.waitForTimeout(500);
    const l = await look(p); all += l.n; fields += l.ins;
    ok(l.n > 3 && !l.bad.length && !l.inner.length, `1 ${hash} ${v || ""}: nothing pressed can have its words picked`, l);
    ok(!l.dead.length, `2 ${hash} ${v || ""}: what is written in a field is picked as before`, l.dead);
  }
  ok(all > 200 && fields > 10, "enough looked at", [all, fields]);

  // 3. a sheet: a calendar's day, its buttons (ToDoを追加 …) and its fields
  await p.goto(URL0 + "#journal"); await p.reload(); await p.waitForTimeout(500);
  const j = await p.evaluate(() => {
    const us = (e) => getComputedStyle(e).userSelect; const bs = document.querySelector("#jn5HeatCard .card-head span"), t = document.getElementById("journalText");
    const pick = (e) => { const s = getSelection(); s.removeAllRanges(); const r = document.createRange(); r.selectNodeContents(e); s.addRange(r); return s.toString().trim(); };
    const btn = [...document.querySelectorAll(".chip-btn, .btn")].find((x) => x.getClientRects().length && x.textContent.trim());
    return { head: us(bs), words: pick(bs), text: us(t), btn: pick(btn) };
  });
  ok(j.head !== "none" && j.words === "この1年", "3a a card's heading, not pressed, is picked as before", j);
  ok(j.text !== "none", "3b 日記's own words are picked as before", j);
  ok(j.btn === "", "3c a button's words are not, even when a range is laid over them", j);
  // 4. iOS's own menu over what is held goes with it (this browser doesn't know the property: the rule itself is read), but
  // a link's menu (リンクを開く・コピー) stays
  const css = await p.evaluate(() => fetch(location.pathname).then((r) => r.text()));
  const rule = css.match(/^button, summary, \[role="button"\][^{]*\{([^}]*)\}/m);
  ok(!!rule && /-webkit-touch-callout: none/.test(rule[1]) && /-webkit-user-select: none/.test(rule[1]) && !/(^|[ ,])a(\[|,| )/.test(rule[0].split("{")[0]), "4 no iOS menu over a held button; links left out of it", rule && rule[0]);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
