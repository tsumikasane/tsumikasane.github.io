// insert before:   // ---------- boot ----------
  window.__dt18 = { lines: (t) => dt18Lines(t), recipes: () => dt18Recipes(), courses: () => dt18Courses().map((c) => ({ name: c.name, km: c.km, n: c.n, best: c.best.date, last: c.last.date, gap: c.gap })), noise: () => { const r = dt18Noise(); return r && { band: r.band, n: r.devs.length, inside: r.inside, last: r.last }; } };
