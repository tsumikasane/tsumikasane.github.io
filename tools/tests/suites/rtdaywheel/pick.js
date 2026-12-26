// a page's day, picked as a person does: ルーティーン's since 2026-12-03 (the user's call: 「ルーティーンページの「前日翌日きょう」
// を削除して。2026/12/03はドラムロール式にしてほしい」), and 日記・からだ・勉強's since 2026-12-03 too (the user's call: 「全部
// やって」 to the offer to pick their day on wheels as ルーティーン's; a date field before). goDay(p, d, sec) presses the day on
// the page sec (ルーティーン's when none is named; pressed all the same on a page not showing), turns each of its two wheels till
// the 年月 and the day are in the band (案B, the user's call, 2026-12-27: 「案bで」; the year, the month and the day on three
// before), coming to rest there, and presses 完了. turn(p, id) turns the wheel an option is on
// to it, as a flick that comes to rest there does. dayOn(p, sec) is the day that page shows (2026-11-10), as its day says it
// (2026/11/10)
const turn = (p, id) => p.evaluate((id) => { const it = document.getElementById(id), col = it.parentElement; col.scrollTop = it.offsetTop - col.firstElementChild.offsetTop; }, id);
async function goDay(p, d, sec = "#sec-routine") {
  const btn = `${sec} .datenav .dp-btn`;
  await p.waitForFunction(() => !document.getElementById("daySheet").open); // (a sheet still going away: the day opens none till it has)
  if (await p.isVisible(btn)) await p.click(btn);
  else await p.evaluate((s) => document.querySelector(s).click(), btn);
  await p.waitForSelector("#dayPickView:not([hidden])"); await p.waitForTimeout(500);
  for (const id of [`dpYM-${d.slice(0, 7)}`, `dpD-${d}`]) { await turn(p, id); await p.waitForTimeout(450); }
  await p.click("#sheetDone"); await p.waitForTimeout(700);
}
const dayOn = (p, sec = "#sec-routine") => p.evaluate((s) => document.querySelector(s + " .datenav .dp-btn")?.textContent.trim().replaceAll("/", "-") ?? null, sec);
module.exports = { goDay, turn, dayOn };
