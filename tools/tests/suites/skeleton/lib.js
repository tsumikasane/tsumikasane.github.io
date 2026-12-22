// 骨組みの画面's tests: pullall's device (made-up records of every kind, a weather server of its own), and more: the page held
// at its first lines, as a launch shows it while the app's long script is still on its way, or with a word of it changed;
// and which of the bones' sheets of colour shows at a point there
const base = require("../pullall/lib");
const { URL0, device } = base;
const MAIN = "\n<script>\n(() => {"; // (the app's own script, the last thing in the body)
let text = null;
const page = async () => text || (text = await (await fetch(URL0)).text());
// the app's page answered by the test from now on: cut before its script (how: "cut"), or changed by how(text)
async function serve(p, how) {
  const t = await page();
  const body = how === "cut" ? t.slice(0, t.lastIndexOf(MAIN)) + "\n</body></html>" : how(t);
  await p.unrouteAll({ behavior: "ignoreErrors" });
  await p.route((u) => u.pathname === "/" || u.pathname === "/index.html", (r) => r.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body }));
}
// a device that keeps its bones (a test program's browser has none otherwise), its page answered by the test when it asks
async function open(b, hash, { skel = true, mo = false, ...o } = {}) {
  const p = await device(b, hash, { sync: false, serviceWorkers: "block", ...o });
  await p.addInitScript(({ skel, mo }) => { if (skel) window.__skel = true; if (mo) window.__moForce = true; }, { skel, mo });
  return p;
}
const KEY = "tsumikasane:skel:";
const kept = (p) => p.evaluate((K) => Object.fromEntries(Object.keys(localStorage).filter((k) => k.startsWith(K)).map((k) => [k.slice(K.length), JSON.parse(localStorage.getItem(k))])), KEY);
// the bones on the screen: whether they are up, plain or its own, how many of each; and which sheet shows at each of the
// points given: "b" a card, "i" a bone on it, "" neither
const bones = (p, pts = []) => p.evaluate((pts) => {
  const s = document.getElementById("skel");
  if (!s) return null;
  const st = document.createElement("style"); st.textContent = "#skel, #skel * { pointer-events: auto !important; }"; document.head.append(st);
  const K = [...s.querySelectorAll(".k")], many = K.map((e) => (getComputedStyle(e).clipPath.match(/M/g) || []).length - 1);
  const at = pts.map(([x, y]) => { const on = document.elementsFromPoint(x, y).filter((e) => K.includes(e)); return on.some((e) => e.tagName === "I") ? "i" : on.length ? "b" : ""; });
  st.remove();
  return { def: s.classList.contains("def"), many, at, plain: [...s.querySelectorAll(".sk-def > div:not(.sk-tabs)")].filter((e) => e.getClientRects().length).length };
}, pts);
// the page itself, at its top: its cards (a point inside each, by its left edge), the gaps beside them, and its words (the
// middle of each line that really shows)
const real = (p) => p.evaluate(() => {
  const H = innerHeight, W = innerWidth, sec = document.getElementById("sec-" + document.documentElement.dataset.tab), probe = document.createElement("i");
  probe.style.background = "var(--surface)"; document.body.append(probe); const card = getComputedStyle(probe).backgroundColor; probe.remove();
  const shows = (x, y, e) => { const t = document.elementFromPoint(x, y); return !!t && (e === t || e.contains(t) || t.contains(e)); };
  const cards = [], words = [], rg = document.createRange();
  for (const e of sec.querySelectorAll(".card")) {
    const r = e.getBoundingClientRect(), y = Math.round(Math.min(r.bottom, H) + Math.max(r.top, 0)) / 2;
    if (r.width > 100 && r.height > 40 && r.top < H - 160 && r.bottom > 0 && getComputedStyle(e).backgroundColor === card && shows(r.left + 4, y, e)) cards.push([Math.round(r.left + 4), Math.round(y), Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]);
  }
  const w = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    if (!/\S/.test(w.currentNode.data)) continue;
    rg.selectNodeContents(w.currentNode);
    const e = w.currentNode.parentElement;
    for (const r of rg.getClientRects()) {
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (r.width < 8 || y > H - 110 || y < 60 || x < 4 || x > W - 4 || Number(getComputedStyle(e).opacity) < .3 || !shows(x, y, e)) continue;
      words.push([Math.round(x), Math.round(y), w.currentNode.data.trim().slice(0, 12)]);
    }
  }
  return { cards, words, gaps: cards.filter((c) => c[2] >= 10).map((c) => [c[2] - 6, c[1]]) };
});
module.exports = { ...base, MAIN, page, serve, open, kept, bones, real, KEY };
