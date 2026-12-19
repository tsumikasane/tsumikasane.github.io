// 天気's notifications to come, read from what this device sends the notification server (the test's own, push.example.test,
// answered here): the weather's (tags wx-…), by time, each as 「あした 7:00 きょうの天気：…」 (the day: きょう・あした or 11/18（水）,
// the time, the words), the first 12 as the list 「これから届く天気のお知らせ」 had them till it was taken out at the user's call
// (「113,114,115をお願い」, 2026-12-19, tools/REMOVED.md), and how many in all. The page's own words: sent(p) turns this device's
// notifications on for the moment (its subscription made up), waits for what it sends, and turns them off again
const P = process.env.PFX || "tsumikasane:";
async function alarms(p) {
  if (!p.put) {
    p.put = [];
    await p.route("https://push.example.test/**", (r) => { const q = r.request(); if (q.method() === "PUT") p.put.push({ path: new URL(q.url()).pathname, body: q.postData() }); return r.fulfill({ status: 404, contentType: "application/json", body: "{}" }); });
  }
  const n = p.put.length;
  await p.evaluate((P) => { localStorage.setItem(P + "push", JSON.stringify({ id: "dev1", endpoint: "https://web.push.apple.com/x" })); document.dispatchEvent(new Event("visibilitychange")); }, P);
  for (let i = 0; i < 50 && !p.put.slice(n).some((x) => x.path === "/d/dev1"); i++) await p.waitForTimeout(200);
  await p.waitForTimeout(300);
  await p.evaluate((P) => localStorage.removeItem(P + "push"), P);
  const last = p.put.slice(n).filter((x) => x.path === "/d/dev1").pop();
  if (!last) throw new Error("nothing sent to the notification server");
  return (JSON.parse(last.body).alarms || []).filter((a) => typeof a.tag === "string" && a.tag.startsWith("wx-")).sort((a, b) => a.at - b.at);
}
async function sent(p) {
  const all = await alarms(p);
  const list = await p.evaluate((xs) => {
    const pad = (n) => String(n).padStart(2, "0"), ymd = (t) => `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`, now = new Date();
    const day = (k) => { const t = new Date(now); t.setDate(t.getDate() + k); return ymd(t); };
    return xs.map((a) => {
      const t = new Date(a.at), d = ymd(t);
      const w = d === day(0) ? "きょう" : d === day(1) ? "あした" : d === day(-1) ? "きのう" : `${t.getMonth() + 1}/${t.getDate()}（${"日月火水木金土"[t.getDay()]}）`;
      return `${w} ${t.getHours()}:${pad(t.getMinutes())} ${a.title}`;
    });
  }, all.slice(0, 12));
  return { list, count: all.length, tags: all.map((a) => a.tag) };
}
module.exports = { sent };
