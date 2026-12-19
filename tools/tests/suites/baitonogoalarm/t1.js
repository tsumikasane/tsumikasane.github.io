// バイト (the user's call, 2026-12-12: 「「家を出る時刻と、前の晩のお知らせ 家を出る時刻 前の晩 時刻」機能を削除して」): バイトの設定
// has no 家を出る時刻と、前の晩のお知らせ (its heading, 家を出る時刻 and 前の晩 switches, 時刻, and its words), and no gap where it
// was: 給料日のお知らせ is the last, nothing under it (its switch and 時刻, its words hidden while off; its words the last while
// on). What was set (settings bt7: goOn, eveOn, eveAt) stays saved when another setting is changed, after a reload too. Kept:
// the job's 通勤 (次のバイト's 「○:○○ に出ると間に合います（通勤 ○ 分）」 taken out too, 2026-12-19). 320 wide and dark too; no errors; the real
// notification server never asked. (What it sent, そろそろ家を出る時刻です and あしたは ○ からバイト: none, in baito7.)
// (2026-12-12: 給料日のお知らせ taken out too, at the user's call: 月の目標 the last, nothing under it; the other setting changed
// is 出勤前のお知らせ's お知らせ now.)
// (2026-12-12: 出勤前のお知らせ taken out too, at the user's call: the other setting changed is 1週間の上限's 上限 (typed 25) now.)
// (2026-12-19: 1週間の上限 taken out too, at the user's call (「79をお願い」): the other setting changed is 月の目標 (typed 45000) now.)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-11-26", T0 = Date.parse("2026-11-01T09:00:00+09:00");
const JOBS = [{ id: "j1", name: "例のバイト先", wage: 1000, fare: 0, cutoff: 0, payday: 25, commute: 30 }];
const SHIFTS = [{ id: "a1", jobId: "j1", date: "2026-11-27", start: "17:00", end: "22:00", rest: 0, createdAt: T0 }];
const BT7 = { id: "bt7", goOn: true, eveOn: true, eveAt: "20:30", updatedAt: T0 };
const WORDS = /家を出る時刻|前の晩|この端末に届きます/;
const wait = (p, ms) => p.waitForTimeout(ms);
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const setting = async (p, id) => (await ls(p, "settings")).find((s) => s.id === id);
const setWeek = (p, v) => p.$eval("#bt3Aim", (e, v) => { e.value = String(v); e.dispatchEvent(new Event("change", { bubbles: true })); }, v);
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() || "", sel);
async function device(b, o = {}) {
  const p = await phone(b, at("12:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { shifts: SHIFTS, settings: [{ id: "jobs", items: JOBS, updatedAt: T0 }, BT7] }, "money");
  await p.evaluate((P) => localStorage.setItem(P + "moneyPart", "job"), P); await p.reload(); await wait(p, 900);
  return p;
}
// the settings
const look = (p) => p.evaluate((src) => {
  const dlg = document.querySelector("dialog[open]"), g = document.getElementById("jobGroup"), heads = g ? [...g.querySelectorAll("h3.group-head")] : [];
  const h = (t) => heads.find((x) => x.textContent.trim() === t), form = document.getElementById("bt3AimForm"); // (月の目標, the last now: 給料日のお知らせ's bt3PayForm and bt3PayFoot till it was taken out, 2026-12-12)
  const shown = g ? [...g.children].filter((e) => e.getClientRects().length) : [], last = shown[shown.length - 1];
  return { open: !!dlg, ids: ["bt7AlarmForm", "bt7GoOn", "bt7EveOn", "bt7EveAt", "bt7AlarmFoot"].filter((id) => document.getElementById(id)),
    head: heads.some((x) => x.textContent.includes("家を出る時刻") || x.textContent.includes("前の晩")), words: !!g && new RegExp(src).test(g.innerText),
    kept: !!h("月の目標") && !!document.getElementById("bt3Aim") /* (出勤前のお知らせ, till it was taken out, 2026-12-12) */ && !document.querySelector('#jobForms [data-job="j1"] [data-f="commute"]') /* (the job's 通勤 field: taken out at the user's call, 2026-12-19 (「80をお願い」); what was set stays saved) */,
    commute: (() => { try { const a = JSON.parse(localStorage.getItem("tsumikasane:settings") || "[]"); const j = a.find((x) => x.id === "jobs"); return j ? String(j.items[0].commute) : null; } catch { return null; } })(),
    last: !!form && last === form, end: last ? Math.round(g.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom) : null,
    wide: document.documentElement.scrollWidth > innerWidth };
}, WORDS.source);

(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. バイトの設定: no 家を出る時刻と、前の晩のお知らせ (heading, 家を出る時刻, 前の晩, 時刻, words); 月の目標 kept; the job's 通勤 as saved (its field and 1週間の上限: taken out, 2026-12-19)
  await p.click("#moneySettings"); await wait(p, 600);
  const s1 = await look(p);
  ok(s1.open && !s1.ids.length && !s1.head && !s1.words, "1. no 家を出る時刻と、前の晩のお知らせ (heading, 家を出る時刻, 前の晩, 時刻, words)", s1);
  ok(s1.kept && s1.commute === "30", "1. 月の目標 kept; the job's 通勤 (30 分) stays saved, no field for it (taken out, 2026-12-19)", s1);
  // 2. no gap: 月の目標 the last, nothing under it (給料日のお知らせ's switch and 時刻 till it was taken out, 2026-12-12)
  ok(s1.last && s1.end === 0, "2. 月の目標, the last: nothing under it", s1);
  // 3. another setting changed (月の目標 typed (1週間の上限's 上限 till it was taken out, 2026-12-19); 出勤前のお知らせ's お知らせ and 給料日のお知らせ's till they were taken out, 2026-12-12): bt7's goOn,
  // eveOn and eveAt stay saved, after a reload too; 月の目標 still the last, nothing under it
  await setWeek(p, 45000); await wait(p, 600);
  const c3 = await setting(p, "bt3"), g3 = await setting(p, "bt7"), s3a = await look(p);
  ok(c3 && c3.aim === 45000, "3. 月の目標 saved (1週間の上限: taken out, 2026-12-19)", c3);
  ok(g3 && g3.goOn === true && g3.eveOn === true && g3.eveAt === "20:30", "3. 家を出る時刻と、前の晩のお知らせ's values (on, on, 20:30) stay saved", g3);
  ok(s3a.last && s3a.end === 0 && !s3a.ids.length && !s3a.words, "3. 月の目標 typed: 月の目標 still the last, nothing under it", s3a);
  await p.keyboard.press("Escape"); await wait(p, 400);
  await p.reload(); await wait(p, 900);
  const r3 = await setting(p, "bt7");
  ok(r3 && r3.goOn === true && r3.eveOn === true && r3.eveAt === "20:30", "3. after a reload: still saved", r3);
  await p.click("#moneySettings"); await wait(p, 600);
  const s3 = await look(p);
  ok(!s3.ids.length && !s3.head && !s3.words, "3. after a reload: still none in the settings", s3);
  await p.keyboard.press("Escape"); await wait(p, 400);
  // 4. 次のバイト's 「16:30 に出ると間に合います（通勤 30 分）」: taken out at the user's call, 2026-12-19, tools/REMOVED.md
  const nx = await txt(p, "#bt3Next");
  ok(nx.includes("次のバイト") && !nx.includes("に出ると間に合います"), "4. 次のバイト kept, without 16:30 に出ると間に合います (taken out 2026-12-19)", nx);
  ok(!p.errs.length && !p.real.length, "4. no errors; the real notification server never asked", { errs: p.errs, real: p.real });
  await p.context().close();

  // 5. 320 wide, dark: the same, no sideways scroll
  const q = await device(b, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await q.click("#moneySettings"); await wait(q, 600);
  const s5 = await look(q);
  ok(s5.open && !s5.ids.length && !s5.head && !s5.words && s5.kept && s5.last && s5.end === 0 && !s5.wide, "5. 320 wide, dark: none, no gap, no sideways scroll", s5);
  ok(!q.errs.length && !q.real.length, "5. no errors; the real notification server never asked", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
