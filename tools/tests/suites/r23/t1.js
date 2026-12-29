// ToDo その2 ①〜⑩ (on the hooked copy at 8770)
process.env.URL0 = process.env.URL0 || "http://localhost:8770/";
const { chromium } = require("playwright");
const { phone, seed, at, P, URL0 } = require("./lib");
const { make, T, today } = require("./data");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const toast = (p) => p.evaluate(() => [...document.querySelectorAll(".toast.show")].map((x) => x.innerText.replace(/\s+/g, " ")).join(" / "));
// a message still up from before, put away, so that only what comes next is read (2026-12-19: some say nothing now)
const hush = (p) => p.evaluate(() => document.querySelectorAll(".toast.show").forEach((x) => x.classList.remove("show")));
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const todo = async (p, id) => (await ls(p, "todos")).find((t) => t.id === id);
const setting = async (p, id) => (await ls(p, "settings")).find((x) => x.id === id) || null;
const sheetOpen = (p) => p.evaluate(() => document.getElementById("daySheet").open);
const closeSheet = async (p) => { for (let i = 0; i < 3 && await sheetOpen(p); i++) { if (await p.isVisible("#sheetDone")) await p.click("#sheetDone"); else await p.keyboard.press("Escape"); await p.waitForTimeout(600); } };
const check = (p, id) => p.click(`#todoList button.check[data-check="${id}"]`);
const more = async (p, words) => { await p.click("#todoMore"); await p.waitForTimeout(250); await p.locator("#todoMenuGroup .ask-btn", { hasText: words }).click(); await p.waitForTimeout(600); };
const order = (p) => p.evaluate(() => [...document.querySelectorAll("#todoList > li .row-link")].map((x) => x.textContent));
async function open(data = make(), when = "10:00", hash = "todo") { const p = await phone(b, at(when, today), { deviceScaleFactor: 1 }); await seed(p, data, hash); await p.waitForTimeout(900); return p; }
let b;

(async () => {
  b = await chromium.launch();
  let p = await open();
  ok(!p.errs.length, "the page opens, no error", p.errs);
  // ④⑤⑥ on the rows, ⑥ 待ち
  const list = await txt(p, "#todoList");
  ok(list.includes("数学の課題 30 分・ 数学") || /数学の課題 30 分.*数学/.test(list), "④ a 科目 on its row", list);
  ok(list.includes("電気代を払う") && !list.includes("5,000 円"), "⑤ (金額 taken out, 2026-12-28, IMG_2163, tools/REMOVED.md) not on its row");
  ok(/待ち 1 件 先生にメール あしたまで・? ?待ち 3日目・先生の返事/.test(list) || (list.includes("待ち 1 件 先生にメール") && list.includes("待ち 3日目・先生の返事")), "⑥ 待ち: its heading, how long", list);
  // ⑥ from the row's menu: set and let go (the message's 元に戻す: taken out at the user's call, 2026-12-02)
  await p.locator("#todoList > li", { hasText: "レポートを出す" }).dispatchEvent("contextmenu"); await p.waitForTimeout(250);
  // (返事待ちにする in it: taken out at the user's call, 2026-12-29, tools/REMOVED.md; put on here as it saved it, as 人に頼む does)
  ok(!(await p.locator("#todoMenuGroup .ask-btn", { hasText: "返事待ちにする" }).count()) && (await p.locator("#todoMenuGroup .ask-btn", { hasText: "人に頼む" }).count()) === 1, "⑥ (taken out) no 返事待ちにする in the menu; 人に頼む kept");
  await p.evaluate(({ P, today }) => { const k = P + "todos", l = JSON.parse(localStorage.getItem(k)); const x = l.find((t) => t.id === "c"); x.wait = { since: today, days: 3 }; x.updatedAt = Date.now(); localStorage.setItem(k, JSON.stringify(l)); }, { P: process.env.PFX || "tsumikasane:", today });
  await p.reload(); await p.waitForTimeout(900);
  let r;
  ok((await txt(p, "#todoList")).includes("待ち 2 件"), "⑥ it is under 待ち");
  await p.locator("#todoList > li", { hasText: "レポートを出す" }).dispatchEvent("contextmenu"); await p.waitForTimeout(250);
  await p.locator("#todoMenuGroup .ask-btn", { hasText: "返事待ちをやめる" }).click(); await p.waitForTimeout(400);
  ok(!(await todo(p, "c")).wait, "⑥ 返事待ちをやめる");
  // ⑥ the edit form: 返事待ち taken out of it at the user's call (2026-12-28, IMG_2165, tools/REMOVED.md); the one put on from
  // the row's menu kept as it is saved, and told of as before
  await p.locator("#todoList .row-link", { hasText: "先生にメール" }).click(); await p.waitForTimeout(600);
  ok(!(await p.$("#reWait, #reWaitWho, #reWaitDays")) && !(await txt(p, "#recForm")).includes("返事待ち"), "⑥ (taken out) not in its form");
  await p.click("#recSave"); await p.waitForTimeout(500);
  r = await todo(p, "d");
  ok(r.wait?.who === "先生の返事" && r.wait.days === 3 && r.wait.since === "2026-11-09", "⑥ kept as it was", r.wait);
  let al = await p.evaluate(() => window.__td.alarms(Date.now()).filter((a) => a.tag.startsWith("td-wait:")));
  ok(al.length === 3 && al[0].tag === "td-wait:d:2026-11-12" && al[1].tag === "td-wait:d:2026-11-15" && al[0].body === "先生の返事を待って 3 日です。確認してみましょう" && al[0].title === "返事待ち：先生にメール", "⑥ told to look again every 3 days from 11/9 (the next three)", al.map((a) => a.tag + " " + a.body));
  // ① 朝のまとめのお知らせ
  await p.click("#todoSettings"); await p.waitForTimeout(600);
  // (off, its words 「毎朝、その日までの期限のToDo（期限切れもふくむ）を、1つの通知でお知らせします。」: taken out at the user's call,
  // 2026-11-30, tools/REMOVED.md; the foot hidden)
  ok(await p.isVisible("#tdMorningForm") && !(await p.isChecked("#tdMorningOn")) && !(await p.evaluate(() => document.body.innerText.includes("毎朝、その日までの期限のToDo"))) && (await p.isHidden("#tdMorningFoot")), "① in 編集, off at first (no words under it)");
  await p.click("#tdMorningOn"); await p.waitForTimeout(200);
  await p.fill("#tdMorningAt", "07:00"); await p.dispatchEvent("#tdMorningAt", "change"); await p.waitForTimeout(200);
  ok((await setting(p, "tdMorning"))?.on === true && (await setting(p, "tdMorning")).at === "07:00", "① kept");
  await closeSheet(p);
  al = await p.evaluate(() => window.__td.alarms(Date.now()));
  const mo = al.filter((a) => a.tag.startsWith("td-morning:"));
  ok(mo.length >= 5 && mo[0].tag === "td-morning:2026-11-12" && mo[0].title === "きょうのToDo 5件（期限切れ 4件）" && mo[0].body.startsWith("ESを書く、レポートを出す、数学の課題、電気代を払う") && mo[0].url === "./#todo:pick", // (2026-11-11 きょうやるを朝に選ぶ: the morning's opens the sheet to pick)
    "① the next morning (today's 7:00 has gone): what is due by then, those past their 期限 said, the waiting one left out", mo[0]);
  const sig0 = await p.evaluate(() => window.__td.sig());
  // ⑤ 金額: taken out (2026-12-28): one put in before makes no record as its ToDo is done, and stays on it
  await hush(p); await check(p, "b"); await p.waitForTimeout(300);
  let ex = await ls(p, "expenses");
  r = await todo(p, "b");
  ok(ex.length === 0 && r.done && r.exMade === undefined && r.amount === 5000 && r.cat === "水道光熱費", "⑤ done: nothing in 家計簿, what was put in kept", [ex, r]);
  ok(!(await toast(p)).includes("記録しました"), "⑤ nothing said of it", await toast(p));
  ok(await p.evaluate(() => window.__td.sig()) !== sig0, "① sent again as one is done");
  await check(p, "b"); await p.waitForTimeout(300);
  ok((await ls(p, "expenses")).length === 0 && !(await todo(p, "b")).done, "⑤ checked back on: to do again");
  // ④⑦ 勉強: the focus timer's time in 勉強, then done: no more (it is there already), the time against the guess
  await p.evaluate(() => window.__td.credit("a", 25)); await p.waitForTimeout(400);
  let st = await ls(p, "study");
  ok(st.length === 1 && st[0].minutes === 25 && st[0].subjectId === "sb1" && st[0].date === today && (await todo(p, "a")).studied === 25 && (await todo(p, "a")).focus === 25, "④ the focus timer's 25 minutes in 勉強 (数学)", st);
  ok(!(await toast(p)).includes("記録しました"), "④ not said (taken out 2026-12-19)", await toast(p));
  await p.evaluate(() => window.__td.credit("a", 20)); await p.waitForTimeout(300);
  await check(p, "a"); await p.waitForTimeout(300);
  st = await ls(p, "study");
  ok(st.length === 2 && (await todo(p, "a")).studied === 45 && !(await todo(p, "a")).studyMade, "④ done after the timer: nothing more in 勉強");
  ok((await toast(p)).includes("見積もり 30 分 → 実際 45 分"), "⑦ done: the time thought against the time it took", await toast(p));
  // ④ done with no timer: its かかる時間 in 勉強; back on, taken back
  await check(p, "a"); await p.waitForTimeout(300);
  const F = make(); F.todos.find((t) => t.id === "f").due = today;
  await p.close();
  p = await open(F);
  await check(p, "f"); await p.waitForTimeout(300);
  st = await ls(p, "study");
  ok(st.length === 1 && st[0].minutes === 20 && st[0].subjectId === "sb2" && (await todo(p, "f")).studyMade === st[0].id && !(await toast(p)).includes("記録しました"), "④ done: its かかる時間 in 勉強 (英語), not said (taken out 2026-12-19)", [st, await toast(p)]);
  await check(p, "f"); await p.waitForTimeout(300);
  ok((await ls(p, "study")).length === 0, "④ checked back on: taken back");
  // ② everything due by today done: 紙ふぶき and its word, once
  for (const id of ["h", "c", "a", "b"]) { await check(p, id); await p.waitForTimeout(150); }
  ok(!(await toast(p)).includes("ぜんぶ終えました"), "② not yet (英単語 due today too)", await toast(p));
  await check(p, "f"); await p.waitForTimeout(400);
  ok((await toast(p)).includes("きょうまでのToDoを、ぜんぶ終えました！") && await p.evaluate(() => !!document.querySelector("canvas.confetti")), "② the last one: 紙ふぶき and its word", await toast(p));
  await hush(p); await check(p, "f"); await p.waitForTimeout(300); await check(p, "f"); await p.waitForTimeout(300);
  ok(!(await toast(p)).includes("ぜんぶ終えました"), "② once a day", await toast(p));
  await p.close();

  // ③ 並べ替え: the order kept (rank), before 重要 and the 期限. (その他's 並べ替える, ≡ and its keys ↑↓: taken off at the
  // user's call, 2026-12-09, tools/REMOVED.md; a row held down and moved up or down takes its place instead, as checked
  // here, suites/todoholdsort)
  p = await open();
  await p.click("#todoMore"); await p.waitForTimeout(250);
  const items = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup .ask-btn")].map((x) => x.textContent.trim()));
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  ok(items.length > 3 && !items.includes("並べ替える") && !(await p.evaluate(() => window.__td.sort())) && await p.locator(".td-grip").count() === 0, "③ その他: no 並べ替える (taken off, 2026-12-09), no ≡", items);
  let o = await order(p);
  ok(o.slice(0, 2).join() === "ESを書く,レポートを出す", "③ (as it was)", o);
  // a finger held down on a row, then moved to another's place (by px past its middle) and let go
  const cdp = await p.context().newCDPSession(p), touch = (type, pts) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts });
  const mid = (id) => p.locator(`#todoList [data-check="${id}"]`).evaluate((c) => { const r = c.closest("li").getBoundingClientRect(); return { x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }; });
  const drag = async (id, to, px) => {
    const a = await mid(id), z = await mid(to);
    await touch("touchStart", [a]); await p.waitForTimeout(650);
    for (let k = 1; k <= 8; k++) { await touch("touchMove", [{ x: a.x, y: a.y + ((z.y - a.y + px) * k) / 8 }]); await p.waitForTimeout(30); }
    await touch("touchEnd", []); await p.waitForTimeout(500);
  };
  await drag("h", "c", 10);
  o = await order(p);
  ok(o.slice(0, 2).join() === "レポートを出す,ESを書く" && (await todo(p, "c")).rank === 1 && (await todo(p, "h")).rank === 2 && (await toast(p)).includes("順番を変えました") && !(await p.evaluate(() => document.getElementById("todoMenu").open)), "③ ESを書く held down and moved below レポートを出す: moved, ranks kept, no menu", o);
  // within きょう: 電気代を払う above 数学の課題
  await drag("b", "a", -10);
  o = await order(p);
  ok(o.indexOf("電気代を払う") < o.indexOf("数学の課題") && (await todo(p, "b")).rank === 1 && (await todo(p, "a")).rank === 2, "③ held and moved: 電気代を払う first in きょう", o);
  await p.reload(); await p.waitForTimeout(900);
  o = await order(p);
  ok(o.indexOf("電気代を払う") < o.indexOf("数学の課題") && o.indexOf("レポートを出す") < o.indexOf("ESを書く"), "③ the order stays (opened again)", o);
  // ⑨ 週の見通し
  await p.click("#todoWeek"); await p.waitForTimeout(600);
  const wk = await txt(p, "#tdPanelBody");
  ok((await txt(p, "#sheetTitle")) === "週" && wk.includes("11月11日（水） 4 件・30 分") && !wk.includes("きょう 11月11日") && wk.includes("期限切れ 2 件をふくむ") && wk.includes("11月12日（木） 2 件") && !wk.includes("あした 11月12日") && wk.includes("11月13日（金） 1 件・20 分") && wk.includes("11月14日（土） 0 件") && !wk.includes(" なし") && !wk.includes("期限なし") && !wk.includes("これから1週間"), "⑨ the 7 days (a day with none: 「0 件」, 「なし」 till 2026-12-06; no 「これから1週間の…」 nor 「期限なし ○ 件」, taken out 2026-12-06; each by its date alone, 「きょう」「あした」 over the first two till 2026-12-09)", wk);
  await p.locator("#tdPanelBody .chip-btn", { hasText: "英単語" }).click(); await p.waitForTimeout(800);
  ok(await sheetOpen(p) && (await txt(p, "#sheetTitle")) === "ToDoを編集" && await p.inputValue("#reText") === "英単語", "⑨ a ToDo pressed: its own sheet");
  await closeSheet(p);
  // ⑧ 手つかずのToDo
  await more(p, "手つかずのToDoを見直す（3 件）");
  const stl = await txt(p, "#tdPanelBody");
  ok((await txt(p, "#sheetTitle")) === "手つかずのToDo" && /部屋の片づけ 追加して 45 日.*ジムに行く 4回先送り.*ESを書く 期限から 22 日/.test(stl), "⑧ the three, the longest first", stl);
  await p.locator("#tdPanelBody li", { hasText: "ESを書く" }).locator(".chip-btn", { hasText: "来週" }).click(); await p.waitForTimeout(300);
  ok((await todo(p, "h")).due === "2026-11-18" && (await toast(p)).includes("「ESを書く」を来週に移しました") && !(await txt(p, "#tdPanelBody")).includes("ESを書く"), "⑧ 来週: moved, gone from the list");
  await p.locator("#tdPanelBody li", { hasText: "部屋の片づけ" }).locator(".chip-btn", { hasText: "あとで" }).click(); await p.waitForTimeout(300);
  ok((await todo(p, "e")).start === "2026-11-18" && !(await todo(p, "e")).due, "⑧ あとで: until next week", await todo(p, "e"));
  await p.locator("#tdPanelBody li", { hasText: "ジムに行く" }).locator(".chip-btn", { hasText: "削除" }).click(); await p.waitForTimeout(300);
  ok(!(await todo(p, "i")) && (await txt(p, "#tdPanelBody")).includes("見直すToDoはありません"), "⑧ 削除: none left");
  await closeSheet(p);
  // ⑦ (完了のふりかえり's 見積もりと実際: taken out with 完了のふりかえり at the user's call, 2026-12-17, tools/REMOVED.md)
  await p.evaluate(() => window.__td.credit("a", 45)); await p.waitForTimeout(200);
  await check(p, "a"); await p.waitForTimeout(300);
  await p.click("#todoMore"); await p.waitForTimeout(300);
  const more7 = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup button")].map((x) => x.textContent));
  ok(more7.length > 0 && !more7.includes("完了のふりかえり") && !(await p.$("#tdRevBody")), "⑦ (taken out with 完了のふりかえり, 2026-12-17) none", more7);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  // ⑩ the list as words: その他's 「ToDoを文字で送る」 taken out at the user's call (2026-12-06: 「Todoのその他の「Todoを文字で送る」
  // 機能を削除して」), so none in その他
  await p.click("#todoMore"); await p.waitForTimeout(250);
  const more10 = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup .ask-btn")].map((x) => x.textContent));
  ok(more10.length > 0 && !more10.some((t) => t.includes("文字で送る")), "⑩ (taken out) no 「ToDoを文字で送る」 in その他", more10);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  ok(!p.errs.length, "no error", p.errs);
  await p.close();

  // ④⑤ 科目 and 金額 (out of the new ToDo's form since the user's call of 2026-11-19: put in from its own sheet), a copy, and a
  // repeat's next turn
  p = await open();
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(600);
  ok(await p.isHidden("#todoSubjectRow") && await p.isHidden("#todoAmount") && await p.isHidden("#todoCatRow"), "④⑤ (taken out) not in the new ToDo's form");
  await p.fill("#todoText", "参考書を買う"); await p.click("#todoSave"); await p.waitForTimeout(500);
  await closeSheet(p);
  await p.locator("#todoList .row-link", { hasText: "参考書を買う" }).click(); await p.waitForTimeout(600);
  ok(await p.isVisible("#reSubject") && !(await p.$("#recForm #reAmount, #recForm #reCat")) && !(await txt(p, "#recForm")).includes("金額"), "④ its sheet: 科目 there (there are 科目); ⑤ (taken out 2026-12-28) no 金額 nor 費目");
  await p.selectOption("#reSubject", "sb2");
  await p.click("#recSave"); await p.waitForTimeout(500);
  let nt = (await ls(p, "todos")).find((t) => t.text === "参考書を買う");
  ok(nt && nt.subject === "sb2" && nt.amount === undefined && nt.cat === undefined, "④ kept from its sheet", nt);
  await closeSheet(p);
  await p.locator("#todoList > li", { hasText: "参考書を買う" }).dispatchEvent("contextmenu"); await p.waitForTimeout(250);
  // (a row's 複製: taken out at the user's call, 2026-12-17, tools/REMOVED.md: not in its menu; 削除 kept)
  const rm = await p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup .ask-btn")].map((x) => x.textContent.trim()));
  ok(rm.length > 0 && !rm.includes("複製") && rm.includes("削除"), "④⑤ (複製 taken out) a row's menu: no 複製, 削除 there", rm);
  await p.click("#todoMenuNo").catch(() => p.keyboard.press("Escape")); await p.waitForTimeout(400);
  // a repeat's next turn takes them (and its place)
  const R = make(); R.todos.push({ id: "r", text: "家賃を払う", done: false, due: today, repeat: "monthly", amount: 60000, cat: "雑費", subject: "", rank: 3, createdAt: T("2026-10-01") });
  await p.close(); p = await open(R);
  await check(p, "r"); await p.waitForTimeout(400);
  nt = (await ls(p, "todos")).find((t) => t.text === "家賃を払う" && !t.done);
  ok(nt && nt.due === "2026-12-11" && nt.amount === undefined && nt.cat === undefined && nt.rank === 3 && (await ls(p, "expenses")).length === 0, "⑤ a repeat: its next turn keeps its place; no 金額 handed on, nothing in 家計簿 (taken out 2026-12-28)", nt);
  ok((await toast(p)).includes("の次は") && !(await toast(p)).includes("記録しました"), "⑤ its next said (家計簿に ○ 円を記録しました: taken out 2026-12-19)", await toast(p));
  await check(p, "r"); await p.waitForTimeout(400);
  ok((await ls(p, "expenses")).length === 0 && !(await ls(p, "todos")).some((t) => t.text === "家賃を払う" && t.due === "2026-12-11"), "⑤ checked back on: the next turn taken back");
  ok(!p.errs.length, "no error", p.errs);
  await p.close();

  // ① with 朝のまとめ on, the morning's of those with お知らせ and no time is in it
  const M = make(); M.todos.push({ id: "m", text: "薬を飲む", done: false, due: "2026-11-12", remind: true, createdAt: 1 });
  p = await open(M);
  let day = await p.evaluate(() => window.__td.alarms(Date.now()).filter((a) => a.tag.startsWith("todo-day:")).length);
  ok(day === 1, "① off: those with お知らせ and no time have their own morning");
  await p.evaluate(({ P }) => { const s = JSON.parse(localStorage.getItem(P + "settings") || "[]"); s.push({ id: "tdMorning", on: true, at: "07:30", updatedAt: 1 }); localStorage.setItem(P + "settings", JSON.stringify(s)); }, { P });
  await p.reload(); await p.waitForTimeout(900);
  al = await p.evaluate(() => window.__td.alarms(Date.now()));
  ok(!al.some((a) => a.tag.startsWith("todo-day:")) && al.find((a) => a.tag === "td-morning:2026-11-12")?.body.includes("薬を飲む"), "① on: they are in 朝のまとめ");
  ok(!p.errs.length, "no error", p.errs);
  await p.close();
  await b.close();
  console.log(fails ? `${fails} FAILED` : "ALL OK");
})();
