// 全体：はじめての設定's ホーム画面に追加 (2026-12-20, the setup made thicker at the user's call: 「初めての設定とチュートリアル
// をもっと厚みを持たせて。内容をより濃くして欲しい」). On an iPhone's Safari, after はじめる: under はじめに, why (お知らせ come
// only to the つみかさね opened from the home screen), its four steps, the note on Safari's records, このまま続ける and 戻る,
// counted among the steps; then アカウント. Its place kept: the app opened again carries on there. On an Android phone:
// its own words and three steps, no note. Opened from the home screen (the iPhone's standalone): no such step. No errors;
// the real notification server never asked
const { chromium } = require("playwright");
const { J, wait, device, open, again, flag, st, next, seen } = require("./kit");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + J(x) : "")); if (!c) fails++; };
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const steps = (p) => p.evaluate(() => [...document.querySelectorAll("#obHomeSteps li")].map((x) => x.textContent.trim()));

(async () => {
  const b = await chromium.launch();
  const all = [];
  const dev = async (o) => { const p = await device(b, o); all.push(p); return p; };

  // ---- 1. an iPhone's Safari
  let p = await dev({ userAgent: IPHONE });
  await open(p, {});
  let s = await st(p);
  ok(s.open && s.at === 1 && s.dots === 11, "1. the setup opens: 1 / 11 (ホーム画面に追加 among the steps)", s);
  await next(p);
  s = await st(p);
  let li = await steps(p);
  ok(s.title === "ホーム画面に追加" && s.group === "はじめに" && s.at === 2 && s.dots === 11 && s.next === "このまま続ける" && s.back, "1. はじめる: ホーム画面に追加, はじめに, 2 / 11, このまま続ける and 戻る", s);
  const why = await p.evaluate(() => document.getElementById("obLead").textContent.trim());
  ok(why === "iPhoneでは、ホーム画面に追加したつみかさねで使うのがおすすめです。お知らせは、ホーム画面から開いたつみかさねにだけ届きます。", "1. why: iPhone's words (お知らせ only on the home screen's)", why);
  ok(li.length === 4 && /共有ボタン/.test(li[0]) && /「ホーム画面に追加」/.test(li[1]) && /「追加」/.test(li[2]) && /ホーム画面にできた「つみかさね」/.test(li[3]), "1. its four steps (共有, ホーム画面に追加, 追加, open from the home screen)", li);
  ok(await seen(p, "#obMain .ob-note") && /Safariで入れた記録/.test(s.main), "1. the note on Safari's records", s.main);
  ok(J(await flag(p)) === J({ step: "home", kinds: [] }), "1. its place kept (step home)", await flag(p));
  // the app opened again: there
  await again(p);
  s = await st(p);
  ok(s.open && s.title === "ホーム画面に追加" && s.at === 2, "1. opened again: ホーム画面に追加 still", s);
  await next(p);
  s = await st(p);
  ok(s.title === "アカウント" && s.at === 3 && s.dots === 11, "1. このまま続ける: アカウント, 3 / 11", s);
  await p.click("#obBack"); await wait(p, 400);
  ok((await st(p)).title === "ホーム画面に追加", "1. 戻る: ホーム画面に追加 again", await st(p));
  await p.click("#obBack"); await wait(p, 400);
  ok((await st(p)).at === 1, "1. 戻る: the first step again", await st(p));

  // ---- 2. an Android phone
  p = await dev({ userAgent: ANDROID });
  await open(p, {});
  await next(p);
  s = await st(p);
  li = await steps(p);
  const lead = await p.evaluate(() => document.getElementById("obLead").textContent.trim());
  ok(s.title === "ホーム画面に追加" && s.at === 2 && s.dots === 11 && lead === "ホーム画面に追加すると、アプリのように全画面で開けます。", "2. Android: ホーム画面に追加 with its own words", { s, lead });
  ok(li.length === 3 && /メニュー/.test(li[0]) && /アプリをインストール/.test(li[1]) && !(await seen(p, "#obMain .ob-note")), "2. its three steps (メニュー, インストール, open), no note", li);

  // ---- 3. opened from the home screen (the iPhone's standalone): no such step
  p = await dev({ userAgent: IPHONE });
  await p.context().addInitScript(() => { Object.defineProperty(navigator, "standalone", { get: () => true }); });
  await open(p, {});
  s = await st(p);
  await next(p);
  const s2 = await st(p);
  ok(s.at === 1 && s.dots === 10 && s2.title === "アカウント" && s2.at === 2, "3. from the home screen: no ホーム画面に追加 (1 / 10, then アカウント)", { s, s2 });

  ok(all.every((x) => x.errs.length === 0), "no errors", all.map((x) => x.errs));
  ok(all.every((x) => x.real.length === 0), "the real notification server never asked", all.map((x) => x.real));
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
