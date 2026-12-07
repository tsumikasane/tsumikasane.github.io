// つみあげる：時間の進みのタイルの名前 (the user's call, 2026-12-07: 「つみあげるページの時間の進みタイルの名前を「2026年」みたいに
// その時の年を名前にしてほしい」): its name the year it is, 「2026年」, not 時間の進み; the year its ring is read out by, the
// ring with its per cent alone in it as before. The gear's つみあげるのタイル, its menu (「2026年」のタイル) and its
// このタイルについて by that name too. On 2027-01-01 at 0:00, 「2027年」. 時間の進み nowhere. 320 wide: its name whole, no
// sideways scroll. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const OLD = "時間の進み";
async function device(b, when, o = {}) {
  const p = await phone(b, when, { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, "home"); await wait(p, 1000);
  return p;
}
// the tile: its name and whether it shows whole, the words under its head (the ring's), the year the ring is read out by
// and its per cent; 時間の進み anywhere on the page; sideways scroll
async function look(p) {
  await toTile(p, "h3time");
  return p.evaluate((OLD) => {
    const t = document.querySelector('#homeTiles > .tile[data-tile="h3time"]');
    if (!t) return null;
    const l = t.querySelector(".tile-head .lbl"), r = t.querySelector(".h3-ring");
    return { name: l?.textContent ?? null, whole: l ? l.scrollWidth <= l.clientWidth + 1 : null,
      rest: [...t.children].filter((x) => !x.classList.contains("tile-head")).map((x) => x.innerText).join("").replace(/\s+/g, ""),
      ring: r?.getAttribute("aria-label") ?? null, now: r?.getAttribute("aria-valuenow") ?? null,
      old: document.body.innerText.includes(OLD), side: document.documentElement.scrollWidth - innerWidth };
  }, OLD);
}
// the gear's つみあげるのタイル: the tile's row, its name; 時間の進み anywhere in the list
async function listed(p) {
  await p.click("#homeSettings"); await wait(p, 700);
  const r = await p.evaluate((OLD) => ({ name: document.querySelector('#tileList li[data-key="h3time"] .tname')?.firstChild?.textContent ?? null,
    old: (document.getElementById("tileList")?.textContent || "").includes(OLD) }), OLD);
  await p.locator("#sheetDone").click(); await wait(p, 600);
  return r;
}
// its menu (a long press): the words over it; its このタイルについて, the head and the words
async function menu(p) {
  await toTile(p, "h3time");
  await p.evaluate(() => document.querySelector('#homeTiles > .tile[data-tile="h3time"]').dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }))); await wait(p, 400);
  const msg = await p.evaluate(() => document.getElementById("h2TileMsg")?.textContent ?? null);
  await p.locator("#h2TileGroup button", { hasText: "このタイルについて" }).click(); await wait(p, 500);
  const about = await p.evaluate(() => ({ open: !!document.getElementById("h6Guide")?.open, head: document.getElementById("h6GuideHead")?.textContent ?? null,
    words: document.querySelector("#h6Guide .h6-about")?.textContent ?? null }));
  await p.keyboard.press("Escape"); await wait(p, 300);
  return { msg, about };
}

(async () => {
  const b = await chromium.launch();

  // 1. 2026-12-07 10:00, 393 wide: 「2026年」 its name, whole; the ring read out by 2026年, 「93%」 alone in it; 時間の進み nowhere
  const p = await device(b, at("10:00", "2026-12-07"));
  let t = await look(p);
  ok(!!t && t.name === "2026年" && t.whole && t.ring === "2026年" && t.now === "93" && t.rest === "93%" && !t.old && t.side <= 0,
    "1. its name 2026年 (the ring's year), 93% alone in the ring; 時間の進み nowhere; no sideways scroll", t);

  // 2. the gear's つみあげるのタイル: its row 2026年
  const l = await listed(p);
  ok(l.name === "2026年" && !l.old, "2. the gear's つみあげるのタイル: 2026年 (no 時間の進み)", l);

  // 3. its menu: 「2026年」のタイル; このタイルについて: 2026年, 「ことしが何%過ぎたか（リング）」 as before
  const m = await menu(p);
  ok(m.msg === "「2026年」のタイル" && m.about.open && m.about.head === "2026年" && m.about.words === "ことしが何%過ぎたか（リング）",
    "3. its menu 「2026年」のタイル; このタイルについて by 2026年, its words as before", m);

  // 4. 2027-01-01 0:00: 「2027年」, the ring read out by 2027年, 0%; in the gear's list too
  const q = await device(b, at("00:00", "2027-01-01"));
  t = await look(q);
  const l2 = await listed(q);
  ok(!!t && t.name === "2027年" && t.ring === "2027年" && t.now === "0" && t.rest === "0%" && !t.old && l2.name === "2027年",
    "4. the year's first moment: 2027年, its ring 0%; 2027年 in the gear's list", { t, l2 });

  // 5. 320 wide: 2026年 whole, no sideways scroll
  const r = await device(b, at("10:00", "2026-12-07"), { viewport: { width: 320, height: 700 } });
  t = await look(r);
  ok(!!t && t.name === "2026年" && t.whole && t.rest === "93%" && t.side <= 0, "5. 320 wide: 2026年 whole; no sideways scroll", t);

  // 6. no errors; the real notification server never asked
  const all = [p, q, r];
  ok(all.every((x) => !x.errs.length && !x.real.length), "6. no page errors, the real notification server never asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
