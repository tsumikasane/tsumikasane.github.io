// ルーティーン (the user's call, 2026-12-19: 「107、108,109をお願い」): 107 the word at the foot once the last of a day's items
// is checked, 「（きょう）のルーティーンをぜんぶできました（○日連続）」, no more (nor after のこりをぜんぶチェック's or
// きのうのチェック忘れ's words); the confetti kept. 108 1つずつ進める's 「○日連続中」 no more. 109 できなかった理由 no more:
// no できなかった in きのうのチェック忘れ (やった, とじる kept), no 理由 under a day gone by's rows, none in the 長押し menu nor
// in 項目ごとの記録; the reasons given before kept in storage. Reloaded, 320 wide and dark the same. No errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { goDay } = require("../rtdaywheel/pick");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const WHY2 = { "2026-12-18": "busy" }, WHY3 = { "2026-12-14": "forgot" };
const ITEMS = [{ id: "r1", name: "ストレッチ", order: 0, createdAt: T("2026-12-01") },
  { id: "r2", name: "読書", order: 1, createdAt: T("2026-12-01"), why: WHY2 },
  { id: "r3", name: "単語", order: 2, createdAt: T("2026-12-01"), why: WHY3 }];
const day = (d, done) => ({ id: d, date: d, done, at: Object.fromEntries(done.map((id) => [id, T(d, "07:10")])), updatedAt: T(d, "07:10") });
// all three 12/15〜12/17; 12/18 (きのう) ストレッチ alone; 12/14 none
const DAYS = ["15", "16", "17"].map((n) => day(`2026-12-${n}`, ["r1", "r2", "r3"])).concat([day("2026-12-18", ["r1"])]);
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem("tsumikasane:" + k) || "[]"), k);
const said = (p) => p.evaluate(() => (document.querySelector("#status")?.textContent || "").trim());
const hush = (p) => p.evaluate(() => { document.querySelectorAll("canvas.confetti").forEach((c) => c.remove()); const s = document.querySelector("#status"); if (s) { s.classList.remove("show"); s.textContent = ""; } });
const confetti = (p) => p.evaluate(() => !!document.querySelector("canvas.confetti"));
const row = (p, id) => p.locator(`#rtList li[data-rt="${id}"]`);
const rowText = async (p, id) => (await row(p, id).innerText()).replace(/\s+/g, "");
const routineText = (p) => p.evaluate(() => document.getElementById("sec-routine")?.innerText || "");
const WHY = /できなかった理由|理由：|できなかった/;
const yday = (p) => p.evaluate(() => { const c = document.getElementById("rt3YdayCard"); return { shown: !!c && !c.hidden, items: [...(c?.querySelectorAll("li") || [])].map((li) => ({ name: li.querySelector(".body")?.textContent, btns: [...li.querySelectorAll("button")].map((b) => b.textContent.trim()) })), tools: [...(c?.querySelectorAll(".rt3-yday-tools button") || [])].map((b) => b.textContent.trim()), text: c?.innerText || "" }; });
const hold = async (p, id) => {
  const l = row(p, id).locator(".check").first(); await l.scrollIntoViewIfNeeded();
  const bx = await l.boundingBox();
  await l.dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true, pointerId: 9, clientX: bx.x + 4, clientY: bx.y + 4 });
  await wait(p, 650);
};
const menu = (p) => p.evaluate(() => ({ open: !!document.getElementById("rt6Menu")?.open, items: [...document.querySelectorAll("#rt6MenuGroup .ask-btn")].map((b) => b.textContent.trim()) }));
const kept = async (p) => { const rs = await ls(p, "routines"); const w = (id) => JSON.stringify(rs.find((x) => x.id === id)?.why || null); return w("r2") === JSON.stringify(WHY2) && w("r3") === JSON.stringify(WHY3) && w("r1") === "null"; };
async function device(b, o = {}) {
  const p = await phone(b, at("09:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { routines: ITEMS, routineDays: DAYS }, "routine"); await wait(p, 900);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. きのうのチェック忘れ: 読書 and 単語 (読書's reason given before puts it away no more), やった alone beside each; とじる kept
  let y = await yday(p);
  ok(y.shown && y.items.map((x) => x.name).join(",") === "読書,単語" && y.items.every((x) => x.btns.join() === "やった") && y.tools.join() === "ぜんぶやった,とじる" && !WHY.test(y.text), "1. きのうのチェック忘れ: やった alone (no できなかった), ぜんぶやった・とじる kept", y);
  // 2. 項目ごとの記録 and the page: no できなかった理由, no 理由; the reasons kept in storage
  ok(!WHY.test(await routineText(p)) && !(await p.locator("#sec-routine .rt7-why, #sec-routine .rt7-why-add, #sec-routine .rt7-yday-why").count()) && !(await p.$("#rt7WhyAsk")), "2. no できなかった理由 on the page (項目ごとの記録 too)", (await routineText(p)).match(/.{0,20}理由.{0,20}/g));
  ok(await kept(p), "2. the reasons given before kept in storage", await ls(p, "routines"));
  // 3. 長押し (読書, still to do): no できなかった理由, the rest as before
  await hold(p, "r2");
  let m = await menu(p);
  ok(m.open && m.items.join(",") === "やった,きょうはパス,期間でまとめてチェック,休止する,設定,削除", "3. 長押し's menu: no できなかった理由", m);
  await p.click("#rt6MenuNo"); await wait(p, 400);
  // 4. きのう's やった: 読書, then 単語 (the last of the day): just 「きのうの「…」にチェックしました」; the confetti for the last
  await p.locator("#rt3YdayCard li", { hasText: "読書" }).locator("button", { hasText: "やった" }).click(); await wait(p, 400);
  ok((await said(p)) === "きのうの「読書」にチェックしました", "4. きのうの「読書」: said as before", await said(p));
  await hush(p);
  await p.locator("#rt3YdayCard li", { hasText: "単語" }).locator("button", { hasText: "やった" }).click(); await wait(p, 400);
  const s4 = await said(p);
  ok(s4 === "きのうの「単語」にチェックしました" && await confetti(p), "4. きのう's last: no 「。きのうのルーティーンをぜんぶできました（4日連続）」, the confetti kept", s4);
  let days = await ls(p, "routineDays");
  const done = (d) => [...(days.find((x) => x.id === d)?.done || [])].sort().join("+");
  ok(done("2026-12-18") === "r1+r2+r3" && !(await yday(p)).shown, "4. きのう all checked; the card put away", days.map((x) => x.id + ":" + x.done.join("+")));
  // 5. today: ストレッチ checked, no confetti yet; 1つずつ進める: 読書 with no 「○日連続中」 (4 days running before)
  await hush(p);
  await row(p, "r1").locator(".check").first().click(); await wait(p, 400);
  ok(!(await confetti(p)) && !/ぜんぶできました/.test(await said(p)), "5. one of three: no confetti, no word", await said(p));
  await p.locator("#rtFoot button", { hasText: "1つずつ進める" }).click(); await wait(p, 400);
  const step = () => p.evaluate(() => ({ open: !!document.getElementById("rt2Step")?.open, name: document.getElementById("rt2StepName")?.innerText.trim(), sub: (document.getElementById("rt2StepSub")?.innerText || "").replace(/\s+/g, ""), head: document.getElementById("rt2StepHead")?.innerText.replace(/\s+/g, "") }));
  let st = await step();
  ok(st.open && st.name === "読書" && st.head === "のこり2項目" && !/日連続/.test(st.sub), "5. 1つずつ進める: 読書, no 「4日連続中」", st);
  await p.click("#rt2StepDone"); await wait(p, 300);
  st = await step();
  ok(st.open && st.name === "単語" && !/日連続/.test(st.sub), "5. then 単語, no 「4日連続中」", st);
  await p.click("#rt2StepDone"); await wait(p, 500);
  const s5 = await said(p);
  ok(!(await step()).open && !/ぜんぶできました|（\d+日連続）/.test(s5) && await confetti(p) && (await p.evaluate(() => document.getElementById("rtCount")?.innerText.replace(/\s+/g, " ").trim())) === "3 / 3", "5. the last: closed, the confetti, no 「きょうのルーティーンをぜんぶできました（5日連続）」", s5);
  // 6. 読書 and 単語 taken off, then のこりをぜんぶチェック: just 「のこりの2項目をチェックしました」, the confetti
  await row(p, "r2").locator(".check").first().click(); await wait(p, 300);
  await row(p, "r3").locator(".check").first().click(); await wait(p, 300);
  await hush(p);
  await p.locator("#rtFoot button", { hasText: "のこりをぜんぶチェック" }).click(); await wait(p, 400);
  const s6 = await said(p);
  ok(s6 === "のこりの2項目をチェックしました" && await confetti(p), "6. のこりをぜんぶチェック: no 「。きょうのルーティーンをぜんぶできました…」 after it, the confetti", s6);
  days = await ls(p, "routineDays");
  ok(done(today) === "r1+r2+r3" && ["15", "16", "17"].every((n) => done(`2026-12-${n}`) === "r1+r2+r3") && !days.some((x) => x.id === "2026-12-14" && x.done.length), "6. the checks kept", days.map((x) => x.id + ":" + x.done.join("+")));
  // 7. a day gone by (12/14, 単語's reason given then): no 理由 under any row, none to add
  await goDay(p, "2026-12-14");
  const rs7 = [await rowText(p, "r1"), await rowText(p, "r2"), await rowText(p, "r3")];
  ok(rs7.every((t) => !t.includes("理由")) && !(await p.locator("#rtList .rt7-why, #rtList .rt7-why-add").count()), "7. 12/14: no 理由：忘れた, no 理由 to add", rs7);
  await hold(p, "r3");
  m = await menu(p);
  ok(m.open && !m.items.some((x) => x.includes("理由")), "7. 12/14's 長押し: no できなかった理由", m);
  await p.click("#rt6MenuNo"); await wait(p, 300);
  ok(await kept(p), "7. the reasons still kept", await ls(p, "routines"));
  // 8. reloaded: the same
  await p.reload(); await wait(p, 900);
  ok(!WHY.test(await routineText(p)) && !(await yday(p)).shown && await kept(p), "8. reloaded: no できなかった理由, the card put away (きのう all done), the reasons kept");
  ok(!p.errs.length && !p.real.length, "9. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 10. 320 wide, dark: the card's やった alone, the last checked: the confetti, no word; no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  y = await yday(q);
  ok(y.shown && y.items.every((x) => x.btns.join() === "やった") && !WHY.test(y.text), "10. 320 dark: きのうのチェック忘れ, やった alone", y);
  for (const id of ["r1", "r2"]) { await q.locator(`#rtList li[data-rt="${id}"] .check`).first().click(); await wait(q, 300); }
  await hush(q);
  await q.locator('#rtList li[data-rt="r3"] .check').first().click(); await wait(q, 400);
  const s10 = await said(q);
  const wide = await q.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  ok(!/ぜんぶできました|（\d+日連続）/.test(s10) && await confetti(q) && !wide && !WHY.test(await routineText(q)), "10. 320 dark: the last: the confetti, no word; no できなかった理由; no sideways scroll", { s10, wide });
  ok(!q.errs.length && !q.real.length, "10. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
