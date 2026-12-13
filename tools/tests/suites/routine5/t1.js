// ルーティーン その5 ①〜⑩, through the hook build at 8875 (⑥'s words heard) and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8875/";
const { chromium } = require("playwright");
// (ルーティーン's day picked on its wheels since 2026-12-03, the user's call: the date field and 前日・翌日 taken out there, tools/REMOVED.md)
const { goDay } = require("../rtdaywheel/pick");
const { P, phone, seed } = require("./lib");
const D = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const flat = (s) => (s ?? "").replace(/[\s　 ]+/g, "");
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText ?? null, sel).then(flat);
const shown = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); return !!e && !e.closest("[hidden]") && e.getClientRects().length > 0; }, sel);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const day = async (p, d = D.DAY) => (await ls(p, "routineDays")).find((x) => x.id === d);
const item = async (p, id) => (await ls(p, "routines")).find((x) => x.id === id);
const row = (p, id) => p.locator(`#rtList li[data-rt="${id}"]`);
const rowText = async (p, id) => flat(await row(p, id).innerText());
const toast = (p) => txt(p, "#status");
const names = (p) => p.evaluate(() => [...document.querySelectorAll("#rtList .rt-name")].map((i) => i.value).join(","));
async function open(b, data, hm = "09:00") {
  const p = await phone(b, new Date(`${D.DAY}T${hm}:00+09:00`), { deviceScaleFactor: 1 });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, data, "routine"); await p.waitForTimeout(900);
  return p;
}
// the message's 元に戻す, taken out at the user's call (2026-12-02, tools/REMOVED.md): the message shows, alone
const noUndo = (p) => p.evaluate(() => !!document.querySelector("#status.show, #sheetStatus.show") && ![...document.querySelectorAll("#status button, #sheetStatus button")].some((b) => b.textContent.includes("元に戻す")));
// what's kept, all of it (keep), put back as it was the way another tab of the app saving would (putBack: its storage
// listener takes the records up, the page left as it is): what these steps took back with 元に戻す, for the ones after
const keep = (p) => p.evaluate(() => JSON.stringify(Object.entries(localStorage)));
async function putBack(p, kept) {
  const q = await p.context().newPage();
  await q.goto(new URL("__blank__", p.url()).href); // (the same site, not the app)
  await q.evaluate((kept) => { const was = new Map(JSON.parse(kept)); for (const k of Object.keys(localStorage)) if (!was.has(k)) localStorage.removeItem(k); for (const [k, v] of was) if (localStorage.getItem(k) !== v) localStorage.setItem(k, v); }, kept);
  await q.close(); await p.waitForTimeout(600);
}
(async () => {
  const b = await chromium.launch();
  let p = await open(b, D.all());
  await p.screenshot({ path: "routine5-top.png" });

  // ③ おまもり: taken out at the user's call (2026-11-25, tools/REMOVED.md): 散歩 (11/10〜11/13) not done 11/14 is left as it
  // is, nothing said; what was set (rtCharm) kept
  let d14 = await day(p, "2026-11-14");
  ok(!d14.skip?.length && !d14.charm && !(await toast(p)).includes("おまもり") && !!(await ls(p, "settings")).find((x) => x.id === "rtCharm"), "③ (taken out) 11/14 left as it is, nothing said, rtCharm kept", { d14, t: await toast(p) });
  ok(!(await rowText(p, "r5")).includes("4日連続"), "③ (taken out) 散歩's run not kept by itself", await rowText(p, "r5"));
  ok(!(await p.locator('#rtWeek tbody tr', { hasText: "散歩" }).locator("td").nth(5).innerText()).includes("パス"), "③ (taken out) no パス in the week's table");
  // ④ はじめの日・おわりの日: テスト勉強 (from 11/20) and 水やり (till 11/10) not in the day's list, listed apart
  ok((await names(p)) === "ストレッチ,英単語,薬を飲む,読書,散歩,水を飲む" && (await txt(p, "#rt5SpanList")).includes("水やり11月10日（火）でおわり") && (await txt(p, "#rt5SpanList")).includes("テスト勉強11月20日（金）から"), "④ the items outside their days", { n: await names(p), l: await txt(p, "#rt5SpanList") });
  // ⑨ きょうのタイムライン
  const tl = await p.evaluate(() => [...document.querySelectorAll("#rt5Line li")].map((li) => li.className + ":" + li.innerText.replace(/\s+/g, "")));
  ok(tl.join("|") === "rt5-line-done:7:20ストレッチやった|rt5-line-late:8:00薬を飲む目安を過ぎています|rt5-now:9:00いま|rt5-line-plan:21:00読書目安", "⑨ by the time, いま among them", tl);
  // ② 見なおし: ストレッチ settled, 英単語 seldom
  const rv = await p.evaluate(() => [...document.querySelectorAll("#rt5ReviewCard li")].map((li) => li.innerText.replace(/\s+/g, "")));
  ok(rv.length === 2 && rv[0].startsWith("ストレッチ32日続いています") && rv[0].includes("卒業する（休止）") && rv[1].startsWith("英単語最近30日で3/29日です") && rv[1].includes("休止する"), "② 見なおし", rv);
  await p.locator("#rt5ReviewCard li", { hasText: "ストレッチ" }).locator("button", { hasText: "そのまま" }).click(); await p.waitForTimeout(300);
  const rvNames = () => p.evaluate(() => [...document.querySelectorAll("#rt5ReviewCard .rt5-review-name")].map((x) => x.textContent).join(","));
  ok((await ls(p, "settings")).find((x) => x.id === "rtReview")?.later?.r1 === "2026-12-15" && (await rvNames()) === "英単語,薬を飲む", "② そのまま: put by for 30 days (the next one in its place)", await rvNames());
  const kept2 = await keep(p);
  await p.locator("#rt5ReviewCard li", { hasText: "英単語" }).locator("button", { hasText: "休止する" }).click(); await p.waitForTimeout(300);
  ok((await item(p, "r2")).pauses?.length === 1 && !(await rvNames()).includes("英単語"), "② 休止する", await rvNames());
  // (the message's 元に戻す: taken out at the user's call, 2026-12-02; 英単語 put back as it was kept, for ⑥ ④ below)
  ok(await noUndo(p), "② said, with no 元に戻す");
  await putBack(p, kept2);
  ok(!(await item(p, "r2")).pauses?.length && (await names(p)).includes("英単語"), "② (put back as it was kept: the page takes it up)", await names(p));
  // ⑤ 参考リンク and ⑩ ミニマム on 読書's row
  ok((await row(p, "r4").locator("a.rt5-link").getAttribute("href")) === "https://example.com/reading", "⑤ 参考 on the row");
  await row(p, "r4").locator(".rt5-mini-btn").click(); await p.waitForTimeout(300);
  let dd = await day(p);
  ok(dd.done.includes("r4") && dd.mini?.join() === "r4" && (await rowText(p, "r4")).includes("ミニでやった") && !(await rowText(p, "r4")).includes("日連続") && (await toast(p)).includes("「読書」をミニでやりました（1ページだけ）"), "⑩ ミニでやった: done, the run goes on", { dd, t: await rowText(p, "r4") });
  ok(flat(await p.locator("#rtStats li.rt-stat", { hasText: "読書" }).innerText()).includes("最近30日のミニ1日"), "⑩ counted in the record");
  await row(p, "r4").locator(".check").click(); await p.waitForTimeout(300);
  ok(!(await day(p)).mini && !(await day(p)).done.includes("r4"), "⑩ taken off: ミニ goes with the check", await day(p));
  // ⑧ 水's 30 days
  const ch = await p.evaluate(() => { const li = [...document.querySelectorAll("#rtStats li.rt-stat")].find((x) => x.innerText.includes("水を飲む")); return { bars: li?.querySelectorAll(".rt5-count-bar").length, full: li?.querySelectorAll(".rt5-count-bar.full").length, label: li?.querySelector(".rt5-count-bars")?.getAttribute("aria-label") }; });
  ok(ch.bars === 30 && ch.full === 15 && ch.label === "最近30日の平均 5.6回（8回まで）", "⑧ a bar a day, the average (in 回: 単位 taken out, 2026-12-13)", ch);
  // ③ おまもり left this month in the record: none (taken out)
  ok(!flat(await p.locator("#rtStats li.rt-stat", { hasText: "散歩" }).innerText()).includes("おまもり"), "③ (taken out) none said in the record for 散歩");
  // ⑥ 声でチェック: the names heard
  ok(JSON.stringify(await p.evaluate(() => window.__rt5.hear("ストレッチとくすりを飲む"))) === "[]" && JSON.stringify(await p.evaluate(() => window.__rt5.hear("薬を飲むと水を飲む"))) === JSON.stringify(["薬を飲む", "水を飲む"]), "⑥ matched by name (ストレッチ already done)");
  await p.evaluate(() => window.__rt5.heard("英単語と薬を飲む")); await p.waitForTimeout(300);
  dd = await day(p);
  ok(dd.done.includes("r2") && dd.done.includes("r3") && (await toast(p)).includes("「英単語」「薬を飲む」にチェックしました"), "⑥ checked from the words", await toast(p));
  ok(await noUndo(p), "⑥ said, with no 元に戻す"); // (the message's 元に戻す: taken out at the user's call, 2026-12-02)
  await p.evaluate(() => window.__rt5.heard("カレーを食べる")); await p.waitForTimeout(200);
  ok((await toast(p)).includes("に合う、まだの項目がありませんでした"), "⑥ nothing matched, said");
  // ⑦ the items read out in 1つずつ進める: taken out at the user's call (2026-11-24, tools/REMOVED.md); and ⑩ ⑤ there
  await p.locator("#rtFoot button", { hasText: "1つずつ進める" }).click(); await p.waitForTimeout(300);
  ok(await shown(p, "#rt2Step") && !(await p.$("#rt5StepSpeak")) && !(await p.evaluate(() => document.getElementById("rt2Step").innerText.includes("読み上げ"))) && await shown(p, "#rt2StepName"), "⑦ no 読み上げ in 1つずつ進める (taken out)");
  while ((await txt(p, "#rt2StepName")) !== "読書" && await shown(p, "#rt2Step")) { await p.click("#rt2StepLater"); await p.waitForTimeout(150); }
  ok(await shown(p, "#rt5StepMini") && (await txt(p, "#rt5StepMini")) === "ミニでやった（1ページだけ）" && await shown(p, "#rt5StepLink a"), "⑩⑤ 読書 in 1つずつ進める");
  await p.click("#rt5StepMini"); await p.waitForTimeout(300);
  ok((await day(p)).mini?.includes("r4"), "⑩ ミニでやった in 1つずつ進める");
  await p.click("#rt2Step .ask-keep"); await p.waitForTimeout(300);
  // ④ おわりの日 in ⋯, said on its row
  await row(p, "r2").locator(".rt-opts").click(); await p.waitForTimeout(400);
  await p.fill("#rtiUrl", "example"); await p.click("#recSave"); await p.waitForTimeout(300);
  ok(await shown(p, "#rtiUrl") && (await p.evaluate(() => document.activeElement?.id)) === "rtiUrl", "⑤ a link not http(s) not saved");
  await p.fill("#rtiUrl", ""); await p.fill("#rtiUntil", "2026-11-25"); await p.fill("#rtiMini", "5語だけ"); await p.click("#recSave"); await p.waitForTimeout(500);
  const r2 = await item(p, "r2");
  ok(r2.until === "2026-11-25" && r2.mini === "5語だけ" && !r2.url && (await rowText(p, "r2")).includes("11/25まで"), "④⑩ saved from ⋯", { r2, t: await rowText(p, "r2") });
  // ③ おまもり in the gear: none (taken out)
  await p.click("#rtSettings"); await p.waitForTimeout(400);
  // (① ごほうび in the gear: taken out at the user's call, 2026-12-12, tools/REMOVED.md)
  ok(!(await p.$("#rt5CharmN")) && !(await p.evaluate(() => document.getElementById("rtGroup").textContent.includes("おまもり"))) && !(await p.$("#rt5RewardForm")) && !(await p.evaluate(() => /ごほうび|ぜんぶできた日が決めた/.test(document.getElementById("rtGroup").innerText))), "① ③ in the gear: neither there (ごほうび taken out 2026-12-12, おまもり 2026-11-25)");
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  ok(!p.errs.length, "no errors (1)", p.errs);
  // ③ a day made パス by おまもり before it was taken out: パス as before, its row saying おまもり (what it set, kept)
  {
    const d = D.all(); d.routineDays = d.routineDays.map((x) => (x.id === "2026-11-14" ? { ...x, skip: ["r5"], charm: ["r5"] } : x));
    const q = await open(b, d);
    await goDay(q, "2026-11-14");
    ok((await rowText(q, "r5")).includes("おまもり"), "③ a day made パス by おまもり before: おまもり on its row, as before", await rowText(q, "r5"));
    ok(!q.errs.length, "no errors (おまもり's day)", q.errs);
    await q.close();
  }
  await p.close();

  // ① ごほうび: taken out at the user's call (2026-12-12, tools/REMOVED.md). One set before (ケーキ at 3 days, 2 done): no card
  // over the list, nothing said when the days all done reach it, nothing in the gear; what was set stays saved as it was
  p = await open(b, D.reward());
  ok(!(await p.$("#rt5RewardCard")) && !(await p.evaluate(() => /ごほうび|ケーキ/.test(document.getElementById("sec-routine").innerText))), "① (taken out) no card over the list", await txt(p, "#sec-routine"));
  await row(p, "a1").locator(".check").click(); await p.waitForTimeout(200);
  await row(p, "a2").locator(".check").click(); await p.waitForTimeout(300);
  ok(!(await toast(p)).includes("ごほうび") && (await day(p))?.done?.length === 2 && !(await p.$("#rt5RewardCard")), "① (taken out) the days all done reaching it: nothing said of it, the day checked as before", await toast(p));
  const w = (await ls(p, "settings")).find((x) => x.id === "rtReward");
  ok(w && w.name === "ケーキ" && w.n === 3 && w.from === "2026-11-13" && Array.isArray(w.got) && !w.got.length, "① (taken out) what was set: kept as it was", w);
  await p.click("#rtSettings"); await p.waitForTimeout(400);
  ok(!(await p.$("#rt5RewardForm")) && !(await p.$("#rt5RewardName")) && !(await p.evaluate(() => /ごほうび|ぜんぶできた日が決めた/.test(document.getElementById("rtGroup").innerText))), "① (taken out) nothing in the gear: ごほうび・ぜんぶできた日・始める and the words under them");
  ok(!p.errs.length, "no errors (2)", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
})();
