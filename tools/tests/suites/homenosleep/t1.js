// つみあげる (the user's call, 2026-12-29: 「10と12をお願い。…」, 案10 of tools/HOLD.md): 睡眠's own tile taken out, its hours being on
// ダイエット's tile since 2026-12-28: neither in まだ nor in 完了, nor in the gear's list, nor in タイルの見本's words (記録をしっかり),
// ぜんぶ picked too; its key kept from before (in the saved order, in today's 完了) passed over. ダイエット's 睡眠: last night's hours,
// pressed its page; the record as it was. 320 wide, dark: the same, nothing out sideways. Made-up records. No errors; the
// real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
const { part, allTiles, toTile } = require("../homeparts/parts");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify, today = "2026-12-29", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`), P = process.env.PFX || "tsumikasane:";
const wait = (p, ms) => p.waitForTimeout(ms), ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || "[]"), P + k);
const NIGHT = { id: today, date: today, bed: "23:30", wake: "07:00", createdAt: T(today, "07:00"), updatedAt: T(today, "07:00") };
const data = { bodyDays: [NIGHT], todos: [{ id: "a", text: "例のToDo1", due: today, createdAt: T(today, "08:00"), updatedAt: T(today, "08:00") }],
  settings: [{ id: "woMenu", updatedAt: T(today, "06:00"), days: Array.from({ length: 7 }, () => ({ theme: "", km: 0, run: "", moves: [["胸", "例の種目A", 3, "15回"]] })), notes: [] },
    { id: "home", order: ["h4sleep", "todo", "journal", "study", "diet", "routine", "okane"], hidden: [], updatedAt: T(today, "06:00") }, { id: "homeDone", day: today, keys: ["h4sleep", "study"], updatedAt: T(today, "07:10") }] };
async function device(b, data, hash, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o }); p.setDefaultTimeout(8000);
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, hash); await wait(p, 1200);
  return p;
}
const gear = async (p) => { await p.click("#homeSettings"); await wait(p, 700); return p.evaluate(() => ({ keys: [...document.querySelectorAll("#tileList li[data-key]")].map((x) => x.dataset.key), rec: document.querySelector('#h5Set [data-set="rec"]').textContent.replace(/\s+/g, "") })); };
const shut = async (p) => { await p.click("#sheetCancel").catch(() => {}); await p.keyboard.press("Escape"); await wait(p, 700); };
(async () => {
  const b = await chromium.launch();
  for (const [n, name, o] of [[1, "the phone", {}], [2, "320 wide, dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" }]]) {
    const p = await device(b, data, "home", o), all = await allTiles(p);
    ok(!all.includes("h4sleep") && ["todo", "journal", "study", "diet", "routine", "okane"].every((k) => all.includes(k)) && all[0] === "todo", `${n}. ${name}: no 睡眠's tile in まだ nor 完了; the others there, ToDo first`, all);
    await part(p, "done"); const done = await p.$$eval("#homeTiles > .tile", (l) => l.map((t) => t.dataset.tile)); await part(p, "todo");
    ok(J(done) === '["study"]', `${n}. ${name}: 完了: 勉強 (opened today) alone, 睡眠's key passed over`, done);
    await toTile(p, "diet");
    const col = await p.evaluate(() => document.querySelector('.tile[data-tile="diet"] .dt-col[data-part="sleep"]')?.innerText.replace(/\s+/g, "") ?? null);
    ok(col === "睡眠7時間30分", `${n}. ${name}: ダイエット's tile: 睡眠 7時間30分 as before`, col);
    const g = await gear(p);
    ok(!g.keys.includes("h4sleep") && g.keys.includes("diet") && g.rec === "記録をしっかりToDo・日記・勉強・ダイエット・ルーティーン・お金", `${n}. ${name}: the gear: not in its list, nor in 記録をしっかり's words`, g);
    for (const id of ["rec", "all"]) {
      await p.click(`#h5Set [data-set="${id}"]`); await wait(p, 500); await shut(p); const t = await allTiles(p);
      ok(!t.includes("h4sleep") && ["todo", "journal", "study", "diet", "routine", "okane"].every((k) => t.includes(k)), `${n}. ${name}: ${id === "rec" ? "記録をしっかり" : "ぜんぶ"} picked: the others, no 睡眠's tile`, t);
      if (id === "rec") await gear(p);
    }
    await toTile(p, "diet"); await p.evaluate(() => document.querySelector('.tile[data-tile="diet"] .dt-col[data-part="sleep"]').click()); await wait(p, 900);
    const at0 = await p.evaluate(() => ({ tab: document.documentElement.dataset.tab, on: document.querySelector('#dietParts [aria-pressed="true"], #dietParts [aria-selected="true"]')?.dataset.part, bed: document.getElementById("bd2Bed")?.value, wake: document.getElementById("bd2Wake")?.value }));
    const kept = (await ls(p, "bodyDays")).find((x) => x.id === today);
    ok(at0.tab === "diet" && at0.on === "sleep" && at0.bed === "23:30" && at0.wake === "07:00" && kept?.bed === "23:30" && kept.wake === "07:00", `${n}. ${name}: 睡眠 pressed: its page, last night's as it was`, { at0, kept });
    ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${n}. ${name}: nothing out sideways`);
    ok(!p.errs.length && !p.real.length, `${n}. ${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
