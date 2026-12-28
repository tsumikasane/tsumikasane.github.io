// 骨組みの画面 (skeleton screen, #845, the user's call, 2026-12-22: 「つみかさねアプリにskeleton screenを実装して」): as the app opens,
// the page to come stands there as grey bones before the app's long script has come: this device's own, as it last saw
// that page, else plain ones. t1: the bones themselves
const { launch, open, serve, page, bones, real, kept, reporter, MAIN, KEY } = require("./lib");
const r = reporter(), ok = r.ok;
const PAGES = ["home", "calendar", "todo", "goal", "tsumi", "journal", "diet", "study", "routine", "money", "runlevel", "countdown"];
const all = async (list, n, fn) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const x = q.shift(); try { await fn(x); } catch (e) { ok(false, `${x}: ${String(e).slice(0, 200)}`); } } })); };
(async () => {
  // ---- the file: the bones first, nothing before them to wait for, all of it small ----
  const t = await page(), at = (s, from = 0) => t.indexOf(s, from);
  const skel = at('id="skel"'), big = at("<style>", at("<body")), first = at("<script"), tiny = t.slice(first, at("</script>", first)).replace(/^<script[^>]*>/, "");
  ok(skel > 0 && skel < big && big < t.lastIndexOf(MAIN), "the bones stand before the app's long style and its script", [skel, big]);
  ok(first > skel && tiny.length < 1024, "the first script is theirs, of under 1,024 letters (Safari looks ahead of a longer one)", [first, tiny.length]);
  ok(!/<link[^>]+rel="?stylesheet/i.test(t.slice(0, big)), "no style sheet to be fetched before them");
  const ink = (t.match(/<p class="sk-ink"[^>]*>([^<]*)<\/p>/) || [, ""])[1].replace(/\s/g, "");
  ok(ink.length > 200 && at('class="sk-ink"') > first && at('class="sk-ink"') < big, "over 200 letters after it, before the long style (Safari shows nothing before)", ink.length);
  ok(t.split("</head>").length === 2 && t.split("<title>").length === 2, "one </head> and one title, as the test version's maker looks for them");

  const b = await launch();
  // ---- every page a launch can open: its bones where its cards and words are ----
  const look = async (key, o = {}, tag = "") => {
    const p = await open(b, key, o);
    await p.reload(); await p.waitForTimeout(2300);
    const R = await real(p), K = await kept(p), k = K[key];
    ok(k && k.w === p.viewportSize().width && k.z.length === 4 && k.z[0].length > 0, `${key}${tag}: kept once it stands`, k && [k.w, k.z.map((a) => a.length)]);
    ok(!!k && k.z.flat().every((n) => Number.isInteger(n)) && Object.keys(k).every((x) => "wdza".includes(x)) && JSON.stringify(k).length < 8000, `${key}${tag}: places and sizes alone, no word of a record`, k && JSON.stringify(k).length);
    // (this test program's browser says it has a mouse for the moment a page goes away, and 月's ‹ › come out for one: what
    // it kept then is no phone's, so not kept here, 2026-12-28)
    if (key === "calendar") await p.evaluate(() => { window.__skel = false; });
    await serve(p, "cut"); await p.reload(); await p.waitForTimeout(250);
    const pts = [...R.cards, ...R.words, ...R.gaps], B = await bones(p, pts);
    if (!B) { ok(false, `${key}${tag}: bones up before the script`); await p.context().close(); return; }
    const n = R.cards.length, m = n + R.words.length, on = B.at.slice(n, m).filter((x) => x === "i").length;
    ok(!B.def && !!k && B.many.join() === k.z.map((a) => a.length / 5).join(), `${key}${tag}: its own bones are up, before the script`, [B.def, B.many]);
    ok(n > 0 && B.at.slice(0, n).every(Boolean), `${key}${tag}: every card (${n}) has its own`, R.cards.filter((c, i) => !B.at[i]));
    ok(R.words.length > 2 && on >= R.words.length * .93, `${key}${tag}: ${on} of ${R.words.length} lines of words lie under a bone`, R.words.filter((c, i) => B.at[n + i] !== "i").slice(0, 8));
    ok(B.at.slice(m).every((x) => !x), `${key}${tag}: nothing beside the cards`, R.gaps.filter((c, i) => B.at[m + i]));
    ok(p.errs.length === 0, `${key}${tag}: no error`, p.errs);
    await p.context().close();
  };
  await all([...PAGES.map((x) => [x]), ["home", { viewport: { width: 320, height: 640 } }, " (320)"], ["diet", { colorScheme: "dark" }, " (dark)"], ["todo", { viewport: { width: 1024, height: 768 } }, " (1024)"]], 4, (a) => look(...a));

  // ---- the page picked by the address, as boot opens it ----
  const p = await open(b, "home");
  await p.evaluate(({ K, PAGES }) => { const d = new Date().toDateString(); PAGES.forEach((k, i) => localStorage.setItem(K + k, JSON.stringify({ w: 393, d, z: [[20, 100 + i * 40, 100, 30, 10], [30, 110 + i * 40, 40, 10, 5], [], []] }))); }, { K: KEY, PAGES });
  await serve(p, "cut");
  const row = PAGES.map((k, i) => [90, 128 + i * 40]);
  for (const [hash, key] of [["", "home"], ["#home", "home"], ["#calendar", "calendar"], ["#calendar:2026-11-20", "calendar"], ["#todo:t1", "todo"], ["#goal:g1", "goal"], ["#weather", "tsumi"], ["#tsumi:recs", "tsumi"], ["#records", "tsumi"], ["#reclist", "tsumi"], ["#recday", "tsumi"], ["#trash", "tsumi"], ["#copies", "tsumi"], ["#sync", "tsumi"], ["#tsumiyear", "tsumi"],
    ["#weight", "diet"], ["#meal", "diet"], ["#workout", "diet"], ["#job", "money"], ["#book", "money"], ["#runlevel", "runlevel"], ["#countdown", "countdown"], ["#study", "study"], ["#routine", "routine"], ["#journal", "journal"]]) {
    await p.goto("about:blank"); await p.goto(new URL("./" + hash, process.env.URL0 || "http://localhost:8765/").href);
    const B = await bones(p, row), got = B && PAGES[B.at.findIndex(Boolean)];
    ok(got === key && B.at.filter(Boolean).length === 1, `${hash || "(no page in the address)"} → ${key}'s bones`, got);
  }

  // ---- plain ones where it has none of its own: a page not seen yet, another width; its own again once turned back ----
  await p.goto("about:blank"); await p.goto(new URL("./#nosuchpage", process.env.URL0 || "http://localhost:8765/").href);
  let B = await bones(p, [[40, 200]]);
  ok(B && B.def && B.plain >= 4, "a page this device hasn't seen: plain bones", B);
  await p.goto("about:blank"); await p.goto(new URL("./#home", process.env.URL0 || "http://localhost:8765/").href);
  await p.setViewportSize({ width: 500, height: 852 }); await p.waitForTimeout(120);
  B = await bones(p, row);
  ok(B && B.def, "at another width: plain ones", B);
  await p.setViewportSize({ width: 393, height: 852 }); await p.waitForTimeout(120);
  B = await bones(p, row);
  ok(B && !B.def && B.at[0] === "b", "turned back: its own again", B);
  for (const bad of ["{", "null", "7", '{"w":393,"d":"x"}']) {
    await p.evaluate(({ K, bad }) => localStorage.setItem(K + "home", bad), { K: KEY, bad }); await p.reload();
    B = await bones(p);
    ok(B && B.def && !p.errs.length, `what is kept unreadable (${bad}): plain ones, no error`, [B, p.errs]);
  }

  // ---- a new day: the page as it was first that day; the same day, as last seen ----
  const day = (d) => p.evaluate(({ K, d }) => localStorage.setItem(K + "home", JSON.stringify({ w: 393, d, z: [[20, 100, 100, 30, 10], [], [], []], a: [[20, 300, 100, 30, 10], [], [], []] })), { K: KEY, d });
  const today = await p.evaluate(() => new Date().toDateString());
  await day(today); await p.reload(); B = await bones(p, [[70, 115], [70, 315]]);
  ok(B && B.at[0] === "b" && !B.at[1], "the same day: as last seen", B);
  await day("Sun Nov 15 2026"); await p.reload(); B = await bones(p, [[70, 115], [70, 315]]);
  ok(B && !B.at[0] && B.at[1] === "b", "a day after: as it was first that day", B);

  // ---- its colours the page's own; its light, none where less motion is asked for; not in the way of a finger or VoiceOver ----
  for (const scheme of ["light", "dark"]) for (const motion of ["no-preference", "reduce"]) {
    await p.emulateMedia({ colorScheme: scheme, reducedMotion: motion }); await p.reload(); await p.waitForTimeout(60);
    const c = await p.evaluate(() => {
      const of = (v) => { const i = document.createElement("i"); i.style.background = `var(${v})`; document.body.append(i); const c = getComputedStyle(i).backgroundColor; i.remove(); return c; };
      const s = document.getElementById("skel"); if (!s) return null;
      const l = getComputedStyle(s.querySelector(".sk-own i"), "::after");
      return { same: of("--sk-bg") === of("--bg") && of("--sk-card") === of("--surface"), up: getComputedStyle(s).backgroundColor === of("--bg"), light: l.content !== "none" && l.animationName === "sk-light", hidden: s.getAttribute("aria-hidden"), touch: getComputedStyle(s).pointerEvents, all: (({ left, top, right, bottom }) => [left, top, right, bottom].join())(s.getBoundingClientRect()) };
    });
    ok(c && c.same && c.up, `${scheme}: the page's own colours`, c);
    ok(c && c.light === (motion !== "reduce"), `${scheme}, ${motion === "reduce" ? "less motion: no light over them" : "a light passes over them"}`, c);
    ok(c && c.hidden === "true" && c.touch === "none" && c.all === "0,0,393,852", `${scheme}: over the whole screen, unread and untouched`, c);
  }
  const asked = p.real.filter((u) => !/gstatic/.test(u)); // (the sign-in's own script, which the app looks for: refused here)
  ok(p.errs.length === 0 && asked.length === 0, "no error; no real server asked", [p.errs, asked]);
  await b.close();
  console.log(r.fails ? `FAIL ${r.fails}` : "ALL OK");
  process.exit(r.fails ? 1 : 0);
})().catch((e) => { console.log("FAIL (stopped) " + e.stack); process.exit(1); });
