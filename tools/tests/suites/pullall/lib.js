// 下に引っぱって更新's tests: r17's phone, and what these need more: a device with made-up records of every kind, a server of
// its own in place of Firebase (../sync1/fake: another device's records put there by the test, how often it was asked
// counted), a weather server of its own, a finger that pulls, and the way to every page
const base = require("../r17/lib");
const FAKE = require("../sync1/fake");
const { forecast } = require("../weather7/data");
const { P, phone, seed } = base;
// (the browser in Japan's time itself, not by the page alone: document.lastModified, by which a newer version is told, is in
// the machine's)
const launch = () => require("playwright").chromium.launch({ env: { ...process.env, TZ: "Asia/Tokyo" } });
const DAY = "2026-11-16", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const add = (n) => { const x = new Date(DAY + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const cell = (t, done) => ({ t, ...(done ? { d: true, at: T(add(-1), "20:00") } : {}) });
const REST = { theme: "", km: 0, run: "", moves: [] };
const DATA = {
  todos: [1, 2, 3, 4].map((i) => ({ id: "t" + i, text: "例のToDo" + i, ...(i < 3 ? { due: add(i - 1) } : {}), createdAt: T(add(-3), "09:0" + i) })).concat({ id: "t9", text: "例のToDo9", done: true, doneAt: T(add(-1), "18:00"), createdAt: T(add(-4), "09:00") }),
  events: [{ id: "eA", title: "例の予定A", date: DAY, time: "15:00", endTime: "16:00", createdAt: T(add(-5), "11:00") }, { id: "eC", title: "例の予定C", date: add(10), count: true, createdAt: T(add(-5), "11:00") }],
  goals: [{ id: "g1", title: "例の目標A", criterion: "例の目標A", deadline: "2027-03-31", depth: 1, done: false, createdAt: T("2026-10-01", "09:00"), mandala: [cell("単語", true), cell("読書"), null, null, null, null, null, null] },
    { id: "g2", title: "例の目標Z", criterion: "例の目標Z", depth: 1, done: true, doneAt: T(add(-7), "09:00"), createdAt: T("2026-09-01", "09:00") }],
  journal: [{ id: add(-1), date: add(-1), text: "例の日記", createdAt: T(add(-1), "21:00"), updatedAt: T(add(-1), "21:00") }],
  meals: [{ id: "m1", date: DAY, slot: "朝食", text: "カレー", kcal: 500, createdAt: T(DAY, "08:00") }, { id: "m2", date: add(-2), slot: "昼食", text: "うどん", kcal: 400, createdAt: T(add(-2), "12:00") }],
  workouts: [{ id: "w1", date: add(-1), kind: "run", name: "ランニング", km: 5, min: 30, createdAt: T(add(-1), "07:00") }],
  weights: [{ id: add(-1), date: add(-1), kg: 60, createdAt: T(add(-1), "07:00") }],
  subjects: [{ id: "s1", name: "英語", color: "blue", createdAt: 1 }],
  study: [{ id: "st1", date: DAY, subjectId: "s1", minutes: 30, createdAt: T(DAY, "08:30") }],
  routines: [{ id: "r1", name: "例の項目", createdAt: T("2026-10-01", "09:00") }],
  routineDays: [{ id: add(-1), date: add(-1), done: ["r1"] }],
  expenses: [{ id: "x1", date: DAY, kind: "out", category: "食費", amount: 500, memo: "例のメモ", createdAt: T(DAY, "12:00") }],
  settings: [{ id: "woMenu", days: [REST, { theme: "", km: 0, run: "", moves: [["脚", "例の種目", 2, "15回"]] }, REST, REST, REST, REST, REST], notes: [], updatedAt: T("2026-11-13", "09:00") }],
  wxPlace: { lat: 35.68, lon: 139.77, name: "東京", at: 1 },
  browserNoteOk: "1",
};
// signed in to the fake server (o.sync: false, no account at all); its records those here
async function device(b, hash = "home", { sync = true, wx = true, data = DATA, hm = "10:00", ...o } = {}) {
  const p = await phone(b, new Date(`${DAY}T${hm}:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = []; p.wx = 0; p.wxMode = "ok"; p.head = 0;
  const c = p.context();
  if (sync) await c.addInitScript(FAKE);
  await c.addInitScript((sync) => {
    window.__pushServer = "https://push.example.test"; window.__pulls = 0;
    const f = window.__syncRemote;
    if (sync && f) window.__syncRemote = async () => { const r = await f(), pull = r.pull; r.pull = (since) => { window.__pulls++; return pull.call(r, since); }; return r; };
  }, sync);
  await c.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await c.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await c.route(/https:\/\/(firestore|identitytoolkit|securetoken)\.googleapis\.com\/|https:\/\/www\.gstatic\.com\/firebasejs\//, (r) => { p.real.push(r.request().url()); return r.abort(); });
  await c.route(/https:\/\/([a-z-]+\.)?open-meteo\.com\/|https:\/\/[a-z]+\.gsi\.go\.jp\//, async (r) => {
    const u = new URL(r.request().url()), main = u.hostname === "api.open-meteo.com" && u.pathname === "/v1/forecast" && (u.searchParams.get("daily") || "").includes("sunrise");
    if (main) p.wx++;
    if (!main || p.wxMode === "down") return r.fulfill({ status: 500, body: "" });
    if (p.wxMode === "slow") await new Promise((s) => setTimeout(s, 60000));
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(forecast()) }).catch(() => {});
  });
  const kept = { ...data };
  if (!wx) delete kept.wxPlace;
  await seed(p, kept, hash);
  if (sync) {
    await p.evaluate(({ P }) => {
      localStorage.setItem("__fake:server", JSON.stringify({ users: { u1: { email: "a@example.com", pw: "secret1", docs: {} } }, seq: 1e12 }));
      localStorage.setItem("__fake:auth", "u1");
      localStorage.setItem(P + "sync", JSON.stringify({ uid: "u1", owner: "u1", email: "a@example.com", since: 1, pulled: 0, pending: {}, recent: {}, at: 0, error: "", device: "d1" }));
    }, { P });
    await p.reload();
  }
  await p.waitForTimeout(1300);
  p.cdp = await c.newCDPSession(p);
  return p;
}
const touch = (p, type, pts) => p.cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
// a finger put at a point, moved by dx and dy, held there if asked, and let go; what the mark looks like at the end of the move
async function drag(p, at, dx, dy, { steps = 8, hold = 0, up = true } = {}) {
  await touch(p, "touchStart", [at]);
  if (hold) await p.waitForTimeout(hold);
  for (let k = 1; k <= steps; k++) { await touch(p, "touchMove", [{ x: Math.round(at.x + (dx * k) / steps), y: Math.round(at.y + (dy * k) / steps) }]); await p.waitForTimeout(16); }
  const m = await mark(p);
  if (up) await touch(p, "touchEnd", []);
  return m;
}
const mark = (p) => p.evaluate(() => {
  const e = document.getElementById("ptr") || document.getElementById("h2Pull");
  if (!e) return null;
  const c = getComputedStyle(e), r = e.getBoundingClientRect();
  return { op: Number(e.style.opacity || 0), ready: e.classList.contains("ready"), busy: e.classList.contains("busy"), in: e.parentElement.tagName, x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2), color: c.color, bg: c.backgroundColor, turn: getComputedStyle(e.querySelector(".icon")).animationName };
});
const toast = (p) => p.evaluate(() => [...document.querySelectorAll("#status.show, #sheetStatus.show")].map((e) => e.textContent.trim()).filter(Boolean).join(" / "));
const tabNow = (p) => p.evaluate(() => document.documentElement.dataset.tab);
// once the mark has gone again (the refresh over), what was said
async function over(p, max = 6000) {
  for (let t = 0; t < max; t += 100) { await p.waitForTimeout(100); const m = await mark(p); if (m && !m.busy) break; }
  await p.waitForTimeout(150);
  return toast(p);
}
// a record another device has put at the server meanwhile
const elsewhere = (p, s, rec) => p.evaluate(({ s, rec }) => {
  const sv = JSON.parse(localStorage.getItem("__fake:server")); sv.seq += 10000;
  sv.users.u1.docs[`${s}~${rec.id}`] = { s, i: rec.id, j: JSON.stringify(rec), t: Date.now(), from: "d2", st: sv.seq };
  localStorage.setItem("__fake:server", JSON.stringify(sv));
}, { s, rec });
// the pages under つみかさね, each by the way the app has to it; the rest open at their own address
async function goPage(p, key) {
  const press = async (sel) => { await p.evaluate((sel) => document.querySelector(sel).click(), sel); await p.waitForTimeout(600); };
  if (key === "reclist" || key === "recday") { await press('.sum-open[data-kind="meal"]'); if (key === "recday") await press("#recList .rec-day-open, #sec-reclist .rec-day-open"); }
  else if (key === "trash") await press("#trashBtn");
  else if (key === "copies") await press("#copiesBtn");
  else if (key === "sync") await press("#syncBtn");
  else if (key === "tsumiyear") { await press("#tsumiSettings"); await press("#tsumiYears button"); }
  await p.waitForTimeout(500);
  await p.evaluate(() => { scrollTo(0, 0); const f = document.activeElement; if (f && f !== document.body) f.blur(); });
  await p.waitForTimeout(150);
}
const reporter = () => { const r = { fails: 0 }; r.ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) r.fails++; }; return r; };
module.exports = { ...base, launch, DAY, T, add, DATA, device, touch, drag, mark, toast, tabNow, over, elsewhere, goPage, reporter };
