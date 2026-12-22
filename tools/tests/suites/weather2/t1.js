// 天気 その2 ①〜⑩, through the hook build at 8800 and as a user would
process.env.URL0 = process.env.URL0 || "http://localhost:8800/";
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("./data");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const flat = (s) => (s ?? "").replace(/[\s  ]+/g, "");
const txt = (p, sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].map((x) => x.textContent).join("｜"), sel).then(flat);
const W = (p, f, ...a) => p.evaluate(({ f, a }) => window.__wx2[f](...a), { f, a });
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date("2026-11-13T10:00:00+09:00"), { deviceScaleFactor: 1 });
  const calls = [];
  const json = (body) => ({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
  await p.route("https://api.open-meteo.com/**", (r) => { calls.push(r.request().url()); return r.fulfill(json(D.forecast())); });
  await p.route("https://air-quality-api.open-meteo.com/**", (r) => { calls.push(r.request().url()); return r.fulfill(json(D.air())); });
  await seed(p, D.all(), "tsumi"); await p.waitForTimeout(1200); // (天気's tile on つみかさね's page since the user's call, 2026-12-09)
  ok(calls.some((u) => u.includes("pressure_msl") && u.includes("wind_gusts_10m_max") && u.includes("precipitation_sum") && u.includes("cloud_cover")), "the forecast asks for その2's more", calls[0]);
  await p.click('.tile[data-tile="weather"] .tile-head, .tile[data-tile="weather"]'); await p.waitForTimeout(1200);
  ok((await p.textContent("#sheetTitle")) === "天気", "天気's page open");
  // (⑦ the air: asked for for 空気のお知らせ alone, the last to read it, taken out with ほかのお知らせ, 2026-12-22)
  ok(!calls.some((u) => u.includes("air-quality-api")), "⑦ the air no longer asked for", calls);
  // ① the graph of the 48 hours (its heading, the temperature's line, rain's bars, what they are): taken out at the user's
  // call (2026-12-22, tools/REMOVED.md); 気温・風・湿度・雨量・紫外線 and the hours under it as they were
  ok(!(await p.$(".wx2-graph, .wx2-legend")) && !(await p.$$eval("#calPanelBody h3.group-head", (l) => l.some((x) => x.textContent.startsWith("1時間ごと"))))
    && (await txt(p, "#wx3Seg button")) === "気温｜風｜湿度｜雨量｜紫外線" && (await p.$$eval(".wx-hours [role=listitem]", (l) => l.length)) === 48, "① the graph and its heading gone; the 48 hours and what they show kept", [await txt(p, "#wx3Seg button"), await p.$$eval(".wx-hours [role=listitem]", (l) => l.length)]);
  // ④ the wind
  const dl = await txt(p, ".wx-dl");
  ok(dl.includes("風向き（いま）北西の風") && dl.includes("突風16m/s強い"), "④ wind direction now and gusts", dl);
  ok((await W(p, "dir", 0)) === "北" && (await W(p, "dir", 90)) === "東" && (await W(p, "dir", 200)) === "南南西" && (await W(p, "dir", 359)) === "北", "④ the 16 directions");
  // ③ the amount
  ok((await txt(p, ".wx2-amount")) === "これからの雨の量は8mmいちばん強いのは17時ごろ、1時間に4.5mm（本降りの雨）", "③ how much and how hard", await txt(p, ".wx2-amount"));
  ok((await W(p, "strength", 0.2)) === "ぱらつく程度" && (await W(p, "strength", 25)) === "強い雨" && (await W(p, "strength", 60)) === "非常に激しい雨", "③ JMA's words");
  // ⑥ the plans
  const plans = await p.$$eval(".wx2-plans li", (l) => l.map((x) => [x.className, x.textContent.replace(/\s+/g, "")]));
  ok(plans.length === 2 && plans[0][1].startsWith("11:00買い物") && !plans[0][0] && plans[1][1].includes("映画") && plans[1][1].endsWith("70%傘を") && plans[1][0] === "wet", "⑥ the plans with their hours' weather", plans);
  // ⑤ the moon: its line in 夜の空, the night's moon and clouds, taken out with that section at the user's call (2026-12-10,
  // tools/REMOVED.md); the moon's age itself (kept till then for 夕焼け・星空's notification) taken out with that notification
  // at the user's call (「113,114,115をお願い」, 2026-12-19)
  ok(!(await p.$(".wx2-night")) && !(await p.$$eval("#calPanelBody h3.group-head", (l) => l.some((x) => x.textContent === "夜の空"))), "⑤ tonight's line and 夜の空 gone (taken out 2026-12-10)");
  // ⑩ the week's bars
  const bars = await p.$$eval(".wx-days .wx2-range > span", (l) => l.map((x) => x.getAttribute("style")));
  ok(bars.length === 7 && bars[0].replace(/\s/g, "").startsWith("left:21.4%;width:57.1%"), "⑩ a bar for each day, on the week's range", bars);
  ok(flat(await p.evaluate(() => document.querySelector(".wx-days li").innerText)) === "きょう雨16°/8°70%", "⑩ the rows' words as before", await p.evaluate(() => document.querySelector(".wx-days li").innerText));
  await p.screenshot({ path: out + "/wx2-top.png", fullPage: false });
  // ⑨ as words: taken out at the user's call (2026-11-25, tools/REMOVED.md); 画像で送る (その8 ②) stays at the line's end
  ok(!(await p.$(".wx2-share")) && !(await p.$$eval(".wx-place-line button", (l) => l.some((x) => x.textContent.includes("文字で送る")))) && !!(await p.$(".wx-place-line #wx8Pic"))
    && (await p.evaluate(() => { const b = document.getElementById("wx8Pic").getBoundingClientRect(), n = document.querySelector(".wx-place-line .wx-pl").getBoundingClientRect(); return b.left - n.right > 60; })), "⑨ 文字で送る gone, 画像で送る kept (at the right)");
  // another day pressed: its own
  await p.locator(".wx-days li button").nth(1).click(); await p.waitForTimeout(500);
  ok((await txt(p, ".wx-dl")).includes("風向き北の風") && !(await p.$(".wx2-plans")) && !(await p.$(".wx2-night")), "another day: its wind, no plans, no 夜の空 (taken out 2026-12-10)", await txt(p, ".wx-dl"));
  for (const y of [0, 900, 1800]) { await p.evaluate((y) => document.getElementById("daySheet").scrollTo(0, y), y); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/wx2-${y}.png` }); }
  // no width over the phone's
  ok(await p.evaluate(() => document.getElementById("daySheet").scrollWidth <= document.getElementById("daySheet").clientWidth + 1), "no sideways scroll");
  // dark
  await p.emulateMedia({ colorScheme: "dark" }); await p.evaluate(() => document.getElementById("daySheet").scrollTo(0, 0)); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/wx2-dark.png" });
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
