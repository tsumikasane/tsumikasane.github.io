// からだ (the user's calls, 2026-12-22, IMG_1605・1606・1607): 「「記録する」ボタンを薄緑色のボタンに修正して」, 体重's card's and
// カロリー's each: a light green capsule (案B, btn tint), 40 tall with a 44 reach, to the right in its card as before, and so
// once it says 更新する; 「「記録しました」の文言を削除して」, 体重's: nothing beside its button once recorded (tools/REMOVED.md).
// Kept: each records as before; 体重's words for a number out of range, gone once a good one is recorded
// (カロリー's 「記録しました」, kept then, taken out too 2026-12-25, bodynoband); a press ripples in からだ's colour (white, as on a filled button, is hardly seen on it). 320 wide and dark: the
// same, no sideways scroll. No errors; the real notification server never asked. (The figures here are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-22";
const day = (p) => p.evaluate(({ P, DAY }) => JSON.parse(localStorage.getItem(P + "weights") || "[]").find((r) => r.id === DAY) || null, { P, DAY });
async function device(b, o = {}, force = false) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript((force) => { window.__pushServer = "https://push.example.test"; if (force) window.__moForce = true; }, force);
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { weights: [], settings: [{ id: "body", height: 170, age: 30, sex: "m", updatedAt: 1 }] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "weight"), P);
  await p.reload(); await wait(p, 1200);
  return p;
}
// a card's button as drawn, and all the card's line at its foot says
const look = (p, id) => p.evaluate((id) => {
  const b = document.getElementById(id), R = Math.round, probe = document.createElement("i"); probe.style.color = "var(--accent)"; b.closest("form").append(probe); const accent = getComputedStyle(probe).color; probe.remove();
  const q = b.getBoundingClientRect(), s = getComputedStyle(b), af = getComputedStyle(b, "::after"), row = b.closest(".actions"), c = row.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(b); const t = rg.getBoundingClientRect();
  return { words: b.textContent.trim(), row: row.innerText.replace(/\s+/g, " ").trim(), type: b.type, accent, color: s.color, bg: s.backgroundColor, weight: Number(s.fontWeight), h: R(q.height), reach: R(q.height - parseFloat(af.top || 0) - parseFloat(af.bottom || 0)),
    round: parseFloat(s.borderTopLeftRadius) >= q.height / 2 - 1, whole: t.left >= q.left && t.right <= q.right, right: R(c.right - q.right), side: document.documentElement.scrollWidth - innerWidth };
}, id);
const tint = (x) => x.color === x.accent && /[ ,]0\.13\)$/.test(x.bg) && x.weight >= 600 && x.h === 40 && x.reach >= 44 && x.round && x.whole && x.right === 0 && x.side <= 0 && x.type === "submit";
async function run(b, tag, o) {
  const p = await device(b, o);
  let w = await look(p, "wtSubmit"), k = await look(p, "wtKcalSubmit");
  ok(tint(w) && w.words === "記録する" && w.row === "きょうは記録しない 記録する", `${tag} 1. 体重's 記録する: a light green capsule, to the right`, w);
  ok(tint(k) && k.words === "記録する" && k.row === "きょうは記録しない 記録する", `${tag} 1. カロリー's 記録する: the same`, k); // (きょうは記録しない at its left since 2027-01-01)
  // 2. out of range: said, as before (past the browser's own asking); a good one: recorded, nothing beside the button
  await p.evaluate(() => { document.getElementById("wtForm").noValidate = true; });
  await p.fill("#wtInput", "5"); await p.click("#wtSubmit"); await wait(p, 400);
  w = await look(p, "wtSubmit");
  ok(w.row === "きょうは記録しない 20〜300 の範囲で入力してください 記録する" && !(await day(p)), `${tag} 2. a weight out of range: said so, not recorded`, w.row);
  await p.fill("#wtInput", "60.4"); await p.fill("#wtFat", "20"); await p.click("#wtSubmit"); await wait(p, 700);
  w = await look(p, "wtSubmit"); let r = await day(p);
  ok(r?.kg === 60.4 && r.fat === 20, `${tag} 2. a weight put in: recorded`, r);
  ok(w.row === "更新する" && tint(w), `${tag} 2. then 更新する alone, a light green capsule too (no 「記録しました」)`, w);
  await p.fill("#wtInput", "60.1"); await p.click("#wtSubmit"); await wait(p, 700);
  w = await look(p, "wtSubmit"); r = await day(p);
  ok(r?.kg === 60.1 && w.row === "更新する", `${tag} 2. 更新する pressed: the day's changed, nothing said beside it`, [r, w.row]);
  // 3. カロリー's: recorded, nothing said beside it (2026-12-25)
  await p.fill("#wtMaint", "2300"); await p.click("#wtKcalSubmit"); await wait(p, 700);
  k = await look(p, "wtKcalSubmit"); r = await day(p);
  ok(r?.maint === 2300 && r.kg === 60.1 && k.row === "更新する" && tint(k), `${tag} 3. カロリー's recorded, 更新する light green, nothing beside it`, [r, k]);
  ok(!p.errs.length && !p.real.length, `${tag} no errors, the real server never asked`, [p.errs, p.real]);
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await Promise.all([run(b, "393", {}), run(b, "320, dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" })]);
  // 4. with the motion on: the press's ripple in a colour, not white
  const p = await device(b, {}, true);
  await p.fill("#wtInput", "60.4"); await p.evaluate(() => { document.activeElement.blur(); document.getElementById("wtSubmit").scrollIntoView({ block: "center" }); }); await wait(p, 500);
  const q = await p.locator("#wtSubmit").boundingBox();
  await p.evaluate(() => { window.__rip = []; new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { const d = n.querySelector?.(".rfx-rip"); if (d) window.__rip.push(d.style.background); }))).observe(document.documentElement, { childList: true, subtree: true }); });
  await p.touchscreen.tap(q.x + q.width / 2, q.y + q.height / 2); await wait(p, 900);
  const rip = await p.evaluate(() => window.__rip);
  ok(rip.length === 1 && !/255, 255, 255/.test(rip[0]) && rip[0] !== "", "4. pressed: a ripple in からだ's colour", rip);
  ok((await day(p))?.kg === 60.4 && !p.errs.length && !p.real.length, "4. recorded; no errors", [p.errs, p.real]);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
