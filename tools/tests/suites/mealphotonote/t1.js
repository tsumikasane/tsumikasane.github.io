// 食事 (the user's call, 2026-12-17, 保留中の修正案の100, tools/REMOVED.md): the meal photo's three 「この端末の中だけ」
// lines taken out, the words only: under the photo picked in the 区分's screen (写真はこの端末の中だけに保存されます。), under
// 食事を編集's 写真 (写真はこの端末の中だけに保存され、同期やバックアップには入りません。) and under 食事の写真's photos
// (写真はこの端末の中だけにあります。). Kept: 写真を付ける, the photo picked, small, with 外す (外す takes it off); the meal added
// keeps it (in the list, in 食事の写真, large when pressed); 食事を編集's 写真 with the photo, 変える and 外す. No sideways scroll;
// no errors; the real notification server never asked. (The 食事 here are made up)
const { chromium } = require("playwright");
const { P, at, phone, seed } = require("./lib");
let fails = 0;
const ok = (c, m, x) => { console.log((c ? "OK   " : "FAIL ") + m + (x !== undefined && !c ? "  " + JSON.stringify(x) : "")); if (!c) fails++; };
const wait = (p, ms) => p.waitForTimeout(ms);
const DAY = "2026-12-05";
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAIAAAAmkwkpAAAAEElEQVR4nGP438AARwzEcQB+ohfxXaFgBQAAAABJRU5ErkJggg==", "base64");
const ls = (p, k) => p.evaluate(({ P, k }) => JSON.parse(localStorage.getItem(P + k) || "[]"), { P, k });
const txt = (p, sel) => p.evaluate((sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, " ").trim() ?? null, sel);
const LOCAL = /この端末の中だけ|同期やバックアップには入りません/;
// a box: its words, the lines in it, whether it ends at its last thing, and how far the page sticks out
const look = (p, sel) => p.evaluate((sel) => {
  const b = document.querySelector(sel);
  if (!b) return null;
  return { text: b.innerText.replace(/\s+/g, " ").trim(), notes: b.querySelectorAll(".dt4-photo-note, p.sub").length,
    imgs: b.querySelectorAll("img").length, side: document.documentElement.scrollWidth - innerWidth };
}, sel);
const errs = [], real = [];
async function device(b, o = {}) {
  const p = await phone(b, at("20:00", DAY), { deviceScaleFactor: 1, ...o });
  p.real = [];
  await p.context().addInitScript(() => { window.__pushServer = "https://push.example.test"; });
  await p.context().route("https://push.example.test/**", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  await p.context().route("https://tsumikasane-push.tsumikasane-app.workers.dev/**", (r) => { p.real.push(r.request().url()); return r.abort(); });
  await seed(p, { meals: [], settings: [{ id: "kcalGoal", target: 1800, updatedAt: 1 }] }, "diet");
  await p.evaluate((P) => localStorage.setItem(P + "dietPart", "meal"), P); await p.reload(); await wait(p, 1200);
  return p;
}
const done = async (p) => { errs.push(...p.errs); real.push(...p.real); await p.close(); };

async function run(b, tag, o) {
  const p = await device(b, o);
  // 1. 朝食's screen: a photo picked shows small with 外す, and no 「写真はこの端末の中だけに保存されます。」
  await p.click('#mealSlots button[data-slot="朝食"]'); await wait(p, 500);
  await p.setInputFiles("#dt4PhotoFile", { name: "a.png", mimeType: "image/png", buffer: PNG }); await wait(p, 900);
  let g = await look(p, "#dt4PhotoField");
  ok(g && g.text === "外す" && g.imgs === 1 && !g.notes && g.side <= 0, `${tag} 1. the photo picked: small, with 外す; no 「この端末の中だけ」 under it`, g);
  // 外す takes it off (写真を付ける back), and a second one picked
  await p.click("#dt4PhotoField button"); await wait(p, 300);
  ok((await txt(p, "#dt4PhotoField")) === "写真を付ける" && !!(await p.$("#dt4PhotoFile")), `${tag} 1. 外す: 写真を付ける back`, await txt(p, "#dt4PhotoField"));
  await p.setInputFiles("#dt4PhotoFile", { name: "a.png", mimeType: "image/png", buffer: PNG }); await wait(p, 900);
  ok(!LOCAL.test(await p.evaluate(() => document.getElementById("mealRec").innerText)), `${tag} 1. none anywhere in the 区分's screen`);
  await p.fill("#mealText", "カレー"); await p.fill("#mealKcal", "700"); await p.click("#mealRecAdd"); await wait(p, 1200);
  await p.click("#mealRecClose"); await wait(p, 500);
  const ms = await ls(p, "meals");
  ok(ms.length === 1 && ms[0].text === "カレー" && ms[0].kcal === 700 && ms[0].slot === "朝食", `${tag} 1. the 食事 added`, ms);
  // 2. 食事の写真 (the photos): the one photo, pressed opens large; no 「写真はこの端末の中だけにあります。」 under it
  g = await look(p, "#dt7Gallery");
  ok(g && g.imgs === 1 && !g.notes && !LOCAL.test(g.text) && g.side <= 0, `${tag} 2. 食事の写真: the photo there, no 「この端末の中だけ」 under it`, g);
  await p.click("#dt7Gallery .dt7-gal-cell"); await wait(p, 300);
  ok(await p.evaluate(() => document.getElementById("dt4PhotoView")?.open === true) && /カレー/.test(await txt(p, "#dt4PhotoCap")), `${tag} 2. large when pressed`);
  await p.click("#dt4PhotoClose"); await wait(p, 200);
  ok(!LOCAL.test(await p.evaluate(() => document.getElementById("part-meal").innerText)), `${tag} 2. none anywhere on the 食事 page`);
  // 3. 食事を編集: 写真 with the photo, 変える and 外す; no 「…同期やバックアップには入りません。」 under it
  await p.click("#mealList button[data-edit]"); await wait(p, 900);
  g = await look(p, "#dt4PhotoRow");
  ok(g && g.text === "写真 変える 外す" && g.imgs === 1 && !g.notes && g.side <= 0, `${tag} 3. 食事を編集's 写真: the photo, 変える, 外す; no 「この端末の中だけ」 under it`, g);
  ok(!LOCAL.test(await p.evaluate(() => document.body.innerText)), `${tag} 3. none anywhere`);
  await done(p);
}

(async () => {
  const b = await chromium.launch();
  await run(b, "393");
  await run(b, "320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" });
  ok(!errs.length && !real.length, "no page errors, the real notification server never asked", { errs, real });
  await b.close();
  console.log(fails ? `FAIL ${fails}` : "ALL OK"); process.exit(fails ? 1 : 0);
})().catch((e) => { console.log("FAIL Error " + e.message); process.exit(1); });
