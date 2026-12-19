// insert before:   // ---------- boot ----------
  window.__rt6 = { run: (id, d) => { const q = rt6QuitList().find((x) => x.id === id); return q ? [rt6QuitRun(q, d), rt6QuitBest(q)] : null; } };
