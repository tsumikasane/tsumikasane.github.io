// ToDo (the user's call, 2026-12-29: 「…11は返事待ちにするの削除だけやって」, a part of 案11 of tools/HOLD.md): a row held down has no
// 「返事待ちにする」 in its menu; 「きょうやるに入れる」, 「人に頼む（送って返事待ちに）」 and the page's きょうやる card kept. One waiting
// already: under 待ち, with 「返事待ちをやめる」 in its menu, pressed: let go, with its message. 320 wide, dark: the same, nothing out
// sideways. Made-up ToDos. No errors; the real notification server never asked
const { chromium } = require("playwright");
const { at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const J = JSON.stringify, today = "2026-12-29", T = (d, hm) => Date.parse(`${d}T${hm}:00+09:00`), P = process.env.PFX || "tsumikasane:";
const wait = (p, ms) => p.waitForTimeout(ms), ls = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || "[]"), P + k);
const todo = (id, text, o = {}) => ({ id, text, createdAt: T(today, "08:00"), updatedAt: T(today, "08:00"), ...o });
const data = { todos: [todo("a", "例のToDo1", { due: today }), todo("b", "例のToDo2", { wait: { since: "2026-12-27", days: 3, who: "例の返事" } })] };
async function device(b, data, hash, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o }); p.setDefaultTimeout(8000);
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, data, hash); await wait(p, 1200);
  return p;
}
const menu = async (p, id) => { await p.evaluate((id) => document.querySelector(`#todoList [data-check="${id}"]`).closest("li").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), id); await wait(p, 400);
  return p.evaluate(() => [...document.querySelectorAll("#todoMenuGroup .ask-btn")].map((x) => x.textContent.trim())); };
(async () => {
  const b = await chromium.launch();
  for (const [n, name, o] of [[1, "the phone", {}], [2, "320 wide, dark", { viewport: { width: 320, height: 640 }, colorScheme: "dark" }]]) {
    const p = await device(b, data, "todo", o), m = await menu(p, "a");
    ok(m.length > 5 && !m.includes("返事待ちにする") && !m.includes("返事待ちをやめる"), `${n}. ${name}: a row's menu: no 返事待ちにする`, m);
    ok(m[0] === "きょうやるに入れる" && m.includes("人に頼む（送って返事待ちに）") && m.includes("削除"), `${n}. ${name}: きょうやるに入れる, 人に頼む and the others kept`, m);
    await p.locator("#todoMenuGroup .ask-btn", { hasText: "きょうやるに入れる" }).click(); await wait(p, 500);
    const c = await p.evaluate(() => { const x = document.getElementById("tdFocusCard"); return { shown: !x.hidden, text: x.innerText.replace(/\s+/g, " ") }; });
    ok(c.shown && c.text.includes("きょうやる"), `${n}. ${name}: the page's きょうやる card kept`, c);
    const w = await menu(p, "b");
    ok(w.includes("返事待ちをやめる") && !w.includes("返事待ちにする"), `${n}. ${name}: one waiting already: 返事待ちをやめる`, w);
    await p.locator("#todoMenuGroup .ask-btn", { hasText: "返事待ちをやめる" }).click(); await wait(p, 400);
    const x = (await ls(p, "todos")).find((t) => t.id === "b"), say = await p.evaluate(() => document.getElementById("status").textContent);
    ok(x && !x.wait && say.includes("「例のToDo2」の返事待ちをやめました"), `${n}. ${name}: pressed: let go, with its message`, { x, say });
    const again = await menu(p, "b"); ok(!again.some((t) => /^返事待ち/.test(t)), `${n}. ${name}: then neither in its menu`, again); await p.keyboard.press("Escape"); await wait(p, 300);
    ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `${n}. ${name}: nothing out sideways`);
    ok(!p.errs.length && !p.real.length, `${n}. ${name}: no page errors, the real notification server never asked`, { errs: p.errs, real: p.real });
    await p.context().close();
  }
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
