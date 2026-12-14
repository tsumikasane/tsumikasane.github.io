// 家計簿's month (over まとめ and バイト), changed as the app has it since 2026-12-14 (the user's call: its 前月 and 翌月
// taken out, the month alone, pressed for it on wheels): the month's button, the year's and the month's rows on the
// wheels, then 完了. pickMoneyMonth(p, "2026-10"); stepMoneyMonth(p, -1) for the month before the one shown (as 前月 did),
// 1 for the one after (翌月); shownMoneyMonth(p) the month shown, "2026-11"
const wait = (p, ms) => p.waitForTimeout(ms);
async function shownMoneyMonth(p) {
  const t = await p.evaluate(() => document.getElementById("moneyMonthBtn")?.textContent || "");
  const m = t.match(/(\d+)年(\d+)月/);
  return m ? `${m[1]}-${m[2].padStart(2, "0")}` : "";
}
async function pickMoneyMonth(p, ym) {
  const [y, m] = ym.split("-").map(Number);
  await p.click("#moneyMonthBtn"); await wait(p, 500);
  await p.click(`#mpY-${y}`); await wait(p, 450);
  await p.click(`#mpM-${m}`); await wait(p, 550);
  await p.click("#sheetDone"); await wait(p, 600);
}
async function stepMoneyMonth(p, by) {
  const [y, m] = (await shownMoneyMonth(p)).split("-").map(Number), d = new Date(Date.UTC(y, m - 1 + by, 1));
  await pickMoneyMonth(p, `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
}
module.exports = { pickMoneyMonth, stepMoneyMonth, shownMoneyMonth };
