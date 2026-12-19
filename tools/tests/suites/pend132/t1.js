// 保留中の修正案の132〜135 (the user's call, 2026-12-19, 「132,133,134,135をお願い」):
// 132. つみかさね: あの日から's 編集 (green words till then) and メモ's 書く (a grey chip till then) light green capsules (btn tint),
//      the same as リンク's 編集: the same colour and height, 40 tall or more; pressed, they do what they did (the form; the field)
// 133. 記録, 食事 and 勉強's list, 数でしぼる open: 1日の合計で on a line of its own under the two fields, at its own width, its
//      words on one line (drawn upright, a character a line, beside kcal till then); the fields and their units still on one
//      line; 393 and 320 wide, no sideways scroll; it still turns on and off
// 134. カレンダー: the カウントダウン button by 月・週 with no plan ahead: 予定はまだ／ありません on two lines alone, no small
//      カウントダウン over it (カウントダウン over 予定なし till then), read out 「カウントダウン：予定はまだありません。押すと一覧」,
//      inside the bar, 393 and 320 wide; a plan ahead: its name and the days left, as before
// 135. カレンダー: the plan's 繰り返し with no （）: on 2026-12-16 (the 3rd Wednesday) しない・毎日・平日・毎週水曜日・隔週水曜日・
//      毎月16日・毎月第3水曜日・毎年12月16日・間隔を決める…; the one chosen shows the same
// No errors; the real notification server never asked. (The names and plans here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify;
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-19", Y = Date.parse("2026-12-01T09:00:00+09:00");
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const errs = [], real = [];
async function device(b, data, hash, o = {}) {
  const p = await phone(b, at("10:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  // the links' sites never opened here
  await p.context().route("https://example.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<p>例</p>" }));
  await seed(p, data, hash); await wait(p, 1000);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.context().close(); };
const toTsumi = async (p) => { if ((await p.evaluate(() => document.documentElement.dataset.tab)) !== "tsumi") { await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 800); } };
// a button: its words, classes, colour behind it, its words' colour, height, width
const btn = (p, sel) => p.evaluate((sel) => {
  const e = document.querySelector(sel);
  if (!e) return null;
  const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
  return { text: e.textContent.trim(), cls: e.className, bg: cs.backgroundColor, color: cs.color, h: Math.round(r.height), w: Math.round(r.width), fs: cs.fontSize };
}, sel);
const clear = (c) => !c || c === "transparent" || /rgba\(.*,\s*0\)$/.test(c);
const capsule = (x, ref) => !!x && /\bbtn\b/.test(x.cls) && /\btint\b/.test(x.cls) && !/link-btn|chip-btn/.test(x.cls) && !clear(x.bg) && x.h >= 40
  && (!ref || (x.bg === ref.bg && x.color === ref.color && x.h === ref.h && x.fs === ref.fs));

(async () => {
  const b = await chromium.launch();

  // 132. つみかさね's page: リンク (one link), あの日から (one day), メモ (nothing written)
  let p = await device(b, { settings: [{ id: "h5links", items: [{ id: "l1", name: "例のサイト", url: "https://example.com/" }], updatedAt: Y },
    { id: "h5since", items: [{ id: "s1", name: "例の日", date: "2026-12-01" }], updatedAt: Y }] }, "tsumi");
  await toTsumi(p);
  const link = await btn(p, '#tsTiles > .tile[data-tile="h5links"] .h5-edit-btn');
  const since = await btn(p, '#tsTiles > .tile[data-tile="h5since"] .h5-edit-btn');
  const write = await btn(p, '#tsTiles > .tile[data-tile="h4memo"] .h4-memo-write');
  ok(capsule(link), "132. リンク's 編集: the light green capsule (what the two are matched to)", link);
  ok(since && since.text === "編集" && capsule(since, link), "132. あの日から's 編集: a light green capsule, as リンク's (the same colour, words, height)", { since, link });
  ok(write && write.text === "書く" && capsule(write, link), "132. メモ's 書く: a light green capsule, as リンク's", { write, link });
  await p.click('#tsTiles > .tile[data-tile="h5since"] .h5-edit-btn'); await wait(p, 500);
  const form = await p.evaluate(() => ({ name: !!document.getElementById("h5SinceName"), focus: document.activeElement?.id ?? null,
    done: [...document.querySelectorAll('#tsTiles > .tile[data-tile="h5since"] .h5-done')].map((x) => x.textContent) }));
  ok(form.name && form.focus === "h5SinceName" && J(form.done) === J(["完了"]), "132. あの日から's 編集 pressed: the form, as before (名前 ready to type in, 完了)", form);
  await p.click('#tsTiles > .tile[data-tile="h5since"] .h5-done'); await wait(p, 500);
  ok(!!(await btn(p, '#tsTiles > .tile[data-tile="h5since"] .h5-edit-btn')), "132. 完了: 編集 again");
  await p.click('#tsTiles > .tile[data-tile="h4memo"] .h4-memo-write'); await wait(p, 400);
  ok((await p.evaluate(() => document.activeElement?.id ?? null)) === "h4MemoIn", "132. メモ's 書く pressed: the field, ready to type in, as before");
  ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, "132. no sideways scroll");
  await done(p);

  // 133. 記録: 食事 and 勉強's list, 数でしぼる open, 393 and 320 wide
  const RECS = {
    meals: [{ id: "m1", date: DAY, slot: "昼食", text: "例のごはん", kcal: 800, createdAt: T(DAY, "12:15") }],
    study: [{ id: "s1", date: DAY, minutes: 60, note: "英語", createdAt: T(DAY, "09:00") }],
  };
  for (const w of [393, 320]) for (const kind of ["meal", "study"]) {
    p = await device(b, RECS, "records", { viewport: { width: w, height: 852 } });
    await p.locator(`#sumCards .sum-open[data-kind="${kind}"]`).click(); await wait(p, 800);
    await p.click("#rec3NumBtn"); await wait(p, 300);
    const v = await p.evaluate(() => {
      const box = document.getElementById("rec3NumBox"), e = document.getElementById("rec11DayNumBtn"), r = (x) => x.getBoundingClientRect();
      const g = document.createRange(); g.selectNodeContents(e);
      const tops = new Set([...g.getClientRects()].map((x) => Math.round(x.top)));
      const ins = [...box.querySelectorAll("input")].map(r), first = ins[0];
      // the width its words need, measured apart
      const m = e.cloneNode(true); m.removeAttribute("id"); m.style.cssText = "position:absolute;visibility:hidden;width:auto"; document.body.append(m);
      const need = r(m).width; m.remove();
      return { shown: !e.hidden && e.offsetParent !== null, lines: tops.size, h: Math.round(r(e).height), w: Math.round(r(e).width), need: Math.round(need),
        below: r(e).top >= Math.max(...ins.map((x) => x.bottom)) - 0.5, left: Math.round(r(e).left) === Math.round(first.left),
        gap: Math.round(r(e).top - Math.max(...ins.map((x) => x.bottom))), inBox: r(e).right <= r(box).right + 0.5,
        // the two fields and their units (〜 between) on one line, none of them alone on a line of its own
        row: [...box.children].filter((k) => k !== e && k.offsetParent !== null).every((k) => { const c = (r(k).top + r(k).bottom) / 2; return c > first.top && c < first.bottom; }),
        side: document.documentElement.scrollWidth - innerWidth };
    });
    ok(v.shown && v.lines === 1 && v.w >= v.need && v.h <= 48 && v.below && v.left && v.gap >= 0 && v.gap <= 12 && v.inBox && v.row && v.side <= 0,
      `133. ${w} wide, ${kind === "meal" ? "食事" : "勉強"}: 1日の合計で on a line of its own under the fields (they and their units on one line), its words on one line, not squeezed; no sideways scroll`, v);
    await p.click("#rec11DayNumBtn"); await wait(p, 300);
    ok((await p.getAttribute("#rec11DayNumBtn", "aria-pressed")) === "true", `133. ${w} wide, ${kind === "meal" ? "食事" : "勉強"}: pressed, on as before`);
    await done(p);
  }

  // 134. カレンダー: the カウントダウン button with no plan ahead, 393 and 320 wide; a plan ahead
  for (const w of [393, 320]) {
    p = await device(b, {}, "calendar", { viewport: { width: w, height: 852 } });
    const c = await p.evaluate(() => {
      const x = document.getElementById("calCd"), bar = document.getElementById("calViews"), r = (e) => e.getBoundingClientRect();
      const words = x.querySelector(".cal-cd-w"), texts = [];
      const tw = document.createTreeWalker(words, NodeFilter.SHOW_TEXT);
      for (let n = tw.nextNode(); n; n = tw.nextNode()) { const g = document.createRange(); g.selectNodeContents(n); const q = g.getBoundingClientRect(); texts.push({ t: n.textContent, top: Math.round(q.top), right: q.right, left: q.left }); }
      const xr = r(x), br = r(bar);
      return { text: x.textContent, label: x.getAttribute("aria-label"), small: !!x.querySelector("small"), texts,
        inside: xr.left >= br.left - 0.5 && xr.right <= br.right + 0.5 && xr.top >= br.top - 0.5 && xr.bottom <= br.bottom + 0.5 && texts.every((t) => t.left >= xr.left - 0.5 && t.right <= xr.right + 0.5),
        side: document.documentElement.scrollWidth - innerWidth };
    });
    ok(c.text === "予定はまだありません" && !c.small && J(c.texts.map((t) => t.t)) === J(["予定はまだ", "ありません"]) && c.texts[1].top > c.texts[0].top + 6,
      `134. ${w} wide, no plan ahead: 予定はまだ／ありません on two lines alone (no small カウントダウン, no 予定なし)`, c);
    ok(c.label === "カウントダウン：予定はまだありません。押すと一覧", `134. ${w} wide: read out 「カウントダウン：予定はまだありません。押すと一覧」`, c.label);
    ok(c.inside && c.side <= 0, `134. ${w} wide: inside the bar, its words inside it; no sideways scroll`, c);
    await done(p);
  }
  p = await device(b, { events: [{ id: "n1", date: "2026-12-22", time: "13:00", title: "例の予定A", createdAt: Y }] }, "calendar");
  const ahead = await p.evaluate(() => { const x = document.getElementById("calCd"); return { small: x.querySelector("small")?.textContent ?? null, b: x.querySelector("b")?.textContent ?? null, none: !!x.querySelector(".cal-cd-none") }; });
  ok(ahead.small === "例の予定A" && ahead.b === "あと3日" && !ahead.none, "134. a plan ahead: its name and the days left, as before", ahead);
  await done(p);

  // 135. カレンダー: the plan's 繰り返し on 2026-12-16 (a Wednesday, the 3rd)
  p = await device(b, {}, "calendar");
  await p.click("#calAdd"); await wait(p, 700);
  await p.evaluate(() => { const t = document.getElementById("planDate"); t.value = "2026-12-16"; t.dispatchEvent(new Event("input", { bubbles: true })); t.dispatchEvent(new Event("change", { bubbles: true })); });
  await wait(p, 200);
  const opts = await p.evaluate(() => [...document.getElementById("planRepeat").options].map((o) => o.textContent));
  ok(J(opts) === J(["しない", "毎日", "平日", "毎週水曜日", "隔週水曜日", "毎月16日", "毎月第3水曜日", "毎年12月16日", "間隔を決める…"]) && !opts.some((t) => /[（）()]/.test(t)),
    "135. the 繰り返し: no （） (毎週水曜日・隔週水曜日・毎月16日・毎月第3水曜日・毎年12月16日; しない・毎日・平日・間隔を決める… as they were)", opts);
  await p.selectOption("#planRepeat", "weekly"); await wait(p, 200);
  const shown = await p.evaluate(() => document.getElementById("planRepeat").selectedOptions[0].textContent);
  ok(shown === "毎週水曜日", "135. 毎週 chosen: 毎週水曜日 shown", shown);
  await p.selectOption("#planRepeat", "monthlyNth"); await wait(p, 200);
  ok((await p.evaluate(() => document.getElementById("planRepeat").selectedOptions[0].textContent)) === "毎月第3水曜日", "135. 第何週 chosen: 毎月第3水曜日 shown");
  await done(p);

  ok(!errs.length && !real.length, "no page errors; the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
