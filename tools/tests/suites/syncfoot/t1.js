// 同期のページ (the user's call, 2026-12-07: 「つみあげるページの同期する・読み込むページの同期でログインするの「記録は Firebase
// （Google のクラウド）にも保存され、ログインした本人しか読めません。…記録の扱いはプライバシーポリシーに書いてあります。」の
// 文言を削除して」, the words alone): opened from つみあげる's 同期する・読み込む (同期でログインする), no words at its foot,
// signed out or in. The form to sign in, and under it 「「新しく登録する」を押すと、プライバシーポリシーに同意したことになります。」
// with its link, kept; signed in (through the tests' own fake, sync1/fake.js), いま同期する, ログアウト and ログアウトして、この
// 端末の記録を消す kept. The policy still linked at the foot of 記録's settings. 320 wide: the same, no sideways scroll. No
// errors; neither Firebase nor the real notification server asked
// (同期する・読み込む on つみかさね's page since the user's call, 2026-12-09: opened from there)
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const FAKE = require("../sync1/fake");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const GONE = ["Firebase（Google のクラウド）", "ログインした本人しか読めません", "パスワードはこのアプリには残りません", "この端末の記録は消えません",
  "端末をほかの人にわたすときは", "この端末の記録をどうするか聞きます", "あとから直したほうが残り", "記録の扱いは"];
const POLICY = "「新しく登録する」を押すと、プライバシーポリシーに同意したことになります。";
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", "2026-12-07"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(FAKE);
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await p.context().route(/firebase|googleapis|gstatic/, (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, {}, "tsumi"); await wait(p, 1000); // (同期する・読み込む on つみかさね's page since 2026-12-09)
  return p;
}
// 同期's page: on it, the cards shown, the buttons showing, the policy's line and its link; the words anywhere on the page
// or in it, a line at its foot; sideways scroll
const page = (p) => p.evaluate(({ GONE }) => {
  const sec = document.getElementById("sec-sync"), seen = (x) => !!x && !x.hidden && x.offsetParent !== null;
  const pol = document.querySelector("#syncOut .sync-policy");
  return { tab: document.documentElement.dataset.tab, out: seen(document.getElementById("syncOut")), in: seen(document.getElementById("syncIn")),
    btns: [...sec.querySelectorAll("button")].filter(seen).map((b) => b.textContent.trim()),
    policy: pol ? { text: pol.textContent.trim(), href: pol.querySelector("a")?.getAttribute("href") ?? null, shown: seen(pol) } : null,
    said: GONE.filter((w) => document.body.innerText.includes(w) || sec.textContent.includes(w)), foot: sec.querySelectorAll("p.group-foot").length,
    side: document.documentElement.scrollWidth - innerWidth };
}, { GONE });
const has = (s, list) => list.every((x) => s.btns.includes(x));
const out = (s) => s.tab === "sync" && s.out && !s.in && has(s, ["ログイン", "新しく登録する", "パスワードを忘れたとき"])
  && !!s.policy && s.policy.text === POLICY && s.policy.href === "./privacy.html" && s.policy.shown && !s.said.length && !s.foot && s.side <= 0;
// 同期する・読み込む (つみあげる's till it went to つみかさね's page, 2026-12-09): 同期でログインする
async function fromCard(p) { await p.click("#emptySync"); await wait(p, 900); }

(async () => {
  const b = await chromium.launch();

  // 1. 393 wide, from つみあげる's 同期でログインする: the form to sign in, the policy's line and link under it; no words at the foot
  const p = await device(b);
  await fromCard(p);
  let s = await page(p);
  ok(out(s), "1. signed out: the form and 「「新しく登録する」を押すと、…同意したことになります。」 kept, no 「記録は Firebase…書いてあります。」", s);

  // 2. signed up (the fake): いま同期する, ログアウト, ログアウトして、この端末の記録を消す kept; still no words at the foot
  await p.fill("#syncEmail", "a@example.com"); await p.fill("#syncPassword", "secret1");
  await p.click("#syncSignUp"); await wait(p, 1500);
  s = await page(p);
  ok(s.tab === "sync" && s.in && !s.out && has(s, ["いま同期する", "ログアウト", "ログアウトして、この端末の記録を消す"]) && !s.said.length && !s.foot && s.side <= 0,
    "2. signed in: いま同期する, ログアウト, ログアウトして、この端末の記録を消す kept; no words at the foot", s);

  // 3. 記録's settings (つみかさね's page): the policy still linked at its foot
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 800);
  await p.click("#recSettings"); await wait(p, 800);
  await p.locator(".policy-link a").scrollIntoViewIfNeeded(); await wait(p, 200);
  const link = await p.evaluate(() => { const a = document.querySelector(".policy-link a"); return a ? { text: a.textContent, href: a.getAttribute("href"), shown: a.offsetParent !== null } : null; });
  ok(!!link && link.text === "プライバシーポリシー" && link.href === "./privacy.html" && link.shown, "3. 記録's settings: プライバシーポリシー still linked at its foot", link);
  await p.locator("#sheetDone").click(); await wait(p, 500);

  // 4. 320 wide: as at 1, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  await fromCard(q);
  s = await page(q);
  ok(out(s), "4. 320 wide, signed out: as at 1; no sideways scroll", s);

  // 5. no errors; neither Firebase nor the real notification server asked
  const all = [p, q];
  ok(all.every((x) => !x.errs.length && !x.real.length), "5. no page errors, neither Firebase nor the real notification server asked", all.map((x) => ({ errs: x.errs, real: x.real })));

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
