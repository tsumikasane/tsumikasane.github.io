// バイトの設定 (the user's call, 2026-12-19: 「147,148,149,150をお願い」, the pending 修正案 148, tools/REMOVED.md): a バイト先's
// 削除 a light red capsule with a trash mark (as 固定費's and 貯金の目標's: btn tint danger), left, under 「このバイト先をやめた」
// (the green words kept above it). One バイト先: 「このバイト先を削除」; two: 「「カフェ」を削除」 and so on. Its colour the warn
// colour, its fill the warn colour faint, 40px tall or more and round at the ends. What it does kept: with no 勤務, the
// バイト先 gone at once; with 勤務, asked first (キャンセル: nothing gone; 削除: it and its 勤務 gone, the other バイト先 kept).
// Dark: the dark red. 320 wide: nothing out sideways. No page errors; the real notification server never asked.
// (The バイト先 and the 勤務 are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-19", T0 = Date.parse("2026-12-01T09:00:00+09:00");
const J = (id, name) => ({ id, name, wage: 1000, fare: 0, cutoff: 0, payday: 0 });
const SH = [{ id: "s1", jobId: "j1", date: "2026-12-21", start: "17:00", end: "21:00", rest: 0, createdAt: T0 }];
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const jobs = async (p) => ((await ls(p, "settings")).find((s) => s.id === "jobs") || { items: [] }).items.map((j) => j.id);
async function device(b, list, shifts, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts, settings: [{ id: "jobs", items: list, updatedAt: T0 }] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  await p.click("#moneySettings"); await wait(p, 700);
  return p;
}
// a バイト先's 削除: what holds it, what it says, its colours against the warn colour (read off an element painted with it),
// its size and corners, where it sits against やめた
const look = (p, id) => p.evaluate((id) => {
  const box = document.querySelector(`.job-edit[data-job="${id}"]`);
  if (!box) return { box: false };
  const tools = box.querySelector(".job-drop"), kids = tools ? [...tools.children] : [];
  const end = box.querySelector(".bt9-end"), btn = tools?.querySelector("button.btn.tint.danger");
  if (!btn) return { box: true, btn: false, kids: kids.map((k) => k.className) };
  btn.scrollIntoView({ block: "center" });
  const s = document.createElement("span"); s.style.color = "var(--warn)"; box.append(s); const warn = getComputedStyle(s).color; s.remove();
  const r = btn.getBoundingClientRect(), e = end.getBoundingClientRect(), cs = getComputedStyle(btn);
  return { box: true, btn: true, kids: kids.map((k) => k.className), text: btn.textContent.trim(), svg: !!btn.querySelector("svg"),
    endText: end.textContent.trim(), endColor: getComputedStyle(end).color, color: cs.color, bg: cs.backgroundColor, warn,
    h: Math.round(r.height), radius: parseFloat(cs.borderTopLeftRadius), left: Math.round(r.left), endLeft: Math.round(e.left),
    below: Math.round(r.top - e.bottom), right: Math.round(r.right), vw: innerWidth,
    side: document.documentElement.scrollWidth - document.documentElement.clientWidth };
}, id);
// the warn colour faint: its own r g b, about 12% seen
const faint = (bg, warn) => { const w = warn.match(/\d+/g).slice(0, 3).join(" "), m = bg.match(/[\d.]+/g); if (!m || m.length < 4) return false; const a = +m[m.length - 1]; return a > 0.05 && a < 0.25 && (bg.includes(w) || /color\(srgb/.test(bg)); };
const capsule = (s) => s.btn && s.svg && s.kids.length === 2 && /bt9-end/.test(s.kids[0]) && /btn tint danger/.test(s.kids[1]) && s.color === s.warn && faint(s.bg, s.warn)
  && s.h >= 40 && s.radius >= s.h / 2 - 1 && Math.abs(s.left - s.endLeft) <= 1 && s.below >= 0 && s.below <= 16 && s.endText === "このバイト先をやめた" && s.endColor !== s.warn && s.side <= 0;

(async () => {
  const b = await chromium.launch(), all = [];
  // 1. one バイト先: 「このバイト先を削除」, a light red capsule with a trash mark, left, under このバイト先をやめた
  let p = await device(b, [J("j1", "カフェ")], []); all.push(p);
  let s = await look(p, "j1");
  ok(capsule(s) && s.text === "このバイト先を削除", "1. one バイト先: 「このバイト先を削除」, a light red capsule (trash mark, warn colour, faint fill, ≥40px, round), left, under このバイト先をやめた", s);
  // 2. no 勤務: gone at once, nothing asked
  await p.click('.job-edit[data-job="j1"] .job-drop button.btn.tint.danger'); await wait(p, 900);
  const asked2 = await p.evaluate(() => document.getElementById("confirmAsk").open), st2 = await p.evaluate(() => (document.getElementById("sheetStatus")?.textContent || "") + (document.getElementById("status")?.textContent || ""));
  ok(!asked2 && !(await jobs(p)).includes("j1") && !(await p.$('.job-edit[data-job="j1"]')) && st2.includes("「カフェ」を削除しました"), "2. no 勤務: pressed, the バイト先 gone at once, nothing asked", { asked2, st2, jobs: await jobs(p) });
  // 3. two バイト先: each its name
  p = await device(b, [J("j1", "カフェ"), J("j2", "例のバイト先")], SH); all.push(p);
  s = await look(p, "j1"); const s2 = await look(p, "j2");
  ok(capsule(s) && s.text === "「カフェ」を削除" && capsule(s2) && s2.text === "「例のバイト先」を削除", "3. two バイト先: 「「カフェ」を削除」 and 「「例のバイト先」を削除」, both light red capsules", { s, s2 });
  // 4. with 勤務: asked first; キャンセル keeps everything
  await p.click('.job-edit[data-job="j1"] .job-drop button.btn.tint.danger'); await wait(p, 500);
  const q = await p.evaluate(() => ({ open: document.getElementById("confirmAsk").open, msg: document.getElementById("confirmMsg").textContent, yes: document.getElementById("confirmYes").textContent }));
  ok(q.open && q.msg.includes("「カフェ」と、その勤務 1 件を削除しますか") && q.yes === "削除", "4. with 勤務: asked first", q);
  await p.click("#confirmNo"); await wait(p, 600);
  ok((await jobs(p)).join() === "j1,j2" && (await ls(p, "shifts")).length === 1, "4. キャンセル: the バイト先 and its 勤務 kept", { jobs: await jobs(p) });
  // 5. 削除: it and its 勤務 gone, the other バイト先 kept (its 削除 now 「このバイト先を削除」)
  await p.click('.job-edit[data-job="j1"] .job-drop button.btn.tint.danger'); await wait(p, 500);
  await p.click("#confirmYes"); await wait(p, 900);
  const left5 = (await ls(p, "shifts")).filter((x) => !x.deletedAt && x.jobId === "j1");
  s = await look(p, "j2");
  ok((await jobs(p)).join() === "j2" && !left5.length && capsule(s) && s.text === "このバイト先を削除", "5. 削除: it and its 勤務 gone; the other kept, 「このバイト先を削除」", { jobs: await jobs(p), left5, s });
  // 6. dark: the dark red
  p = await device(b, [J("j1", "カフェ")], [], { colorScheme: "dark" }); all.push(p);
  s = await look(p, "j1");
  ok(capsule(s) && s.warn === "rgb(255, 97, 101)", "6. dark: the dark red capsule", s);
  // 7. 320 wide: nothing out sideways, inside the screen
  p = await device(b, [J("j1", "カフェ"), J("j2", "例のバイト先")], [], { viewport: { width: 320, height: 700 } }); all.push(p);
  s = await look(p, "j1");
  ok(capsule(s) && s.right <= s.vw, "7. 320 wide: the capsule inside, nothing out sideways", s);
  for (const x of all) ok(!x.errs.length && !x.real.length, "no page errors; the real notification server never asked", { errs: x.errs, real: x.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + (e.stack || e)); process.exit(1); });
