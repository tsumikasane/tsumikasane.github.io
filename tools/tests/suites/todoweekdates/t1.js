// ToDo (the user's call, 2026-12-09: 「週の見通しの「きょうあした」を削除して、「12月9日（水）12月10日（木）」を他の日付の
// サイズ感と合わせて」): 週の見通し (1週間)'s 7 days each by its date alone, no 「きょう」「あした」; the first two days' dates as
// the rest's (the same size, weight and colour, not small and grey beside the word). The days as before (○ 件・its time,
// 期限切れ ○ 件をふくむ, the names), each count on its date's line. A list picked, and back from 1か月, the same. At 320 wide
// no sideways scroll. The ToDos as they were; no errors; the real notification server never asked
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const J = JSON.stringify;
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const DAY = "2026-12-09", T0 = Date.parse(`${DAY}T09:00:00+09:00`);
const DATES = ["12月9日（水）", "12月10日（木）", "12月11日（金）", "12月12日（土）", "12月13日（日）", "12月14日（月）", "12月15日（火）"];
// きょう: レポートを出す (60 分) and 母に電話 (gone by); 12/10 洗濯 and 切符を買う (旅行); 12/12 英単語 50語; 期限なし 図書館の本を返す
const DATA = () => ({
  todos: [
    { id: "a", text: "レポートを出す", done: false, due: DAY, mins: 60, createdAt: T0 },
    { id: "d", text: "母に電話", done: false, due: "2026-12-08", createdAt: T0 + 1 },
    { id: "b", text: "洗濯", done: false, due: "2026-12-10", createdAt: T0 + 2 },
    { id: "g", text: "切符を買う", done: false, due: "2026-12-10", listId: "l1", createdAt: T0 + 3 },
    { id: "c", text: "英単語 50語", done: false, due: "2026-12-12", createdAt: T0 + 4 },
    { id: "e", text: "図書館の本を返す", done: false, due: "", createdAt: T0 + 5 },
  ],
  todoLists: [{ id: "l1", name: "旅行", createdAt: T0 }],
});
// the 7 days: each head's words, its date (the one piece of it reading 「○月○日（○）」: its tag, size, weight, colour, height),
// the head's .sub pieces, the count, the whole line, the count's middle against the date's; sideways
const look = (p) => p.evaluate(() => {
  const body = document.getElementById("tdPanelBody"), lis = [...body.querySelectorAll("ul.td-week > li")], sp = (x) => (x || "").replace(/\s+/g, " ").trim();
  return { title: document.getElementById("sheetTitle").textContent,
    days: lis.map((li) => {
      const head = li.querySelector(".td-week-head"), n = li.querySelector(".td-week-n");
      const d = [...head.querySelectorAll("*")].find((e) => !e.children.length && /^\d+月\d+日（.）$/.test(e.textContent.trim()));
      const cs = d ? getComputedStyle(d) : null, rd = d?.getBoundingClientRect(), rn = n.getBoundingClientRect();
      return { head: sp(head.innerText), date: d ? d.textContent.trim() : null, tag: d?.tagName || null, size: cs?.fontSize, weight: cs?.fontWeight, color: cs?.color,
        h: rd ? Math.round(rd.height) : null, subs: head.querySelectorAll(".sub").length, n: sp(n.textContent), line: sp(li.innerText), none: li.classList.contains("none"),
        right: Math.round(rn.right), mid: Math.round(rn.top + rn.height / 2), dateMid: rd ? Math.round(rd.top + rd.height / 2) : null };
    }),
    side: document.documentElement.scrollWidth - innerWidth };
});
const same = (xs) => new Set(xs).size === 1;
// each day by its date alone, all alike: no きょう・あした (nor きのう), no small date beside a word, the same size, weight and
// height; the days with ToDos one colour, those without another
const alike = (s) => s.days.length === 7 && J(s.days.map((d) => d.date)) === J(DATES) && s.days.every((d, i) => d.head.startsWith(DATES[i]) && !/きょう|あした|きのう/.test(d.head) && d.tag === "STRONG" && !d.subs)
  && same(s.days.map((d) => d.size)) && same(s.days.map((d) => d.weight)) && same(s.days.map((d) => d.h))
  && same(s.days.filter((d) => !d.none).map((d) => d.color)) && same(s.days.filter((d) => d.none).map((d) => d.color));
const shape = (s) => s.days.map((d) => [d.head, d.tag, d.size, d.weight, d.h, d.color, d.subs]);
async function device(b, width = 393) {
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1, viewport: { width, height: 852 } });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, DATA(), "todo"); await wait(p, 800);
  return p;
}
const week = async (p) => { await p.click("#todoWeek"); await wait(p, 700); };
const shut = async (p) => { for (let i = 0; i < 3 && (await p.evaluate(() => document.getElementById("daySheet").open)); i++) { await p.keyboard.press("Escape"); await wait(p, 700); } };
(async () => {
  const b = await chromium.launch();
  const p = await device(b);

  // 1. 週の見通し (ぜんぶ): 12/9 to 12/15 each by its date alone, the first two as the rest
  await week(p);
  let s = await look(p);
  ok(s.title === "週の見通し" && s.days.length === 7, "1. 週の見通し, 7 days", s.title);
  ok(!s.days.some((d) => /きょう|あした|きのう/.test(d.head)) && s.days.every((d) => !d.subs), "1. no 「きょう」「あした」 over the days, no small date beside them", s.days.map((d) => d.head));
  ok(alike(s), "1. each day by its date, 12/9 and 12/10 the same size, weight and colour as the others", shape(s));
  ok(parseFloat(s.days[0].size) > 13 && Number(s.days[0].weight) >= 600, "1. the dates as the others were (bold, not small)", [s.days[0].size, s.days[0].weight]);

  // 2. the days as before: 12/9 2 件・1時間 (期限切れ 1 件をふくむ), 12/10 2 件, 12/12 1 件, the rest 0 件; each count on its
  // date's line, the counts lined up
  ok(/^2 件・1\s?時間$/.test(s.days[0].n) && s.days[0].line.includes("期限切れ 1 件をふくむ") && s.days[0].line.includes("レポートを出す") && s.days[0].line.includes("母に電話"), "2. 12/9: 2 件・1時間, 期限切れ 1 件をふくむ, its names", s.days[0].line);
  ok(J(s.days.slice(1).map((d) => d.n)) === J(["2 件", "0 件", "1 件", "0 件", "0 件", "0 件"]) && s.days[1].line.includes("洗濯") && s.days[1].line.includes("切符を買う") && s.days[3].line.includes("英単語 50語"), "2. the other days as before", s.days.map((d) => d.line));
  ok(s.days.every((d) => Math.abs(d.mid - d.dateMid) <= 3) && same(s.days.map((d) => d.right)), "2. each count on its date's line, lined up on the right", s.days.map((d) => [d.mid, d.dateMid, d.right]));
  await p.locator("#tdPanelBody .chip-btn", { hasText: "洗濯" }).click(); await wait(p, 800);
  ok((await p.inputValue("#reText").catch(() => null)) === "洗濯", "2. a name pressed: its own sheet");
  await shut(p);

  // 3. the list 旅行: the same dates alike; 12/10 1 件 (切符を買う), the rest 0 件
  await p.locator("#todoTabs button", { hasText: "旅行" }).click(); await wait(p, 500);
  await week(p);
  s = await look(p);
  ok(alike(s) && J(s.days.map((d) => d.n)) === J(["0 件", "1 件", "0 件", "0 件", "0 件", "0 件", "0 件"]) && s.days[1].line.includes("切符を買う"), "3. a list: the dates alike, its own day as before", { shape: shape(s), n: s.days.map((d) => d.n) });

  // 4. 1か月 and back to 1週間: the same
  await p.locator(".td5-week-seg button", { hasText: "1か月" }).click(); await wait(p, 400);
  await p.locator(".td5-week-seg button", { hasText: "1週間" }).click(); await wait(p, 400);
  s = await look(p);
  ok(s.title === "週の見通し" && alike(s) && s.days[1].n === "1 件", "4. back from 1か月: the same", shape(s));
  await shut(p);

  // 5. the ToDos as they were; no errors
  ok(J(await ls(p, "todos")) === J(DATA().todos), "5. the ToDos as they were");
  ok(!p.errs.length && !p.real.length, "5. no page errors, the real notification server never asked", { errs: p.errs, real: p.real });

  // 6. 320 wide: the dates alike, each count on its date's line, no sideways scroll
  const q = await device(b, 320);
  await week(q);
  s = await look(q);
  ok(alike(s) && s.days.every((d) => Math.abs(d.mid - d.dateMid) <= 3) && same(s.days.map((d) => d.right)) && s.side <= 0, "6. 320 wide: the dates alike, each count on its line, no sideways scroll", { shape: shape(s), mids: s.days.map((d) => [d.mid, d.dateMid, d.right]), side: s.side });
  ok(!q.errs.length && !q.real.length, "6. no page errors, the real notification server never asked", { errs: q.errs, real: q.real });

  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
