// insert before:   // ---------- boot ----------
  window.__td5 = { risk: () => td5Risk().map((x) => ({ d: x.d, n: x.n, work: x.work, free: x.free, short: x.short })), nag: (n) => td5NagAlarms(n), by: () => td5ByChoices(), hours: () => td5HoursData(), sig: () => pushSig(), section: (id) => todoSection(todos.get(id)) };
  // (parse and made, ⑩ いつものセット's by the days before a date: taken out with いつものセット, 2026-12-03)
