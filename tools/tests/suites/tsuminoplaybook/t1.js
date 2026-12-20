// つみかさね (the user's call, 2026-12-16: 「22と24消して」): 22, この期間を再生 (この1週間・今月), and 24, 日記を1冊に
// (日記を1冊にまとめて書き出す・写真も入れて書き出す（ページ）), taken out whole (tools/REMOVED.md). In the gear: no play chips, 実績バッジ
// right under what is over it, as far as a head under another of the same; the year page's 「この1年を階段で再生」 kept, and
// playing. In バックアップと記録の設定: no 日記を1冊に (heading, buttons, the line under them), Claudeに送る right under バックアップ's
// list, as far as バックアップ under カード's list. The 日記 kept. Dark and 320 wide: the same, nothing out sideways. No errors;
// the real notification server never asked. The records are made up; no pictures taken
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-16", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const DAYS = ["2026-12-10", "2026-12-12", "2026-12-14", "2026-12-16"];
const data = {
  journal: DAYS.map((d, i) => ({ id: d, date: d, text: `例の日記${i + 1}`, createdAt: T(d, "21:00") })),
  meals: DAYS.map((d, i) => ({ id: "m" + i, date: d, slot: "夕食", text: ["カレー", "うどん", "ラーメン", "カレー"][i], createdAt: T(d, "19:00") })),
};
const PLAYWORDS = ["この期間を再生", "この1週間", "今月"];
const BOOKWORDS = ["日記を1冊に", "1冊にまとめて書き出す", "写真も入れて書き出す", "ここから1冊にまとめて書き出せます", "古い日から順に1つのテキストファイルにします"];
async function device(b, o = {}) {
  const p = await phone(b, at("20:15", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "tsumi"); await wait(p, 1500);
  return p;
}
const side = (p) => p.evaluate(() => { const sh = document.querySelector("dialog[open]"); return Math.max(document.documentElement.scrollWidth - innerWidth, sh ? sh.scrollWidth - sh.clientWidth : 0); });
// the gear: the play chips (by their ids, class, and any button so named); 実績バッジ and what shows right over it, against
// another of the same kind with a head right under it
const gearLook = (p) => p.evaluate((PLAYWORDS) => {
  const g = document.getElementById("tsumiGroup"), badge = document.getElementById("tsumiBadgeHead");
  const shown = (n) => n && !n.hidden && getComputedStyle(n).display !== "none";
  const vis = (n) => { while (n && !shown(n)) n = n.nextElementSibling; return n; };
  const before = (n) => { n = n?.previousElementSibling; while (n && !shown(n)) n = n.previousElementSibling; return n; };
  const gap = (a, b) => (a && b ? Math.round(b.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const prev = before(badge), kind = prev?.matches("p.group-foot") ? "p.group-foot" : "ul.card, div.card";
  let ref = null;
  for (const x of badge?.parentElement?.children || []) {
    if (x === prev || !shown(x) || !x.matches(kind)) continue;
    const n = vis(x.nextElementSibling);
    if (n && n.matches("h3.group-head")) { ref = gap(x, n); break; }
  }
  return { open: !!g?.closest("dialog")?.open, badge: badge?.textContent.trim() ?? null,
    ids: ["ts9PlaySpan", "ts9PlayWeek", "ts9PlayMonth"].filter((id) => document.getElementById(id)), cls: document.querySelectorAll(".ts9-play").length,
    btns: [...g.querySelectorAll("button")].map((x) => x.textContent.replace(/\s+/g, "").trim()).filter((t) => PLAYWORDS.includes(t)),
    said: (g.textContent + "\n" + document.body.innerText).includes("この期間を再生"),
    prev: prev ? `${prev.tagName}:${prev.id || prev.className}` : null, gap: gap(prev, badge), ref };
}, PLAYWORDS);
const gearOk = (s) => !!s && s.open && s.badge.startsWith("実績バッジ") && !s.ids.length && !s.cls && !s.btns.length && !s.said && !!s.prev && s.ref !== null && s.gap === s.ref;
// バックアップと記録の設定: the headings that show; what shows right after バックアップ's list and how far, against バックアップ under
// カード's list; the book's ids and words anywhere
const recLook = (p) => p.evaluate((BOOKWORDS) => {
  const g = document.getElementById("backupGroup");
  const bkh = [...g.querySelectorAll(":scope > h3.group-head")].find((h) => h.textContent.trim() === "バックアップ"), csv = bkh?.nextElementSibling;
  const vis = (e) => { while (e && !e.getClientRects().length) e = e.nextElementSibling; return e; };
  const gap = (a, c) => (a && c ? Math.round(c.getBoundingClientRect().top - a.getBoundingClientRect().bottom) : null);
  const name = (e) => (e ? e.tagName + ":" + e.textContent.trim() : null);
  const next = csv ? vis(csv.nextElementSibling) : null, card = document.getElementById("recCardList"), bk = vis(card.nextElementSibling);
  const said = (document.body.innerText + "\n" + g.textContent).replace(/\s+/g, "");
  return { open: !!g.closest("dialog")?.open && !g.hidden, heads: [...g.querySelectorAll("h3")].filter((h) => h.getClientRects().length).map((h) => h.textContent.trim()),
    next: name(next), gap: gap(csv, next), ref: gap(card, bk), ids: ["journalBook", "rec7Book", "journalBookFoot"].filter((id) => document.getElementById(id)),
    words: BOOKWORDS.filter((w) => said.includes(w)) };
}, BOOKWORDS);
// (表にして書き出す（CSV）: taken out at the user's call, 2026-12-19; Claudeに送る now right under バックアップ's list)
const HEADS = J(["カード", "バックアップ", "Claudeに送る", "はじめに", "データの削除"]); // (はじめに, はじめての設定と使い方: put in before データの削除, 2026-12-20)
const recOk = (s) => !!s && s.open && J(s.heads) === HEADS && s.next === "H3:Claudeに送る" && s.ref >= 20 && s.ref <= 28 && Math.abs(s.gap - s.ref) <= 1 && !s.ids.length && !s.words.length;
const gear = async (p) => { await p.click("#tsumiSettings"); await wait(p, 900); await p.evaluate(() => document.getElementById("tsumiBadgeHead").scrollIntoView({ block: "center" })); await wait(p, 300); };
const rec = async (p) => { await p.click("#recSettings"); await wait(p, 1200); await p.evaluate(() => document.getElementById("exportBtn").scrollIntoView({ block: "center" })); await wait(p, 400); };
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
const kept = (p) => p.evaluate((P) => { try { return JSON.parse(localStorage.getItem(P + "journal") || "[]").filter((j) => /^例の日記/.test(j.text)).length; } catch { return -1; } }, P);

(async () => {
  const b = await chromium.launch();
  const runs = [["light", {}], ["dark", { colorScheme: "dark" }], ["320 wide", { viewport: { width: 320, height: 700 } }]];
  for (const [label, o] of runs) {
    // ---- the gear: no play chips; 実績バッジ at the usual gap; the year's replay kept
    const p = await device(b, o);
    await gear(p);
    const g = await gearLook(p);
    ok(gearOk(g) && (await side(p)) <= 0, `${label}: the gear has no この期間を再生 (この1週間・今月); 実績バッジ right under what is over it, as far as a head under another of the same; nothing out sideways`, g);
    if (label === "light") {
      await p.locator("#tsumiYears button").first().click(); await wait(p, 900);
      // (「この1年を階段で再生」: taken out at the user's call, 2026-12-20, tools/tests/suites/tsuminoyearcards)
      const yp = await p.evaluate(() => { const s = document.getElementById("sec-tsumiyear"); return { shown: !s.hidden, play: !!s.querySelector(".ty-play"), text: s.innerText.includes("階段で再生") }; });
      ok(yp.shown && !yp.play && !yp.text, "light: the year page, with no 「この1年を階段で再生」 (2026-12-20)", yp);
    }
    ok(!p.errs.length && !p.real.length, `${label}: no page errors in the gear, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();

    // ---- バックアップと記録の設定: no 日記を1冊に; Claudeに送る right under バックアップ's list; the 日記 kept
    const q = await device(b, o);
    await rec(q);
    const r = await recLook(q);
    ok(recOk(r) && (await side(q)) <= 0, `${label}: no 日記を1冊に (heading, buttons, the line under them); Claudeに送る right under バックアップ's list, as far as バックアップ under カード's list; nothing out sideways`, r);
    ok((await kept(q)) === DAYS.length, `${label}: the 日記 kept (${DAYS.length})`, await kept(q));
    ok(!q.errs.length && !q.real.length, `${label}: no page errors in the sheet, the real notification server never asked`, { errs: q.errs, real: q.real });
    await q.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
