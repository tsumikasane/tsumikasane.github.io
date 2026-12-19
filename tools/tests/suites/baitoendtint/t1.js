// バイトの設定: a バイト先's 「このバイト先をやめた」 made a light green capsule as 案B (.btn.tint), at the user's call, 2026-12-20
// (green words alone till then). The values here are made up (カフェ, 時給 1,000円). 1. 393 light: the same ground and ink as
// the app's other light green capsules, at least 40px high, as wide as its words, its left on the 削除 capsule's under it
// (light red, as it was), 8px over it. 2. pressed: asked first (やめた); then the バイト先 ended today, its button
// 「やめたのを取り消す（12/20にやめた）」 the same light green capsule. 3. that pressed: back to いまのバイト先, ended gone,
// 「このバイト先をやめた」 again. 4. 320 wide, dark: the same capsule with its own dark ground or ink, nothing out sideways.
// No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const shot = (p, sel, name) => process.env.SHOTS ? p.locator(sel).screenshot({ path: `${process.env.SHOTS}/${name}.png` }).catch(() => {}) : null; // (pictures outside the repo alone)
const T0 = Date.parse("2026-11-01T09:00:00+09:00");
const DATA = { shifts: [], settings: [{ id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, cutoff: 0, payday: 25 }], updatedAt: T0 }], expenses: [] };
async function device(b, o = {}) {
  const p = await phone(b, new Date("2026-12-20T07:30:00+09:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "money"); await wait(p, 800);
  await p.click('#moneyParts button[data-part="job"]'); await wait(p, 600);
  await p.click("#moneySettings"); await wait(p, 800);
  return p;
}
const look = (p) => p.evaluate(() => {
  const box = document.querySelector('.job-edit[data-job="j1"]'), btn = box?.querySelector(".bt9-end"), del = box?.querySelector(".job-drop button.btn.tint.danger");
  if (!btn) return { missing: true };
  btn.scrollIntoView({ block: "center" });
  const ref = document.createElement("button"); ref.className = "btn tint"; ref.textContent = "見本"; box.append(ref);
  const cs = (x) => { const s = getComputedStyle(x); return { bg: s.backgroundColor, ink: s.color }; };
  const r = cs(ref); ref.remove();
  const q = btn.getBoundingClientRect(), d = del?.getBoundingClientRect(), k = box.getBoundingClientRect();
  const w0 = q.width, was = btn.style.width; btn.style.width = "max-content"; const nat = Math.round(w0 - btn.getBoundingClientRect().width); btn.style.width = was;
  return { text: btn.textContent.trim(), cls: btn.className, ...cs(btn), ref: r, h: Math.round(q.height), w: Math.round(q.width), boxW: Math.round(k.width), nat,
    delLeft: d ? Math.round(d.left - q.left) : null, gap: d ? Math.round(d.top - q.bottom) : null, delCls: del?.className || "", inView: q.left >= 0 && q.right <= innerWidth,
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});
const tint = (v) => !v.missing && /\bbtn\b/.test(v.cls) && /\btint\b/.test(v.cls) && !/\blink-btn\b|\bdanger\b/.test(v.cls) && v.bg === v.ref.bg && v.ink === v.ref.ink
  && v.h >= 40 && v.nat <= 1 && v.w < v.boxW - 20 && Math.abs(v.delLeft) <= 1 && v.gap >= 6 && v.gap <= 10 && /danger/.test(v.delCls) && v.inView && v.side <= 0;
const ended = (p) => p.evaluate((P) => { const s = JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "jobs"); return s ? (s.items.find((j) => j.id === "j1") || {}).ended || null : "none"; }, P);
const clean = (p, m) => ok(!p.errs.length && !p.real.length, `${m}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });

(async () => {
  const b = await chromium.launch();
  // 1. このバイト先をやめた
  let p = await device(b);
  const v = await look(p);
  ok(v.text === "このバイト先をやめた" && tint(v), "1. このバイト先をやめた: a light green capsule (.btn.tint), the same ground and ink as the others, as wide as its words, its left on 削除's (light red, under it), 8px over it", v);
  await shot(p, '.job-edit[data-job="j1"] .job-drop', "baitoendtint");
  // 2. pressed: asked, then ended today
  await p.click('.job-edit[data-job="j1"] .bt9-end'); await wait(p, 500);
  const q = await p.evaluate(() => ({ open: document.getElementById("confirmAsk").open, msg: document.getElementById("confirmMsg").textContent, yes: document.getElementById("confirmYes").textContent }));
  ok(q.open && q.msg.includes("「カフェ」をやめたことにしますか") && q.yes === "やめた", "2. pressed: asked first, as before", q);
  await p.click("#confirmYes"); await wait(p, 900);
  const e = await look(p);
  ok((await ended(p)) === "2026-12-20" && e.text === "やめたのを取り消す（12/20にやめた）" && tint(e), "2. やめた: ended today; 「やめたのを取り消す（12/20にやめた）」, the same light green capsule", { ended: await ended(p), e });
  // 3. back
  await p.click('.job-edit[data-job="j1"] .bt9-end'); await wait(p, 900);
  const g = await look(p);
  ok((await ended(p)) === null && g.text === "このバイト先をやめた" && tint(g), "3. 取り消す: back to いまのバイト先, このバイト先をやめた again", { ended: await ended(p), g });
  clean(p, "1-3");
  await p.context().close();

  // 4. 320 wide, dark
  p = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  const d = await look(p);
  ok(d.text === "このバイト先をやめた" && tint(d), "4. 320 wide, dark: the same light green capsule, its left on 削除's, nothing out sideways", d);
  ok(d.bg !== v.bg || d.ink !== v.ink, "4. dark: its own ground or ink, as the app's other light green capsules", { light: [v.bg, v.ink], dark: [d.bg, d.ink] });
  await shot(p, '.job-edit[data-job="j1"] .job-drop', "baitoendtint-dark");
  clean(p, "4");

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
