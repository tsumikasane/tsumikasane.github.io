// つみかさね (the user's call, 2026-12-02): 積んだときの音 taken out. With the old switch on (this device's "tsumiSound" "1"),
// the blocks come since the last look drop in with no knock. In the gear: no 積んだときの音; its switch stays as 再生の音楽
// (it turned 再生に音楽, その3 8, on too), on as the setting was; turned off and on, kept, with no sound at the press. Kept:
// 再生に音楽: a replay rings its notes while 再生の音楽 is on, none while it is off. No errors
// 2026-12-16: この期間を再生 (この1週間・今月) taken out at the user's call (tools/tests/suites/tsuminoplaybook): the replay
// played here is the year's (この1年を階段で再生, on the year's page from the gear), its four blocks as the week's were
// 2026-12-13: つみねこのほめことば taken out at the user's call (tools/tests/suites/tsuminopraise): not in 見え方と音 now
// 2026-12-20: この1年を階段で再生 (the one replay left) taken out at the user's call (tools/tests/suites/tsuminoyearcards): 4 and 5, the
// replay rung and silent, now the year page with nothing to play and no sound; 再生の音楽 kept as it was set
// 2026-12-29: its switch, 再生の音楽, taken out at the user's call (「4、5、6をお願い」): 見え方と音 has 模様・景色・空 alone; what this
// device had set ("1") left as it was, and no sound at any press or block
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-02";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const wait = (p, ms) => p.waitForTimeout(ms);
const tones = (p) => p.evaluate(() => window.__tones.slice());
const lsGet = (p, k) => p.evaluate(({ P, k }) => localStorage.getItem(P + k), { P, k });
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await wait(p, 700); };
const flip = async (p, id) => { await p.locator("#" + id).click({ force: true }); await wait(p, 300); };
const look = (p) => p.evaluate(() => {
  const form = document.getElementById("tsumiLookForm"), box = form?.closest("dialog") || document.body;
  return { head: document.getElementById("tsumiLookHead")?.textContent || "", labels: [...(form?.querySelectorAll("label.flabel") || [])].map((x) => x.textContent),
    sound: !!document.getElementById("tsumiSound"), text: box.innerText };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  // every tone started, by its kind: "triangle" (the knock that was 積んだときの音), "sine" (再生に音楽's notes)
  await p.context().addInitScript(() => {
    window.__tones = [];
    const O = window.OscillatorNode;
    if (O) { const st = O.prototype.start; O.prototype.start = function (...a) { window.__tones.push(this.type); return st.apply(this, a); }; }
  });
  // a meal on three days of the week, and today's 日記 at 11:00
  const meals = ["2026-11-28", "2026-11-30", "2026-12-01"].map((d, i) => ({ id: "m" + i, date: d, slot: "昼食", text: "ごはん" + i, createdAt: T(d, 12) }));
  const journal = [{ id: DAY, date: DAY, text: "きょうの日記", createdAt: T(DAY, 11) }];
  await seed(p, { meals, journal }, "home");
  // the old switch on (this device's), and the stairs last looked at on 11/27: the four blocks since drop in on opening
  // (more than one: the knock that was rang as each but the last landed)
  await p.evaluate(({ P, seen }) => { localStorage.setItem(P + "tsumiSound", "1"); localStorage.setItem(P + "tsumiSeen", String(seen)); }, { P, seen: T("2026-11-27", 9) });
  await p.goto(URL0 + "#tsumi"); await p.reload(); await wait(p, 2500);
  const t1 = await tones(p);
  ok(Number(await lsGet(p, "tsumiSeen")) === T(DAY, 11), "1. the four blocks dropped in on the stairs (the last look moved on to today's 日記)", await lsGet(p, "tsumiSeen"));
  ok(!t1.length, "1. no knock as they landed (積んだときの音 taken out), the old switch on", t1);
  // 2. the gear: no 積んだときの音, nor its switch as 再生の音楽
  await p.click("#tsumiSettings"); await wait(p, 800);
  let s = await look(p);
  ok(s.head === "見え方と音" && JSON.stringify(s.labels) === '["模様","高さで変わる景色","時間と季節の空"]' && !s.sound, "2. 見え方と音: 模様・景色・空, no 再生の音楽", { head: s.head, labels: s.labels, sound: s.sound });
  ok(!s.text.includes("積んだときの音") && !s.text.includes("再生の音楽"), "2. no 積んだときの音 nor 再生の音楽 in the gear");
  await p.locator("#tsumiLookForm").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.screenshot({ path: out + "/tsuminosound.png" });
  // 3. another switch there pressed: put in, no sound at the press; what this device had set for the sound left as it was
  const n3 = (await tones(p)).length;
  await flip(p, "tsumiPattern");
  const pat = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "tsumiLook")?.pattern, P), t3 = (await tones(p)).slice(n3);
  ok(pat === true && !t3.length && (await lsGet(p, "tsumiSound")) === "1", "3. 模様 on: kept, no sound at the press; the old setting left", { pat, t3 });
  // 4. (この1年を階段で再生, the one replay left: taken out at the user's call, 2026-12-20, tools/tests/suites/tsuminoyearcards):
  // the year's page with nothing to play, and no sound
  const n4 = (await tones(p)).length;
  await p.locator("#tsumiYears button").first().click(); await wait(p, 900);
  const yp = await p.evaluate(() => { const s = document.getElementById("sec-tsumiyear"); return { shown: !s.hidden, play: !!s.querySelector(".ty-play"), text: s.innerText.includes("階段で再生") }; });
  ok(yp.shown && !yp.play && !yp.text && !(await tones(p)).slice(n4).length, "4. the year's page: no この1年を階段で再生, no sound", yp);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
