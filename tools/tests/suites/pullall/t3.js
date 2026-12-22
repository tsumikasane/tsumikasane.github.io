// 下に引っぱって更新: what it says, and that nothing typed is lost by it. No account and no weather place: 「更新しました」, no
// server asked. No line: 「インターネットにつながっていません。」 (with an account, that it is synced later); the account's server out
// of reach: that it couldn't be synced; each 「更新しました」 again once back. The weather not to be had: said on つみかさね (its
// tile there) and in 天気's page alone. And every field typed in on a page, not kept yet: as it was after a pull, the page
// not loaded again
const { launch, DAY, T, device, drag, tabNow, over, elsewhere, goPage, toast, reporter } = require("./lib");
const R = reporter(), ok = R.ok;
const wait = (p, ms) => p.waitForTimeout(ms);
const AT = { x: 200, y: 260 };
async function pull(p, max) { const m = await drag(p, AT, 0, 130), said = await over(p, max); return { ready: !!m && m.ready, said }; }
const says = async (p, name, words, more = true) => { const x = await pull(p); ok(x.ready && x.said === words && more, name, { x, more }); return x; };
const clean = (p, name) => ok(!p.errs.length && !p.real.length, `${name}: no errors; no real server asked`, { errs: p.errs, real: p.real });
const OFF = "インターネットにつながっていません。";

async function alone(b) {
  const p = await device(b, "todo", { sync: false, wx: false });
  await says(p, "no account, no weather place: 「更新しました」", "更新しました");
  ok(p.wx === 0, "no account, no weather place: the weather not asked for", p.wx);
  await p.context().setOffline(true); await wait(p, 200);
  await says(p, "no account, no line: said so", OFF);
  await p.context().setOffline(false); await wait(p, 300);
  await says(p, "no account, back on the line: 「更新しました」", "更新しました");
  p.real = p.real.filter((u) => !u.startsWith("https://www.gstatic.com/firebasejs/")); // (the parts of 同期, looked for at every opening as before)
  clean(p, "no account"); await p.context().close();
}

async function account(b) {
  const p = await device(b, "todo");
  await p.context().setOffline(true); await wait(p, 200);
  await says(p, "an account, no line: said so, and that it is synced later", OFF + "つながったら同期します。");
  await elsewhere(p, "todos", { id: "z1", text: "例のToDo7", createdAt: T(DAY, "09:40") });
  await p.context().setOffline(false); await wait(p, 900);
  // (a sync tried with no line was never let go of: nothing was synced again till the app was opened anew)
  ok(await p.evaluate(() => document.getElementById("sec-todo").innerText.includes("例のToDo7")), "an account, back on the line: the other device's record there by itself");
  await elsewhere(p, "todos", { id: "z2", text: "例のToDo8", createdAt: T(DAY, "09:41") });
  await says(p, "an account, back on the line: 「更新しました」", "更新しました");
  ok(await p.evaluate(() => document.getElementById("sec-todo").innerText.includes("例のToDo8")), "an account, back on the line: a pull brings the next one");
  await p.evaluate(() => localStorage.setItem("__fake:down", "1"));
  await says(p, "the server out of reach: said so", "同期できませんでした。少しあとで、もう一度ためしてください。");
  await p.evaluate(() => localStorage.removeItem("__fake:down"));
  await says(p, "the server there again: 「更新しました」", "更新しました");
  // the weather
  p.wxMode = "down";
  await says(p, "ToDo: the weather not to be had: not said there", "更新しました");
  await p.evaluate(() => document.querySelector('[data-tab="tsumi"]').click()); await wait(p, 900);
  ok((await tabNow(p)) === "tsumi", "on つみかさね", await tabNow(p));
  await says(p, "つみかさね: the weather not to be had: said", "天気を取得できませんでした");
  p.wxMode = "ok";
  await says(p, "つみかさね: the weather had again: 「更新しました」", "更新しました");
  // 同期's いま同期する, with no line and then with one (the page stood still at the second press, for good)
  await goPage(p, "sync"); await wait(p, 5500);
  const press = async () => { await p.evaluate(() => { document.getElementById("syncNow").click(); }); await wait(p, 500); return toast(p); };
  await p.context().setOffline(true); await wait(p, 200);
  const no = await press();
  await p.evaluate(() => { window.addEventListener("online", (ev) => ev.stopImmediatePropagation(), { capture: true }); }); // (nothing synced by itself before the press)
  await p.context().setOffline(false); await wait(p, 300);
  const yes = await Promise.race([press(), wait(p, 8000).then(() => "(no answer)", () => "(no answer)"), new Promise((r) => setTimeout(r, 8000, "(no answer)"))]);
  ok(no === OFF + "つながったら同期します。" && /^同期しました。/.test(yes), "同期: いま同期する with no line, then with one", { no, yes });
  if (yes === "(no answer)") return;
  clean(p, "an account"); await p.context().close();
}

// every field to type in on each page: something typed in it, the keyboard put away, the page pulled
const WORDS = { number: "12", text: "例の字", search: "例", textarea: "例の文" };
async function fields(b, hashes) {
  for (const [name, hash] of hashes) {
    const p = await device(b, hash);
    let loads = 0; p.on("load", () => { loads++; });
    const list = await p.evaluate(() => [...document.querySelectorAll(".main :is(input, textarea)")].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden" && !e.disabled && !/checkbox|radio|range|file|date|time|month|button|submit|hidden/.test(e.type))
      .map((e, i) => { e.dataset.t3 = i; return { i, type: e.type, id: e.id || e.className, was: e.value }; }));
    ok(list.length > 0, `${name}: fields to type in`, list);
    for (const f of list) {
      // one field at a time, as a hand would; its words, the keyboard put away, the page at its top, pulled
      const q = p.locator(`[data-t3="${f.i}"]`);
      await q.evaluate((e) => { e.focus(); e.select?.(); });
      await p.keyboard.type(WORDS[f.type] || "例の字"); await wait(p, 120);
      const typed = await q.evaluate((e) => e.value);
      await p.evaluate(() => { document.activeElement?.blur(); }); await wait(p, 250);
      f.typed = typed; f.left = await q.count() ? await q.evaluate((e) => e.value) : "(gone)";
    }
    await p.evaluate(() => scrollTo(0, 0)); await wait(p, 500);
    const read = () => p.evaluate((ids) => ids.map((i) => { const e = document.querySelector(`[data-t3="${i}"]`); return e ? e.value : "(gone)"; }), list.map((f) => f.i));
    const before = await read(), x = await pull(p), after = await read();
    ok(x.ready && x.said === "更新しました" && loads === 0 && JSON.stringify(before) === JSON.stringify(after) && list.every((f) => f.left === "(gone)" || f.typed === f.left), `${name}: what was typed in its ${list.length} fields as it was after a pull`, { x, loads, list, before, after });
    clean(p, name); await p.context().close();
  }
}

(async () => {
  const b = await launch();
  await Promise.all([alone(b).then(() => account(b)),
    fields(b, [["ToDo", "todo"], ["目標", "goal"], ["つみかさね", "tsumi"], ["日記", "journal"], ["からだ", "weight"]]),
    fields(b, [["運動", "workout"], ["勉強", "study"], ["ルーティーン", "routine"], ["家計簿", "money"]])]);
  await b.close();
  console.log(R.fails ? `FAIL ${R.fails}` : "ALL OK"); process.exit(R.fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.stack); process.exit(1); });
