// 運動's gear, ヘルスケアから自動で入れる（iPhone） (the user's call, 2026-12-08, asked twice: 「運動ページの設定の「手で入れた日の
// 歩数は上書きしません（自動にしたい日は、その日の歩数を空にしてください）。歩数（日付と数）は、つみかさねの通知サーバーを通ります。
// この URL は、パスワードのように人に見せないでください。」の文言を削除して」, tools/REMOVED.md): the words under its card not said,
// linked or not, and their line gone (no #stepLinkFoot; 週の目標's head next after the card, as far under it as 歩数's head under
// 月の距離目標's field). Linked, the card as before (what came last, the URL to paste, コピー, the 4 steps, いま受け取る,
// 連携をやめる); いま受け取る takes in today and still leaves a day typed by hand as it was. 連携をやめる: 連携をはじめる alone
// again, the 歩数 in kept. At 320px nothing out sideways; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const today = "2026-12-08", NOW = new Date(`${today}T19:00:00+09:00`);
const addDays = (d, n) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const T = (d, h = 12) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const GONE = /手で入れた日の歩数は上書きしません|自動にしたい日は|通知サーバーを通ります|パスワードのように/;
const HEADS = ["始める日", "月の距離目標", "歩数", "ヘルスケアから自動で入れる（iPhone）", "週の目標", "運動のお知らせ"];
const LINKED = ["LABEL", "DIV", "DIV"]; // (none come yet: 「まだ届いていません。…」 and the 4 steps taken out, 2026-12-17; steplinknohow)
const LINKED_LAST = ["P#stepLinkLast", "LABEL", "DIV", "DIV"];
const hand = addDays(today, -2);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const link = async (p) => (await ls(p, "settings")).find((x) => x.id === "stepLink") || null;
const day = async (p, d) => (await ls(p, "bodyDays")).find((x) => (x.date || x.id) === d) || null;
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// what is said at the bottom (the sheet's own while it is open)
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast")].map((t) => t.textContent).join(" | "));
const said = (p) => p.evaluate(() => document.body.innerText);
// the card: what it holds, its words, what is next after it, how far 週の目標's head is under it against how far 歩数's head
// is under 月の距離目標's field, the gear's heads, how far it sticks out
const card = (p) => p.evaluate(() => {
  const v = document.getElementById("woSetGroup"), box = document.getElementById("stepLink"), r = (e) => e.getBoundingClientRect();
  const heads = [...v.querySelectorAll(".group-head")], head = (t) => heads.find((h) => h.textContent.trim() === t);
  const gap = (a, b) => Math.round((r(b).top - r(a).bottom) * 10) / 10;
  return { shown: !box.hidden && r(box).height > 0, foot: !!document.getElementById("stepLinkFoot"),
    kids: [...box.children].map((n) => n.tagName + (n.id ? "#" + n.id : "")), text: box.innerText.replace(/\s+/g, " ").trim(),
    next: `${box.nextElementSibling?.tagName}:${box.nextElementSibling?.textContent.trim()}`,
    gaps: [gap(document.getElementById("runGoalForm"), head("歩数")), gap(box, head("週の目標"))],
    heads: heads.map((h) => h.textContent.trim()), over: box.scrollWidth - box.clientWidth };
});
// nothing under the card: 週の目標's head next, as far under it as the other heads under the line before them
const bare = (c) => c.shown && !c.foot && c.next === "H3:週の目標" && !GONE.test(c.text) && c.gaps[0] > 0 && Math.abs(c.gaps[1] - c.gaps[0]) < 0.6;
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, NOW, { deviceScaleFactor: 1 });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  // the notification server stood in for: a key's 歩数, and forgetting it; the real one never reached
  const srv = { days: {}, got: [], del: [] }, real = [];
  await p.context().route("https://push.example.test/**", (route) => {
    const req = route.request(), m = new URL(req.url()).pathname.match(/^\/s\/([\w-]+)$/);
    if (m && req.method() === "GET") { srv.got.push(m[1]); return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ days: srv.days }) }); }
    if (m && req.method() === "DELETE") { srv.del.push(m[1]); return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true }) }); }
    return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (route) => { real.push(route.request().url()); return route.abort(); });
  // a day typed by hand (5,000 歩, two days ago)
  await seed(p, { bodyDays: [{ id: hand, date: hand, steps: 5000, createdAt: T(hand), updatedAt: T(hand) }], settings: [] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P);
  await p.reload(); await p.waitForTimeout(3000); // (past the app's first look at the server)
  await p.click("#wtSettings"); await p.waitForTimeout(700);

  // 1. not linked: 連携をはじめる alone, nothing under it
  let c = await card(p);
  ok(J(c.kids) === J(["DIV"]) && c.text === "連携をはじめる" && J(c.heads) === J(HEADS), "1. not linked: 連携をはじめる alone, the heads as they were", c);
  ok(bare(c), "1. nothing under it: 週の目標's head next, no room left", { foot: c.foot, next: c.next, gaps: c.gaps });
  ok(!GONE.test(await said(p)), "1. 「手で入れた日の歩数は上書きしません（…）。…人に見せないでください。」: not said, anywhere");

  // 2. 連携をはじめる: the card as before, still nothing under it
  await p.click("#stepLinkOn"); await p.waitForTimeout(600);
  const l = await link(p), key = l?.key || "";
  c = await card(p);
  const how = await p.$$eval("#stepLink ol, #stepLink li", (x) => x.length);
  ok(l?.on === true && /^[\w-]{32}$/.test(key), "2. 連携をはじめる: a key in the settings", l);
  ok(J(c.kids) === J(LINKED) && (await txt(p, "#stepLinkLast")) === null && !/まだ届いていません/.test(c.text) && c.text.includes("ショートカットに貼る URL") && (await p.inputValue("#stepLinkUrl")) === "https://push.example.test/s/" + key && how === 0,
    "2. the URL to paste (none come yet nor the 4 steps: taken out, 2026-12-17)", { kids: c.kids, text: c.text, how });
  ok(await p.isVisible("#stepLinkCopy") && await p.isVisible("#stepLinkPull") && await p.isVisible("#stepLinkOff"), "2. コピー, いま受け取る, 連携をやめる");
  ok(bare(c) && !GONE.test(await said(p)), "2. nothing under it, the words not said: 週の目標's head next, no room left", { foot: c.foot, next: c.next, gaps: c.gaps, text: c.text });

  // 3. いま受け取る: today taken in (6,000 歩); the day typed by hand left as it was (5,000, not the 8,000 sent)
  srv.days = { [hand]: { steps: 8000, at: T(hand, 21) }, [today]: { steps: 6000, at: T(today, 18) } };
  await p.click("#stepLinkPull"); await p.waitForTimeout(800);
  const t = await day(p, today), h = await day(p, hand);
  ok(srv.got.includes(key) && t?.steps === 6000 && t.stepsBy === "health", "3. いま受け取る: today's 6,000 歩 in", t);
  ok(h?.steps === 5000 && !h.stepsBy, "3. the day typed by hand not written over: 5,000 歩", h);
  ok((await toast(p)).includes("1 日分の歩数を入れました"), "3. said: 1 日分の歩数を入れました", await toast(p));
  c = await card(p);
  ok(/^最後に届いたのは .*6,000 歩/.test(await txt(p, "#stepLinkLast") || "") && J(c.kids) === J(LINKED_LAST) && bare(c), "3. what came last said; still nothing under it", { last: await txt(p, "#stepLinkLast"), gaps: c.gaps });

  // 4. at 320px, linked: nothing out sideways, nothing under it
  await p.setViewportSize({ width: 320, height: 700 }); await p.waitForTimeout(400);
  c = await card(p);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth);
  ok(wide <= 320 && c.over <= 0, "4. 320px: nothing out sideways", { wide, over: c.over });
  ok(bare(c), "4. 320px: nothing under it, no room left", { next: c.next, gaps: c.gaps });

  // 5. 連携をやめる: 連携をはじめる alone again, nothing under it; forgotten at the server; the 歩数 in kept
  await p.click("#stepLinkOff"); await p.waitForTimeout(600);
  c = await card(p);
  ok(!(await link(p)) && srv.del.includes(key), "5. 連携をやめる: the key gone, forgotten at the server", srv.del);
  ok((await toast(p)).includes("ヘルスケアの歩数の連携をやめました。入っている歩数はそのままです"), "5. said: 連携をやめました", await toast(p));
  ok(J(c.kids) === J(["DIV"]) && c.text === "連携をはじめる" && bare(c), "5. 連携をはじめる alone again, nothing under it", c);
  ok((await day(p, today))?.steps === 6000 && (await day(p, hand))?.steps === 5000, "5. the 歩数 in kept (6,000 and 5,000)");
  await p.click("#sheetDone").catch(() => {}); await p.waitForTimeout(400);

  ok(!p.errs.length && !real.length, "no page errors, the real notification server never asked", { errs: p.errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
