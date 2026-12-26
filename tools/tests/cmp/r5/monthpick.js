const { chromium } = require('playwright');
let fails = 0;
const ok = (c, m, x) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m + (x !== undefined ? ': ' + (typeof x === 'string' ? x : JSON.stringify(x)) : '')); };
(async () => {
  const out = process.argv[2], base = process.argv[3] || 'http://localhost:8765/';
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, timezoneId: 'Asia/Tokyo' });
  await p.context().clock.setFixedTime(new Date('2026-11-20T10:00:00+09:00')); // (the months it turns to are counted from here)
  const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(base); await p.evaluate(() => localStorage.clear());
  await p.goto(base + '#calendar'); await p.reload(); await p.waitForTimeout(700);
  const title = () => p.evaluate(() => calMonthName.textContent);
  const band = () => p.evaluate(() => [...mpWheels.querySelectorAll('.wheel-col')].map((c) => c.querySelector('.wheel-item.on')?.textContent));
  const t0 = await title();
  await p.tap('#calMonthBtn'); await p.waitForTimeout(600);
  const st = await p.evaluate(() => ({ open: daySheet.open, title: sheetTitle.textContent, cancel: !sheetCancel.hidden && sheetCancel.textContent, done: !sheetDone.hidden && sheetDone.textContent, cols: mpWheels.querySelectorAll('.wheel-col').length, band: !!mpWheels.querySelector('.wheel-band'), today: !!document.getElementById('mpToday') }));
  ok(st.open && st.title === '' && !st.cancel && st.done === '完了' && st.cols === 1 && st.band && !st.today, 'the picker: 年月 on one wheel in a band (案B, 2026-12-27; the year and the month on two before), 完了 (今月に戻る and the words 月を選ぶ: taken out, 2026-12-03; キャンセル, 2026-12-09)', st);
  ok(JSON.stringify(await band()) === JSON.stringify([t0]), 'it starts at the month on show', await band());
  await p.screenshot({ path: `${out}/mp_open.png` });
  // turned 21 rows down (2026年11月 → 2028年8月, a row 54 high; by touch-like scrolling), then 完了
  await p.evaluate(() => { mpWheels.querySelector('.wheel-col').scrollTop += 54 * 21; });
  await p.waitForTimeout(500);
  const turned = await band();
  ok(JSON.stringify(turned) === '["2028年8月"]', 'turned: 2028年8月 in the band', turned);
  await p.tap('#sheetDone'); await p.waitForTimeout(600);
  ok((await title()) === '2028年8月' && !(await p.evaluate(() => daySheet.open)), '完了: the calendar at 2028年8月', await title());
  // the months run on across the year: 8月 on 5 → 2029年1月 (one wheel; the months went round on their own before)
  await p.tap('#calMonthBtn'); await p.waitForTimeout(600);
  ok(JSON.stringify(await band()) === '["2028年8月"]', 'opened again: at the month on show');
  await p.evaluate(() => { mpWheels.querySelector('.wheel-col').scrollTop += 54 * 5; }); await p.waitForTimeout(500);
  ok(JSON.stringify(await band()) === '["2029年1月"]', 'on across the year (8月 on 5 → 2029年1月)', await band());
  // keys: ↓ a row at a time
  await p.focus('#mpWheels .wheel-col'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300);
  ok((await band())[0] === '2029年2月', 'a key: the next month', await band());
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  ok((await title()) === '2028年8月' && !(await p.evaluate(() => daySheet.open)), 'Esc: as it was', await title());
  // (今月に戻る under the wheels: taken out at the user's call, 2026-12-03, tools/REMOVED.md): not there; this month again
  // from the calendar's tab pressed again, as before
  await p.tap('#calMonthBtn'); await p.waitForTimeout(600);
  ok(!(await p.$('#mpToday')) && !/今月に戻る/.test(await p.evaluate(() => monthView.innerText)), 'no 今月に戻る under the wheels');
  await p.keyboard.press('Escape'); await p.waitForTimeout(600);
  await p.tap('#menu button[data-tab="calendar"]'); await p.waitForTimeout(600);
  ok((await title()) === t0, 'the calendar\'s tab again: this month', await title());
  // in 日 (週's 1日 since 2026-11-27, 月・週 at the foot): 完了 goes to the month's 1st
  if (await p.$('#calViews button[data-view="day"]')) await p.tap('#calViews button[data-view="day"]');
  else { await p.tap('#calViews button[data-view="week"]'); await p.waitForTimeout(300); await p.tap('#calDays button[data-days="1"]'); }
  await p.waitForTimeout(400);
  await p.tap('#calMonthBtn'); await p.waitForTimeout(600);
  await p.evaluate(() => { mpWheels.querySelector('.wheel-col').scrollTop += 54; }); await p.waitForTimeout(500);
  await p.tap('#sheetDone'); await p.waitForTimeout(600);
  ok(/^2026年12月1日/.test(await title()), '日: the picked month\'s 1st', await title());
  await p.tap('#calViews button[data-view="month"]'); await p.waitForTimeout(300);
  console.log('errors', JSON.stringify(errors));
  console.log(fails ? fails + ' FAILED' : 'ALL OK');
  await b.close();
})();
