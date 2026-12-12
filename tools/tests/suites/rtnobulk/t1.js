// ルーティーン's まとめて追加 (the user's call, 2026-12-03): 「ルーティーンの「まとめて追加」機能を削除して」. The button under
// the form and its dialog (items written one a line) gone, from the page and from the document; what stays: the form
// (新しい項目, 追加) and やめる習慣を追加 right under it (its dialog as before), the items once added in a batch (their names,
// 絵文字 and order as kept, in the list and in storage, after a reload too), one added from the form as before (after
// them), a row's 長押し menu (its 複製 taken out since, at the user's call, 2026-12-03). No sideways scroll; no errors; the
// real notification server never asked
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-03", T0 = Date.parse("2026-11-20T08:00:00+09:00");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const wait = (p, ms) => p.waitForTimeout(ms);
// four items as まとめて追加 once put them in: one after another, two with an 絵文字, in order
const ITEMS = [
  { id: "r1", name: "ストレッチ", createdAt: T0, order: 0 },
  { id: "r2", name: "水を飲む", emoji: "💧", createdAt: T0 + 1, order: 1 },
  { id: "r3", name: "読書", createdAt: T0 + 2, order: 2 },
  { id: "r4", name: "ヨガ", emoji: "🧘", createdAt: T0 + 3, order: 3 },
];
const pick = (r) => JSON.stringify([r.id, r.name, r.emoji ?? null, r.order ?? null, r.createdAt]);
const look = (p) => p.evaluate(() => {
  const sec = document.getElementById("sec-routine"), form = document.getElementById("rtForm"), tools = form?.nextElementSibling;
  const vis = (e) => !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden" && !e.closest("[hidden]");
  return { shown: vis(sec), text: sec ? sec.innerText : "", bulkBtn: [...document.querySelectorAll("button")].filter((b) => b.textContent.includes("まとめて追加")).length,
    bulkDlg: !!document.getElementById("rt6BulkAsk") || !!document.getElementById("rt6BulkText"),
    tools: tools && tools.classList.contains("rt6-add-tools") ? [...tools.querySelectorAll("button")].map((b) => (vis(b) ? "" : "hidden:") + b.textContent.trim()) : null,
    form: vis(document.getElementById("rtName")) && vis(document.querySelector("#rtForm button[type=submit]")), placeholder: document.getElementById("rtName")?.placeholder ?? null,
    rows: [...document.querySelectorAll("#rtList > li[data-rt]")].map((li) => ({ "#lc-droplet": "💧", "#lc-flower-2": "🧘" }[li.querySelector(".rt4-emoji svg.lc use")?.getAttribute("href")] || li.querySelector(".rt4-emoji")?.textContent.trim() || "") + (li.querySelector(".rt-name")?.value ?? "")),
    wide: document.documentElement.scrollWidth > innerWidth };
});
async function device(b, hm = "10:00") {
  const p = await phone(b, at(hm, today), { deviceScaleFactor: 1 });
  p.real = [];
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  return p;
}
(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await seed(p, { routines: ITEMS }, "routine"); await wait(p, 800);
  // 1. no まとめて追加: no button on the page, no dialog for it in the document, the words nowhere
  let g = await look(p);
  ok(g.shown && g.bulkBtn === 0 && !g.bulkDlg && !g.text.includes("まとめて追加"), "1. no 「まとめて追加」: no button, no dialog for it, the words nowhere on the page", { bulkBtn: g.bulkBtn, bulkDlg: g.bulkDlg, tools: g.tools });
  // 2. the form and, right under it, やめる習慣を追加 alone
  ok(g.form && g.placeholder === "新しい項目" && JSON.stringify(g.tools) === '["やめる習慣を追加"]', "2. the form (新しい項目, 追加) and right under it やめる習慣を追加, as before", { form: g.form, placeholder: g.placeholder, tools: g.tools });
  // 3. the items once added in a batch: in the list in their order with their 絵文字, kept as they were
  const kept0 = (await ls(p, "routines")).map(pick);
  ok(JSON.stringify(g.rows) === JSON.stringify(["ストレッチ", "💧水を飲む", "読書", "🧘ヨガ"]) && JSON.stringify(kept0) === JSON.stringify(ITEMS.map(pick)),
    "3. the items once added in a batch: in the list in their order, 絵文字 and all, kept as they were", { rows: g.rows, kept: kept0 });
  ok(!g.wide, "3. no sideways scroll", g.wide);
  await p.screenshot({ path: out + "/rtnobulk.png" });
  // 4. やめる習慣を追加: its dialog as before
  await p.click(".rt6-add-tools button:has-text('やめる習慣を追加')"); await wait(p, 400);
  const quit = await p.evaluate(() => ({ open: !!document.getElementById("rt6QuitAsk")?.open, field: document.getElementById("rt6QuitName")?.placeholder ?? null }));
  ok(quit.open && quit.field === "やめたいこと", "4. やめる習慣を追加: its dialog opens as before", quit);
  await p.keyboard.press("Escape"); await wait(p, 400);
  ok(!(await p.evaluate(() => !!document.getElementById("rt6QuitAsk")?.open)), "4. and closes (Esc)");
  // 5. one added from the form: after them, as before
  await p.fill("#rtName", "歯みがき"); await p.click("#rtForm button[type=submit]"); await wait(p, 600);
  g = await look(p);
  const kept5 = await ls(p, "routines");
  ok(JSON.stringify(g.rows) === JSON.stringify(["ストレッチ", "💧水を飲む", "読書", "🧘ヨガ", "歯みがき"]) && kept5.length === 5 && kept5.some((r) => r.name === "歯みがき")
    && JSON.stringify(kept5.filter((r) => /^r\d$/.test(r.id)).map(pick)) === JSON.stringify(ITEMS.map(pick)), "5. one added from the form: last in the list, the others as they were", { rows: g.rows, kept: kept5.map(pick) });
  // 6. a row's 長押し menu: no まとめて追加 (its 複製, kept then: taken out at the user's call, 2026-12-03)
  const chk = p.locator('#rtList > li[data-rt="r1"] .check').first(); await chk.scrollIntoViewIfNeeded();
  const bx = await chk.boundingBox();
  await chk.dispatchEvent("pointerdown", { pointerType: "touch", isPrimary: true, pointerId: 9, clientX: bx.x + 4, clientY: bx.y + 4 }); await wait(p, 700); // (held down)
  const menu = await p.evaluate(() => ({ open: !!document.getElementById("rt6Menu")?.open, items: [...document.querySelectorAll("#rt6MenuGroup .ask-btn")].map((x) => x.textContent.trim()) }));
  ok(menu.open && menu.items.includes("休止する") && !menu.items.includes("複製") && !menu.items.some((t) => t.includes("まとめて追加")), "6. 長押し's menu: opens, no まとめて追加 (nor 複製, taken out since)", menu);
  await p.keyboard.press("Escape"); await wait(p, 400);
  // 7. opened again: the same
  await p.reload(); await wait(p, 1000);
  g = await look(p);
  ok(g.bulkBtn === 0 && !g.bulkDlg && JSON.stringify(g.tools) === '["やめる習慣を追加"]' && JSON.stringify(g.rows) === JSON.stringify(["ストレッチ", "💧水を飲む", "読書", "🧘ヨガ", "歯みがき"]),
    "7. opened again: no まとめて追加, the items as they were", { bulkBtn: g.bulkBtn, tools: g.tools, rows: g.rows });
  ok(!p.errs.length && !p.real.length, "no page errors, the real notification server never asked", { errs: p.errs, real: p.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
