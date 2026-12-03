// ルーティーン's day, picked as a person does since 2026-12-03 (the user's call: 「ルーティーンページの「前日翌日きょう」を
// 削除して。2026/12/03はドラムロール式にしてほしい」): the day on its page pressed, each wheel turned till the year, the month
// and the day are in its band (coming to rest there), and 完了. turn(p, id) turns the wheel an option is on to it, as a
// flick that comes to rest there does
const turn = (p, id) => p.evaluate((id) => { const it = document.getElementById(id), col = it.parentElement; col.scrollTop = it.offsetTop - col.firstElementChild.offsetTop; }, id);
async function goDay(p, d) {
  const [y, m, dd] = d.split("-").map(Number);
  await p.click("#sec-routine .datenav .dp-btn");
  await p.waitForSelector("#dayPickView:not([hidden])"); await p.waitForTimeout(500);
  for (const id of [`dpY-${y}`, `dpM-${m}`, `dpD-${dd}`]) { await turn(p, id); await p.waitForTimeout(450); }
  await p.click("#sheetDone"); await p.waitForTimeout(700);
}
module.exports = { goDay, turn };
