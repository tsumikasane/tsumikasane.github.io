// insert before:   // ---------- boot ----------
  window.__dt18 = { lines: (t) => dt18Lines(t), recipes: () => dt18Recipes(), noise: () => { const r = dt18Noise(); return r && { band: r.band, n: r.devs.length, inside: r.inside, last: r.last }; } };
