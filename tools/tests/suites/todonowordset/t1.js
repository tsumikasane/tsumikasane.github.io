// A new ToDo's form (the user's call, 2027-01-02, tools/REMOVED.md): the button under its name with what it read there
// (「○/○（○） 「…」にする」: the day, the time, the repeat, and the name without them) taken out. Whatever the name holds, nothing
// comes between it and 期限, the name is added as typed, and no 期限, time or repeat of its own. Kept: 期限's あした, かかる時間 by
// 「30分」 at the name's end, 期限を文字で決める in a row's menu (todo16), and a new plan's own button in カレンダー. 393
// and 320 dark; no errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 600) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-11-16", WORDS = ["11/20 例のToDo1", "11/20例のToDo1", "あした15時 例のToDo1", "毎週月・木 例のToDo1", "来週の金曜 例のToDo1", "今月中 例のToDo1", "3か月ごと 例のToDo1"];
async function open(b, hash, o = {}) {
  const p = await phone(b, new Date(`${DAY}T10:00:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.setDefaultTimeout(8000); p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { todos: [{ id: "k1", text: "例のToDo2", createdAt: Date.parse("2026-11-10T09:00:00+09:00"), updatedAt: 1 }] }, hash); await wait(p, 1000);
  return p;
}
const fresh = async (p) => { await p.click("#td23Fab:visible, #todoAdd:visible"); await wait(p, 700); };
const type = async (p, w) => { await p.fill("#todoText", w); await wait(p, 200); };
const look = (p) => p.evaluate(() => {
  const f = document.getElementById("todoForm"), t = document.getElementById("todoText"), d = document.getElementById("todoDue"), row = [...f.querySelectorAll("*")].find((x) => x.getClientRects().length && x.children.length < 4 && /^期限/.test(x.textContent.trim()) && !x.contains(t));
  const b = t.getBoundingClientRect().bottom, top = row ? row.getBoundingClientRect().top : null;
  return { btn: [...f.querySelectorAll("button")].filter((x) => x.getClientRects().length && /にする/.test(x.textContent)).map((x) => x.textContent), box: !!document.getElementById("todoParse"), said: /にする/.test(f.innerText), gap: top === null ? null : Math.round(top - b),
    name: t.value, due: d.value, time: document.getElementById("todoTime").value, rep: document.getElementById("todoRepeat").value, side: document.documentElement.scrollWidth - innerWidth };
});
const all = (p) => p.evaluate((P) => JSON.parse(localStorage.getItem(P + "todos") || "[]"), P);
async function form(b, tag, o) {
  const p = await open(b, "todo", o); await fresh(p);
  await type(p, "例のToDo1"); const plain = await look(p), bad = [];
  for (const w of WORDS) { await type(p, w); const s = await look(p); if (s.btn.length || s.box || s.said || s.gap !== plain.gap || s.name !== w || s.due || s.time || s.rep || s.side > 0) bad.push([w, s]); }
  ok(!bad.length && plain.gap !== null && plain.gap < 60, `${tag} 1. a day, a time or a repeat in the name: no button, 期限 right under the name as with a plain one, nothing filled in`, [plain, bad[0]]);
  if (process.env.SHOT) { await type(p, WORDS[1]); await p.screenshot({ path: `${process.env.SHOT}-${tag.slice(0, 3)}.png` }); }
  await type(p, WORDS[0]); await p.click("#todoSave"); await wait(p, 600);
  let t = (await all(p)).find((x) => x.text === WORDS[0]);
  ok(!!t && !t.due && !t.time && !t.repeat, `${tag} 2. added: the name as typed, no 期限`, t || (await all(p)).map((x) => x.text));
  await type(p, "例のToDo3 30分");
  const note = await p.locator("#td24MinsNote").innerText().then((x) => x.replace(/\s/g, ""), () => "");
  await p.locator("#todoForm button", { hasText: /^あした$/ }).click(); await wait(p, 300);
  await p.click("#todoSave"); await wait(p, 600);
  t = (await all(p)).find((x) => x.text === "例のToDo3");
  ok(note === "かかる時間を30分にします（名前からはずします）" && !!t && t.due === "2026-11-17" && t.mins === 30, `${tag} 3. kept: 期限's あした, かかる時間 from the name's end`, [note, t]);
  ok(!p.errs.length && !p.real.length, `${tag} no errors, the real server never asked`, [p.errs, p.real]);
  await p.context().close();
}
async function plan(b) {
  const p = await open(b, "calendar");
  await p.click("#calAdd"); await wait(p, 700);
  await p.fill("#planTitle", "11/25 15時 例の予定A"); await wait(p, 250);
  const w = await p.locator("#planParse").innerText().catch(() => "");
  ok(/「例の予定A」にする/.test(w) && /15:00/.test(w), "4. カレンダー: a new plan's own button, as before", w);
  ok(!p.errs.length, "4b. no errors", p.errs);
  await p.context().close();
}
(async () => {
  const b = await chromium.launch();
  await Promise.all([["393", () => form(b, "393", {})], ["320", () => form(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" })], ["plan", () => plan(b)]].map(([n, f]) => f().catch((e) => ok(false, `${n} stopped: ` + e.message.split("\n")[0]))));
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})();
