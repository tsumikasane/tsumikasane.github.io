// ToDo (the user's call, 2026-12-19: 「143を両方ともお願い」, the pending 修正案 143, tools/REMOVED.md): its emoji drawn with
// Lucide's icons (lucide-static 1.70.0, in the sprite as lc-…), the marks kept as they were saved:
// 143-1 ToDoの絵文字 (その24 ⑤): before a row's name; in a row's menu 「絵文字（…）」, the icon named for VoiceOver; the 24
//       in its picker, each named (「絵文字 本」…); ほかの絵文字 and 付ける kept, one typed in shown as typed; in その23 ⑦'s
//       picture the icon drawn before the name (the name moved right), one typed in written as before.
// 143-2 リストの絵文字 (その19 ⑤): on the list's tab, on its rows under すべて, in その他's 「絵文字を変える（いま …）」 and
//       in its picker (目標's 24).
// 143-3 終えたときの気分 (その21 ⑨): the 4 faces (laugh, smile, meh, frown) as buttons, named よかった…たいへんだった; in
//       ひとことの一覧, 完了カレンダー, このToDoの歩み and the row's menu, named.
// Dark, 320 wide: the pickers within the sheet, the icons drawn in the text's color, no sideways scroll. No page errors;
// the real notification server never asked. (The ToDos, the list and the note are made up)
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-16";
const T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
const DATA = () => ({
  todos: [
    { id: "a", text: "例のToDo1", done: false, due: DAY, emo: "📚", createdAt: T("2026-12-10") },
    { id: "b", text: "例のToDo2", done: false, due: DAY, emo: "🍙", createdAt: T("2026-12-11") },
    { id: "c", text: "例のToDo3", done: false, due: DAY, listId: "l1", createdAt: T("2026-12-12") },
    { id: "d", text: "例のToDo4", done: true, doneAt: T(DAY, "08:30"), mood: 2, doneNote: "例のメモ", createdAt: T("2026-12-13") },
  ],
  todoLists: [{ id: "l1", name: "例のリスト", emo: "🌱", createdAt: T("2026-12-01") }],
});
const wait = (p, ms) => p.waitForTimeout(ms);
const flat = (s) => (s ?? "").replace(/[\s   ]+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "null"), { P, k });
const todo = async (p, id) => (await ls(p, "todos")).find((t) => t.id === id);
const shut = async (p) => { for (let i = 0; i < 3; i++) { if (!(await p.evaluate(() => !!document.querySelector("dialog[open]")))) break; await p.keyboard.press("Escape"); await wait(p, 500); } };
const hold = async (p, id) => { await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id); await wait(p, 400); };
const press = async (p, words) => { await p.locator("#todoMenuGroup button", { hasText: words }).first().click(); await wait(p, 500); };
const more = async (p, words) => { await p.click("#todoMore"); await wait(p, 400); await press(p, words); };
const status = (p) => p.evaluate(() => [document.getElementById("status")?.textContent || "", document.getElementById("sheetStatus")?.textContent || ""].join("｜")).then(flat);
// the icon (its use href) under a selector, or null; with its name when it is said
const ico = (p, sel) => p.evaluate((sel) => { const v = document.querySelector(sel)?.querySelector("svg.lc"); return v ? { href: v.querySelector("use")?.getAttribute("href"), name: v.getAttribute("aria-label"), hidden: v.getAttribute("aria-hidden") === "true" || !!v.closest('[aria-hidden="true"]') } : null; }, sel);
// a menu button by its words, with the icon in it
const menuBtn = (p, words) => p.evaluate((words) => { const b = [...document.querySelectorAll("#todoMenuGroup button")].find((x) => x.textContent.includes(words)); const v = b?.querySelector("svg.lc"); return b ? { text: b.textContent.replace(/\s+/g, ""), href: v?.querySelector("use")?.getAttribute("href") || null, role: v?.getAttribute("role") || null, name: v?.getAttribute("aria-label") || null } : null; }, words);
// the picker's buttons: their names, icons, which is pressed; the sheet's edges and sideways scroll
const picker = (p, sel) => p.evaluate((sel) => {
  const d = document.querySelector("dialog[open]"), dr = d?.getBoundingClientRect(), bs = [...document.querySelectorAll(sel)];
  const lum = (c) => { const m = c.match(/[\d.]+/g)?.map(Number) || [0, 0, 0]; return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) / 255; };
  return { n: bs.length, names: bs.map((b) => b.getAttribute("aria-label")), hrefs: bs.map((b) => b.querySelector("svg.lc use")?.getAttribute("href") || null),
    pressed: bs.filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.getAttribute("aria-label")), texts: bs.map((b) => b.textContent.trim()).filter(Boolean),
    inside: bs.every((b) => { const r = b.getBoundingClientRect(); return r.left >= dr.left - 0.5 && r.right <= dr.right + 0.5; }),
    ink: bs.length ? lum(getComputedStyle(bs[0].querySelector("svg.lc") || bs[0]).color) : null, ground: d ? lum(getComputedStyle(d).backgroundColor) : null,
    size: bs[0]?.querySelector("svg.lc")?.getBoundingClientRect().width ?? null,
    field: !!d?.querySelector('input[placeholder="ほかの絵文字"]'), go: [...(d?.querySelectorAll("button") || [])].some((x) => x.textContent.trim() === "付ける"),
    wide: document.documentElement.scrollWidth > innerWidth };
}, sel);
async function device(b, hm, o = {}) {
  const p = await phone(b, new Date(`${DAY}T${hm}:00+09:00`), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => {
    window.__pushServer = "https://push.example.test";
    // the picture's words and where they go, and the paths drawn (an icon read off the sprite)
    window.__ft = []; window.__p2 = [];
    const ft = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (s, x, y, ...r) { window.__ft.push([String(s), x, y]); return ft.call(this, s, x, y, ...r); };
    const P2 = window.Path2D;
    if (P2) window.Path2D = class extends P2 { constructor(d) { super(d); if (typeof d === "string") window.__p2.push(d); } };
  });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 1000);
  return p;
}
(async () => {
  const b = await chromium.launch();
  const errs = [], real = [];
  let p = await device(b, "10:00");

  // 1–3. 143-1 on the rows: 📚 as its icon (hidden from VoiceOver: the name is read), 🍙 (typed in) as typed; kept as saved
  let x = await ico(p, '#todoList [data-edit="a"] .td24-emo');
  ok(x?.href === "#lc-book-open" && x.hidden, "1. a row's 絵文字 (📚): Lucide's book-open before its name, hidden from VoiceOver", x);
  const bTxt = await p.evaluate(() => { const s = document.querySelector('#todoList [data-edit="b"] .td24-emo'); return s ? { t: s.textContent, svg: !!s.querySelector("svg") } : null; });
  ok(bTxt?.t === "🍙" && !bTxt.svg, "2. one typed in (🍙): shown as typed, no icon", bTxt);
  ok((await todo(p, "a")).emo === "📚" && (await todo(p, "b")).emo === "🍙", "3. the marks kept as they were saved");

  // 4–8. a row's menu and the picker
  await hold(p, "a");
  let m = await menuBtn(p, "絵文字（");
  ok(m?.text === "絵文字（）" && m.href === "#lc-book-open" && m.role === "img" && m.name === "本", "4. its menu: 「絵文字（」 its icon 「）」, the icon named 本", m);
  await press(p, "絵文字（");
  let k = await picker(p, "#todoMenuGroup .td24-emo-btn");
  ok(k.n === 24 && k.hrefs.every(Boolean) && !k.texts.length, "5. the picker: 24 Lucide icons, no emoji", k);
  ok(k.names[0] === "絵文字 本" && k.names.includes("絵文字 ねこ") && k.names.includes("絵文字 自転車") && k.names.every((n) => /^絵文字 [^\s]+$/.test(n)) && new Set(k.names).size === 24, "6. each named (絵文字 本・…・絵文字 ねこ…)", k.names);
  ok(JSON.stringify(k.pressed) === JSON.stringify(["絵文字 本"]) && k.field && k.go, "7. the one on it pressed; ほかの絵文字 and 付ける kept", k);
  await p.click('#todoMenuGroup .td24-emo-btn[aria-label="絵文字 ねこ"]'); await wait(p, 500);
  const st1 = await status(p);
  x = await ico(p, '#todoList [data-edit="a"] .td24-emo');
  ok((await todo(p, "a")).emo === "🐱" && x?.href === "#lc-cat" && st1.includes("「ねこ」を付けました"), "8. ねこ picked: kept as 🐱, its icon on the row, said by name", { x, st1 });
  // 9. one typed in through ほかの絵文字
  await hold(p, "c"); await press(p, "絵文字を付ける");
  await p.fill('#todoMenuGroup input[placeholder="ほかの絵文字"]', "🎈"); await p.locator("#todoMenuGroup button", { hasText: "付ける" }).last().click(); await wait(p, 500);
  const cTxt = await p.evaluate(() => { const s = document.querySelector('#todoList [data-edit="c"] .td24-emo'); return s ? { t: s.textContent, svg: !!s.querySelector("svg") } : null; });
  ok((await todo(p, "c")).emo === "🎈" && cTxt?.t === "🎈" && !cTxt.svg, "9. ほかの絵文字 (🎈): kept, shown as typed", cTxt);

  // 10–14. 143-2 リストの絵文字
  x = await ico(p, '#todoTabs [data-list="l1"] .td19-emo');
  ok(x?.href === "#lc-sprout" && x.hidden && flat(await p.evaluate(() => document.querySelector('#todoTabs [data-list="l1"]')?.innerText)).startsWith("例のリスト"), "10. the list's tab: its icon (芽), then its name", x);
  x = await ico(p, '#todoList li:has([data-check="c"]) .td19-list');
  ok(x?.href === "#lc-sprout" && flat(await p.evaluate(() => document.querySelector('#todoList li:has([data-check="c"]) .td19-list')?.innerText)) === "例のリスト", "11. its row under すべて: the icon and the list's name", x);
  await p.locator("#todoTabs button", { hasText: "例のリスト" }).click(); await wait(p, 500);
  await p.click("#todoMore"); await wait(p, 400);
  m = await menuBtn(p, "の絵文字を変える");
  ok(m?.text === "「例のリスト」の絵文字を変える（いま）" && m.href === "#lc-sprout" && m.role === "img" && m.name === "芽", "12. その他: 「…の絵文字を変える（いま」 its icon 「）」, named 芽", m);
  await press(p, "の絵文字を変える");
  k = await picker(p, "#todoMenuGroup .emo-btn");
  ok(k.n === 24 && k.hrefs.every(Boolean) && !k.texts.length && k.names.every((n) => /^絵文字 [^\s]+$/.test(n)) && JSON.stringify(k.pressed) === JSON.stringify(["絵文字 芽"]), "13. its picker: 目標's 24 as icons, named; 芽 pressed", k);
  await p.click('#todoMenuGroup .emo-btn[aria-label="絵文字 星"]'); await wait(p, 500);
  const st2 = await status(p);
  x = await ico(p, '#todoTabs [data-list="l1"] .td19-emo');
  ok((await ls(p, "todoLists")).find((l) => l.id === "l1").emo === "⭐" && x?.href === "#lc-star" && st2.includes("「星」にしました"), "14. 星 picked: kept as ⭐, its icon on the tab, said by name", { x, st2 });
  await p.locator("#todoTabs button", { hasText: "ぜんぶ" }).click(); await wait(p, 500);

  // 15–20. 143-3 終えたときの気分
  await p.click('#todoParts button[data-part="done"]'); await wait(p, 400);
  await hold(p, "d");
  m = await menuBtn(p, "終えたときの気分");
  ok(m?.text === "終えたときの気分（）" && m.href === "#lc-smile" && m.role === "img" && m.name === "まあまあ", "15. its menu: 「終えたときの気分（」 its face 「）」, named まあまあ", m);
  await press(p, "終えたときの気分");
  k = await picker(p, "#todoMenuGroup .td21-mood");
  ok(JSON.stringify(k.hrefs) === JSON.stringify(["#lc-laugh", "#lc-smile", "#lc-meh", "#lc-frown"]) && JSON.stringify(k.names) === JSON.stringify(["よかった", "まあまあ", "ふつう", "たいへんだった"]) && !k.texts.length, "16. the 4 faces: laugh・smile・meh・frown, named, no emoji", k);
  ok(JSON.stringify(k.pressed) === JSON.stringify(["まあまあ"]) && k.size >= 24, "17. the one on it pressed; the faces 26px", k);
  await p.click('#todoMenuGroup .td21-mood[aria-label="ふつう"]'); await wait(p, 500);
  const st3 = await status(p);
  ok((await todo(p, "d")).mood === 3 && st3.includes("気分を「ふつう」にしました"), "18. ふつう picked: kept as 3, said by name", st3);
  await more(p, "ひとことの一覧"); await wait(p, 300);
  x = await ico(p, "#td19NoteList .td19-note");
  ok(x?.href === "#lc-meh" && x.name === "ふつう" && flat(await p.evaluate(() => document.querySelector("#td19NoteList .td19-note")?.innerText)) === "「例のメモ」", "19. ひとことの一覧: its face, named, before the note", x);
  await shut(p);
  await more(p, "完了カレンダー"); await p.locator(`.td18-cd[aria-label^="12/16、"]`).click(); await wait(p, 400);
  x = await ico(p, ".td18-day");
  ok(x?.href === "#lc-meh" && x.name === "ふつう" && flat(await p.evaluate(() => document.querySelector(".td18-day")?.innerText)).includes("例のToDo4"), "20. 完了カレンダー: its face after the name, named", x);
  await shut(p);
  await hold(p, "d"); await press(p, "このToDoの歩み"); await wait(p, 400);
  const story = await p.evaluate(() => { const li = [...document.querySelectorAll(".td21-story li")].find((x) => x.textContent.includes("完了しました")); const v = li?.querySelector("svg.lc"); return li ? { t: li.querySelector(".td21-story-w")?.textContent, href: v?.querySelector("use")?.getAttribute("href"), name: v?.getAttribute("aria-label") } : null; });
  ok(story?.href === "#lc-meh" && story.name === "ふつう" && story.t.replace(/\s+/g, "") === "完了しました「例のメモ」", "21. このToDoの歩み: 完了しました, its face, the note", story);
  await shut(p);
  await p.click('#todoParts button[data-part="open"]'); await wait(p, 400);

  // 22–24. その23 ⑦'s picture: the icon drawn before the name (moved right), one typed in written as before
  await p.evaluate(() => { window.__ft.length = 0; window.__p2.length = 0; });
  await more(p, "きょうのToDoを画像で送る"); await wait(p, 1500);
  const pic = await p.evaluate(() => {
    const cat = [...(document.getElementById("lc-cat")?.children || [])].filter((n) => n.tagName.toLowerCase() === "path").map((n) => n.getAttribute("d"));
    return { ft: window.__ft.filter(([s]) => s.includes("例のToDo")), cat: cat.length && cat.every((d) => window.__p2.includes(d)) };
  });
  const at = (w) => pic.ft.find(([s]) => s.includes(w));
  ok(pic.cat, "22. the picture: ねこ's icon drawn off the sprite (its paths)", pic);
  ok(at("例のToDo1")?.[0] === "例のToDo1" && at("例のToDo1")[1] === 142, "23. its name after the icon (moved right, no mark written)", at("例のToDo1"));
  ok(at("例のToDo3")?.[0] === "🎈 例のToDo3" && at("例のToDo3")[1] === 100 && at("例のToDo2")?.[0] === "🍙 例のToDo2" && at("例のToDo4")?.[1] === 100, "24. one typed in written before the name, as before; none, as before", pic.ft);
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  // 25–28. dark, 320 wide
  p = await device(b, "10:00", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "25. dark 320: no sideways scroll");
  await hold(p, "a"); await press(p, "絵文字（");
  k = await picker(p, "#todoMenuGroup .td24-emo-btn");
  ok(k.n === 24 && k.inside && !k.wide && k.ink > 0.6 && k.ground < 0.4, "26. dark 320: ToDo's picker within the sheet, the icons light on the dark", k);
  await shut(p);
  await p.locator("#todoTabs button", { hasText: "例のリスト" }).click(); await wait(p, 500);
  await more(p, "の絵文字を変える");
  k = await picker(p, "#todoMenuGroup .emo-btn");
  ok(k.n === 24 && k.inside && !k.wide && k.ink > 0.6, "27. dark 320: the list's picker within the sheet, the icons light", k);
  await shut(p);
  await p.locator("#todoTabs button", { hasText: "ぜんぶ" }).click(); await wait(p, 500);
  await p.click('#todoParts button[data-part="done"]'); await wait(p, 400);
  await hold(p, "d"); await press(p, "終えたときの気分");
  k = await picker(p, "#todoMenuGroup .td21-mood");
  ok(k.inside && !k.wide && k.ink > 0.6, "28. dark 320: the 4 faces within the sheet, light", k);
  await shut(p);
  errs.push(...p.errs); real.push(...p.real);
  await p.context().close();

  ok(!errs.length, "29. no page errors", errs);
  ok(!real.length, "30. the real notification server never asked", real);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
