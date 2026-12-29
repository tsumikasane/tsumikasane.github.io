// つみかさね (the user's call, 2026-12-29: 「7、8、9をお願い」, 案7 of tools/HOLD.md): the words under a block of the stairs,
// 「○ こ目の節目」 (the 100th), 「○/○ に積んだ」 (recorded later than its day), 「○月は（ここまで） ○ こ」 (a month's first) and
// 「削除したToDo」「削除した目標」, taken out. Every block gone through with ‹: its kind and its name alone; its day above, a deleted
// one's stripes and このブロックを削除 as before; a kind pressed (ToDo): the same. 320 wide, dark: the same, nothing out sideways.
// Made-up records. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-29", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`), z = (n) => String(n).padStart(2, "0");
const OLD = /目の節目|に積んだ|月は|ここまで|削除した/;
// 97 ToDos of November, three of December (the 100th: 12/20's), a 日記 of 12/24 written on 12/27, a ToDo and a goal deleted
const todos = Array.from({ length: 97 }, (_, i) => { const d = `2026-11-${z(1 + Math.floor((i * 30) / 97))}`; return { id: "n" + i, text: "例のToDo" + (i + 1), done: true, doneAt: T(d, `${z(8 + (i % 4))}:00`), createdAt: T(d, "07:00"), updatedAt: T(d, "12:00") }; });
["2026-12-03", "2026-12-10", "2026-12-20"].forEach((d, i) => todos.push({ id: "d" + i, text: ["例のレポート", "例の買い物", "例の片づけ"][i], done: true, doneAt: T(d, "10:00"), createdAt: T(d, "07:00"), updatedAt: T(d, "10:00") }));
const X2 = { id: "x2", text: "例の申しこみ", done: true, doneAt: T("2026-12-28", "10:00"), createdAt: T("2026-12-27", "09:00") }, G1 = { id: "g1", title: "例の目標", status: "done", doneAt: T("2026-12-28", "09:00"), createdAt: T("2026-12-01", "09:00") };
const data = { todos, journal: [{ id: "2026-12-24", date: "2026-12-24", text: "例の日記A", createdAt: T("2026-12-27", "21:00"), updatedAt: T("2026-12-27", "21:00") }],
  deleted: [{ id: "todos/x2", store: "todos", rid: "x2", at: T("2026-12-28", "11:00"), data: X2 }, { id: "goals/g1", store: "goals", rid: "g1", at: T("2026-12-28", "11:30"), data: G1 }],
  settings: [{ id: "tsumi", kept: [{ id: "g1", kind: "goal", t: G1.doneAt, day: "2026-12-28", text: "例の目標", at: T("2026-12-28", "11:30") }, { id: "x2", t: X2.doneAt, day: "2026-12-28", text: X2.text, at: T("2026-12-28", "11:00") }], updatedAt: T("2026-12-28", "11:30") }] };
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, "tsumi"); await p.waitForTimeout(1500);
  return p;
}
const shown = (p) => p.evaluate(() => { const t = document.getElementById("tsumiTip"), d = document.getElementById("tsumiDrop"); return { tip: t.innerText.replace(/\s+/g, " ").trim(), when: !!t.querySelector(".when"), gone: !!t.querySelector(".dot.gone"),
  drop: d.hidden ? "" : d.textContent.trim(), day: document.getElementById("tsumiMonthText").textContent, first: document.getElementById("tsumiPrev").getAttribute("aria-disabled") === "true" }; });
async function walk(p) {
  const out = [await shown(p)];
  while (!out.at(-1).first && out.length < 130) { await p.evaluate(() => document.getElementById("tsumiPrev").click()); await p.waitForTimeout(25); out.push(await shown(p)); }
  return out;
}
(async () => {
  const b = await chromium.launch();
  for (const [n, name, o] of [[1, "the phone", {}], [2, "320 wide, dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" }]]) {
    const p = await device(b, o), all = await walk(p), one = (w) => all.find((x) => x.tip.includes(w));
    ok(all.length === 103 && all.at(-1).first, `${n}. ${name}: all 103 blocks gone through`, all.length);
    ok(all.every((x) => !OLD.test(x.tip) && !x.when), `${n}. ${name}: none of the four words`, all.filter((x) => OLD.test(x.tip) || x.when).map((x) => x.tip));
    ok(one("例の申しこみ")?.tip === "ToDo 例の申しこみ" && one("例の目標")?.tip === "目標 例の目標" && [one("例の申しこみ"), one("例の目標")].every((x) => x.gone && /このブロックを削除/.test(x.drop) && x.day === "12月28日"),
      `${n}. ${name}: the deleted ToDo's and goal's: kind and name, the stripes, このブロックを削除 and the day as before`, [one("例の申しこみ"), one("例の目標")]);
    ok(one("日記")?.day === "12月24日" && one("例のレポート")?.tip === "ToDo 例のレポート" && one("例のレポート").day === "12月3日" && one("例の片づけ")?.tip === "ToDo 例の片づけ" && one("例の片づけ").day === "12月20日" && all.at(-1).tip === "ToDo 例のToDo1",
      `${n}. ${name}: the one recorded late, December's first, the 100th and the first of all: kind and name, the day above`, [one("日記"), one("例のレポート"), one("例の片づけ"), all.at(-1)]);
    ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${n}. ${name}: nothing out sideways`);
    ok(!p.errs.length && !p.real.length, `${n}. ${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
