// つみかさね (the user's call, 2026-12-02): 積んだときの音 taken out. With the old switch on (this device's "tsumiSound" "1"),
// the blocks come since the last look drop in with no knock. In the gear: no 積んだときの音; its switch stays as 再生の音楽
// (it turned 再生に音楽, その3 8, on too), on as the setting was; turned off and on, kept, with no sound at the press. Kept:
// 再生に音楽: a replay rings its notes while 再生の音楽 is on, none while it is off. No errors
// 2026-12-16: この期間を再生 (この1週間・今月) taken out at the user's call (tools/tests/suites/tsuminoplaybook): the replay
// played here is the year's (この1年を階段で再生, on the year's page from the gear), its four blocks as the week's were
// 2026-12-13: つみねこのほめことば taken out at the user's call (tools/tests/suites/tsuminopraise): not in 見え方と音 now
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-02";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const wait = (p, ms) => p.waitForTimeout(ms);
// the year's replay, from the gear (open): the year's page, この1年を階段で再生 (この1週間 taken out, 2026-12-16)
const playYear = async (p) => { await p.locator("#tsumiYears button").first().click(); await wait(p, 900); await p.locator("#sec-tsumiyear .ty-play").click(); await wait(p, 4000); };
const tones = (p) => p.evaluate(() => window.__tones.slice());
const lsGet = (p, k) => p.evaluate(({ P, k }) => localStorage.getItem(P + k), { P, k });
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await wait(p, 700); };
const flip = async (p, id) => { await p.locator("#" + id).click({ force: true }); await wait(p, 300); };
const look = (p) => p.evaluate(() => {
  const form = document.getElementById("tsumiLookForm"), box = form?.closest("dialog") || document.body;
  return { head: document.getElementById("tsumiLookHead")?.textContent || "", labels: [...(form?.querySelectorAll("label.flabel") || [])].map((x) => x.textContent),
    sound: !!document.getElementById("tsumiSound")?.checked, label: document.querySelector("label[for=tsumiSound]")?.textContent || "", text: box.innerText };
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
  // 2. the gear: no 積んだときの音; its switch as 再生の音楽, on as the setting was
  await p.click("#tsumiSettings"); await wait(p, 800);
  let s = await look(p);
  ok(s.head === "見え方と音" && JSON.stringify(s.labels) === '["模様","再生の音楽","高さで変わる景色","時間と季節の空"]' && s.label === "再生の音楽" && s.sound, "2. 見え方と音: 再生の音楽 in 積んだときの音's place, on as the setting was", { head: s.head, labels: s.labels, sound: s.sound });
  ok(!s.text.includes("積んだときの音"), "2. no 積んだときの音 in the gear");
  await p.locator("#tsumiLookForm").scrollIntoViewIfNeeded(); await wait(p, 300);
  await p.screenshot({ path: out + "/tsuminosound.png" });
  // 3. off and on again: kept, with no sound at the press
  const n3 = (await tones(p)).length;
  await flip(p, "tsumiSound");
  const off = await lsGet(p, "tsumiSound");
  await flip(p, "tsumiSound");
  const on = await lsGet(p, "tsumiSound"), t3 = (await tones(p)).slice(n3);
  ok(off === "0" && on === "1" && (await look(p)).sound, "3. 再生の音楽 off, then on: kept", { off, on });
  ok(!t3.length, "3. no sound at the press (the knock it gave, gone)", t3);
  // 4. 再生に音楽, kept: the year replayed (4 blocks) rings their notes, no knock among them
  await playYear(p);
  const t4 = (await tones(p)).slice(n3);
  ok(t4.filter((x) => x === "sine").length >= 3 && !t4.includes("triangle"), "4. 再生の音楽 on: the year's replay rings its notes", t4);
  // 5. 再生の音楽 off: the replay, silent
  await p.click("#tsumiSettings"); await wait(p, 800);
  await flip(p, "tsumiSound");
  ok((await lsGet(p, "tsumiSound")) === "0", "5. 再生の音楽 off");
  const n5 = (await tones(p)).length;
  await playYear(p);
  const t5 = (await tones(p)).slice(n5);
  ok(!t5.length && (await p.evaluate(() => document.documentElement.dataset.tab)) === "tsumi", "5. off: the year's replay, no sound", t5);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
