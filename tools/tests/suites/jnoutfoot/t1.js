// 日記の設定：写真ごと書き出す (the user's call, 2026-12-13: 「日記と写真・絵を、1つのページ（HTML のファイル）にまとめます。…残して
// おきたいときに使ってください。」の文言を削除して): the words under it are gone, with nothing left in their place. Kept: its heading and
// the three buttons (この月・この年・ぜんぶ), and what この月 makes (the month's days in one page); 週のふりかえりのお知らせ and the
// template's words above it. Made-up days and words. No errors; the real notification server never asked
const { chromium } = require("playwright");
const fs = require("fs");
const { phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const at = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const jn = (date, text) => ({ id: date, date, text, createdAt: at(date, "21:00"), updatedAt: at(date, "21:00") });
const JOURNAL = [jn("2026-11-20", "11月の例の日記。"), jn("2026-12-05", "例の日記A。ストレッチをした。"), jn("2026-12-10", "例の日記B。読書をした。")];

(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-12-13T21:00:00+09:00"), { deviceScaleFactor: 1, acceptDownloads: true });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { journal: JOURNAL }, "journal"); await wait(p, 900);
  await p.click("#jnSettings"); await wait(p, 800);

  // 1. the words gone, nothing in their place: the 写真ごと書き出す card is the last thing in 日記の設定
  const a = await p.evaluate(() => {
    const card = document.querySelector(".jn3-out"), view = card?.parentElement, head = card?.previousElementSibling;
    card?.scrollIntoView({ block: "center" });
    const vis = (e) => !!e && !e.closest("[hidden]") && e.getClientRects().length > 0;
    return { foot: !!document.getElementById("jn3OutFoot"), gone: document.body.innerText.includes("1つのページ（HTML のファイル）") || document.body.innerText.includes("残しておきたいときに使ってください"),
      after: card?.nextElementSibling ? card.nextElementSibling.outerHTML.slice(0, 80) : null, last: !!view && [...view.children].filter(vis).pop() === card,
      head: head?.textContent, headShown: vis(head), btns: [...(card?.querySelectorAll("button") || [])].filter(vis).map((x) => x.textContent),
      side: document.documentElement.scrollWidth - innerWidth };
  });
  ok(!a.foot && !a.gone && a.after === null && a.last, "1. the words under 写真ごと書き出す gone, nothing in their place", a);
  ok(a.headShown && a.head === "写真ごと書き出す" && JSON.stringify(a.btns) === JSON.stringify(["この月（12月）", "この年（2026年）", "ぜんぶ"]), "1. kept: 写真ごと書き出す and この月（12月）・この年（2026年）・ぜんぶ", a);
  ok(a.side <= 0, "1. nothing out sideways", a.side);

  // 2. kept: 週のふりかえりのお知らせ and the template's words above
  const k = await p.evaluate(() => ({ on: !!document.getElementById("jn6WeekOn"), tpl: [...document.querySelectorAll("p.group-foot")].some((x) => x.textContent === "日記の下の「テンプレート」を押すと、ここに書いた文が入ります。") }));
  ok(k.on && k.tpl, "2. kept: 週のふりかえりのお知らせ and the template's words", k);

  // 3. この月 as before: this month's days in one page
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 20000 }), p.click("#jn3OutMonth")]);
  const html = fs.readFileSync(await dl.path(), "utf8");
  ok(dl.suggestedFilename() === "nikki-2026-12.html", "3. この月: its name", dl.suggestedFilename());
  ok(html.includes("<title>日記 2026年12月</title>") && (html.match(/<article>/g) || []).length === 2 && html.includes("例の日記A。") && html.includes("例の日記B。") && !html.includes("11月の例の日記。"), "3. この月: the month's two days in it, not November's", html.length);

  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
