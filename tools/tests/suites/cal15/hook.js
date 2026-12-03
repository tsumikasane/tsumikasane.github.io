// insert before:   // ---------- boot ----------
  window.__cal15 = { alarms: (n) => alarmTimes(n), tt: () => openTT(), ttDrawn: () => cal15TTCanvas(ttGet()).drawn, push: () => cal15Push(), day: () => calDay };
