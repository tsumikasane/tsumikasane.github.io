// ToDo (the user's call, 2026-12-01): in ToDo's gear, under サブタスクの候補, 「上から順に出ます。ToDoの名前に「合う言葉」が入っている
// 候補は、いちばん上に出ます。」 taken out: not there, the sets first. Kept: the sets with ↑↓ (one moved, はじめの候補に戻す there;
// back as at first); a new ToDo's own 候補を編集 still with those words. No errors
const { chromium } = require("playwright");
const { P, phone, seed } = require("./lib");
const out = process.argv[2] || __dirname + "/shots";
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const DAY = "2026-12-01";
const LEAD = "上から順に出ます。ToDoの名前に「合う言葉」が入っている候補は、いちばん上に出ます。";
const closeSheet = async (p) => { await p.evaluate(() => { const b = ["sheetDone", "sheetCancel"].map((id) => document.getElementById(id)).find((x) => x && !x.hidden); b?.click(); }); await p.waitForTimeout(700); };
const look = (p) => p.evaluate(() => {
  const set = document.getElementById("td8IdeasSet"), ed = set?.querySelector(".td8-ed"), box = set?.closest("dialog") || document.body;
  return { head: document.getElementById("td8IdeasHead")?.textContent || "", first: ed?.firstElementChild ? `${ed.firstElementChild.tagName}.${ed.firstElementChild.className}` : null,
    names: [...(set?.querySelectorAll(".td8-ed-name") || [])].map((x) => x.textContent), reset: !!set?.querySelector(".td8-ed-reset"), text: box.innerText, lead: !!set?.querySelector(".td8-ideas-lead") };
});
(async () => {
  const b = await chromium.launch();
  const p = await phone(b, new Date(`${DAY}T12:00:00+09:00`), { deviceScaleFactor: 1 });
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (x) => x.abort());
  await seed(p, {}, "todo"); await p.waitForTimeout(600);
  await p.click("#todoSettings"); await p.waitForTimeout(900);
  let s = await look(p);
  ok(s.head === "サブタスクの候補" && s.names.length === 8 && s.names[0] === "レポート・課題" && !s.reset, "1a. サブタスクの候補, the eight at first (レポート・課題 first) still there", { head: s.head, names: s.names });
  ok(!s.lead && !s.text.includes(LEAD) && s.first === "UL.td8-ed-list", "1b. no 「上から順に出ます。…いちばん上に出ます。」, the sets first", { lead: s.lead, first: s.first });
  await p.locator("#td8IdeasSet").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  await p.screenshot({ path: out + "/todoideasleadnote.png" });
  // 2. レポート・課題 moved down: はじめの候補に戻す there; back as at first
  await p.locator("#td8IdeasSet .td8-ed-down").first().click(); await p.waitForTimeout(400);
  const s2 = await look(p);
  await p.click("#td8IdeasSet .td8-ed-reset"); await p.waitForTimeout(400);
  const s3 = await look(p);
  ok(s2.names[1] === "レポート・課題" && s2.reset && s3.names[0] === "レポート・課題" && !s3.reset && !s3.text.includes(LEAD), "2. ↓: moved, はじめの候補に戻す there; pressed, as at first; still no words", { moved: s2.names.slice(0, 2), back: s3.names.slice(0, 2) });
  await closeSheet(p);
  // 3. a new ToDo's own 候補を編集: still those words
  await p.click("#td23Fab:visible, #todoAdd:visible"); await p.waitForTimeout(800);
  await p.click("#todoForm .td8-ideas-btn"); await p.waitForTimeout(400);
  await p.click("#todoForm .td8-ideas-edit"); await p.waitForTimeout(400);
  const formLead = await p.evaluate(() => [...document.querySelectorAll("#todoForm .td8-ed .td8-ideas-lead")].map((x) => x.textContent));
  ok(formLead.includes(LEAD), "3. a new ToDo's 候補を編集: 「上から順に出ます。…」 still there", formLead);
  await closeSheet(p);
  ok(!p.errs.length, "no page errors", p.errs);
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
