// 運動 (the user's call, 2026-12-04: 「運動ページのランニングについて、「距離」と「時間」の数値入力をドラムロール式に修正して」):
// ランニング's 距離 and 時間 on wheels. In place of their fields, each a grey capsule saying what it holds (なし to start),
// as a plan's time is; pressed, its wheels open under its row, pressed again they close (the other's pressed, they swap;
// its name pressed opens them too). 距離: km, 小数第1位, 小数第2位; 時間: 時間, 分 (and 秒, 2026-12-05: their own suite
// worunsec). A turn puts the number in the field
// (5.23 km; 1時間5分 as 65 分), and the 目安 of 消費カロリー follows; all at 0 is none. 追加 with no 時間: 「時間を選んでください。」
// and 時間's wheels open, nothing added. 追加: the run as before, the capsules back to なし, closed. 前回と同じ, a menu's
// ラン row (時間's wheels opened) and a draft put back show in the capsules and the wheels. The other kinds keep their
// fields to type in. 320 wide, no sideways scroll; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-04";
const T = (d, h) => Date.parse(`${d}T${String(h).padStart(2, "0")}:00:00+09:00`);
const DATA = {
  weights: [{ id: "2026-12-01", date: "2026-12-01", kg: 60, createdAt: T("2026-12-01", 7) }],
  workouts: [{ id: "w1", date: "2026-12-01", type: "ランニング", km: 6.4, minutes: 38, createdAt: T("2026-12-01", 7) }],
};
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
// the form as it shows: the kind, the fields' numbers, which shows (the fields or the capsules), each capsule's words,
// name and open or not, the open wheels' names and the rows in their band, what the names point to, 時間 required or not,
// the 目安, and where the focus is
const st = (p) => p.evaluate(() => {
  const $ = (id) => document.getElementById(id), vis = (x) => !!x && x.getClientRects().length > 0;
  const pick = (id) => (vis($(id)) ? [$(id).querySelector(".wheel")?.getAttribute("aria-label"), ...[...$(id).querySelectorAll(".wheel-col")].map((c) => [c.getAttribute("aria-label"), c.querySelector(".wheel-item.on")?.textContent])] : null);
  return {
    type: $("woType").value, dist: $("woDist").value, min: $("woMin").value,
    fields: ["woDist", "woMin"].map((id) => vis($(id))),
    pills: ["woDistPill", "woMinPill"].map((id) => (vis($(id)) ? [$(id).textContent, $(id).getAttribute("aria-label"), $(id).getAttribute("aria-expanded")] : null)),
    picks: [pick("woDistPick"), pick("woMinPick")],
    names: [...$("woCardio").querySelectorAll("label.flabel")].slice(0, 2).map((l) => l.htmlFor),
    required: $("woMin").required,
    hint: vis($("woKcalHint")) ? $("woKcalHint").textContent.replace(/\s+/g, " ") : null,
    focus: document.activeElement?.id || null,
  };
});
const J = JSON.stringify;
// a wheel turned as a flick does (scrolled to its row, come to rest), or a row at a time with the arrow keys
const turn = async (p, pick, c, v) => {
  await p.evaluate(({ pick, c, v }) => { const col = document.querySelectorAll(`#${pick} .wheel-col`)[c], len = col.querySelectorAll('[role="option"]').length; col.scrollTop = ((col.children.length > len ? 2 * len : 0) + v) * 40; }, { pick, c, v });
  await wait(p, 450);
};
const keys = async (p, pick, label, key, n) => { await p.focus(`#${pick} .wheel-col[aria-label="${label}"]`); for (let i = 0; i < n; i++) await p.keyboard.press(key); await wait(p, 250); };
async function device(b, o = {}) {
  const p = await phone(b, at("18:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "workout"), P); await p.reload(); await wait(p, 900);
  await p.evaluate(() => document.getElementById("workoutForm").scrollIntoView({ block: "start" })); await wait(p, 300);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. ランニング: the capsules (なし), not the fields; the names pointing to them; 時間 not required of the hidden field
  let s = await st(p);
  ok(s.type === "ランニング" && J(s.fields) === J([false, false]) && J(s.pills) === J([["なし", "距離、なし", "false"], ["なし", "時間、なし", "false"]])
    && J(s.picks) === J([null, null]) && J(s.names) === J(["woDistPill", "woMinPill"]) && s.required === false, "1. ランニング: 距離 なし, 時間 なし in capsules, no fields", s);

  // 2. ウォーキング and 筋トレ: the fields as before; ランニング again, the capsules
  await p.selectOption("#woType", "ウォーキング"); await wait(p, 200);
  s = await st(p);
  ok(J(s.fields) === J([true, true]) && J(s.pills) === J([null, null]) && J(s.names) === J(["woDist", "woMin"]) && s.required === true, "2. ウォーキング: the fields, no capsules", s);
  await p.selectOption("#woType", "筋トレ"); await wait(p, 200);
  s = await st(p);
  ok(J(s.fields) === J([false, false]) && J(s.pills) === J([null, null]), "2. 筋トレ: neither", s);
  await p.selectOption("#woType", "ランニング"); await wait(p, 200);
  ok(J((await st(p)).pills.map((x) => x?.[0])) === J(["なし", "なし"]), "2. ランニング again: the capsules");

  // 3. pressed: 距離's wheels open under its row (km . 小数第1位 小数第2位 at 0); 時間 pressed, they swap; pressed again, closed;
  // 距離's name pressed, open
  await p.click("#woDistPill"); await wait(p, 500);
  s = await st(p);
  const under = await p.evaluate(() => { const f = document.getElementById("woDistPill").closest(".ffield"), k = document.getElementById("woDistPick"); return f.nextElementSibling === k && k.getBoundingClientRect().top >= f.getBoundingClientRect().bottom; });
  ok(J(s.picks) === J([["距離", ["km", "0"], ["小数第1位", "0"], ["小数第2位", "0"]], null]) && s.pills[0][2] === "true" && s.pills[1][2] === "false" && under,
    "3. 距離 pressed: its wheels under its row, at 0 . 0 0", { s, under });
  const units = await p.evaluate(() => [...document.querySelectorAll("#woDistPick .wheel > span")].map((x) => x.textContent));
  ok(J(units) === J([".", "km"]), "3. the point between, km beside", units);
  await p.click("#woMinPill"); await wait(p, 500);
  s = await st(p);
  ok(J(s.picks) === J([null, ["時間", ["時間", "0"], ["分", "0"], ["秒", "0"]]]) && s.pills[0][2] === "false" && s.pills[1][2] === "true", "3. 時間 pressed: 距離's closed, 時間's open at 0 時間 0 分 0 秒", s);
  ok(J(await p.evaluate(() => [...document.querySelectorAll("#woMinPick .wheel > span")].map((x) => x.textContent))) === J(["時間", "分", "秒"]), "3. 時間, 分 and 秒 beside");
  await p.click("#woMinPill"); await wait(p, 300);
  ok(J((await st(p)).picks) === J([null, null]), "3. pressed again: closed");
  await p.click('label[for="woDistPill"]'); await wait(p, 500);
  ok((await st(p)).picks[0]?.[0] === "距離", "3. 距離's name pressed: its wheels open");

  // 4. 距離 turned: 5 . 2 3 (flicks and the arrow keys): 5.23 in the field, 5.23 km in the capsule, the 目安 (60 kg × 5.23 km)
  await turn(p, "woDistPick", 0, 5); await turn(p, "woDistPick", 1, 2); await keys(p, "woDistPick", "小数第2位", "ArrowDown", 3);
  s = await st(p);
  ok(s.dist === "5.23" && J(s.pills[0]) === J(["5.23 km", "距離、5.23 km", "true"]) && J(s.picks[0]) === J(["距離", ["km", "5"], ["小数第1位", "2"], ["小数第2位", "3"]]) && s.hint === "目安 約 314 kcal を入れる",
    "4. 5 . 2 3: 5.23 km, the 目安 約 314 kcal", s);
  // all at 0: none
  await turn(p, "woDistPick", 0, 0); await turn(p, "woDistPick", 1, 0); await keys(p, "woDistPick", "小数第2位", "ArrowUp", 3);
  s = await st(p);
  ok(s.dist === "" && s.pills[0][0] === "なし" && s.hint === null, "4. all at 0: none, no 目安", s);
  await turn(p, "woDistPick", 0, 5); await turn(p, "woDistPick", 1, 2); await turn(p, "woDistPick", 2, 3);
  ok((await st(p)).dist === "5.23", "4. 5.23 again");

  // 5. 追加 with no 時間: asked for, 時間's wheels open, nothing added
  const n0 = (await ls(p, "workouts")).length;
  await p.click('#workoutForm button[type="submit"]'); await wait(p, 700);
  s = await st(p);
  const said = await p.evaluate(() => document.getElementById("status").textContent);
  ok(said.includes("時間を選んでください。") && J(s.picks) === J([null, ["時間", ["時間", "0"], ["分", "0"], ["秒", "0"]]]) && s.focus === "woMinPill" && (await ls(p, "workouts")).length === n0 && s.dist === "5.23",
    "5. no 時間: 「時間を選んでください。」, its wheels open, nothing added", { said, s });

  // 6. 時間 turned: 1 時間 (the arrow key) 5 分 (a flick): 65 in the field, 1時間5分; 0 時間 5 分: 5分
  await keys(p, "woMinPick", "時間", "ArrowDown", 1); await turn(p, "woMinPick", 1, 5);
  s = await st(p);
  ok(s.min === "65" && J(s.pills[1]) === J(["1時間5分", "時間、1時間5分", "true"]) && J(s.picks[1]) === J(["時間", ["時間", "1"], ["分", "5"], ["秒", "0"]]), "6. 1 時間 5 分: 65, 1時間5分", s);
  await keys(p, "woMinPick", "時間", "ArrowUp", 1);
  s = await st(p);
  ok(s.min === "5" && s.pills[1][0] === "5分", "6. 0 時間 5 分: 5, 5分", s);
  await keys(p, "woMinPick", "時間", "ArrowDown", 1);
  ok((await st(p)).min === "65", "6. 1 時間 5 分 again");
  await turn(p, "woMinPick", 1, 0);
  s = await st(p);
  ok(s.min === "60" && J(s.pills[1]) === J(["1時間", "時間、1時間", "true"]), "6. 1 時間 0 分: 60, 1時間", s);
  await turn(p, "woMinPick", 1, 5);
  ok((await st(p)).min === "65", "6. 1 時間 5 分 once more");

  // 7. 追加 (the form in sight, 時間's wheels open; pressed where it is, the page not moved for it): the run (5.23 km, 65 分),
  // its row; the capsules back to なし, closed, the focus on 距離's
  await p.evaluate(() => document.getElementById("workoutForm").scrollIntoView({ block: "start" })); await wait(p, 300);
  await p.evaluate(() => document.querySelector('#workoutForm button[type="submit"]').click()); await wait(p, 900);
  const ws = await ls(p, "workouts"), w = ws.find((x) => x.date === today);
  s = await st(p);
  const row = await p.evaluate(() => [...document.querySelectorAll("#workoutList li")].map((li) => li.innerText.replace(/\s+/g, " ").trim()).join(" | "));
  ok(ws.length === n0 + 1 && w?.type === "ランニング" && w.km === 5.23 && w.minutes === 65 && row.includes("5.23 km・65 分"), "7. added: ランニング 5.23 km 65 分", { w, row });
  ok(s.dist === "" && s.min === "" && J(s.pills) === J([["なし", "距離、なし", "false"], ["なし", "時間、なし", "false"]]) && J(s.picks) === J([null, null]) && s.focus === "woDistPill",
    "7. then: なし and なし, closed, the focus on 距離's capsule", s);

  // 8. 前回と同じ (the run before today's: 6.4 km, 38 分; 時間's wheels open): the capsules and the wheels turned to it
  await p.click("#woMinPill"); await wait(p, 400);
  const last = await p.evaluate(() => document.getElementById("woLast").innerText.replace(/\s+/g, " ").trim());
  await p.click("#woLast .link-btn"); await wait(p, 400);
  s = await st(p);
  ok(last.startsWith("前回 12/1（火）：6.4 km・38 分") && s.dist === "6.4" && s.min === "38" && J(s.pills.map((x) => x[0])) === J(["6.40 km", "38分"]) && J(s.picks[1]) === J(["時間", ["時間", "0"], ["分", "38"], ["秒", "0"]]),
    "8. 前回と同じ: 6.40 km, 38分, the wheels turned", { last, s });
  await p.click("#woDistPill"); await wait(p, 400);
  ok(J((await st(p)).picks[0]) === J(["距離", ["km", "6"], ["小数第1位", "4"], ["小数第2位", "0"]]), "8. 距離's wheels at 6 . 4 0");
  await p.click("#woDistPill"); await wait(p, 300);

  // 9. the menu's ラン row: its km in 距離, 時間's wheels opened, the focus on its capsule
  await p.evaluate(() => { for (const id of ["woDist", "woMin"]) { const x = document.getElementById(id); x.value = ""; x.dispatchEvent(new Event("input", { bubbles: true })); } });
  const menu = p.locator('#woMenu button[aria-label^="ラン "][aria-label$=" km を下の欄に入れる"]');
  const km = Number((await menu.getAttribute("aria-label")).match(/ラン ([\d.]+) km/)[1]);
  await menu.click(); await wait(p, 900);
  s = await st(p);
  ok(km > 0 && s.dist === String(km) && s.pills[0][0] === `${km.toFixed(2)} km` && s.pills[1][0] === "なし" && J(s.picks) === J([null, ["時間", ["時間", "0"], ["分", "0"], ["秒", "0"]]]) && s.focus === "woMinPill",
    `9. the menu's ラン ${km} km: ${km.toFixed(2)} km, 時間's wheels open`, s);

  // 10. a draft: 40 分 turned, the app opened again: put back in the capsules
  await turn(p, "woMinPick", 1, 40);
  await p.reload(); await wait(p, 1200);
  s = await st(p);
  ok(s.type === "ランニング" && s.dist === String(km) && s.min === "40" && J(s.pills.map((x) => x?.[0])) === J([`${km.toFixed(2)} km`, "40分"]), "10. the draft put back: in the capsules", s);

  // 11. ウォーキング (時間's wheels open): closed, the fields typed in as before; added
  await p.click("#woMinPill"); await wait(p, 300);
  await p.selectOption("#woType", "ウォーキング"); await wait(p, 300);
  ok(J((await st(p)).picks) === J([null, null]), "11. ウォーキング: the wheels closed");
  await p.fill("#woDist", "3"); await p.fill("#woMin", "30"); await p.fill("#woKcal", "");
  await p.click('#workoutForm button[type="submit"]'); await wait(p, 900);
  const walk = (await ls(p, "workouts")).find((x) => x.type === "ウォーキング");
  s = await st(p);
  ok(walk?.km === 3 && walk.minutes === 30 && walk.date === today && s.focus === "woDist", "11. ウォーキング 3 km 30 分 typed in and added, the focus on 距離", { walk, s });
  await p.selectOption("#woType", "ランニング"); await wait(p, 300);
  ok(J((await st(p)).pills.map((x) => x?.[0])) === J(["なし", "なし"]), "11. ランニング again: なし, なし");

  // 12. the runs from before as they were; no errors; the real notification server never asked
  ok(J((await ls(p, "workouts")).find((x) => x.id === "w1")) === J(DATA.workouts[0]), "12. the run from before as it was");
  ok(!p.errs.length && !p.real.length, "12. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 13. 320 wide: each one's wheels inside the form, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 700 } });
  for (const k of ["Dist", "Min"]) {
    await q.click(`#wo${k}Pill`); await wait(q, 500);
    const fit = await q.evaluate((k) => { const f = document.getElementById("workoutForm").getBoundingClientRect(), w = document.querySelector(`#wo${k}Pick .wheel`).getBoundingClientRect(), cols = [...document.querySelectorAll(`#wo${k}Pick .wheel-col, #wo${k}Pick .wheel > span`)];
      return { inside: cols.every((c) => { const r = c.getBoundingClientRect(); return r.left >= f.left && r.right <= f.right; }) && w.left >= f.left && w.right <= f.right, side: document.documentElement.scrollWidth - innerWidth }; }, k);
    ok(fit.inside && fit.side <= 0, `13. 320 wide: ${k === "Dist" ? "距離" : "時間"}'s wheels inside the form, no sideways scroll`, fit);
  }
  ok(!q.errs.length && !q.real.length, "13. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
