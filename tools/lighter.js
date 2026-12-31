// 軽い版を作る (the user's call, 2026-12-31: 「てかなんかアプリの立ち上げ重くない？調べて修正して」): index.html without its comments, which
// are half of what a phone had to take in for each new version and show nothing. index.html stays the source, whole, and is
// what the tests open; app.html, made here, is what sw.js takes to the device and opens. tools/make-test.py makes both
// versions' app.html, so it is never made by hand:
//   node tools/lighter.js index.html app.html
// Nothing but comments goes. The script is read by a real parser (the one inside Node, so there is nothing to install)
// before and after, and nothing is written unless the two are the same program.
const fs = require("fs");
if (!process.execArgv.includes("--expose-internals") && require.main === module) {
  const r = require("child_process").spawnSync(process.execPath, ["--expose-internals", "--no-warnings", __filename, ...process.argv.slice(2)], { stdio: "inherit" });
  process.exit(r.status ?? 1);
}
const blank = (c) => c === " " || c === "\t";
// text without the comments at the places given ([from, to]); a line that held nothing else goes whole. between: what is
// left where a comment stood right between two characters
function without(text, spots, between) {
  let out = "", at = 0;
  for (const [from, to] of spots) {
    let a = from, b = to;
    while (a > at && blank(text[a - 1])) a--;
    while (b < text.length && blank(text[b])) b++;
    const starts = a === 0 || text[a - 1] === "\n", ends = b >= text.length || text[b] === "\n";
    let left = "";
    if (starts && ends) b = Math.min(text.length, b + 1); // (its line goes)
    else if (ends) left = ""; // (at a line's end: the spaces before it too)
    else if (starts || a < from || b > to) { left = text.slice(a, from) || text.slice(to, b); if (text.slice(from, to).includes("\n")) left = "\n"; }
    else left = between(text.slice(from, to));
    out += text.slice(at, a) + left;
    at = b;
  }
  return out + text.slice(at);
}
function same(a, b) {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return typeof a === "number" && a !== a && b !== b;
  if (a instanceof RegExp) return String(a) === String(b);
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]));
  const keys = Object.keys(a).filter((k) => k !== "start" && k !== "end");
  return keys.length === Object.keys(b).filter((k) => k !== "start" && k !== "end").length && keys.every((k) => same(a[k], b[k]));
}
function script(js) {
  const { parse } = require("internal/deps/acorn/acorn/dist/acorn"), spots = [], how = { ecmaVersion: "latest", sourceType: "script" };
  const was = parse(js, { ...how, onComment: (block, words, from, to) => spots.push([from, to]) });
  const out = without(js, spots, (c) => (c.includes("\n") ? "\n" : " "));
  if (!same(was, parse(out, how))) throw new Error("the script without its comments isn't the same program");
  return out;
}
function style(css) {
  const spots = [];
  for (let i = 0; i < css.length; i++) {
    const c = css[i];
    if (c === '"' || c === "'") { for (i++; i < css.length && css[i] !== c; i++) if (css[i] === "\\") i++; }
    else if (c === "\\") i++;
    else if (/^url\(\s*[^"'\s]/i.test(css.slice(i, i + 12))) i = css.indexOf(")", i);
    else if (c === "/" && css[i + 1] === "*") { const end = css.indexOf("*/", i + 2); if (end < 0) throw new Error("a comment in the style isn't closed"); spots.push([i, end + 2]); i = end + 1; }
  }
  return without(css, spots, () => "/**/");
}
function lighter(html) {
  let out = "", at = 0, words = ""; const spots = [];
  const flush = () => { out += without(words, spots, () => ""); words = ""; spots.length = 0; };
  const next = /<!--|<(style|script)\b[^>]*>/gi;
  for (let m; (next.lastIndex = at, m = next.exec(html));) {
    words += html.slice(at, m.index);
    if (!m[1]) {
      const end = html.indexOf("-->", m.index + 4);
      if (end < 0) throw new Error("a comment in the page isn't closed");
      const from = words.length; words += html.slice(m.index, end + 3); spots.push([from, words.length]); at = end + 3;
      continue;
    }
    const from = m.index + m[0].length, end = html.toLowerCase().indexOf("</" + m[1].toLowerCase(), from);
    if (end < 0) throw new Error(`a <${m[1]}> isn't closed`);
    words += m[0]; flush();
    out += (m[1].toLowerCase() === "style" ? style : script)(html.slice(from, end));
    at = end;
  }
  words += html.slice(at); flush();
  return out;
}
module.exports = { lighter };
if (require.main === module) {
  const [from, to] = process.argv.slice(2);
  try { fs.writeFileSync(to, lighter(fs.readFileSync(from, "utf8"))); } catch (e) { console.error("lighter: " + e.message + "; nothing was written"); process.exit(1); }
}
