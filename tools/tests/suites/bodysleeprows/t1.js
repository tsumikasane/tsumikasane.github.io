// からだ: 睡眠's 寝た and 起きた tidied (the user's call, 2026-12-03: 「睡眠の入力ボタン周りの体裁をもっと整えて」), as a plan's
// 開始 and 終了 in the calendar: a row each, its mark (moon, sun) and word on the left and its time a grey capsule on the
// right, lines between, the capsules as wide as each other and lined up with 睡眠's length above them; with no time, --:--
// in grey. The field over its capsule, unseen and as big as a finger needs (44px), with its name for screen readers: a press
// on the capsule is on the field (the time's own picker, as before), the capsule in the tint while it is open, the focus ring
// round it from the keyboard. A time changed is kept and shown, the length with it; emptied, --:-- and —. A day with
// nothing yet: both --:--, no words under them. At 320 wide, each capsule still beside its word; in the dark, the capsule
// grey on the card. No page errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const D = require("../r34/data");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const bday = async (p, d) => (await ls(p, "bodyDays")).find((x) => x.id === d);
const wait = (p, ms) => p.waitForTimeout(ms);
const flat = (s) => (s ?? "").replace(/[\s  ]+/g, "");
// a time put in, and the field let go (its capsule out of the tint, as once its picker is closed)
const setTime = async (p, sel, v) => { await p.fill(sel, v); await p.dispatchEvent(sel, "change"); await p.evaluate(() => document.activeElement?.blur()); await wait(p, 400); };
const WHEN = new Date("2026-11-11T07:40:00+09:00");
const look = (p) => p.evaluate(() => {
  const box = document.getElementById("bd2Daily"), r = (n) => n?.getBoundingClientRect();
  const css = (n, k) => (n ? getComputedStyle(n)[k] : null);
  const lines = [...box.querySelectorAll(".bd2-sleep-line")].map((l) => {
    const pill = l.querySelector(".bd2-sleep-pill"), f = pill?.querySelector("input"), lr = r(l), pr = r(pill), fr = r(f), name = l.querySelector(".bd2-sleep-name");
    return { word: name?.innerText.trim(), mark: name?.querySelector("svg use")?.getAttribute("href"), time: pill?.querySelector(".bd2-sleep-t")?.textContent, none: pill?.classList.contains("none"),
      id: f?.id, type: f?.type, label: f?.getAttribute("aria-label"), opacity: css(f, "opacity"),
      covers: !!(pr && fr && fr.left <= pr.left + .5 && fr.right >= pr.right - .5 && fr.top <= pr.top + .5 && fr.bottom >= pr.bottom - .5), reach: fr ? Math.round(fr.height) : 0,
      h: Math.round(lr.height), beside: !!(pr && pr.top >= lr.top - .5 && pr.bottom <= lr.bottom + .5 && r(name).top < pr.bottom && r(name).bottom > pr.top),
      w: pr ? Math.round(pr.width) : 0, right: pr ? Math.round(pr.right) : 0, line: css(l, "borderTopWidth"), color: css(pill, "color"), bg: css(pill, "backgroundColor") };
  });
  const v = box.querySelector(".bd2-sleep-v"), note = box.querySelector(".bd2-sleep-note");
  return { head: box.querySelector(".bd2-sec-head")?.textContent, v: v?.textContent, vRight: Math.round(r(v).right), note: note && !note.hidden ? note.textContent : "",
    lines, old: !!box.querySelector(".bd2-sleep-row"), card: css(box, "backgroundColor"), cardRight: Math.round(r(box).right - parseFloat(css(box, "paddingRight"))),
    wide: document.documentElement.scrollWidth > innerWidth || box.scrollWidth > box.clientWidth + 1 };
});
const rgb = (p, name) => p.evaluate((name) => { const s = document.createElement("span"); s.style.color = `var(${name})`; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; }, name);
const lum = (c) => { const [r, g, b] = (c.match(/\d+(\.\d+)?/g) || []).map(Number); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; };
async function device(b, o = {}, data = { weights: D.weights(), bodyDays: D.bodyDays(), settings: D.settings() }) {
  const p = await phone(b, WHEN, { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => { p.real.push(x.request().url()); return x.abort(); });
  await seed(p, data, "sleep"); await wait(p, 1000);
  await p.locator("#bd2Daily").scrollIntoViewIfNeeded(); await wait(p, 200);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  // 1. last night (00:30 → 06:30): 寝た then 起きた, a row each, its mark and word, its time in its capsule
  let s = await look(p);
  const [bed, wake] = s.lines;
  ok(s.lines.length === 2 && bed.word === "寝た" && wake.word === "起きた" && bed.mark === "#i-moon" && wake.mark === "#i-sun", "1a. a row each: 寝た (moon), then 起きた (sun)", s.lines.map((l) => [l.word, l.mark]));
  ok(bed.time === "00:30" && wake.time === "06:30" && !bed.none && !wake.none, "1b. each time in its capsule: 00:30, 06:30", [bed.time, wake.time]);
  ok(s.head === "睡眠" && flat(s.v) === "6時間" && s.note.startsWith("この7日の平均"), "1c. 睡眠 and its length above them, the week's mean under them, as before", [s.head, s.v, s.note]);
  ok(!s.old && bed.beside && wake.beside && bed.h >= 44 && wake.h >= 44, "1d. no word over its field side by side (as before); each capsule beside its word, the rows 44px and more", { old: s.old, bed, wake });
  ok(Math.abs(bed.w - wake.w) <= 1 && Math.abs(bed.right - wake.right) <= 1 && Math.abs(bed.right - s.vRight) <= 1 && Math.abs(bed.right - s.cardRight) <= 1, "1e. the capsules as wide as each other, lined up with the length and the card's edge", { w: [bed.w, wake.w], right: [bed.right, wake.right], v: s.vRight, card: s.cardRight });
  ok(parseFloat(bed.line) === 0 && parseFloat(wake.line) > 0, "1f. a line between the rows", [bed.line, wake.line]);
  ok(bed.id === "bd2Bed" && wake.id === "bd2Wake" && bed.type === "time" && wake.type === "time" && bed.label === "寝た時刻" && wake.label === "起きた時刻", "1g. the fields kept: bd2Bed and bd2Wake, times, with their names", [bed.id, wake.id, bed.label, wake.label]);
  ok(bed.covers && wake.covers && bed.opacity === "0" && wake.opacity === "0" && bed.reach >= 44 && wake.reach >= 44, "1h. each field over its capsule, unseen, 44px and more to press", { bed: [bed.covers, bed.opacity, bed.reach], wake: [wake.covers, wake.opacity, wake.reach] });
  await p.locator("#bd2Daily").screenshot({ path: out + "/bodysleeprows.png" });
  // 2. the 寝た capsule pressed: on its field (its picker), the capsule in the tint while it is open
  await p.locator(".bd2-sleep-pill").first().click(); await wait(p, 300);
  const accent = await rgb(p, "--accent");
  s = await look(p);
  ok(await p.evaluate(() => document.getElementById("timeDlg")?.open && document.getElementById("timeTitle").textContent === "寝た時刻") && s.lines[0].color === accent && s.lines[1].color !== accent, "2. the capsule pressed: its time on the wheels, the capsule in the tint", { active: await p.evaluate(() => document.activeElement?.id), color: s.lines[0].color, accent });
  await p.keyboard.press("Escape"); await p.evaluate(() => document.activeElement?.blur()); await wait(p, 200);
  // 3. a time changed: kept, in its capsule, the length with it
  await setTime(p, "#bd2Bed", "23:00");
  s = await look(p);
  ok((await bday(p, "2026-11-11"))?.bed === "23:00" && s.lines[0].time === "23:00" && flat(s.v) === "7時間30分", "3. 寝た 23:00: kept, in its capsule, 7時間30分", [(await bday(p, "2026-11-11"))?.bed, s.lines[0].time, s.v]);
  // 4. 起きた emptied: --:-- in grey, the length —
  await setTime(p, "#bd2Wake", "");
  s = await look(p);
  const muted = await rgb(p, "--muted");
  ok(!(await bday(p, "2026-11-11"))?.wake && s.lines[1].time === "--:--" && s.lines[1].none && s.lines[1].color === muted && s.v === "—", "4. 起きた emptied: --:-- in grey, the length —", [s.lines[1], s.v]);
  await setTime(p, "#bd2Wake", "06:30");
  s = await look(p);
  ok(s.lines[1].time === "06:30" && !s.lines[1].none && s.lines[1].color !== muted, "4a. put in again: 06:30, not grey", s.lines[1]);
  // 5. from the keyboard: Shift+Tab from 起きた onto 寝た's field (the first on 睡眠's part, 2026-12-28), the ring round its capsule
  // (the field's own clock button comes first from this side, with no ring, as before: on to the time itself)
  const onBed = () => p.evaluate(() => document.activeElement?.id === "bd2Bed" && document.activeElement.matches(":focus-visible"));
  await p.focus("#bd2Wake"); for (let i = 0; i < 4 && !(await onBed()); i++) { await p.keyboard.press("Shift+Tab"); await wait(p, 200); }
  const ring = await p.evaluate(() => { const f = document.activeElement, pill = f?.closest(".bd2-sleep-pill"); return { id: f?.id, style: pill ? getComputedStyle(pill).outlineStyle : null, w: pill ? getComputedStyle(pill).outlineWidth : null }; });
  ok(ring.id === "bd2Bed" && ring.style === "solid" && parseFloat(ring.w) >= 2, "5. Shift+Tab from 起きた: 寝た's field, the ring round its capsule", ring);
  await p.evaluate(() => document.activeElement?.blur());
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  // 6. a day with nothing yet: both --:--, no length, no words under them
  const q = await device(b, {}, { weights: D.weights(), settings: D.settings() });
  s = await look(q);
  ok(s.lines.length === 2 && s.lines.every((l) => l.time === "--:--" && l.none) && s.v === "—" && !s.note, "6. nothing yet: both --:--, the length —, no words under them", { lines: s.lines.map((l) => l.time), v: s.v, note: s.note });
  await q.locator("#bd2Daily").screenshot({ path: out + "/bodysleeprows-none.png" });
  ok(!q.errs.length && !q.real.length, "6. no page errors there", { errs: q.errs, real: q.real });
  // 7. at 320 wide: each capsule beside its word, no sideways scroll
  const n = await device(b, { viewport: { width: 320, height: 700 } });
  s = await look(n);
  ok(!s.wide && s.lines.every((l) => l.beside) && Math.abs(s.lines[0].right - s.cardRight) <= 1, "7. at 320 wide: each capsule beside its word, no sideways scroll", { wide: s.wide, lines: s.lines.map((l) => l.beside) });
  await n.locator("#bd2Daily").screenshot({ path: out + "/bodysleeprows-320.png" });
  ok(!n.errs.length && !n.real.length, "7. no page errors there", { errs: n.errs, real: n.real });
  // 8. in the dark: the capsule grey on the card, its time light
  const k = await device(b, { colorScheme: "dark" });
  s = await look(k);
  ok(s.lines[0].bg !== s.card && s.lines[0].bg !== "rgba(0, 0, 0, 0)" && lum(s.lines[0].color) > 0.8, "8. in the dark: the capsule grey on the card, its time light", { bg: s.lines[0].bg, card: s.card, color: s.lines[0].color });
  await k.locator("#bd2Daily").screenshot({ path: out + "/bodysleeprows-dark.png" });
  ok(!k.errs.length && !k.real.length, "8. no page errors there", { errs: k.errs, real: k.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
