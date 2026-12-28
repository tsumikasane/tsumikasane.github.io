// 運動's gear, ヘルスケアから自動で入れる（iPhone） (the user's call, 2026-12-08, asked twice: 「運動ページの設定の「iPhone の
// 「ショートカット」アプリから、ヘルスケアの歩数を、その日の歩数に自動で入れます。」の文言を削除して」, tools/REMOVED.md):
// not linked, its card is 連携をはじめる alone, the words not said, and no room left where they were (the button's row as far
// under the card's top as its padding, the card no taller than its padding and that row). Its head and the gear's heads as
// they were. 連携をはじめる pressed links as before (the line of what came last, the URL to paste, the 4 steps, いま受け取る,
// 連携をやめる; the words under it taken out after, 2026-12-08, with their line); 連携をやめる takes it back to 連携をはじめる alone, still without the words (forgotten at
// the notification server stood in for, and said so). At 320px nothing out sideways; no errors; the real notification server
// never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const today = "2026-12-08", NOW = new Date(`${today}T19:00:00+09:00`);
const GONE = /ショートカット」アプリから|ヘルスケアの歩数を、その日の歩数に自動で入れます/;
const HEADS = ["始める日", "月の距離目標", "歩数", "ヘルスケアから自動で入れる（iPhone）", "週の目標", "運動のお知らせ"];
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const link = async (p) => (await ls(p, "settings")).find((x) => x.id === "stepLink") || null;
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// what is said at the bottom (the sheet's own while it is open)
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast")].map((t) => t.textContent).join(" | "));
// the card: what is before it, what it holds, its words, and (not linked) how far its one row is from its top and its bottom
// against its padding; the gear's heads; how far it sticks out
const card = (p) => p.evaluate(() => {
  const box = document.getElementById("stepLink"), r = (e) => e.getBoundingClientRect(), cs = getComputedStyle(box), first = box.firstElementChild, last = box.lastElementChild;
  return { shown: !box.hidden && r(box).height > 0, prev: `${box.previousElementSibling?.tagName}:${box.previousElementSibling?.textContent.trim()}`,
    kids: [...box.children].map((n) => n.tagName + (n.id ? "#" + n.id : "")), inner: first ? [...first.children].map((n) => n.tagName + (n.id ? "#" + n.id : "")) : [],
    text: box.innerText.replace(/\s+/g, " ").trim(), next: `${box.nextElementSibling?.tagName}:${box.nextElementSibling?.textContent.trim()}`,
    top: first ? Math.round((r(first).top - r(box).top - parseFloat(cs.paddingTop)) * 10) / 10 : null,
    bottom: last ? Math.round((r(box).bottom - r(last).bottom - parseFloat(cs.paddingBottom)) * 10) / 10 : null,
    heads: [...document.querySelectorAll("#woSetGroup .group-head")].map((h) => h.textContent.trim()), over: box.scrollWidth - box.clientWidth };
});
const alone = (c) => c.shown && J(c.kids) === J(["DIV"]) && J(c.inner) === J(["BUTTON#stepLinkOn"]) && c.text === "連携をはじめる" && !GONE.test(c.text) && c.next === "H3:週の目標";
const snug = (c) => Math.abs(c.top) < 0.6 && Math.abs(c.bottom) < 0.6;
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  // the notification server stood in for: a key's 歩数 (none) and forgetting it; the real one never reached
  const srv = { got: [], del: [] }, real = [];
  await p.context().route("https://push.example.test/**", (route) => {
    const req = route.request(), m = new URL(req.url()).pathname.match(/^\/s\/([\w-]+)$/);
    if (m && req.method() === "GET") { srv.got.push(m[1]); return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ days: {} }) }); }
    if (m && req.method() === "DELETE") { srv.del.push(m[1]); return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) }); }
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (route) => { real.push(route.request().url()); return route.abort(); });
  await seed(p, { settings: [] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await p.waitForTimeout(1200);
  await p.click("#wtSettings"); await p.waitForTimeout(700);

  // 1. not linked: 連携をはじめる alone, the words not said, anywhere
  let c = await card(p);
  ok(alone(c), "1. not linked: 連携をはじめる alone", c);
  ok(!GONE.test(await p.evaluate(() => document.body.innerText)), "1. 「iPhone の「ショートカット」アプリから、ヘルスケアの歩数を、その日の歩数に自動で入れます。」: not said");
  // 2. its head right above it, the gear's heads as they were
  ok(c.prev === "H3:ヘルスケアから自動で入れる（iPhone）" && J(c.heads) === J(HEADS), "2. its head, and the gear's heads as they were", { prev: c.prev, heads: c.heads });
  // 3. no room left: the button's row as far under the card's top as its padding, and no further from its bottom
  ok(snug(c), "3. no room left where the words were", { top: c.top, bottom: c.bottom });

  // 4. 連携をはじめる: linked as before
  await p.click("#stepLinkOn"); await p.waitForTimeout(600);
  const l = await link(p), key = l?.key || "";
  c = await card(p);
  ok(l?.on === true && /^[\w-]{32}$/.test(key), "4. 連携をはじめる: a key in the settings", l);
  const how = await p.$$eval("#stepLink ol, #stepLink li", (x) => x.length);
  ok((await txt(p, "#stepLinkLast")) === null && !/まだ届いていません/.test(c.text) && c.text.includes("ショートカットに貼る URL") && (await p.inputValue("#stepLinkUrl")) === "https://push.example.test/s/" + key && how === 0,
    "4. the URL to paste (none come yet nor the 4 steps: taken out, 2026-12-17)", { text: c.text, how });
  ok(await p.isVisible("#stepLinkPull") && await p.isVisible("#stepLinkOff") && c.next === "H3:週の目標" && !/手で入れた日の歩数は上書きしません|パスワードのように/.test(c.text) && !GONE.test(c.text), "4. いま受け取る, 連携をやめる; nothing under it (its words taken out after), nor the words taken out", c.next);

  // 5. 連携をやめる: back to 連携をはじめる alone, forgotten at the server, said so
  await p.click("#stepLinkOff"); await p.waitForTimeout(600);
  c = await card(p);
  ok(!(await link(p)) && srv.del.includes(key), "5. 連携をやめる: the key gone, forgotten at the server", srv.del);
  ok((await toast(p)).includes("ヘルスケアの歩数の連携をやめました。入っている歩数はそのままです"), "5. said: 連携をやめました", await toast(p));
  ok(alone(c) && snug(c), "5. 連携をはじめる alone again, no words, no room left", c);

  // 6. at 320px: nothing out sideways, still alone, no room left
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  c = await card(p);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 320 && c.over <= 0, "6. 320px: nothing out sideways", { wide, over: c.over });
  ok(alone(c) && snug(c), "6. 320px: 連携をはじめる alone, no room left", c);
  await p.click("#sheetDone").catch(() => {}); await p.waitForTimeout(400);

  ok(!p.errs.length && !real.length, "no page errors, the real notification server never asked", { errs: p.errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
