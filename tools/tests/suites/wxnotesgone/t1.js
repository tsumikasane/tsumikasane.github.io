// 天気's 設定: 朝の天気のお知らせ, あしたの天気のお知らせ and 雨のお知らせ taken out (the user's calls, 2027-01-02): gone.js says what is
// looked at. 393 wide, and 320 dark
require("./gone").run(["朝の天気のお知らせ", "あしたの天気のお知らせ", "雨のお知らせ"], [["393", {}], ["320 dark", { viewport: { width: 320, height: 700 }, colorScheme: "dark" }]]);
