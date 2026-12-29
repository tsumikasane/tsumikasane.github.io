// つみかさね (the user's call, 2026-12-15, 「16、17、18を消して」, 18): a deleted ToDo's block, looked at, had 「最近削除した
// ToDoで見る」 (a goal's, 「最近削除した項目で見る」), opening 最近削除した項目 with it lit; taken out with what it did. A ToDo
// and a goal deleted (made up), their blocks still on the stairs: neither button there, Enter on the stairs opens
// nothing; kept: (「削除したToDo」「削除した目標」 on the blocks: taken out too, 2026-12-29) 「その日をまとめて見る」, 「このブロックを削除」, and 記録's
// 最近削除した項目 with both in it (none lit), back to つみかさね; the deleted ones and the blocks as they were. Light,
// dark, 320 wide; nothing out sideways. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-15", T = (d, hm = "12:00") => Date.parse(`${d}T${hm}:00+09:00`);
const add = (d, n) => { const x = new Date(`${d}T12:00:00+09:00`); x.setDate(x.getDate() + n); return x.toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }); };
const JOURNAL = [...Array(3)].map((_, i) => { const d = add(today, i - 3); return { id: d, date: d, text: "例の日記", createdAt: T(d, "22:00") }; });
const TODO = { id: "x2", text: "例のレポート", done: true, doneAt: T(today, "10:00"), createdAt: T(add(today, -3), "09:00") };
const GOAL = { id: "g1", title: "例の目標", status: "done", doneAt: T(today, "09:00"), createdAt: T(add(today, -20), "09:00") };
const DATA = () => ({
  journal: JOURNAL,
  deleted: [
    { id: "todos/x2", store: "todos", rid: "x2", at: T(today, "11:00"), data: TODO },
    { id: "goals/g1", store: "goals", rid: "g1", at: T(today, "11:30"), data: GOAL },
  ],
  settings: [{ id: "tsumi", kept: [
    { id: "g1", kind: "goal", t: T(today, "09:00"), day: today, text: "例の目標", at: T(today, "11:30") },
    { id: "x2", t: T(today, "10:00"), day: today, text: "例のレポート", at: T(today, "11:00") },
  ], updatedAt: T(today, "11:30") }],
});
const wait = (p, ms) => p.waitForTimeout(ms);
async function device(b, opts = {}) {
  const p = await phone(b, at("14:15", today), { deviceScaleFactor: 1, ...opts });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
const look = (p) => p.evaluate(() => {
  const vis = (e) => !!e && !e.hidden && e.getClientRects().length > 0;
  return {
    text: document.getElementById("tsumiTip").innerText.replace(/\s+/g, " ").trim(),
    parts: [...document.querySelectorAll("#tsumiTip .due-parts > *")].map((x) => x.textContent.trim()),
    open: vis(document.getElementById("tsumiOpen")),
    acts: [...document.querySelectorAll(".tsumi-acts button")].filter(vis).map((x) => x.textContent.trim()),
    drop: vis(document.getElementById("tsumiDrop")),
    wide: document.documentElement.scrollWidth > innerWidth,
  };
});
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
async function run(b, name, opts) {
  const p = await device(b, opts);
  await seed(p, DATA(), "tsumi"); await wait(p, 1500);
  // the newest: the deleted ToDo's block
  const t = await look(p);
  ok(t.text.startsWith("ToDo 例のレポート") && !t.parts.length && !t.text.includes("削除した") && t.drop, `${name}: the deleted ToDo's block, no 「削除したToDo」; このブロックを削除`, t);
  ok(!t.open && !t.acts.some((x) => x.includes("最近削除")), `${name}: no 「最近削除したToDoで見る」`, t.acts);
  ok(t.acts.includes("その日をまとめて見る") && t.drop, `${name}: その日をまとめて見る and このブロックを削除 kept`, { acts: t.acts, drop: t.drop });
  // the one before: the deleted goal's block
  await p.click("#tsumiPrev"); await wait(p, 400);
  const g = await look(p);
  ok(g.text.startsWith("目標") && g.text.includes("例の目標") && !g.parts.length && !g.text.includes("削除した") && g.drop, `${name}: the deleted goal's block, no 「削除した目標」; このブロックを削除`, g);
  ok(!g.open && !g.acts.some((x) => x.includes("最近削除")) && g.drop, `${name}: no 「最近削除した項目で見る」; このブロックを削除 kept`, g.acts);
  // Enter on the stairs: nothing opened
  await p.focus("#tsumiCanvas"); await p.keyboard.press("Enter"); await wait(p, 600);
  ok(await p.evaluate(() => document.getElementById("sec-trash").hidden && !document.getElementById("sec-tsumi").hidden), `${name}: Enter on the stairs: nothing opened`);
  // 記録's 最近削除した項目: both there, none lit; back to つみかさね
  await p.evaluate(() => document.getElementById("trashBtn").click()); await wait(p, 800);
  const bin = await p.evaluate(() => ({ shown: !document.getElementById("sec-trash").hidden, what: document.querySelector("#sec-trash .page-mark")?.getAttribute("aria-label"),
    rows: [...document.querySelectorAll("#trashList li[data-key]")].map((li) => li.innerText.replace(/\s+/g, " ").trim()), lit: document.querySelectorAll("#trashList li.marked").length,
    back: document.getElementById("backBtn")?.getAttribute("aria-label") }));
  ok(bin.shown && bin.what === "最近削除した項目" && ["例のレポート", "例の目標"].every((w) => bin.rows.some((r) => r.includes(w))) && !bin.lit && bin.back === "つみかさねに戻る",
    `${name}: 最近削除した項目 has both, none lit, back to つみかさね`, bin);
  const wideBin = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth);
  // the deleted ones and the blocks as they were
  const del = (await ls(p, "deleted")).map((x) => x.id).sort().join(" "), kept = ((await ls(p, "settings")).find((x) => x.id === "tsumi")?.kept || []).length;
  ok(del === "goals/g1 todos/x2" && kept === 2, `${name}: the deleted ones and the blocks kept as they were`, { del, kept });
  ok(!t.wide && !g.wide && !wideBin, `${name}: nothing out sideways`);
  ok(!p.errs.length && !p.real.length, `${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await run(b, "light", {});
  await run(b, "dark", { colorScheme: "dark" });
  await run(b, "320 wide", { viewport: { width: 320, height: 700 } });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
