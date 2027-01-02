// two plans out of doors on 11/19, a rainy day in weather7's (and weather6's) forecast: 外の予定のお知らせ (雨のとき前の晩) tells
// of each at 20:00 the evening before. The tests that looked at 朝の天気's as the weather's notification still sent look at
// these since 朝の天気・あしたの天気・雨のお知らせ were taken out at the user's call (2027-01-02, tools/REMOVED.md)
const T = Date.parse("2026-11-10T09:00:00+09:00");
const OUTS = [{ id: "out1", date: "2026-11-19", time: "12:00", title: "BBQ", createdAt: T }, { id: "out2", date: "2026-11-19", time: "14:00", title: "公園で散歩", createdAt: T + 1 }];
const withOuts = (more = {}, events = []) => ({ ...more, events: [...events, ...OUTS], wxOutPlanAlert: 1 });
module.exports = { OUTS, withOuts, AT: Date.parse("2026-11-18T20:00:00+09:00"), TAGS: ["wx-outplan:2026-11-19:12:00:BBQ", "wx-outplan:2026-11-19:14:00:公園で散歩"] };
