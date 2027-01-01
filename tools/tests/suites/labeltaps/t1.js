// The labels' settings answer each press (the user's call, 2027-01-01: 「カレンダーのラベル設定のボタン反応がおかしいから
// バグ修正して」). On an iPhone a button pressed doesn't take the focus from the field in use, and a list with a field in use
// wasn't drawn again: after ラベルを追加 (the new one's name in use) the next ＋, × and the rings did their work without a
// sign of it, so that one pressed again and again made label after label. Here the iPhone's way is made by keeping the
// focus where it is as a button is pressed. Checked in カレンダー's labels, ToDo's, and 勉強's 科目・教材・試験: each ＋ a
// row at once, its name in use; × twice, the row gone; a ring pressed, its tick and the calendar; a colour picked, the
// ring's too; a name half typed kept whatever is pressed. The ordinary way (the focus leaving) the same. Labels ゼミ, 遊び
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x).slice(0, 500) : "")); if (!c) fails++; };
const wait = (p, ms = 250) => p.waitForTimeout(ms);
const D = Date.parse("2026-12-14T09:00:00+09:00");
const DATA = {
  labels: [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "green", createdAt: 2 }],
  todoLabels: [{ id: "t1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "t2", name: "遊び", color: "green", createdAt: 2 }],
  subjects: [{ id: "s1", name: "例の科目A", color: "blue", createdAt: 1 }, { id: "s2", name: "例の科目B", color: "green", createdAt: 2 }],
  events: [{ id: "e1", date: "2026-12-14", title: "例の予定A", labelId: "l2", createdAt: D }],
  study: [{ id: "x1", date: "2026-12-10", minutes: 30, subjectId: "s1", createdAt: D }],
};
async function device(b, tab, gear, iphone) {
  const p = await phone(b, at("12:00", "2026-12-14"), { deviceScaleFactor: 1 });
  p.setDefaultTimeout(8000); p.real = [];
  await p.context().addInitScript((iphone) => {
    window.__pushServer = "https://push.example.test";
    if (iphone) addEventListener("mousedown", (ev) => { if (ev.target.closest?.("button")) ev.preventDefault(); }, true); // (the focus stays where it is)
  }, iphone);
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA, tab); await wait(p, 900);
  await p.locator(gear).tap(); await wait(p, 800);
  return p;
}
// the rows as they are seen, the field in use, what is kept
const see = (p, list, key) => p.evaluate(([list, key, P]) => {
  const l = document.getElementById(list), a = document.activeElement, rows = [...l.querySelectorAll("li[data-id]")];
  const all = key === "labels" || key === "todoLabels" || key === "subjects" ? JSON.parse(localStorage.getItem(P + key) || "[]") : null;
  return { names: rows.map((r) => (r.querySelector("input[type=text]")?.value ?? r.querySelector(".lname")?.textContent)), kept: all && [...all].sort((x, y) => x.createdAt - y.createdAt).map((x) => x.name),
    at: l.contains(a) && a.matches("input") ? rows.indexOf(a.closest("li")) : -1, rings: [...l.querySelectorAll("[data-ring]")].map((r) => r.getAttribute("aria-checked")), armed: l.querySelectorAll(".del.armed").length,
    ids: rows.map((r) => r.dataset.id) };
}, [list, key, P]);
const J = JSON.stringify;
async function list(p, tag, id, add, key, word, n0) {
  const del = (i) => p.locator(`#${id} li[data-id]`).nth(i).locator(".del");
  // ＋ three times: a row each time, the newest's name in use
  for (let i = 1; i <= 3; i++) {
    await p.locator("#" + add).tap(); await wait(p); const s = await see(p, id, key);
    ok(s.names.length === n0 + i && s.names.filter((x) => x === word).length === i && s.at >= 0 && s.names[s.at] === word && (!s.kept || s.kept.length === n0 + i), `${tag} ＋ pressed ${i}: a row more, its name in use`, s);
  }
  // a name half typed, then ＋: kept, and a row more
  await p.keyboard.type("例の名前"); await p.locator("#" + add).tap(); await wait(p); let s = await see(p, id, key);
  ok(s.names.length === n0 + 4 && s.names.includes("例の名前") && (!s.kept || s.kept.includes("例の名前")), `${tag} a name typed, then ＋: kept, a row more`, s);
  // ×, twice, while a name is in use: asked, then gone; each of the new ones
  for (let i = 4; i >= 1; i--) {
    const was = await see(p, id, key); await del(was.names.length - 1).tap(); await wait(p, 120); const arm = await see(p, id, key);
    await del(was.names.length - 1).tap(); await wait(p); s = await see(p, id, key);
    ok(arm.armed === 1 && s.names.length === n0 + i - 1 && s.armed === 0 && (!s.kept || s.kept.length === n0 + i - 1), `${tag} × pressed twice: gone (${i})`, [arm, s]);
  }
}
(async () => {
  const b = await chromium.launch(), jobs = [];
  for (const iphone of [true, false]) {
    const w = iphone ? "as an iPhone" : "the focus leaving";
    jobs.push(async () => {
      const p = await device(b, "calendar", "#calSettings", iphone);
      await list(p, `カレンダー (${w})`, "labelList", "labelAdd", "labels", "新しいラベル", 2);
      // a ring while a name is in use: its tick goes, the plans of it too; again, back
      const name = p.locator('#labelList li[data-id="l1"] input'), ring = (k) => p.locator(`#labelList [data-ring="${k}"]`);
      await name.tap(); await p.keyboard.press("End"); await p.keyboard.type("2"); await ring("l2").tap(); await wait(p);
      let s = await see(p, "labelList", "labels");
      const hid = await p.evaluate((P) => JSON.parse(localStorage.getItem(P + "settings") || "[]").find((x) => x.id === "calendar")?.hidden, P);
      ok(J(s.rings) === J(["true", "true", "false"]) && J(hid) === J(["l2"]) && s.names[0] === "ゼミ2" && s.kept[0] === "ゼミ2", `カレンダー (${w}) a ring pressed with a name half typed: its tick off at once, the name kept`, [s, hid]);
      await name.tap(); await ring("l2").tap(); await wait(p); s = await see(p, "labelList", "labels");
      ok(J(s.rings) === J(["true", "true", "true"]), `カレンダー (${w}) pressed again: on again`, s);
      await ring("none").tap(); await wait(p); s = await see(p, "labelList", "labels");
      ok(J(s.rings) === J(["false", "true", "true"]), `カレンダー (${w}) ラベルなし's ring: off`, s); await ring("none").tap(); await wait(p);
      // a colour picked: the ring's own at once, the menu still in use; then a ring, and ×
      const ringBg = () => p.evaluate(() => { const r = document.querySelector('#labelList [data-ring="l1"]'), li = r.closest("li"), t = document.createElement("i"); t.style.color = "var(--lc-orange)"; li.append(t); const o = [getComputedStyle(r).getPropertyValue("--lc").trim(), getComputedStyle(li).getPropertyValue("--lc").trim()]; t.remove(); return o; });
      await p.locator('#labelList li[data-id="l1"] select').focus(); await p.locator('#labelList li[data-id="l1"] select').selectOption("orange"); await wait(p);
      const c = await ringBg(), want = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--lc-orange").trim());
      ok(c[0] === want && c[1] === want, `カレンダー (${w}) a colour picked: the ring in it at once`, [c, want]);
      await p.locator('#labelList li[data-id="l1"] select').focus(); await ring("l1").tap(); await wait(p); s = await see(p, "labelList", "labels");
      ok(J(s.rings) === J(["true", "false", "true"]), `カレンダー (${w}) then its ring: off`, s);
      ok(!p.errs.length && !p.real.length, `カレンダー (${w}) no errors, the real server never asked`, [p.errs, p.real]); await p.context().close();
    });
    jobs.push(async () => {
      const p = await device(b, "todo", "#todoSettings", iphone);
      await list(p, `ToDo (${w})`, "todoLabelList", "todoLabelAdd", "todoLabels", "新しいラベル", 2);
      ok(!p.errs.length, `ToDo (${w}) no errors`, p.errs); await p.context().close();
    });
    jobs.push(async () => {
      const p = await device(b, "study", "#studySettings", iphone);
      await list(p, `科目 (${w})`, "subjectList", "subjectAdd", "subjects", "新しい科目", 2);
      // ↓ and しまう while a name is in use
      const nm = p.locator('#subjectList li[data-id="s1"] input[type=text]');
      await nm.tap(); await p.locator('#subjectList li[data-id="s1"] [data-move="down"]').tap(); await wait(p); let s = await see(p, "subjectList", "subjects");
      ok(J(s.ids) === J(["s2", "s1"]), `科目 (${w}) ↓ with a name in use: moved at once`, s);
      await nm.tap(); await p.locator('#subjectList li[data-id="s2"] .st-shelve').tap(); await wait(p);
      const sh = await p.evaluate(() => [...document.querySelectorAll("#subjectList .st-shelf-row")].map((x) => x.dataset.id));
      ok(J(sh) === J(["s2"]), `科目 (${w}) しまう with a name in use: put away at once`, sh);
      await list(p, `教材 (${w})`, "stMatRows", "stMatAdd", "", "新しい教材", 0);
      await list(p, `試験 (${w})`, "stExamRows", "stExamAdd", "", "新しい試験", 0);
      ok(!p.errs.length, `勉強 (${w}) no errors`, p.errs); await p.context().close();
    });
  }
  await Promise.all([0, 1, 2].map(async () => { let j; while ((j = jobs.shift())) await j().catch((e) => ok(false, "stopped: " + e.message.split("\n")[0])); }));
  await b.close();
  console.log(fails ? "FAIL " + fails : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL " + e.message.split("\n")[0]); process.exit(1); });
