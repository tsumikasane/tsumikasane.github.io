// つみかさね's year page (the user's call, 2026-12-20): 「月のひとこと 12月にひとこと」, 「曜日ごと ○曜日がいちばん多い年です（1日 平均
// ○ こ）」 over its seven bars, and the 「この1年を階段で再生」 button, taken out. The year's count, 日ごと, 1年の草, 月ごと, 月の地層 and
// 積んだ時間帯 stay as they were; the lines written for a month (settings tsumiMonthNotes) are kept, read by nothing; a
// month's bar still goes to the stairs; the years' buttons still there. A year with little in it the same. Light, 320 dark;
// nothing out sideways. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-20", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00+09:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }); };
// n ToDos done, five a day on the days before (08:00 to 12:00), the last of them today
const done = (n) => [...Array(n)].map((_, i) => { const last = i === n - 1, d = last ? today : add(today, -1 - Math.floor(i / 5)), t = T(d, `${String(8 + (i % 5)).padStart(2, "0")}:00`); return { id: "t" + i, text: "例のToDo" + i, done: true, doneAt: t, createdAt: t }; });
const NOTES = { id: "tsumiMonthNotes", words: { "2026-11": "例のメモ", "2026-12": "例のメモ" } };
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
const page = (p) => p.evaluate(() => { const s = document.getElementById("sec-tsumiyear"), q = (x) => !!s.querySelector(x);
  return { shown: !s.hidden, title: document.getElementById("tyTitle").textContent, text: s.innerText.replace(/\s+/g, " "), heads: [...s.querySelectorAll(".ty-head")].map((h) => h.textContent),
    big: (s.querySelector(".ty-big")?.textContent || "").replace(/\s+/g, ""), play: q(".ty-play"), notes: q(".ty-notes") || q(".ts-month-note"), week: q(".ty-week"),
    btns: [...s.querySelectorAll("button")].map((x) => (x.textContent || x.getAttribute("aria-label") || "").trim()), months: s.querySelectorAll(".ty-months .ty-m").length,
    prev: !!document.getElementById("tyPrev"), next: !!document.getElementById("tyNext") }; });
const GONE = /ひとこと|曜日ごと|曜日がいちばん多い|1日 平均|階段で再生|再生/;
async function run(b, name, opts, n, shot) {
  const p = await device(b, opts);
  await seed(p, { todos: done(n), settings: [NOTES] }, "tsumi"); await wait(p, 1500);
  await p.click("#tsumiSettings"); await wait(p, 900);
  await p.locator("#tsumiYears button").first().click(); await wait(p, 1200);
  const y = await page(p);
  ok(y.shown && y.title === "2026年のつみかさね" && y.big === `${n}こ`, `${name}: the year's page, its count as it was`, { shown: y.shown, title: y.title, big: y.big });
  ok(!y.heads.includes("月のひとこと") && !y.notes && !/ひとこと/.test(y.text) && !y.btns.some((t) => /ひとこと/.test(t)), `${name}: no 月のひとこと, no 「○月にひとこと」`, { heads: y.heads, btns: y.btns.filter((t) => /ひとこと/.test(t)) });
  ok(!y.heads.includes("曜日ごと") && !y.week && !/曜日がいちばん多い|1日 平均/.test(y.text), `${name}: no 曜日ごと, no 「○曜日がいちばん多い年です（1日 平均 ○ こ）」, no bars for the weekdays`, y.heads);
  ok(!y.play && !/階段で再生|再生/.test(y.text) && !y.btns.some((t) => /再生/.test(t)), `${name}: no 「この1年を階段で再生」`, y.btns.filter((t) => /再生/.test(t)));
  ok(!GONE.test(y.text), `${name}: none of their words left on the page`, y.text.match(GONE));
  const kept = ["日ごと", "1年の草", "月ごと", "月の地層"].concat(n >= 15 ? ["積んだ時間帯"] : []);
  ok(kept.every((h) => y.heads.includes(h)) && y.months === 12 && y.prev && y.next, `${name}: ${kept.join(", ")} kept, twelve months' bars, the years' buttons`, { heads: y.heads, months: y.months });
  if (n < 15) ok(!y.heads.includes("積んだ時間帯"), `${name}: 積んだ時間帯 not out with few blocks, as before`, y.heads);
  // the lines written for a month: kept, as they were
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem("tsumikasane:settings") || "[]").find((x) => x.id === "tsumiMonthNotes") || null);
  ok(st && st.words && st.words["2026-11"] === "例のメモ" && st.words["2026-12"] === "例のメモ", `${name}: the lines written for a month (tsumiMonthNotes) kept`, st);
  if (shot && process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/tsuminoyearcards-${shot}.png`, fullPage: true });
  const w1 = await wide(p);
  // a month's bar: to the stairs
  await p.locator("#sec-tsumiyear .ty-months .ty-m").nth(11).click(); await wait(p, 1200);
  const tab = await p.evaluate(() => ({ tab: document.documentElement.dataset.tab, year: document.getElementById("sec-tsumiyear").hidden }));
  ok(tab.tab === "tsumi" && tab.year, `${name}: 12月's bar pressed: the stairs`, tab);
  const todos = await p.evaluate(() => JSON.parse(localStorage.getItem("tsumikasane:todos") || "[]").length);
  ok(todos === n, `${name}: the records as they were`, todos);
  ok(!w1 && !(await wide(p)), `${name}: nothing out sideways`);
  ok(!p.errs.length && !p.real.length, `${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await run(b, "light", {}, 30, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" }, 30, "320dark");
  await run(b, "little in it", {}, 3, "few");
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
