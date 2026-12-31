// app.html, what sw.js takes to the device: index.html without its comments and nothing else gone (the user's call,
// 2026-12-31: 「てかなんかアプリの立ち上げ重くない？調べて修正して」). The same elements, words and rules, the same version, and a good
// deal less to take in. Where the served folder has the tool (tools/lighter.js), what it makes of index.html as it is now is
// looked at, as app.html itself is made only when a change is put out; its script is compared by the tool
const { chromium } = require("playwright"); const fs = require("fs"), os = require("os"), path = require("path"), zlib = require("zlib"), { spawnSync } = require("child_process");
const { URL0 } = require("./lib");
let bad = 0;
const ok = (c, m, x) => { if (!c) { bad++; console.log("FAIL " + m, x === undefined ? "" : JSON.stringify(x)); } else console.log("ok " + m); };
const get = async (f) => { const r = await fetch(new URL(f, URL0)); return r.ok ? await r.text() : ""; };
(async () => {
  const [full, out, tool] = await Promise.all([get("index.html"), get("app.html"), get("tools/lighter.js")]), ver = (s) => /^\s*const APP_VERSION = "([^"]*)"/m.exec(s)?.[1];
  ok(out && ver(out) && ver(out) === ver(full), "app.html is there, of the same version", [ver(out), ver(full)]);
  let light = out;
  if (tool) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "light-")); fs.writeFileSync(path.join(d, "lighter.js"), tool); fs.writeFileSync(path.join(d, "index.html"), full);
    const run = (from) => spawnSync(process.execPath, ["--expose-internals", "lighter.js", from, "app.html"], { cwd: d, encoding: "utf8" });
    const r = run("index.html"); ok(r.status === 0, "the tool makes it", r.stderr); light = fs.readFileSync(path.join(d, "app.html"), "utf8");
    // comments in every place, and what only looks like one
    fs.writeFileSync(path.join(d, "small.html"), `<p>a</p><!-- x --><p title="<b>">b</p>\n  <!-- y\n z -->\n<style>\n/* one */\n.a /* two */ { content: "/* no */"; background: url(data:x/*y); } /* three */\n</style>\n<script>\n// one\nconst a = "// no", b = \`/* no \${1 /* yes */ + 2} */\`, c = /[/*]/.test("x"); // two\nfunction f() { return /* here\n*/ 1; }\n</script>\n`);
    run("small.html"); const small = fs.readFileSync(path.join(d, "app.html"), "utf8");
    ok(small === `<p>a</p><p title="<b>">b</p>\n<style>\n.a { content: "/* no */"; background: url(data:x/*y); }\n</style>\n<script>\nconst a = "// no", b = \`/* no \${1 + 2} */\`, c = /[/*]/.test("x");\nfunction f() { return\n1; }\n</script>\n`, "comments of every kind go, what only looks like one stays", small);
    fs.rmSync(d, { recursive: true });
  }
  const z = (s) => zlib.gzipSync(s).length; ok(z(light) < z(full) * 0.72, "a good deal less to take in", [z(light), z(full)]);
  const b = await chromium.launch(), p = await b.newPage(); await p.goto("about:blank");
  const r = await p.evaluate(([full, light]) => {
    const read = (html) => {
      const d = new DOMParser().parseFromString(html, "text/html"), say = []; let comments = 0;
      const walk = (n) => { for (const c of [...n.childNodes]) { if (c.nodeType === 8) { comments++; c.remove(); } else walk(c); } };
      const css = [...d.querySelectorAll("style")].map((s) => { const x = document.createElement("style"); x.textContent = s.textContent; document.head.append(x); const all = [...x.sheet.cssRules].map((q) => q.cssText); x.remove(); return all; });
      for (const s of d.querySelectorAll("style, script")) s.textContent = "";
      walk(d); d.normalize();
      const tell = (n) => { for (const c of n.childNodes) if (c.nodeType === 3) say.push(c.data.replace(/\s+/g, " ")); else if (c.nodeType === 1) { say.push("<" + c.tagName + [...c.attributes].map((a) => ` ${a.name}=${a.value}`).join("")); tell(c); } };
      tell(d);
      return { say, css: css.flat(), comments, only: 0 };
    };
    const a = read(full), c = read(light), at = (x, y) => { const i = Math.max(x.length, y.length); for (let k = 0; k < i; k++) if (x[k] !== y[k]) return [k, String(x[k]).slice(0, 120), String(y[k]).slice(0, 120)]; return null; };
    return { n: a.say.length, rules: a.css.length, dom: at(a.say, c.say), css: at(a.css, c.css), left: c.comments };
  }, [full, light]);
  ok(r.n > 3000 && !r.dom, "the same elements and words", r); ok(r.rules > 3000 && !r.css, "the same rules of style", r); ok(r.left === 0, "no comment left in the page", r.left);
  await b.close(); console.log(bad ? `FAIL ${bad}` : "ALL OK"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log("FAIL", e.message.slice(0, 300)); process.exit(1); });
