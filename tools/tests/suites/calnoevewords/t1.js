// カレンダー (the user's call, 2026-12-09: 「カレンダーの設定の「前の晩に、あしたの予定とバイトを1つの通知でお知らせします。予定
// がない日は届きません。」の文言を削除して」): under 前の晩のお知らせ in the gear, off, those words taken out (the words alone):
// not there, the foot hidden, 来週の予定のお知らせ right after the card, as far from it as 朝の予定のお知らせ is from 表示's
// card (and 前の晩のお知らせ from 朝の予定のお知らせ's). Kept: お知らせ and 時刻 (turned on and off again, kept, and after a
// reload); on with the notifications not set up here, what to do; on with this device getting them, the foot hidden (as since
// 2026-11-30), and off again no words either; 来週の予定のお知らせ (お知らせ・曜日・時刻) after it. Dark at 320 wide: the same,
// nothing going out sideways. No page errors; the real notification server never asked. (時刻 is the app's own, read off the
// gear, neither written here nor printed)
const { chromium } = require("playwright");
const { P, URL0, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const today = "2026-12-09";
const HM = /^\d\d:\d\d$/;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const saved = async (p) => { const s = (await ls(p, "settings")).find((x) => x.id === "calEve"); return s ? { on: s.on } : null; };
// a phone whose notifications go to the test's own server (sub: this device getting them), the real one never asked
async function device(b, data = {}, o = {}, sub = false) {
  const p = await phone(b, at("13:10", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript((sub) => {
    window.__pushServer = "https://push.example.test";
    if (sub) try { Object.defineProperty(Notification, "permission", { get: () => "granted" }); } catch {}
  }, sub);
  await p.context().route("https://push.example.test/**", (r) => r.fulfill(sub ? { status: 200, contentType: "application/json", body: '{"ok":true,"sub":true,"alarms":0}' } : { status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "calendar"); await wait(p, 900);
  return p;
}
const gear = async (p) => { await p.click("#calSettings"); await wait(p, 900); await p.locator("#calEveForm").scrollIntoViewIfNeeded(); await wait(p, 300); };
// the gear's 前の晩のお知らせ: its words, how many times 「予定がない日は届きません」 is on the page, its foot, お知らせ and 時刻,
// what comes after its card and how far (and after 表示's and 朝の予定のお知らせ's cards), 来週の予定のお知らせ's fields,
// anything of the two going out sideways
const look = (p) => p.evaluate(() => {
  const $ = (id) => document.getElementById(id), shown = (x) => !!x && x.getClientRects().length > 0;
  const after = (x) => { let n = x.nextElementSibling; while (n && !shown(n)) n = n.nextElementSibling; return n ? { tag: n.tagName, to: n.textContent.trim().slice(0, 12), px: Math.round(n.getBoundingClientRect().top - x.getBoundingClientRect().bottom) } : null; };
  const f = $("calEveFoot"), t = $("calEveAt"), w = $("cal5WeekForm"), body = document.body.innerText, s = $("daySheet"), sr = s.getBoundingClientRect();
  const heads = [...document.querySelectorAll("#labelsGroup h3.group-head")].filter((h) => ["前の晩のお知らせ", "来週の予定のお知らせ"].includes(h.textContent));
  const part = [...heads, $("calEveForm"), ...$("calEveForm").querySelectorAll("*"), f, w, ...(w ? w.querySelectorAll("*") : [])].filter(shown);
  return { open: s.open && shown($("calEveForm")), words: body.includes("前の晩に、あしたの予定とバイトを"), times: body.split("予定がない日は届きません").length - 1,
    foot: { hidden: f.hidden, text: f.textContent }, on: $("calEveOn").checked, at: t.value, off: t.disabled,
    next: after($("calEveForm")), ref: after($("calShowForm")), mor: after($("calMorningForm")),
    week: ["cal5WeekOn", "cal5WeekWd", "cal5WeekAt"].filter((id) => shown($(id))).length,
    wide: document.documentElement.scrollWidth > innerWidth || part.some((x) => { const r = x.getBoundingClientRect(); return r.right > sr.right + 0.5 || r.left < sr.left - 0.5; }) };
});
const say = ({ at, ...x }) => ({ ...x, hm: HM.test(at) }); // (時刻 itself not printed)
const none = (g) => !g.words && g.foot.hidden && g.foot.text === "" && g.times === 0;
const close = (g) => !!g.next && g.next.tag === "H3" && g.next.to === "来週の予定のお知らせ" && !!g.ref && g.ref.tag === "H3" && g.ref.to === "朝の予定のお知らせ"
  && !!g.mor && g.mor.tag === "H3" && g.mor.to === "前の晩のお知らせ" && Math.abs(g.next.px - g.ref.px) <= 1 && Math.abs(g.mor.px - g.ref.px) <= 1;

(async () => {
  const b = await chromium.launch();
  const errs = [], real = [];
  // ---- the notifications not set up here; the app's own: off
  let p = await device(b);
  await gear(p);
  let g = await look(p);
  const at0 = g.at;
  ok(g.open && none(g), "1. off: no 「前の晩に、あしたの予定とバイトを1つの通知でお知らせします。予定がない日は届きません。」, the foot hidden", say(g));
  ok(!g.on && HM.test(at0), "2. お知らせ (off) and 時刻 (the app's own) kept", say(g));
  ok(close(g), "3. 来週の予定のお知らせ right after the card, as far from it as 朝の予定のお知らせ from 表示's card", { next: g.next, ref: g.ref, mor: g.mor });
  ok(g.week === 3, "4. 来週の予定のお知らせ's お知らせ・曜日・時刻 still there", g.week);
  // turned on: kept, 時刻 open to set; with the notifications not set up here no words either (what to do taken out,
  // 2026-12-19, 「116,117をお願い」), the foot hidden
  await p.click("#calEveOn"); await wait(p, 700);
  g = await look(p);
  let s = await saved(p);
  ok(s?.on === true && g.on && !g.off && !g.words && g.foot.hidden && g.foot.text === "", "5. on: kept, 時刻 open to set; not set up here, no words either (what to do taken out, 2026-12-19), the foot hidden", { s, g: say(g) });
  // off again
  await p.click("#calEveOn"); await wait(p, 700);
  g = await look(p); s = await saved(p);
  ok(s?.on === false && !g.on && none(g) && close(g), "6. off again: kept off; no words, the foot hidden", { s, g: say(g) });
  // after a reload: the same, 時刻 as it was
  await p.goto(URL0 + "#calendar"); await p.reload(); await wait(p, 1000);
  await gear(p);
  g = await look(p);
  ok(!g.on && g.at === at0 && none(g) && close(g), "7. after a reload: off, 時刻 as it was, no words, the foot hidden", say(g));
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // ---- this device getting them (the test's own server): on, the foot hidden (as since 2026-11-30); off, no words either
  p = await device(b, { settings: [{ id: "calEve", on: true, updatedAt: 1 }] }, {}, true);
  // (this device's notifications on: put in once the page has looked for them, as calevenote does; then the part drawn
  // again, its 時刻 put in as it was)
  await p.evaluate((P) => localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })), P);
  await gear(p);
  await p.evaluate(() => document.getElementById("calEveAt").dispatchEvent(new Event("change", { bubbles: true }))); await wait(p, 500);
  g = await look(p);
  ok(g.on && none(g) && close(g), "8. on, this device getting them: no words, the foot hidden (as before)", say(g));
  await p.click("#calEveOn"); await wait(p, 700);
  g = await look(p); s = await saved(p);
  ok(s?.on === false && !g.on && none(g) && close(g), "9. off: kept off; no 「前の晩に、あしたの予定とバイトを…」 either, the foot hidden", { s, g: say(g) });
  await p.click("#calEveOn"); await wait(p, 700);
  g = await look(p); s = await saved(p);
  ok(s?.on === true && g.on && none(g), "10. on again: kept on, the foot hidden", { s, g: say(g) });
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // ---- dark, 320 wide: the same, nothing going out sideways
  p = await device(b, {}, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await gear(p);
  g = await look(p);
  ok(g.open && none(g) && close(g) && !g.on && HM.test(g.at) && g.week === 3 && !g.wide, "11. dark, 320 wide: no words, the foot hidden, お知らせ and 時刻 there, nothing going out sideways", say(g));
  await p.click("#calEveOn"); await wait(p, 700);
  g = await look(p);
  ok(g.on && !g.words && g.foot.hidden && g.foot.text === "" && !g.wide, "12. dark, 320 wide, on: no words either (what to do taken out, 2026-12-19), the foot hidden, nothing going out sideways", say(g));
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + (e && e.stack || e)); process.exit(1); });
