// insert before:   // ---------- boot ----------
  window.__rs = { alarms: () => alarmTimes(Date.now()).map((a) => [a.at, a.title, a.body, a.tag || ""]), sig: () => JSON.stringify(pushSig()), streak: (id, d) => routineStreak(id, d), all: (d) => rtAllRun(d),
    miss: (d) => recMissing(d), diet: (d) => dietDayDone(d), put: (k, d) => recStartPut(k, d), sleep: () => document.querySelector('.tile[data-tile="diet"] .dt-col[data-part="sleep"]')?.innerText ?? "", tmr: () => { tpRender(); return $("calPanelBody").innerText; } };
