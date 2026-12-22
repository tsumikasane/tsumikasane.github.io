// つみかさね's settings (the user's calls, 2026-12-22): 「「＋時刻を追加」ボタンを薄緑色のボタンに修正して」, the same for
// 「7日・30日・100日チャレンジをはじめる」 (three) and 記念日's 「＋登録する」: each a light green capsule (案B, btn tint: the
// accent on its tint at 13%, bold), 40 tall with a 44 reach, round, its words whole; and 「「ToDo 日記 食事 運動 勉強
// ルーティーン からだ 家計簿 目標」のボタンを箇条書きに配置して」: きょう・あしたのめあて's nine kinds a list, the ・ before each, one
// a line, to the left. Each does as before: a time added (three at most), a challenge begun, a 記念日 put in, a kind picked
// and taken off. お知らせ off: 時刻を追加 pale, not to be pressed. 320 wide and dark: the same, no sideways scroll. No
// errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-22", NEXT = "2026-12-23", T = (hm) => Date.parse(`${DAY}T${hm}:00+09:00`);
const KINDS = ["ToDo", "日記", "食事", "運動", "勉強", "ルーティーン", "からだ", "家計簿", "目標"];
const rem = (on = true) => ({ settings: [{ id: "recRemind", on, kinds: ["journal"], times: ["21:00"], updatedAt: 1 }], weights: [{ id: DAY, date: DAY, kg: 60, createdAt: T("07:00") }] });
const setting = (p, id) => p.evaluate(({ P, id }) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === id) || null, { P, id });
// a button as it's drawn: its words, colours, size, reach, corners, whether its words are whole
const btns = (p, sel) => p.evaluate((sel) => {
  const R = Math.round, probe = document.createElement("i"); probe.style.color = "var(--accent)"; document.getElementById("daySheet").append(probe); const accent = getComputedStyle(probe).color; probe.remove();
  return [...document.querySelectorAll(sel)].map((b) => {
    const q = b.getBoundingClientRect(), s = getComputedStyle(b), af = getComputedStyle(b, "::after"), card = b.closest(".card, form").getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(b); const t = rg.getBoundingClientRect();
    return { words: b.textContent.trim(), cls: b.className, accent, color: s.color, bg: s.backgroundColor, weight: Number(s.fontWeight), h: R(q.height), reach: R(q.height - parseFloat(af.top || 0) - parseFloat(af.bottom || 0)), op: Number(s.opacity), off: b.disabled,
      round: parseFloat(s.borderTopLeftRadius) >= Math.min(q.height / 2, 20) - 1, left: R(q.left), top: R(q.top), bottom: R(q.bottom), whole: t.left >= q.left - 0.5 && t.right <= q.right + 0.5 && t.top >= q.top - 0.5 && t.bottom <= q.bottom + 0.5, inside: q.left >= card.left && q.right <= card.right };
  });
}, sel);
const tint = (x) => !!x && /\bbtn\b/.test(x.cls) && /\btint\b/.test(x.cls) && x.color === x.accent && /[ ,]0\.13\)$/.test(x.bg) && x.weight >= 600 && x.h >= 40 && x.reach >= 44 && x.round && x.whole && x.inside;
const aims = (p) => p.evaluate(() => {
  const ul = document.getElementById("ts8AimKinds"), card = ul.closest(".card").getBoundingClientRect(), R = Math.round;
  return { tag: ul.tagName, label: ul.getAttribute("aria-label"), rows: [...ul.children].map((li) => {
    const b = li.querySelector("button"), q = (b || li).getBoundingClientRect(), l = li.getBoundingClientRect(), n = document.createRange(); n.selectNodeContents(b || li); const t = n.getBoundingClientRect();
    return { li: li.tagName, words: li.textContent.trim(), dot: getComputedStyle(li, "::before").content, on: b?.getAttribute("aria-pressed"), left: R(q.left), top: R(q.top), bottom: R(q.bottom), h: R(q.height), liL: R(l.left), w: R(q.width), liW: R(l.width), whole: t.left >= q.left && t.right <= q.right, inside: q.right <= card.right };
  }) };
});
const listed = (a) => a.tag === "UL" && !!a.label && JSON.stringify(a.rows.map((r) => r.words)) === JSON.stringify(KINDS) && a.rows.every((r, i) => r.li === "LI" && r.dot === '"・"' && r.left > r.liL + 8 && r.left === a.rows[0].left && r.w < r.liW - 60 && r.h >= 32 && r.whole && r.inside
  && (i === 0 || r.top - a.rows[i - 1].bottom >= 4));
const side = (p) => p.evaluate(() => { const s = document.getElementById("daySheet"); return Math.max(document.documentElement.scrollWidth - innerWidth, s.scrollWidth - s.clientWidth); });
async function device(b, data, o = {}) {
  const p = await phone(b, new Date(`${DAY}T14:15:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.route("https://push.example.test/**", (r) => r.fulfill({ status: 404, body: "" }));
  await p.route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "tsumi"); await p.waitForTimeout(700);
  await p.click("#tsumiSettings"); await p.waitForTimeout(900);
  return p;
}
(async () => {
  const b = await chromium.launch(), all = [];
  const p = await device(b, rem()); all.push(p);
  // 1. ＋時刻を追加
  let x = (await btns(p, "#recRemindTimes .rec-remind-add"))[0];
  ok(tint(x) && x.words === "時刻を追加" && x.op === 1 && !x.off, "1a. ＋時刻を追加: a light green capsule", x);
  await p.click("#recRemindTimes .rec-remind-add"); await p.waitForTimeout(300);
  ok(JSON.stringify((await setting(p, "recRemind"))?.times) === '["12:00","21:00"]' && tint((await btns(p, "#recRemindTimes .rec-remind-add"))[0]), "1b. pressed: a time more, as before", await setting(p, "recRemind"));
  await p.click("#recRemindTimes .rec-remind-add"); await p.waitForTimeout(300);
  ok((await setting(p, "recRemind"))?.times.length === 3 && !(await p.$("#recRemindTimes .rec-remind-add")), "1c. three: no more to add, as before", await setting(p, "recRemind"));
  // 2. the challenge's three
  let l = await btns(p, "#tsumiChal .ts-chal-acts button");
  ok(JSON.stringify(l.map((y) => y.words)) === '["7日チャレンジをはじめる","30日チャレンジをはじめる","100日チャレンジをはじめる"]' && l.every(tint) && l.every((y, i) => i === 0 || (y.top - l[i - 1].bottom >= 4 && y.left === l[0].left)), "2a. 7日・30日・100日チャレンジをはじめる: light green capsules, one a line, room between", l);
  await p.click("#tsumiChal .ts-chal-acts button:nth-child(2)"); await p.waitForTimeout(400);
  const ch = await setting(p, "tsumiChallenge");
  ok(ch?.cur?.days === 30 && ch?.cur?.start === DAY && !(await p.$("#tsumiChal .ts-chal-acts")), "2b. 30日 pressed: begun today, as before", ch);
  // 3. 記念日's ＋登録する
  x = (await btns(p, "#tsumiAnnivForm button[type=submit]"))[0];
  ok(tint(x) && x.words === "登録する", "3a. ＋登録する: a light green capsule", x);
  await p.click("#tsumiAnnivForm button[type=submit]"); await p.waitForTimeout(300);
  ok((await p.textContent("#tsumiAnnivFoot")) === "名前を入れてください。" && !(await setting(p, "tsumiAnniv")), "3b. pressed with nothing in: 名前を入れてください。, as before", await p.textContent("#tsumiAnnivFoot"));
  await p.fill("#tsumiAnnivName", "例の記念日"); await p.fill("#tsumiAnnivDay", "2020-04-01"); await p.click("#tsumiAnnivForm button[type=submit]"); await p.waitForTimeout(400);
  ok((await p.isVisible("#tsumiAnnivList")) && (await p.textContent("#tsumiAnnivList")).includes("例の記念日"), "3c. a name and a day: put in, as before", await p.textContent("#tsumiAnnivList"));
  // 4. めあて's kinds
  let a = await aims(p);
  ok(listed(a) && a.rows.every((r) => r.on === "false"), "4a. めあて's nine kinds: a list, the ・ before each, one a line, to the left", a);
  await p.locator("#ts8AimKinds button", { hasText: "ルーティーン" }).click(); await p.waitForTimeout(300);
  a = await aims(p);
  ok(listed(a) && a.rows.filter((r) => r.on === "true").map((r) => r.words).join() === "ルーティーン" && JSON.stringify((await setting(p, "tsumiAims"))?.days?.[NEXT]) === '["routine"]', "4b. ルーティーン pressed: picked for tomorrow, the list as it was", a.rows.map((r) => [r.words, r.on]));
  await p.locator("#ts8AimKinds button", { hasText: "ルーティーン" }).click(); await p.waitForTimeout(300);
  ok((await aims(p)).rows.every((r) => r.on === "false"), "4c. pressed again: taken off");
  ok((await side(p)) <= 0, "5. no sideways scroll", await side(p));
  // 6. お知らせ off: 時刻を追加 pale and still
  const q = await device(b, rem(false)); all.push(q);
  x = (await btns(q, "#recRemindTimes .rec-remind-add"))[0];
  ok(tint(x) && x.off && x.op < 0.6, "6. お知らせ off: 時刻を追加 pale, not to be pressed", x);
  // 7. 320 wide and dark
  const s = await device(b, rem(), { viewport: { width: 320, height: 700 }, colorScheme: "dark" }); all.push(s);
  l = [...await btns(s, "#recRemindTimes .rec-remind-add"), ...await btns(s, "#tsumiChal .ts-chal-acts button"), ...await btns(s, "#tsumiAnnivForm button[type=submit]")]; a = await aims(s);
  ok(l.length === 5 && l.every(tint) && listed(a) && (await side(s)) <= 0, "7. 320 wide and dark: the same five capsules and list, whole inside their cards; no sideways scroll", { l, a, side: await side(s) });
  for (const y of all) ok(!y.errs.length && !y.real.length, "no errors; the real notification server never asked", { errs: y.errs, real: y.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
