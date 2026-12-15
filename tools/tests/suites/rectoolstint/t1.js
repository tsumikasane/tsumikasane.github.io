// つみかさね's 記録 page, the row of 数でしぼる, 期間・曜日でしぼる, 記録のない日も出す, 選んで削除, 時間帯でしぼる and the
// rest that come and go in it (ここまでの合計, 名前ごとに見る…): each a light green capsule (the user's call, 2026-12-14:
// 「全部そうして」 on seeing them so). On each kind: btn tint, the accent's colour on its tint, as long as its words, the row
// to the left with 「○○のページを開く」, 40 tall with a 44 reach, its words whole, none on another. Pressed, as before
// (数でしぼる's box, 記録のない日を出す・出さない, 選んで削除・選ぶのをやめる); ここまでの合計 on, a solid green capsule, still
// round. 日付へ移る・古い順にする above light green capsules too (2026-12-15). The same at 320 wide, dark. No sideways scroll; no errors; the real
// notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-14";
const T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`);
const JDAYS = ["2026-12-13", "2026-12-12", "2026-12-10", "2026-12-08"], JTEXT = ["例のメモ", "例のメモB", "ストレッチをした", "読書を少し"];
const DATA = {
  journal: JDAYS.map((d, i) => ({ id: d, date: d, text: JTEXT[i], createdAt: T(d, "21:00") })),
  study: [{ id: "s1", date: "2026-12-13", minutes: 60, note: "単語", createdAt: T("2026-12-13", "20:00") },
    { id: "s2", date: "2026-12-12", minutes: 30, note: "単語", createdAt: T("2026-12-12", "20:00") }],
};
const FIVE = ["数でしぼる", "期間・曜日でしぼる", "記録のない日も出す", "選んで削除", "時間帯でしぼる"];
const wait = (p, ms) => p.waitForTimeout(ms);
const toList = async (p) => {
  await p.click('.menu button[data-tab="tsumi"]'); await wait(p, 800);
  await p.locator('#sumCards .sum-open[data-kind="journal"]').click(); await wait(p, 800);
};
const pick = async (p, label) => {
  await p.evaluate((label) => [...document.querySelectorAll("#rec6Kinds button")].find((x) => x.textContent === label)?.click(), label);
  await wait(p, 600);
};
const press = async (p, words) => {
  await p.evaluate((words) => [...document.querySelectorAll(".rec3-tools button")].find((x) => x.textContent.trim() === words && x.getClientRects().length)?.click(), words);
  await wait(p, 600);
};
// the row's buttons (classes, colours, size, reach, roundness, words whole, where), the page button's left, overlaps
const look = (p) => p.evaluate(() => {
  const R = Math.round, probe = document.createElement("span"); document.body.append(probe);
  probe.style.color = "var(--accent)"; const accent = getComputedStyle(probe).color;
  probe.style.color = "var(--accent-ink)"; probe.style.background = "var(--accent-fill)"; const ink = getComputedStyle(probe).color, fill = getComputedStyle(probe).backgroundColor;
  probe.remove();
  const box = (b) => {
    const r = b.getBoundingClientRect(), cs = getComputedStyle(b), af = getComputedStyle(b, "::after");
    const g = document.createRange(); g.selectNodeContents(b); const q = g.getBoundingClientRect();
    return { text: b.textContent.trim(), cls: b.className, color: cs.color, bg: cs.backgroundColor, pressed: b.getAttribute("aria-pressed"), expanded: b.getAttribute("aria-expanded"),
      top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: R(r.height), reach: R(r.height - parseFloat(af.top || 0) - parseFloat(af.bottom || 0)),
      round: parseFloat(cs.borderTopLeftRadius) >= Math.min(r.height / 2, 20) - 1, fits: Math.abs(r.width - q.width - 32) <= 2,
      cut: q.left < r.left - 0.5 || q.right > r.right + 0.5 || q.top < r.top - 0.5 || q.bottom > r.bottom + 0.5, inView: r.left >= 0 && r.right <= innerWidth };
  };
  const bs = [...document.querySelectorAll(".rec3-tools button")].filter((x) => x.getClientRects().length).map(box);
  let overlap = 0, tight = 0;
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i], c = bs[j], sameLine = Math.abs(a.top - c.top) < 2;
    if (a.left < c.right - 0.5 && c.left < a.right - 0.5 && a.top < c.bottom - 0.5 && c.top < a.bottom - 0.5) overlap++;
    else if (sameLine ? Math.min(Math.abs(c.left - a.right), Math.abs(a.left - c.right)) < 4 : Math.min(Math.abs(c.top - a.bottom), Math.abs(a.top - c.bottom)) < 4) tight++;
  }
  const page = document.getElementById("recListPage")?.getBoundingClientRect();
  const firstLeft = bs.length ? Math.min(...bs.map((b) => b.left)) : null;
  const above = [...document.querySelectorAll("#rec2Tools button, #rec2Tools label")].filter((x) => x.getClientRects().length).map((x) => ({ text: x.textContent.trim(), cls: x.className }));
  return { accent, ink, fill, bs, overlap, tight, aligned: !!page && firstLeft !== null && Math.abs(firstLeft - page.left) <= 1, above,
    numBox: !document.getElementById("rec3NumBox").hidden, wide: document.documentElement.scrollWidth > innerWidth };
});
// (the tint read as rgba(…, 0.13) or color(srgb … / 0.13): the accent at 13%)
const tint = (x, g) => x.color === g.accent && x.bg !== x.color && /[ ,]0\.13\)$/.test(x.bg);
const capsule = (x, g) => !!x && tint(x, g) && /\bbtn\b/.test(x.cls) && /\btint\b/.test(x.cls) && !/link-btn|chip-btn/.test(x.cls)
  && x.h >= 40 && x.reach >= 44 && x.round && x.fits && !x.cut && x.inView;
const solid = (x, g) => !!x && x.bg === g.fill && x.color === g.ink && x.round && x.h >= 40 && /\btint\b/.test(x.cls);
const find = (g, words) => g.bs.find((b) => b.text === words);
async function device(b, size, dark) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...(size ? { viewport: size } : {}), ...(dark ? { colorScheme: "dark" } : {}) });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, "tsumi");
  await wait(p, 1200);
  return p;
}
async function everyKind(p, tag) {
  await toList(p);
  const labels = (await p.evaluate(() => [...document.querySelectorAll("#rec6Kinds button")].map((x) => x.textContent)));
  ok(labels.length === 7, `${tag}: 種類が7つ`, labels);
  for (const label of labels) {
    await pick(p, label);
    const g = await look(p);
    const bad = g.bs.filter((x) => !capsule(x, g));
    ok(g.bs.length >= 3 && !bad.length, `${tag} ${label}: 並びのボタン ${g.bs.length} こがどれも薄緑のカプセル（高さ40・押せる幅44・文字の長さ・切れない）`, { bad, accent: g.accent });
    ok(g.aligned, `${tag} ${label}: 並びの左が「○○のページを開く」の左とそろう`);
    ok(!g.overlap && !g.tight, `${tag} ${label}: ボタンどうしが重ならず、すきまがある`, { overlap: g.overlap, tight: g.tight });
    ok(!g.wide, `${tag} ${label}: 横にはみ出さない`);
  }
}
(async () => {
  const b = await chromium.launch();
  // ① 393 wide, light: 日記 has the five, each a capsule
  const p = await device(b);
  await toList(p);
  let g = await look(p);
  ok(JSON.stringify(g.bs.map((x) => x.text)) === JSON.stringify(FIVE), "393 日記: 並びは「数でしぼる」「期間・曜日でしぼる」「記録のない日も出す」「選んで削除」「時間帯でしぼる」", g.bs.map((x) => x.text));
  ok(g.bs.every((x) => capsule(x, g)), "393 日記: 5つとも薄緑のカプセル", { bs: g.bs, accent: g.accent });
  ok(g.aligned && !g.overlap && !g.tight && !g.wide, "393 日記: 左がそろい、重ならず、横にはみ出さない", { aligned: g.aligned, overlap: g.overlap, tight: g.tight });
  // (the row above: light green capsules too since 2026-12-15, the user's call; rec2toolstint looks at them closely)
  ok(g.above.length === 3 && g.above[0].text === "日付へ移る" && g.above.every((x) => /\bbtn\b/.test(x.cls) && /\btint\b/.test(x.cls) && !/link-btn/.test(x.cls)), "393 日記: 上の「日付へ移る」「古い順にする」「長い順にする」も薄緑のボタン", g.above);
  // ② pressed, as before
  await press(p, "数でしぼる");
  g = await look(p);
  ok(g.numBox && find(g, "数でしぼる")?.expanded === "true" && capsule(find(g, "数でしぼる"), g), "393: 「数でしぼる」を押すと数の欄が開き、ボタンは薄緑のまま", { numBox: g.numBox, b: find(g, "数でしぼる") });
  await press(p, "数でしぼる");
  ok(!(await look(p)).numBox, "393: もう一度押すと閉じる");
  await press(p, "記録のない日も出す");
  g = await look(p);
  ok(capsule(find(g, "記録のない日を出さない"), g), "393: 「記録のない日も出す」を押すと「記録のない日を出さない」（薄緑のまま）", g.bs.map((x) => x.text));
  await press(p, "記録のない日を出さない");
  g = await look(p);
  ok(!!find(g, "記録のない日も出す"), "393: もう一度押すと「記録のない日も出す」に戻る", g.bs.map((x) => x.text));
  await press(p, "選んで削除");
  g = await look(p);
  ok(capsule(find(g, "選ぶのをやめる"), g), "393: 「選んで削除」を押すと「選ぶのをやめる」（薄緑のまま）", g.bs.map((x) => x.text));
  await press(p, "選ぶのをやめる");
  g = await look(p);
  ok(!!find(g, "選んで削除"), "393: 「選ぶのをやめる」で「選んで削除」に戻る", g.bs.map((x) => x.text));
  // ③ 勉強: ここまでの合計 and 名前ごとに見る too; ここまでの合計 on, a solid green capsule, still round
  await pick(p, "勉強");
  g = await look(p);
  ok(!!find(g, "ここまでの合計") && !!find(g, "名前ごとに見る") && g.bs.every((x) => capsule(x, g)), "393 勉強: 「ここまでの合計」「名前ごとに見る」も薄緑のカプセル", g.bs.map((x) => x.text + ":" + x.cls));
  await press(p, "ここまでの合計");
  g = await look(p);
  ok(find(g, "ここまでの合計")?.pressed === "true" && solid(find(g, "ここまでの合計"), g), "393 勉強: 「ここまでの合計」をオンにすると濃い緑の丸いカプセル", { b: find(g, "ここまでの合計"), fill: g.fill, ink: g.ink });
  ok((await p.locator("#recList .rec8-cum").count()) >= 1, "393 勉強: ここまでの合計が出る（働きは前のとおり）");
  await press(p, "ここまでの合計");
  g = await look(p);
  ok(find(g, "ここまでの合計")?.pressed === "false" && capsule(find(g, "ここまでの合計"), g), "393 勉強: もう一度押すと薄緑に戻る", find(g, "ここまでの合計"));
  // ④ every kind
  await everyKind(p, "393");
  ok(!p.errs.length, "393: エラーなし", p.errs);
  ok(!p.real.length, "393: 本物の通知サーバーには何も聞かない", p.real);
  await p.close();
  // ⑤ 320 wide, dark: every kind the same
  const q = await device(b, { width: 320, height: 700 }, true);
  await everyKind(q, "320ダーク");
  ok(!q.errs.length, "320ダーク: エラーなし", q.errs);
  ok(!q.real.length, "320ダーク: 本物の通知サーバーには何も聞かない", q.real);
  await q.close();
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
