// 目標 (the user's call, 2026-12-05: 「目標ページの「絵文字 📚✏️🎓…🎯🏆」をlucideアイコンを使用して」): the goal's 絵文字, each
// drawn with one of Lucide's icons, not as an emoji. The 24 in the chart's 絵文字 (named for VoiceOver: 本, えんぴつ, …), one
// pressed picks it (kept as the same emoji as before) and says 「絵文字を「本」にしました」, pressed again takes it off; the
// heading and the line under it as they were. Before the goal's name on its block, in 今週の時間の配分, ○年の目標, 目標のつながり,
// あと少しの目標 and しばらく進めていない目標, those picked before too: its icon. The 宣言カード (a picture): the icon in
// the goal's colour where the emoji was. Dark: the icons in the text's colour. 320 wide: the icons inside their buttons,
// no sideways scroll; no errors; the real notification server never asked
const fs = require("fs");
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const EMOS = ["📚", "✏️", "🎓", "💼", "💻", "🗣️", "🏃", "💪", "🧘", "🥗", "😴", "❤️", "💰", "🏠", "🧹", "✈️", "🎸", "🎨", "📷", "🌱", "⭐", "🔥", "🎯", "🏆"];
const ICONS = ["book-open", "pencil", "graduation-cap", "briefcase", "laptop", "speech", "sport-shoe", "biceps-flexed", "flower-2", "salad", "bed", "heart", "japanese-yen", "house", "broom", "plane", "guitar", "palette", "camera", "sprout", "star", "flame", "target", "trophy"];
const NAMES = ["本", "えんぴつ", "卒業帽", "かばん", "パソコン", "話す", "運動ぐつ", "力こぶ", "花", "サラダ", "ベッド", "ハート", "お金", "家", "ほうき", "飛行機", "ギター", "パレット", "カメラ", "芽", "星", "炎", "まと", "トロフィー"];
// each goal of the data its emoji, picked before (as kept): what its icon is
const PICKED = { g1: "🗣️", g2: "💼", g3: "🧹", g4: "✏️", g5: "🎨", g6: "🏃", g7: "🏆", g8: "💪" };
const ICON_OF = Object.fromEntries(Object.entries(PICKED).map(([id, e]) => [id, ICONS[EMOS.indexOf(e)]]));
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const goal = async (p, id) => (await ls(p, "goals")).find((g) => g.id === id);
const status = (p) => p.evaluate(() => [document.getElementById("status").textContent, document.getElementById("sheetStatus").textContent].join("｜"));
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, when, su, o = {}) {
  const p = await phone(b, new Date(when), { deviceScaleFactor: 1, acceptDownloads: true, ...o });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  const d = require(`../${su}/data`), goals = d.all();
  for (const g of goals) if (PICKED[g.id]) g.emo = PICKED[g.id];
  const data = { goals, settings: d.settings };
  for (const k of ["todos", "events", "journal"]) if (d[k]) data[k] = d[k];
  await seed(p, data, "goal"); await wait(p, 1000);
  return p;
}
// every goal's icon on the page, by where it is: the goal (its block's or row's data-goal, else its name), the icon, and
// whether it is the icon alone (no letters, an svg of the sprite's symbol, hidden from VoiceOver as the name follows)
const SECTIONS = { list: "#goalList", time: "#goalTimeShare", year: "#goalYear", links: "#goalLinks", near: "#goalNear", stale: "#goalStale" };
const icons = (p) => p.evaluate(({ SECTIONS, EMOS }) => {
  const goals = JSON.parse(localStorage.getItem("tsumikasane:goals") || "[]"), byTitle = new Map(goals.map((g) => [String(g.title).trim(), g.id]));
  const out = {};
  for (const [k, sel] of Object.entries(SECTIONS)) {
    const box = document.querySelector(sel);
    if (!box || box.hidden) continue;
    out[k] = { text: EMOS.filter((e) => box.textContent.includes(e)), marks: [...box.querySelectorAll(".goal-emo")].map((m) => {
      const id = m.closest("[data-goal]")?.dataset.goal || byTitle.get(m.parentElement.textContent.trim()) || "?", svg = m.querySelector("svg.lc");
      const href = svg?.querySelector("use")?.getAttribute("href") || "", sym = href ? document.querySelector(href) : null;
      return { id, icon: href.replace("#lc-", ""), alone: m.children.length === 1 && !m.textContent.trim() && m.getAttribute("aria-hidden") === "true" && !!sym && sym.children.length > 0 };
    }) };
  }
  return out;
}, { SECTIONS, EMOS });
const allRight = (marks) => marks.length > 0 && marks.every((m) => m.alone && m.icon === ICON_OF[m.id]);
(async () => {
  const b = await chromium.launch();
  // 1. the page with the goals of 目標 その11 (11/11): each with the emoji picked before, its icon wherever its name is
  let p = await device(b, "2026-11-11T20:30:00+09:00", "goal11");
  let seen = await icons(p);
  ok(seen.list && allRight(seen.list.marks) && seen.list.marks.length >= 4 && !seen.list.text.length, "1. the goals' blocks: the icon of each before its name, no emoji", seen.list);
  for (const k of ["time", "year", "links"]) ok(seen[k] && allRight(seen[k].marks) && !seen[k].text.length, `1. ${k}: the icon before each name, no emoji`, seen[k]);
  const line = await p.evaluate(() => { const t = [...document.querySelectorAll("#goalList .goal .title")].find((x) => x.textContent.includes("TOEIC")), s = t.querySelector(".goal-emo svg"), r = s.getBoundingClientRect(), f = parseFloat(getComputedStyle(t).fontSize), lh = t.getClientRects()[0];
    const range = document.createRange(); range.selectNodeContents(t); const first = [...range.getClientRects()].find((x) => x.width > 0 && x.left > r.right - 1);
    return { text: t.textContent, size: r.height / f, mid: Math.abs((r.top + r.bottom) / 2 - (first.top + first.bottom) / 2), next: first.left - r.right, colour: getComputedStyle(s).color === getComputedStyle(t).color }; });
  ok(line.text === "TOEIC 800点" && line.size > 0.9 && line.size < 1.2 && line.mid <= 3 && line.next >= 2 && line.next <= 8 && line.colour, "1. TOEIC's block: the icon as tall as its letters, on their line, before them, in their colour", line);
  // 2. its chart: the 24 icons under 絵文字, the one picked pressed; the heading and the line under it as they were
  await p.locator(".goal-open", { hasText: "TOEIC" }).first().click(); await wait(p, 900);
  const pick = await p.evaluate(() => { const box = document.getElementById("mEmo"), bs = [...box.querySelectorAll(".emo-btn")];
    return { group: box.querySelector(".emo-pick")?.getAttribute("aria-label"), names: bs.map((x) => x.getAttribute("aria-label")), icons: bs.map((x) => x.querySelector("svg.lc use")?.getAttribute("href")),
      drawn: bs.every((x) => { const u = x.querySelector("use"), s = u && document.querySelector(u.getAttribute("href")); return x.children.length === 1 && !!s && s.children.length > 0 && x.querySelector("svg").getAttribute("aria-hidden") === "true"; }),
      letters: bs.map((x) => x.textContent).join(""), pressed: bs.filter((x) => x.getAttribute("aria-pressed") === "true").map((x) => x.getAttribute("aria-label")),
      head: box.previousElementSibling?.textContent, foot: box.nextElementSibling?.textContent }; });
  ok(pick.names.length === 24 && J(pick.names) === J(NAMES.map((n) => `絵文字 ${n}`)) && pick.group === "目標の絵文字", "2. 絵文字: 24, each named (本, えんぴつ, …)", pick.names);
  ok(J(pick.icons) === J(ICONS.map((n) => `#lc-${n}`)) && pick.drawn && pick.letters === "", "2. each a Lucide icon of the sprite, no emoji", pick);
  ok(J(pick.pressed) === J(["絵文字 話す"]), "2. the one picked before (🗣️): 話す pressed", pick.pressed);
  ok(pick.head === "絵文字" && pick.foot === "目標のブロックの名前の前に出ます。もう一度押すとはずせます。", "2. the heading and the line under it as they were", pick);
  // 3. 本 pressed: picked (kept as 📚), said; pressed again: taken off; 話す again
  await p.locator('#mEmo .emo-btn[aria-label="絵文字 本"]').click(); await wait(p, 500);
  ok((await goal(p, "g1")).emo === "📚" && (await status(p)).includes("絵文字を「本」にしました"), "3. 本: kept as 📚, said 「絵文字を「本」にしました」", [(await goal(p, "g1")).emo, await status(p)]);
  ok(J(await p.$$eval("#mEmo .emo-btn[aria-pressed=true]", (x) => x.map((b) => b.getAttribute("aria-label")))) === J(["絵文字 本"]), "3. 本 pressed now");
  await p.locator('#mEmo .emo-btn[aria-label="絵文字 本"]').click(); await wait(p, 500);
  ok((await goal(p, "g1")).emo === undefined && (await status(p)).includes("絵文字をはずしました") && !(await p.$("#mEmo .emo-btn[aria-pressed=true]")), "3. 本 again: taken off", [(await goal(p, "g1")).emo, await status(p)]);
  await p.locator('#mEmo .emo-btn[aria-label="絵文字 話す"]').click(); await wait(p, 500);
  ok((await goal(p, "g1")).emo === "🗣️", "3. 話す: kept as 🗣️");
  // 4. 宣言カード: the icon in the goal's colour where the emoji was (no emoji written); its line beside it empty
  await p.evaluate(() => { window.__ft = []; window.__st = 0; const C = CanvasRenderingContext2D.prototype, f = C.fillText, s = C.stroke;
    C.fillText = function (t, ...a) { window.__ft.push(String(t)); return f.call(this, t, ...a); };
    C.stroke = function (...a) { if (a[0] instanceof Path2D) window.__st++; return s.apply(this, a); }; });
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 8000 }).catch(() => null), p.click("#mCard")]);
  const png = dl ? fs.readFileSync(await dl.path()).toString("base64") : "";
  const card = png ? await p.evaluate(async (b64) => {
    const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.drawImage(img, 0, 0);
    const ink = (l, t, w, h) => { const d = x.getImageData(l, t, w, h).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 700) n++; return n; };
    return { w: img.width, icon: ink(120, 208, 88, 88), beside: ink(260, 208, 88, 88), written: window.__ft, strokes: window.__st };
  }, png) : null;
  ok(card && card.w === 1080 && card.icon > 300 && card.beside === 0, "4. 宣言カード: the icon drawn where the emoji was, nothing beside it", card && { w: card.w, icon: card.icon, beside: card.beside });
  ok(card && card.written.includes("わたしの目標") && !card.written.some((t) => EMOS.some((e) => t.includes(e))) && card.strokes >= 3, "4. 宣言カード: no emoji written, the icon's lines stroked", card && { written: card.written, strokes: card.strokes });
  await p.click("#sheetDone"); await wait(p, 500);
  ok(!p.errs.length && !p.real.length, "4. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();
  // 5. あと少しの目標 (目標 その13, 11/14) and しばらく進めていない目標 (目標 その14, 11/15): the icon before each name
  p = await device(b, "2026-11-14T20:30:00+09:00", "goal13");
  seen = await icons(p);
  ok(seen.near && allRight(seen.near.marks) && !seen.near.text.length, "5. あと少しの目標: the icon before each name, no emoji", seen.near);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();
  p = await device(b, "2026-11-15T20:30:00+09:00", "goal14");
  seen = await icons(p);
  ok(seen.stale && allRight(seen.stale.marks) && !seen.stale.text.length, "5. しばらく進めていない目標: the icon before each name, no emoji", seen.stale);
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await p.close();
  // 6. dark: the icons in the text's colour, light on the dark; 7. 320 wide: the 24 inside their buttons, no sideways scroll
  for (const [k, o] of [["6. dark", { colorScheme: "dark" }], ["7. 320 wide", { viewport: { width: 320, height: 640 } }]]) {
    p = await device(b, "2026-11-11T20:30:00+09:00", "goal11", o);
    const blk = await p.evaluate(() => { const t = [...document.querySelectorAll("#goalList .goal .title")].find((x) => x.textContent.includes("TOEIC")); return getComputedStyle(t.querySelector(".goal-emo svg")).color === getComputedStyle(t).color; });
    await p.locator(".goal-open", { hasText: "TOEIC" }).first().click(); await wait(p, 900);
    const r = await p.evaluate(() => { const bs = [...document.querySelectorAll("#mEmo .emo-btn")], box = document.getElementById("mEmo").getBoundingClientRect();
      const rgb = (c) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number), lum = (c) => { const [r, g, b] = rgb(c); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
      const fg = getComputedStyle(document.body).color, cs = bs.map((x) => getComputedStyle(x.querySelector("svg")).color);
      return { same: cs.every((c) => c === fg), light: lum(cs[0]), inside: bs.every((x) => { const a = x.getBoundingClientRect(), s = x.querySelector("svg").getBoundingClientRect(); return s.left >= a.left && s.right <= a.right && s.top >= a.top && s.bottom <= a.bottom && a.left >= box.left && a.right <= box.right; }),
        size: Math.round(bs[0].querySelector("svg").getBoundingClientRect().width), rows: new Set(bs.map((x) => Math.round(x.getBoundingClientRect().top))).size, side: document.documentElement.scrollWidth - innerWidth }; });
    if (k.startsWith("6")) ok(blk && r.same && r.light > 0.7, "6. dark: the icons in the text's colour, light", { blk, ...r });
    else ok(blk && r.inside && r.size === 22 && r.rows === 3 && r.side <= 0, "7. 320 wide: 24 icons in three rows of eight, each inside its button, no sideways scroll", r);
    ok(!p.errs.length && !p.real.length, `${k.split(" ")[0]} no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
