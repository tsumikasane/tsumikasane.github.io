// 勉強 (the user's call, 2026-12-13): under a 教材 with no record, 「<科目>・まだ記録がありません」 is not there any more (the
// 教材, its name and its bar kept); one with a total and no record keeps 「0 / 100 ページ」 alone; one with records keeps its
// line as it was, its 科目 first. A record put in from the form brings the line back for that 教材. The 教材 kept as they
// were. 320 wide and dark too; no errors; the real notification server never asked.
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const today = "2026-12-13", T = (d, hm = "09:00") => Date.parse(`${d}T${hm}:00+09:00`);
// 英語 and 数学; 教材: 単語帳 (英語, no total, no record), 問題集 (数学, 100 ページ, no record), 長文 (英語, a record on 12/10 to 30)
const MATS = [{ id: "bk", name: "単語帳", sub: "en", unit: "ページ" }, { id: "pb", name: "問題集", sub: "ma", total: 100, unit: "ページ" },
  { id: "rd", name: "長文", sub: "en", unit: "ページ" }];
const DATA = {
  subjects: [{ id: "en", name: "英語", color: "blue", order: 0, createdAt: T("2026-10-01") }, { id: "ma", name: "数学", color: "green", order: 1, createdAt: T("2026-10-01") }],
  study: [{ id: "s1", date: "2026-12-10", subjectId: "en", minutes: 60, mat: "rd", upto: 30, createdAt: T("2026-12-10", "21:00") }],
  settings: [{ id: "studyMats", list: MATS, updatedAt: 1 }],
};
const wait = (p, ms) => p.waitForTimeout(ms);
const flat = (s) => (s ?? "").replace(/[\s　 ]+/g, "");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
// (the ・ between the parts is drawn, not text: 「英語30ページまで…」 read)
const rows = (p) => p.evaluate(() => [...document.querySelectorAll("#stMatList > li")].map((li) => ({
  name: li.querySelector(".st-row-name")?.textContent.trim(), sub: li.querySelector(".sub:not(.st2-pace)")?.innerText ?? null,
  bar: !!li.querySelector(".bar-track"), all: li.innerText })).map((r) => ({ ...r, sub: r.sub === null ? null : r.sub.replace(/[\s　 ]+/g, ""), all: r.all.replace(/[\s　 ]+/g, "") })));
const row = async (p, name) => (await rows(p)).find((r) => r.name === name);
const page = (p) => p.evaluate(() => ({ text: document.getElementById("sec-study")?.innerText || "", card: !document.getElementById("stMatCard").hidden,
  wide: document.documentElement.scrollWidth > innerWidth })).then((x) => ({ ...x, text: flat(x.text) }));
async function device(b, o = {}) {
  const p = await phone(b, at("10:00", today), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push("console: " + m.text().slice(0, 200)); });
  await seed(p, DATA, "study"); await wait(p, 1000);
  return p;
}
async function pickSubject(p, name) {
  if ((await p.getAttribute("#stSubjectPill", "aria-expanded")) !== "true") { await p.click("#stSubjectPill"); await wait(p, 400); }
  await p.locator('#stSubjectPick [role="option"]', { hasText: name }).click(); await wait(p, 500);
}
async function lookAll(p, tag) {
  const pg = await page(p), bk = await row(p, "単語帳"), pb = await row(p, "問題集"), rd = await row(p, "長文");
  ok(pg.card && (await rows(p)).length === 3, `${tag}: the 教材 card and its 3 教材 there`, await rows(p));
  ok(!pg.text.includes("まだ記録がありません"), `${tag}: no 「まだ記録がありません」 on the page`, pg.text);
  ok(bk && bk.sub === null && !bk.all.includes("英語") && bk.all === "単語帳", `${tag}: 単語帳 (no record): its name only`, bk);
  ok(pb && pb.bar && pb.sub === "0/100ページ" && !pb.all.includes("数学"), `${tag}: 問題集 (100 ページ, no record): its bar and 「0 / 100 ページ」 alone`, pb);
  ok(rd && rd.sub && rd.sub.startsWith("英語") && rd.sub.includes("30ページまで") && rd.sub.includes("1時間") && rd.sub.includes("最後は"), `${tag}: 長文 (a record): its line as it was`, rd);
  return pg;
}

(async () => {
  const b = await chromium.launch();
  const p = await device(b);
  await lookAll(p, "1");

  // a record of 単語帳 from the form (30 分, 英語, 単語帳): its line back, 科目 first
  await p.fill("#stMin", "30"); await p.dispatchEvent("#stMin", "input");
  await pickSubject(p, "英語");
  await p.selectOption("#stMat", "bk"); await p.dispatchEvent("#stMat", "change"); await wait(p, 300);
  await p.click("#studyForm button[type=submit]"); await wait(p, 900);
  const nw = (await ls(p, "study")).find((x) => x.mat === "bk");
  ok(nw && nw.minutes === 30 && nw.subjectId === "en", "2: the record put in", nw);
  const bk2 = await row(p, "単語帳");
  ok(bk2 && bk2.sub && bk2.sub.startsWith("英語") && bk2.sub.includes("30分") && bk2.sub.includes("最後は") && !bk2.all.includes("まだ記録"), "2: 単語帳 now has its line", bk2);

  // the 教材 kept as they were
  const mats = (await ls(p, "settings")).find((x) => x.id === "studyMats");
  ok(mats && JSON.stringify(mats.list) === JSON.stringify(MATS), "3: the 教材 kept", mats);

  // after a reload: the same
  await p.reload(); await wait(p, 1200);
  const pg = await page(p), pb4 = await row(p, "問題集");
  ok(!pg.text.includes("まだ記録がありません") && pb4 && pb4.sub === "0/100ページ" && (await row(p, "単語帳")).sub.startsWith("英語"), "4: after a reload, the same", await rows(p));
  ok(!p.errs.length, "4: no errors", p.errs);
  ok(!p.real.length, "4: the real notification server never asked", p.real);
  await p.context().close();

  // dark, 320 wide
  const q = await device(b, { colorScheme: "dark", viewport: { width: 320, height: 700 } });
  const pq = await lookAll(q, "5 (dark 320)");
  ok(!pq.wide, "5: no sideways scroll");
  ok(!q.errs.length && !q.real.length, "5: no errors, no real server", { errs: q.errs, real: q.real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
