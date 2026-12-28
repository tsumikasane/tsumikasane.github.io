// made-up records of every kind around 2026-12-29, for the tests of #950 (every value is invented)
const NOW = new Date("2026-12-29T10:00:00+09:00");
const day = (n) => new Date(NOW.getTime() + n * 864e5 + 9 * 3600e3).toISOString().slice(0, 10);
const T = (n, hm = "09:00") => Date.parse(`${day(n)}T${hm}:00+09:00`);
function data() {
  let id = 0; const nid = () => "r" + (id++);
  const J = [], M = [], Wk = [], S = [], RD = [], WT = [], E = [], BD = [];
  const words = ["例の日記A。朝から雨で、駅まで歩いた。", "例の日記B。", "例の日記C。早めに寝る。", "例の日記D。\n夜は本を読んだ。\n3行目。"];
  for (let i = -40; i <= 0; i++) {
    const d = day(i), k = -i;
    if (k % 7 === 3) continue;
    if (k % 2 === 0) J.push({ id: d, date: d, text: words[k % words.length], updatedAt: T(i, "21:00"), createdAt: T(i, "21:00") });
    M.push({ id: nid(), date: d, slot: "朝食", text: "例のごはんA", kcal: 350, p: 12, f: 9, c: 50, createdAt: T(i, "08:00") });
    M.push({ id: nid(), date: d, slot: "昼食", text: k % 3 ? "例のごはんB" : "例のごはんC（長い名前の定食・みそ汁・ごはん）", kcal: k % 3 ? 800 : undefined, createdAt: T(i, "12:30") });
    if (k % 2) M.push({ id: nid(), date: d, slot: "夕食", text: "例のごはんD", kcal: 700, createdAt: T(i, "19:00") });
    if (k % 3 === 0) Wk.push({ id: nid(), date: d, type: "ランニング", minutes: 30, km: 5.2, kcal: 320, createdAt: T(i, "07:00") });
    if (k % 4 === 1) Wk.push({ id: nid(), date: d, type: "筋トレ", exercise: "例の種目A", kg: 60, reps: 10, sets: 3, createdAt: T(i, "18:00") });
    if (k % 2 === 1) S.push({ id: nid(), date: d, minutes: 60, subjectId: "s1", note: k % 4 === 1 ? "例のメモ p.40〜60" : undefined, createdAt: T(i, "20:00") });
    if (k % 3 === 1) S.push({ id: nid(), date: d, minutes: 45, subjectId: "s2", createdAt: T(i, "20:30") });
    RD.push({ id: d, date: d, done: ["t1", "t2", "t3", "t4"].filter((t, j) => (k + j) % 3 !== 0), createdAt: T(i, "07:30") });
    if (k % 2 === 0) WT.push({ id: d, date: d, kg: Math.round((66 + k * 0.04) * 10) / 10, fat: 20 + (k % 5) / 10, createdAt: T(i, "07:10") });
    BD.push({ id: d, date: d, bed: "23:30", wake: "07:00", createdAt: T(i, "07:05") });
    E.push({ id: nid(), date: d, kind: "out", category: "食費", amount: 800 + (k % 5) * 150, memo: k % 3 ? "例の店" : undefined, createdAt: T(i, "13:00") });
    if (k % 6 === 0) E.push({ id: nid(), date: d, kind: "out", category: "交通", amount: 1200, createdAt: T(i, "13:10") });
    if (k === 25) E.push({ id: nid(), date: d, kind: "in", category: "給与", amount: 100000, createdAt: T(i, "10:00") });
  }
  const mkMenu = () => ({ id: "woMenu", updatedAt: T(-1), days: Array.from({ length: 7 }, (_, i) => ({ theme: "", km: i % 2 ? 3 : 0, run: "", moves: [["胸", "例の種目A", 3, "15回"], ["脚", "例の種目B", 2, "20回"]] })), notes: [] });
  return {
    todos: [
      { id: "t1", text: "例のToDo1", done: false, due: day(-4), createdAt: T(-9) },
      { id: "t2", text: "例のToDo2（とても長い名前のToDoで、2行になるくらいの長さ）", done: false, due: day(-1), flag: true, createdAt: T(-8) },
      { id: "t3", text: "例のToDo3", done: false, due: day(0), createdAt: T(-7), memo: "例のメモ。\n2行目" },
      { id: "t4", text: "例のToDo4", done: false, due: day(0), repeat: "weekly", labelId: "tl1", listId: "L1", createdAt: T(-6) },
      { id: "t5", text: "例のToDo5", done: false, due: day(2), repeat: "monthly", flag: true, createdAt: T(-5), subs: [{ id: "s1", text: "例のサブ1", done: false }, { id: "s2", text: "例のサブ2", done: true }] },
      { id: "t6", text: "例のToDo6", done: false, due: day(9), createdAt: T(-4) },
      { id: "t7", text: "例のToDo7", done: false, due: "", createdAt: T(-3) },
      { id: "t8", text: "例のToDo8", done: false, due: "", flag: true, createdAt: T(-2) },
      ...Array.from({ length: 6 }, (_, i) => ({ id: "d" + i, text: "例の済みToDo" + (i + 1), done: true, due: i % 2 ? day(-i) : "", createdAt: T(-20 - i), doneAt: T(-i, "18:00") })),
    ],
    todoLabels: [{ id: "tl1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "tl2", name: "遊び", color: "green", createdAt: 2 }],
    todoLists: [{ id: "L1", name: "例のリスト", createdAt: 1 }],
    labels: [{ id: "l1", name: "ゼミ", color: "blue", createdAt: 1 }, { id: "l2", name: "遊び", color: "green", createdAt: 2 }, { id: "l3", name: "授業", color: "red", createdAt: 3 }],
    events: [
      { id: "e1", title: "例の予定A", date: day(0), time: "14:00", endTime: "15:00", place: "例の場所", memo: "例のメモ", labelId: "l1", createdAt: T(-3) },
      { id: "e2", title: "例の予定B", date: day(1), time: "10:30", endTime: "11:30", count: true, createdAt: T(-3) },
      { id: "e3", title: "例の予定C（終日）", date: day(2), createdAt: T(-3) },
      { id: "e4", title: "例の予定D", date: day(-20), time: "09:00", endTime: "10:30", repeat: "weekly", labelId: "l3", createdAt: T(-30) },
      { id: "e5", title: "例の予定E（仮）", date: day(5), time: "18:00", endTime: "20:00", tentative: true, labelId: "l2", createdAt: T(-2) },
      { id: "e6", title: "例の予定F", date: day(0), time: "19:00", endTime: "21:00", createdAt: T(-1) },
      { id: "e7", title: "例の予定G", date: day(30), time: "13:00", endTime: "14:00", count: true, createdAt: T(-1) },
    ],
    goals: [
      { id: "g1", title: "例の目標A", criterion: "例の基準A", deadline: day(60), depth: 2, done: false, createdAt: T(-60),
        mandala: [{ t: "例の要素1", c: [{ t: "例のマス1", d: true, at: T(-3, "20:00") }, { t: "例のマス2" }, null, null, null, null, null, null] }, { t: "例の要素2", c: [null, null, null, null, null, null, null, null] }, null, null, null, null, null, null] },
      { id: "g2", title: "例の目標B", criterion: "例の基準B\n2行目", deadline: day(200), depth: 1, done: false, createdAt: T(-30), mandala: [{ t: "例の要素" }, null, null, null, null, null, null, null] },
      { id: "g3", title: "例の済み目標", criterion: "例の基準C", deadline: day(-10), depth: 1, done: true, doneAt: T(-10), createdAt: T(-90), mandala: [null, null, null, null, null, null, null, null] },
    ],
    journal: J, meals: M, workouts: Wk, study: S, routineDays: RD, weights: WT, expenses: E, bodyDays: BD,
    subjects: [{ id: "s1", name: "英語", color: "red", createdAt: 1 }, { id: "s2", name: "数学", color: "blue", createdAt: 2 }, { id: "s3", name: "歴史", color: "green", createdAt: 3 }],
    routines: [{ id: "t1", name: "例の項目1", createdAt: 1 }, { id: "t2", name: "例の項目2", createdAt: 2 }, { id: "t3", name: "例の項目3", createdAt: 3 }, { id: "t4", name: "例の項目4", createdAt: 4 }],
    shifts: [
      { id: "sh1", date: day(-6), start: "10:00", end: "15:00", rest: 0, jobId: "j1", createdAt: T(-10) },
      { id: "sh2", date: day(-2), start: "17:00", end: "22:30", rest: 30, jobId: "j1", plan: { start: "17:00", end: "22:00" }, createdAt: T(-9) },
      { id: "sh3", date: day(1), start: "17:00", end: "22:00", rest: 0, jobId: "j1", createdAt: T(-8) },
      { id: "sh4", date: day(4), start: "10:00", end: "16:00", rest: 45, jobId: "j1", tentative: true, createdAt: T(-7) },
    ],
    settings: [
      { id: "budget", monthly: 60000, updatedAt: T(-30) },
      { id: "h5since", items: [{ id: "a1", name: "例の日", date: day(-270) }], updatedAt: T(-30) },
      { id: "body", height: 170, age: 20, sex: "m", updatedAt: T(-30) },
      { id: "weight", target: 60, updatedAt: T(-30) },
      { id: "fixed", items: [{ id: "f1", name: "例の固定費", kind: "out", category: "住居費", amount: 50000, day: 1, method: "", since: day(-58) }], updatedAt: T(-58) },
      { id: "jobs", items: [{ id: "j1", name: "カフェ", wage: 1000, fare: 0, night: true, cutoff: 0, payday: 10 }], updatedAt: T(-60) },
      mkMenu(),
    ],
  };
}
module.exports = { NOW, day, T, data };
