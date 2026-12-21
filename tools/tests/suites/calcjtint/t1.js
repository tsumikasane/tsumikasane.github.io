// カレンダー (the user's call, 2026-12-21): in the gear's 家計簿のバイト once linked, 家計簿のバイトを開く a light green
// capsule (案B) and つなぐのをやめる a light red one (案B). 1. Linked: 家計簿のバイトを開く has the class btn tint, the same colours
// as a .btn.tint by it, a capsule 40 high or more, no underline, on one line; つなぐのをやめる has btn tint danger, the same
// colours as a .btn.tint.danger by it, the same shape, on the left of the other; no sideways scroll. 2. 家計簿のバイトを開く
// pressed: 家計簿's バイト opens, as before. 3. Linked again, つなぐのをやめる pressed: the link gone (つなぐ there again),
// the shift kept as before. 4. No errors, the real notification server never asked. 5. Dark, 320 wide: the same
// (where the two do not fit side by side, one over the other, both to the left). 6. 430 wide: side by side on one row.
// (The plans and the バイト先 here are made up; labels 遊び and ゼミ only)
const { chromium } = require("playwright");
const { P, at, phone, seed, T0 } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-10";
const LABELS = [{ id: "l1", name: "遊び", color: "orange", createdAt: 1 }, { id: "l2", name: "ゼミ", color: "blue", createdAt: 2 }];
const EVENTS = [
  { id: "e1", title: "ゼミ", date: today, time: "10:00", endTime: "11:30", labelId: "l2", createdAt: 1 },
  { id: "e2", title: "カフェ", date: "2026-12-11", time: "17:00", endTime: "21:00", labelId: "l1", createdAt: 2 },
];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || {};
const cjShifts = async (p) => (await ls(p, "shifts")).filter((x) => x.id.startsWith("cj-")).map((x) => x.id).sort();
const shot = async (p, n) => { if (!process.env.SHOTS) return; await p.evaluate(() => { for (const id of ["status", "sheetStatus"]) { const s = document.getElementById(id); if (s) { s.textContent = ""; s.classList.remove("show"); } } }); await p.locator("#cjOff").scrollIntoViewIfNeeded(); await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.SHOTS}/calcjtint-${n}.png` }); };
// each button: its class, its colours beside a probe of the class it should look like, its shape, its lines
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("cjBox"), sheet = document.getElementById("daySheet");
  const acts = box?.querySelector(".cj-form .actions");
  const one = (id, probeCls) => {
    const b = document.getElementById(id);
    if (!b || !b.getClientRects().length || !acts) return null;
    const probe = document.createElement("button"); probe.type = "button"; probe.className = probeCls; probe.textContent = "見本";
    acts.appendChild(probe);
    const cs = getComputedStyle(b), ps = getComputedStyle(probe), r = b.getBoundingClientRect();
    const want = { color: ps.color, bg: ps.backgroundColor };
    probe.remove();
    const range = document.createRange(); range.selectNodeContents(b);
    const tops = new Set([...range.getClientRects()].filter((x) => x.width > 1).map((x) => Math.round(x.top)));
    return { cls: b.className, text: b.textContent.trim(), color: cs.color, bg: cs.backgroundColor, want,
      h: Math.round(r.height), radius: parseFloat(cs.borderTopLeftRadius), weight: Number(cs.fontWeight), under: cs.textDecorationLine,
      lines: tops.size, fits: b.scrollWidth <= b.clientWidth + 1, left: Math.round(r.left), right: Math.round(r.right), top: Math.round(r.top) };
  };
  return { open: one("cjOpenJob", "btn tint"), off: one("cjOff", "btn tint danger"),
    wide: document.documentElement.scrollWidth > innerWidth || (sheet ? sheet.scrollWidth > sheet.clientWidth : false) };
});
const capsule = (x) => !!x && x.h >= 40 && x.radius >= x.h / 2 - 1 && x.weight >= 600 && !/underline/.test(x.under) && x.lines === 1 && x.fits;
// side by side, つなぐのをやめる on the left; or, where they do not fit, つなぐのをやめる over 家計簿のバイトを開く, both on the left
const placed = (g) => !!g.off && !!g.open && (Math.abs(g.off.top - g.open.top) <= 2 ? g.off.right <= g.open.left : g.off.top < g.open.top && Math.abs(g.off.left - g.open.left) <= 1);
const openOk = (x) => !!x && x.text === "家計簿のバイトを開く" && /\bbtn\b/.test(x.cls) && /\btint\b/.test(x.cls) && !/\bdanger\b/.test(x.cls) && !/\bsm\b/.test(x.cls)
  && x.color === x.want.color && x.bg === x.want.bg && x.bg !== "rgba(0, 0, 0, 0)" && capsule(x);
const offOk = (x) => !!x && x.text === "つなぐのをやめる" && /\bbtn\b/.test(x.cls) && /\btint\b/.test(x.cls) && /\bdanger\b/.test(x.cls) && !/link-btn/.test(x.cls)
  && x.color === x.want.color && x.bg === x.want.bg && x.bg !== "rgba(0, 0, 0, 0)" && capsule(x);
async function device(b, o = {}) {
  const p = await phone(b, at("13:10", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { events: EVENTS, labels: LABELS, settings: [{ id: "calendar", updatedAt: T0 }] }, "calendar"); await wait(p, 900);
  return p;
}
// in the gear: カフェ made (1000 円), linked to the label 遊び
async function link(p, made = true) {
  await p.click("#calSettings"); await wait(p, 900);
  if (made) { await p.fill("#cjNewName", "カフェ"); await p.fill("#cjNewWage", "1000"); await p.click("#cjNewMake"); await wait(p, 700); }
  await p.selectOption("#cjBy", "label:l1"); await wait(p, 500);
  await p.click("#cjOn"); await wait(p, 900);
  await p.locator("#cjBox").scrollIntoViewIfNeeded(); await wait(p, 300);
}
const closeSheet = async (p) => {
  for (let i = 0; i < 4 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) {
    await p.keyboard.press("Escape"); await wait(p, 700);
    if (await p.evaluate(() => document.getElementById("discardAsk")?.open)) { await p.click("#discardYes"); await wait(p, 600); }
  }
};
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. linked
  await link(p);
  let g = await look(p);
  ok(openOk(g.open), "1. 家計簿のバイトを開く: btn tint, the colours of a .btn.tint by it, a capsule ≥ 40 high, no underline, one line", g.open);
  ok(offOk(g.off), "1. つなぐのをやめる: btn tint danger, the colours of a .btn.tint.danger by it, the same capsule, one line", g.off);
  ok(placed(g) && !g.wide, "1. side by side (つなぐのをやめる on the left), or where they do not fit one over the other, both to the left; no sideways scroll", g);
  await shot(p, "1-phone");
  // 2. 家計簿のバイトを開く: 家計簿's バイト opens (家計簿's page, its バイト there)
  await p.click("#cjOpenJob"); await wait(p, 1200);
  const job = await p.evaluate(() => { const s = document.getElementById("jobSum"); return { hash: location.hash, shown: !!s && s.getClientRects().length > 0, block: !!document.querySelector("#jobSum .job-block") }; });
  ok(/^#(money|job)$/.test(job.hash) && job.shown && job.block, "2. 家計簿のバイトを開く pressed: 家計簿's バイト opens, as before", job);
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  // 3. another phone, linked, つなぐのをやめる pressed: the link gone (つなぐ there again), the shift it made kept
  const r = await device(b);
  await link(r);
  const s0 = await cjShifts(r), l0 = (await setting(r, "calendar")).jobLink;
  await r.click("#cjOff"); await wait(r, 900);
  const after = await r.evaluate(() => { const shown = (x) => !!x && x.getClientRects().length > 0; return { off: shown(document.getElementById("cjOff")), on: shown(document.getElementById("cjOn")), by: shown(document.getElementById("cjBy")) }; });
  const s1 = await cjShifts(r), l1 = (await setting(r, "calendar")).jobLink;
  ok(!!l0 && !l1 && !after.off && after.on && after.by, "3. つなぐのをやめる pressed: the link gone, つなぐ there again, as before", { l0: !!l0, l1: !!l1, after });
  ok(s0.length >= 1 && JSON.stringify(s1) === JSON.stringify(s0), "3. the shift it had made kept", { s0, s1 });
  ok(!r.errs.length && !r.real.length, "4. there too: no page errors, the real notification server never asked", { errs: r.errs, real: r.real });
  // 5. dark, 320 wide
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  await link(q);
  g = await look(q);
  ok(openOk(g.open) && offOk(g.off) && placed(g) && !g.wide, "5. dark, 320 wide: the same two capsules, one line each, placed the same way, no sideways scroll", g);
  ok(!q.errs.length && !q.real.length, "5. dark, 320 wide: no page errors, the real notification server never asked", { errs: q.errs, real: q.real });
  await shot(q, "5-320-dark");
  // 6. a wider phone (430): the two side by side on one row
  const w = await device(b, { viewport: { width: 430, height: 932 } });
  await link(w);
  g = await look(w);
  ok(openOk(g.open) && offOk(g.off) && !!g.off && !!g.open && Math.abs(g.off.top - g.open.top) <= 2 && g.off.right <= g.open.left && !g.wide && !w.errs.length && !w.real.length,
    "6. 430 wide: つなぐのをやめる and 家計簿のバイトを開く side by side on one row, no errors", g);
  await shot(w, "6-430");
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0); })().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
