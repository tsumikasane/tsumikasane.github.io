// insert before:   // ---------- boot ----------
  window.__cal15 = { alarms: (n) => alarmTimes(n), tt: () => openTT(), ttDrawn: () => (typeof cal15TTCanvas === "function" ? cal15TTCanvas(ttGet()).drawn : null), push: () => cal15Push(), day: () => calDay };
