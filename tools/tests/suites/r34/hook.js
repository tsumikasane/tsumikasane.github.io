// insert before:   // ---------- boot ----------
  window.__bd2 = { plateau: () => bd2Plateau(), alarms: (n) => bd2WeekAlarms(n), week: (d) => bd2WeekText(d), sleepAvg: (d) => bd2SleepAvg(d), sig: () => pushSig(), miles: () => bd2Miles() };
