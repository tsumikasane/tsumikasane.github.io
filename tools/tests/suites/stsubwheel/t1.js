// 勉強: the form's 科目 on a wheel (the user's call, 2026-12-12: 「…をドラムロール式に選択できるように修正して。あとラベル追加
// ボタンを削除し、設定からラベル追加できるのみの状態にして」). A grey capsule says the one picked (なし for none); pressed, a
// wheel opens under its row with なし and the 科目 in use (a shelved one left off); a row pressed or turned to with the keys
// is the one picked, put on what 追加 records and kept for the next; pressed again it shuts. No ＋ (科目を作る) by it, with
// 科目 or with none; 科目 are still made in the settings. A 教材 picked picks its 科目. 320 dark, no sideways scroll; no
// errors; the real notification server never asked. (Made-up 科目 only.)
const { chromium } = require("playwright");
const { URL0, P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const at = (s) => new Date(s + "+09:00");
const T = at("2026-12-01T10:00:00").getTime();
const SUBJECTS = [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T }, { id: "ma", name: "数学", color: "green", order: 1, createdAt: T },
  { id: "hi", name: "歴史", color: "orange", order: 2, shelved: true, createdAt: T }];
const MATS = { id: "studyMats", list: [{ id: "m1", name: "単語帳", sub: "en", unit: "ページ", total: 100, createdAt: T }] };
async function open(b, data, o = {}) {
  const p = await phone(b, at("2026-12-12T19:42:00"), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "study"); await p.waitForTimeout(900);
  return p;
}
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// the capsule, the wheel under it, and what is around them in the form
const look = (p) => p.evaluate(() => {
  const pill = document.getElementById("stSubjectPill"), pick = document.getElementById("stSubjectPick"), f = document.getElementById("studyForm"), r = pill.getBoundingClientRect();
  const opts = [...pick.querySelectorAll('[role="option"]')];
  return { pill: pill.innerText.trim(), label: pill.getAttribute("aria-label"), exp: pill.getAttribute("aria-expanded"), ctl: pill.getAttribute("aria-controls"),
    dot: !!pill.querySelector(".st-sub-dot"), pillW: Math.round(r.width), pillH: Math.round(r.height), bg: getComputedStyle(pill).backgroundColor,
    open: !pick.hidden && pick.getBoundingClientRect().height > 0, opts: opts.map((x) => x.textContent), sel: opts.filter((x) => x.getAttribute("aria-selected") === "true").map((x) => x.textContent),
    on: [...pick.querySelectorAll(".wheel-item.on")].map((x) => x.textContent), box: pick.querySelector('[role="listbox"]')?.getAttribute("aria-label") ?? null,
    add: !!f.querySelector(".chip-add") || /科目を作る/.test(f.innerText) || !!f.querySelector('[aria-label*="新しい科目"]'), radios: f.querySelectorAll('input[name="stSubject"]').length,
    labelFor: document.getElementById("stSubjectLabel").htmlFor, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
    fr: Math.round(f.getBoundingClientRect().right), pr: Math.round(pick.getBoundingClientRect().right), pl: Math.round(pick.getBoundingClientRect().left) };
});
(async () => {
  const b = await chromium.launch();
  let p = await open(b, { subjects: SUBJECTS, settings: [MATS] });
  // 1. the capsule: なし, the wheel shut, no ＋ and no chips
  let a = await look(p);
  ok(a.pill === "なし" && a.label === "科目、なし" && a.exp === "false" && a.ctl === "stSubjectPick" && !a.dot && !a.open, "1. a capsule saying なし, the wheel shut", a);
  ok(!a.add && a.radios === 0, "1. no ＋ (科目を作る) and no chips", a);
  ok(a.labelFor === "stSubjectPill" && a.pillH >= 36 && a.bg !== "rgba(0, 0, 0, 0)", "1. 科目 names the capsule; a grey capsule 36 tall", a);
  // 2. pressed: the wheel, なし then the 科目 in use (歴史, shelved, left off), なし picked
  await p.click("#stSubjectPill"); await p.waitForTimeout(500);
  a = await look(p);
  ok(a.open && a.exp === "true" && a.box === "科目" && JSON.stringify(a.opts) === JSON.stringify(["なし", "英語", "数学"]), "2. pressed: the wheel, なし・英語・数学 (no 歴史)", a);
  ok(JSON.stringify(a.sel) === '["なし"]' && JSON.stringify(a.on) === '["なし"]', "2. なし picked, in the band", a);
  // 3. 数学 pressed: picked, the capsule says it with its colour; the wheel still open
  await p.locator('#stSubjectPick [role="option"]', { hasText: "数学" }).click(); await p.waitForTimeout(700);
  a = await look(p);
  ok(a.pill === "数学" && a.label === "科目、数学" && a.dot && a.open && JSON.stringify(a.sel) === '["数学"]', "3. 数学 pressed: picked, its dot in the capsule, the wheel open", a);
  // 4. 追加: the record has 数学; 数学 kept for the next
  await p.fill("#stMin", "30"); await p.click('#studyForm button[type="submit"]'); await p.waitForTimeout(700);
  let st = (await ls(p, "study")).filter((x) => x.date === "2026-12-12");
  a = await look(p);
  ok(st.length === 1 && st[0].subjectId === "ma" && st[0].minutes === 30, "4. 追加: a record of 数学 30 分", st);
  ok(a.pill === "数学" && a.open && JSON.stringify(a.sel) === '["数学"]', "4. 数学 kept for the next, the wheel as it was", a);
  // 5. the keys: ↑ to 英語, then ↑ to なし; 追加 with なし has no 科目
  await p.focus('#stSubjectPick [role="listbox"]'); await p.keyboard.press("ArrowUp"); await p.waitForTimeout(500);
  a = await look(p);
  ok(a.pill === "英語" && JSON.stringify(a.sel) === '["英語"]', "5. ↑: 英語", a);
  await p.keyboard.press("ArrowUp"); await p.waitForTimeout(500);
  a = await look(p);
  ok(a.pill === "なし" && !a.dot && JSON.stringify(a.sel) === '["なし"]', "5. ↑ again: なし", a);
  // (a 教材 to be picked while there are any, the user's call, 2026-12-13: with なし, 単語帳 is there to pick, so 追加
  // with none picked puts nothing in and says so)
  await p.fill("#stMin", "15"); await p.click('#studyForm button[type="submit"]'); await p.waitForTimeout(700);
  st = (await ls(p, "study")).filter((x) => x.date === "2026-12-12");
  const said = await p.evaluate(() => document.getElementById("status")?.innerText || "");
  ok(st.length === 1 && said.includes("教材を選んでください"), "5. 追加 with なし and no 教材 picked: nothing put in, 教材を選んでください。", [st, said]);
  // 6. pressed again: shut; 科目 (its name) opens it again on the one picked
  await p.click("#stSubjectPill"); await p.waitForTimeout(400);
  a = await look(p);
  ok(!a.open && a.exp === "false" && a.opts.length === 0, "6. pressed again: shut", a);
  await p.click("#stSubjectLabel"); await p.waitForTimeout(500);
  a = await look(p);
  ok(a.open && a.exp === "true" && JSON.stringify(a.sel) === '["なし"]', "6. 科目 pressed: open again, on なし", a);
  // 7. a 教材 of 英語 picked with no 科目: 英語 picked, the wheel turned to it
  await p.selectOption("#stMat", "m1"); await p.waitForTimeout(600);
  a = await look(p);
  ok(a.pill === "英語" && JSON.stringify(a.sel) === '["英語"]' && JSON.stringify(a.on) === '["英語"]', "7. 単語帳 (英語) picked: 英語 picked, the wheel on it", a);
  // 8. 科目 still made in the settings
  const add = await p.evaluate(() => !!document.getElementById("subjectAdd"));
  ok(add, "8. 科目を追加 still in the settings");
  ok(p.errs.length === 0 && p.real.length === 0, "8. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 9. no 科目 at all: なし alone, no ＋ (科目を作る)
  p = await open(b, {});
  a = await look(p);
  ok(a.pill === "なし" && !a.add && a.radios === 0, "9. no 科目: なし, no ＋ (科目を作る)", a);
  await p.click("#stSubjectPill"); await p.waitForTimeout(500);
  a = await look(p);
  ok(a.open && JSON.stringify(a.opts) === '["なし"]' && !a.add, "9. its wheel: なし alone", a);
  ok(p.errs.length === 0 && p.real.length === 0, "9. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  // 10. 320 dark: the wheel open within the form, no sideways scroll
  p = await open(b, { subjects: SUBJECTS }, { viewport: { width: 320, height: 640 }, colorScheme: "dark" });
  await p.click("#stSubjectPill"); await p.waitForTimeout(500);
  await p.locator('#stSubjectPick [role="option"]', { hasText: "英語" }).click(); await p.waitForTimeout(700);
  a = await look(p);
  ok(a.open && a.pill === "英語" && a.pl >= 0 && a.pr <= a.fr && a.sw <= a.cw, "10. 320 dark: open, 英語 picked, within the form, no sideways scroll", a);
  ok(p.errs.length === 0 && p.real.length === 0, "10. no errors, the real server never asked", { errs: p.errs, real: p.real });
  await p.context().close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
