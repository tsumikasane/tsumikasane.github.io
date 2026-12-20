// はじめての設定と使い方's tests, what they share: a phone that asks for the setup (window.__onboard: a browser driven by a
// program gets none without it, so the other suites are as they were), 同期's fake server in place of Firebase
// (sync1/fake.js: accounts and their records in this page's localStorage), a fake notification server that keeps
// nothing (404: never the real one, whose requests are counted), the phone's own say on notifications stubbed ("default"
// till asked, then `grant`), and 国土地理院's place search answered with made-up places (Open-Meteo's: out of reach)
const { URL0, P, at, phone } = require("./lib");
const FAKE = require("../sync1/fake");
const DAY = "2026-12-20";
const J = JSON.stringify;
const wait = (p, ms = 350) => p.waitForTimeout(ms);
async function device(b, o = {}) {
  const { onboard = true, grant = "granted", ...opts } = o;
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...opts });
  p.real = []; p.calls = []; p.geo = [];
  const c = p.context();
  await c.addInitScript(FAKE);
  await c.addInitScript(({ onboard, grant }) => {
    if (onboard) window.__onboard = true;
    let perm = "default"; window.__asked = 0;
    window.Notification = class { static get permission() { return perm; } static requestPermission() { window.__asked++; perm = grant; return Promise.resolve(perm); } };
  }, { onboard, grant });
  await c.route("https://push.example.test/**", (r) => { p.calls.push(`${r.request().method()} ${new URL(r.request().url()).pathname}`); return r.fulfill({ status: 404, body: "" }); });
  await c.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await c.route("https://msearch.gsi.go.jp/**", (r) => { p.geo.push(r.request().url()); return r.fulfill({ status: 200, contentType: "application/json", body: J([{ geometry: { coordinates: [139.7, 35.6] }, properties: { title: "例の場所A" } }, { geometry: { coordinates: [135.5, 34.7] }, properties: { title: "例の場所B" } }]) }); });
  await c.route("https://*.open-meteo.com/**", (r) => r.fulfill({ status: 500, body: "" }));
  return p;
}
// the app opened with these kept: the app's own (under its name) and the fake server's (its accounts, who is signed in)
async function open(p, data = {}, raw = {}, hash = "home") {
  await p.goto(URL0);
  await p.evaluate(({ data, raw, P }) => {
    localStorage.clear();
    for (const [k, v] of Object.entries(data)) localStorage.setItem(P + k, JSON.stringify(v));
    for (const [k, v] of Object.entries(raw)) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
  }, { data, raw, P });
  await p.goto(URL0 + "#" + hash); await p.reload(); await wait(p, 900);
}
const again = async (p, hash = "home") => { await p.goto(URL0 + "#" + hash); await p.reload(); await wait(p, 900); };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "null"), { P, k });
const flag = (p) => ls(p, "onb");
const setting = async (p, id) => ((await ls(p, "settings")) || []).find((x) => x.id === id) || null;
const server = (p) => p.evaluate(() => JSON.parse(localStorage.getItem("__fake:server") || "null"));
const signedIn = (p) => p.evaluate(() => localStorage.getItem("__fake:auth"));
// the setup as it stands: open or not, its step's name, the words at its foot, its buttons
const st = (p) => p.evaluate(() => {
  const $ = (id) => document.getElementById(id), seen = (e) => !!e && !e.hidden && e.getClientRects().length > 0, d = $("obDlg"), say = $("obSay");
  // which step of how many: "n / N" at its head (the bar under it only shows how far)
  const m = ($("obCount")?.textContent || "").match(/(\d+)\s*\/\s*(\d+)/) || [];
  return { open: d.open, tour: $("obTour").open, title: $("obTitle").textContent.trim(), say: seen(say) ? say.textContent.trim() : "", quiet: say.classList.contains("quiet"),
    back: seen($("obBack")), next: $("obNext").textContent.trim(), ghost: $("obNext").classList.contains("ghost"), alt: seen($("obAlt")) ? $("obAlt").textContent.trim() : "",
    dots: +m[2] || 0, at: +m[1] || 0, group: seen($("obGroup")) ? $("obGroup").textContent.trim() : "", where: seen($("obWhere")) ? $("obWhere").textContent.trim() : "",
    main: $("obMain").innerText.replace(/\s+/g, " ").trim(),
    tab: document.documentElement.dataset.tab, toast: $("status").classList.contains("show") ? $("status").textContent.trim() : "" };
});
// the tour as it stands: its chapter, title, words, "n / m", its buttons, and (the 目次) the chapters listed
const tip = (p) => p.evaluate(() => {
  const $ = (id) => document.getElementById(id), seen = (e) => !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
  return { open: $("obTour").open, ch: seen($("obTipCh")) ? $("obTipCh").textContent.trim() : "", title: $("obTipTitle").textContent.trim(), text: $("obTipText").innerText.replace(/\s+/g, " ").trim(),
    count: $("obTipCount").textContent.trim(), next: $("obTourNext").textContent.trim(), end: seen($("obTourEnd")) ? $("obTourEnd").textContent.trim() : "", back: seen($("obTourBack")),
    toc: seen($("obTourToc")), try: seen($("obTourTry")), hole: seen($("obHole")), list: seen($("obTipList")) ? [...$("obTipList").querySelectorAll("button")].map((x) => (x.querySelector(".t") || x).textContent.trim()) : [],
    resume: seen($("obResume")), tab: document.documentElement.dataset.tab };
});
// the lit spot sits on `sel` (within 6px) and the words do not cover it
const lit = (p, sel) => p.evaluate((sel) => {
  const t = document.querySelector(sel), h = document.getElementById("obHole"), w = document.getElementById("obTip");
  if (!t || !h) return "none"; const a = t.getBoundingClientRect(), b = h.getBoundingClientRect(), c = w.getBoundingClientRect();
  if (Math.abs(a.left - b.left) > 6 + 8 || Math.abs(a.top - b.top) > 6 + 8 || b.width < a.width - 2) return `off ${Math.round(a.left)},${Math.round(a.top)} vs ${Math.round(b.left)},${Math.round(b.top)}`;
  if (c.bottom > b.top + 2 && c.top < b.bottom - 2 && c.right > b.left + 2 && c.left < b.right - 2) return "covered";
  return "ok";
}, sel);
const next = async (p, ms = 400) => { await p.click("#obNext"); await wait(p, ms); };
const seen = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); return !!e && !e.hidden && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden"; }, sel);
const rect = (p, sel) => p.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; }, sel);
// a radio of the setup's (a capsule: the input itself is under its words)
const pick = (p, name, v) => p.evaluate(({ name, v }) => { const i = document.querySelector(`#obDlg input[name="${name}"][value="${v}"]`); i.checked = true; i.dispatchEvent(new Event("change", { bubbles: true })); }, { name, v });
module.exports = { URL0, P, DAY, J, wait, device, open, again, ls, flag, setting, server, signedIn, st, tip, lit, next, seen, rect, pick, T: (d, hm) => Date.parse(`${d}T${hm}:00+09:00`) };
