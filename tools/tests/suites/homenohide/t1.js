// つみあげる's その他 (the user's call, 2026-12-02): 「つみあげるページの「数字をかくす（お金・体重など）」機能を削除して」.
// no 数字をかくす or 数字を出す on the page (その他, 置き時計 alone left in it, gone with 置き時計's move to 勉強's page as a
// tile, 2026-12-05; 置き時計 opening there); no 数字を出す under the date; on a device that had
// hidden the figures before (h6hide, kept as it was), the tiles of 家計簿, 使えるお金, ダイエット, きょうのふりかえり and the
// like as they are: not blurred, not out of a reader's way, nothing said of their being hidden, the money and the weight
// read; no errors; nothing asked of the notification server
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
const { part } = require("../homeparts/parts");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-02", T = (h) => Date.parse(`${today}T${String(h).padStart(2, "0")}:00:00+09:00`);
// (the tiles that were blurred; 家計簿's, 使えるお金's and バイト's in one, お金, since the user's call, 2026-12-10, homeokane)
const SECRET = ["okane", "money", "job", "h3spend", "diet", "h5yday", "review"];
const GONE = /数字をかくす|数字を出す|数字をかくしています|数字をかくしました/;
// the tiles of the part showing: each one's key, the blur on any of its parts but its head, its parts under the head out
// of a reader's way (as 数字をかくす put them), what its head says of it, and its words
// 勉強's page (置き時計's tile is there: moved from つみあげる's その他 at the user's call, 2026-12-05), and つみあげる again
const toPage = async (p, k) => { await p.goto(URL0 + "#" + k); await p.reload(); await p.waitForTimeout(1000); };
const look = (p) => p.evaluate(() => [...document.querySelectorAll("#homeTiles > .tile")].map((t) => {
  const body = [...t.children].filter((c) => !c.classList.contains("tile-head"));
  const inner = body.flatMap((c) => [c, ...c.querySelectorAll("*")]);
  return { k: t.dataset.tile, secret: t.classList.contains("h6-secret"), blur: inner.some((c) => getComputedStyle(c).filter.includes("blur")),
    away: body.some((c) => c.getAttribute("aria-hidden") === "true"),
    said: t.querySelector(".tile-head")?.getAttribute("aria-description") || "", text: t.innerText.replace(/\s+/g, " ").trim() };
}));
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${today}T20:30:00+09:00`), { deviceScaleFactor: 1 });
  // the notification server stood in for (nothing is to be asked of it here: no 連携); the real one never reached
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  const asked = [];
  await p.context().route("https://push.example.test/**", (route) => { asked.push(route.request().url()); return route.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (route) => { asked.push(route.request().url()); return route.abort(); });
  // a 支出, the month's budget and a weight today; the figures hidden on this device before it was taken out
  await seed(p, {
    expenses: [{ id: "x1", date: today, kind: "out", category: "食費", amount: 1280, createdAt: T(12) }],
    weights: [{ id: today, date: today, kg: 60.2, createdAt: T(7) }],
    settings: [{ id: "budget", monthly: 50000, updatedAt: T(9) }],
    h6hide: 1,
  }, "home");
  await p.waitForTimeout(1200);

  // 1. no 数字をかくす（お金・体重など） on the page; その他 gone (置き時計, its one item left, moved to 勉強's page, 2026-12-05)
  ok(!(await p.$("#h6MoreBtn")) && !(await p.$("#h6Menu, .h6-hide-btn")) && !GONE.test(await p.evaluate(() => document.getElementById("sec-home").innerText)), "1. no 数字をかくす（お金・体重など）; no その他 (置き時計 moved to 勉強)");
  // 2. 置き時計: opens as it did, from 勉強's page's tile
  await toPage(p, "study");
  await p.click('#stTiles [data-tile="stclock"] .tile-head'); await p.waitForTimeout(500);
  ok(await p.evaluate(() => !!document.getElementById("h6Clock")?.open) && (await p.textContent("#h6CTime")) === "20:30", "2. 置き時計 opens (勉強's tile)", await p.textContent("#h6CTime").catch(() => null));
  await p.click("#h6CClose"); await p.waitForTimeout(400);
  await toPage(p, "home");

  // 3. under the date: no 数字を出す
  const head = await p.evaluate(() => ["h4Head", "h5Head"].map((id) => document.getElementById(id)?.innerText || "").join(" "));
  ok(!(await p.$("#h6ShowBtn")) && !(await p.$(".h6-show-btn")) && !GONE.test(head), "3. no 数字を出す under the date", head);

  // 4. the tiles, まだ's and 完了's: none blurred, none out of a reader's way, none said to be hidden
  ok(!(await p.$eval("#homeTiles", (g) => g.classList.contains("h6-hide"))), "4. the tiles: not hidden");
  const tiles = [];
  for (const w of ["todo", "done"]) { await part(p, w); tiles.push(...(await look(p))); }
  const was = tiles.filter((t) => SECRET.includes(t.k));
  ok(was.length >= 2 && was.some((t) => t.k === "okane"), "4. the tiles that were hidden: there (お金 among them)", tiles.map((t) => t.k));
  const bad = tiles.filter((t) => t.secret || t.blur || (SECRET.includes(t.k) && t.away) || t.said || GONE.test(t.text));
  ok(!bad.length, "4. none blurred, none out of a reader's way, none said to be hidden", bad);
  // 5. the money and the weight read
  const money = tiles.find((t) => t.k === "okane"), diet = tiles.find((t) => t.k === "diet");
  ok(!!money && /家計簿 −1,280円/.test(money.text), "5. お金's 家計簿: −1,280 円 read", money);
  ok(!!diet && /60\.2/.test(diet.text), "5. ダイエット: 60.2 kg read", diet);
  ok(!!money && /今月の予算 48,720円/.test(money.text), "5. お金's 今月の予算: what is left of the budget read", money);
  await part(p, "done");
  await p.screenshot({ path: out + "/homenohide-tiles.png", fullPage: true });

  // 6. what the device kept: left as it is, read by nothing; the page as wide as the screen; no errors
  ok((await p.evaluate((P) => localStorage.getItem(P + "h6hide"), P)) === "1", "6. h6hide kept as it was");
  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 393, "no sideways scroll", wide);
  ok(!asked.length, "nothing asked of the notification server", asked);
  ok(!p.errs.length, "no errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
