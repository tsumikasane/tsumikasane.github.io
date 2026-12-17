// 運動's gear, ヘルスケアから自動で入れる（iPhone） (the user's call, 2026-12-17, 保留中の修正案の117, tools/REMOVED.md): linked
// with none come yet, 「まだ届いていません。下のとおりにショートカットを作ってください。」 taken out, and the ショートカット's 4
// steps under コピー too. Here linked already (a key in the settings), nothing come: the card the URL to paste, コピー,
// いま受け取る and 連携をやめる alone (no line over them, no steps under them, none of the steps' words). Kept: いま受け取る
// takes in today and says 「最後に届いたのは …」 (still no steps); after a reload the same; 連携をやめる: 連携をはじめる alone,
// the 歩数 in kept. 393 light and 320 dark: no sideways scroll; no errors; the real notification server never asked. (All here
// made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-17", KEY = "abcdefghijklmnopqrstuvwxyz012345";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const LINK = { id: "stepLink", on: true, key: KEY, since: T("2026-12-16"), updatedAt: T("2026-12-16") };
const GONE = /まだ届いていません|ショートカットを作って|オートメーション|新規空白オートメーション|ヘルスケアサンプル|URLの内容を取得|本文を要求|読み取りを聞かれたら/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("19:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  // the notification server stood in for: a key's 歩数, and forgetting it; the real one never reached
  p.srv = { days: {}, got: [], del: [] };
  await p.context().route("https://push.example.test/**", (route) => {
    const req = route.request(), m = new URL(req.url()).pathname.match(/^\/s\/([\w-]+)$/);
    if (m && req.method() === "GET") { p.srv.got.push(m[1]); return route.fulfill({ status: 200, contentType: "application/json", body: J({ days: p.srv.days }) }); }
    if (m && req.method() === "DELETE") { p.srv.del.push(m[1]); return route.fulfill({ status: 200, contentType: "application/json", body: J({ ok: true }) }); }
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { settings: [LINK] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 3000);
  await p.click("#wtSettings"); await wait(p, 700);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };
// the card: what it holds, its words, lists in it, how far it sticks out
const card = (p) => p.evaluate(() => {
  const box = document.getElementById("stepLink");
  return { kids: [...box.children].map((n) => n.tagName + (n.id ? "#" + n.id : "")), text: box.innerText.replace(/\s+/g, " ").trim(),
    how: box.querySelectorAll("ol, li, .step-link-how").length, last: !!document.getElementById("stepLinkLast"),
    over: box.scrollWidth - box.clientWidth, side: document.documentElement.scrollWidth - innerWidth };
});
const shown = async (p) => (await p.isVisible("#stepLinkUrl")) && (await p.isVisible("#stepLinkCopy")) && (await p.isVisible("#stepLinkPull")) && (await p.isVisible("#stepLinkOff"));

async function run(b, tag, o) {
  const p = await device(b, o);
  // 1. linked, none come: the URL, コピー, いま受け取る, 連携をやめる alone
  let c = await card(p);
  ok(J(c.kids) === J(["LABEL", "DIV", "DIV"]) && !c.last && c.how === 0 && !GONE.test(c.text), `${tag}: linked, none come: no 「まだ届いていません。…」, no steps`, c);
  ok(await shown(p) && (await p.inputValue("#stepLinkUrl")) === `https://push.example.test/s/${KEY}`, `${tag}: the URL to paste, コピー, いま受け取る, 連携をやめる`);
  ok(!GONE.test(await p.evaluate(() => document.body.innerText)), `${tag}: none of the words anywhere`);
  ok(c.over <= 0 && c.side <= 0, `${tag}: no sideways scroll`, c);
  // 2. いま受け取る: today's 6,000 歩 in, what came last said, still no steps
  p.srv.days = { [DAY]: { steps: 6000, at: T(DAY, "18:00") } };
  await p.click("#stepLinkPull"); await wait(p, 800);
  const d = (await ls(p, "bodyDays")).find((x) => (x.date || x.id) === DAY);
  c = await card(p);
  ok(p.srv.got.includes(KEY) && d?.steps === 6000, `${tag}: いま受け取る: today's 6,000 歩 in`, d);
  ok(/^最後に届いたのは .*6,000 歩/.test(await txt(p, "#stepLinkLast") || "") && J(c.kids) === J(["P#stepLinkLast", "LABEL", "DIV", "DIV"]) && c.how === 0 && !GONE.test(c.text), `${tag}: 「最後に届いたのは …」 said, still no steps`, c);
  // 3. after a reload: the same
  await p.reload(); await wait(p, 2500); await p.click("#wtSettings"); await wait(p, 700);
  c = await card(p);
  ok(c.last && c.how === 0 && !GONE.test(c.text) && await shown(p), `${tag}: after a reload: the same`, c);
  // 4. 連携をやめる: 連携をはじめる alone, the 歩数 in kept
  await p.click("#stepLinkOff"); await wait(p, 600);
  c = await card(p);
  ok(J(c.kids) === J(["DIV"]) && c.text === "連携をはじめる" && p.srv.del.includes(KEY), `${tag}: 連携をやめる: 連携をはじめる alone`, c);
  ok((await ls(p, "bodyDays")).find((x) => (x.date || x.id) === DAY)?.steps === 6000 && !(await ls(p, "settings")).some((x) => x.id === "stepLink"), `${tag}: the 歩数 in kept, the key gone`);
  await done(p);
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
