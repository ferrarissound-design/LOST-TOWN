import { park, forest, rooms } from './world.js'
import { building, sound, toast } from './survival.js'
import { rescue } from './residents.js'

export const terminal = { x: 246, y: 71, room: 'school' }
const points = [
  { id: 'park', name: '公園', room: null, ...park },
  { id: 'forest', name: '東の森', room: null, ...forest },
  { id: 'lab', name: '研究施設', room: 'lab', x: 175, y: 126 },
]
const recordings = {
  park: '公園の拡声器から明日の避難放送が流れている。時報の波形を記録した。研究施設の受信機で再生できそうだ。',
  forest: '東の森。地層に埋まった電線が、放送と同じ周期で震えている。太古の反響を記録した。',
  lab: '研究施設の実験日誌。未来の防災放送を受信し、地中に再送信。反響が増幅し、街全体の時間がずれた。',
}

export function newAnomalies(records) {
  return points.map((point) => ({ ...point, scanned: !!records[point.id] }))
}

export const endings = {
  solo: {
    title: '生還　最後の受信者',
    text: '受信機のスイッチを押す。冷たい雨が戻り、靴の下に白線が現れた。市境の向こうは深い窪地だった。ポケットのラジオから、誰かがまだ助けを呼んでいる。',
  },
  rescue: {
    title: '救出　出席をとります',
    text: '学校と研究棟を結んだ光が消えた。田んぼのあぜ道で、ひとりずつ名乗り合う。返事のたびに誰かが泣いた。三枝市の名前は、もう道路標識にしか残っていない。',
  },
  stay: {
    title: '残留　新しい暦',
    text: '学校の鐘を外して、雨を集める器を作った。春、森を渡る長い首の列を見て、子どもがその年の最初の日を決めた。ここは今も、三枝市だ。',
  },
  failure: {
    title: '失敗　無音の街',
    text: 'ラジオの針が最後の目盛りを振り切った。帰り道を示す音はもうない。途切れたテープの奥で、二十二時十七分の時報が、かすかに鳴った。',
  },
  true: {
    title: '真相　鳴らなかった時報',
    text: '二十二時十六分五十九秒。二つの放送が重なり、街が一秒だけ静まり返る。翌朝、いつものバスが走っていた。運転席のラジオが小さく鳴る。「今度は、間に合ったね」',
  },
}

export function finish(s, id) {
  s.ending = { ...endings[id], id }
  s.dialog = null
  if (!s.memory.endings.includes(id)) s.memory.endings.push(id)
  sound(s, 'end')
}

function dialog(s, title, text, choices) {
  s.dialog = { title, text, choices: [...choices, { label: '戻る', action: 'close' }] }
}

const savedCount = (s) => s.npcs.filter((n) => n.rescued).length
const complete = (s) => s.anomalies.every((a) => a.scanned)
// A signal can only reach the transfer if it was prepared before the loop.
export function prepared(records) {
  return !!records.tech && points.every((a) => !!records[a.id])
}

export function scan(s, point) {
  const first = !point.scanned
  s.memory.records[point.id] = recordings[point.id]
  point.scanned = true
  sound(s, 'scan')
  let text = first ? recordings[point.id] : '記録済みの波形を再生した。'
  const choices = []
  if (point.id === 'lab') {
    const canReturn = s.memory.records.park || s.memory.records.forest
    if (canReturn) choices.push({ label: '自分だけ帰還する', action: 'end:solo' })
    else text += '　公園か東の森の波形があれば、一人を戻せる。'
    if (complete(s) && savedCount(s) >= 2) {
      choices.push({ label: '避難者と帰還する', action: 'end:rescue' })
    } else if (canReturn) {
      text += '　全波形と避難者二人以上で、学校も帰還圏内に入る。'
    }
  }
  if (complete(s)) {
    text += !s.memory.records.tech
      ? '　技師の環を捜そう。'
      : s.signalReady
        ? '　学校から逆相信号を送れる。'
        : '　記録を持って時間を巻き戻せば、転移前の学校に信号を送れる。'
  }
  dialog(s, point.name + '　' + s.anomalies.filter((a) => a.scanned).length + ' / 3', text, choices)
}

function contacts(s) {
  return s.npcs.filter((n) => !n.rescued && s.memory.records[n.id])
}

export function school(s) {
  const choices = []
  const known = contacts(s)
  const count = savedCount(s)
  if (s.signalReady) choices.push({ label: '転移前に逆相信号を送る', action: 'end:true' })
  if (known.length) choices.push({ label: '避難放送を流す（' + known.length + '人）', action: 'broadcast' })
  if (count) choices.push({ label: '帰還を断念し、ここで暮らす', action: 'end:stay' })
  const text =
    '避難者 ' +
    count +
    ' 人。' +
    (s.signalReady
      ? '環の符号と三つの波形が揃った。転移直前に放送を打ち消せる。'
      : prepared(s.memory.records)
        ? '信号の準備は整った。転移直前に間に合わせるには、記録を持ったまま時間を巻き戻そう。'
        : '避難者がいれば学校で生活できる。前の周回で知った連絡先には放送で避難を指示できる。')
  dialog(s, '三枝市立小学校　放送室', text, choices)
}

export function broadcast(s) {
  const known = contacts(s)
  for (const n of known) rescue(s, n, true)
  sound(s, 'radio')
  toast(s, known.map((n) => n.name).join('・') + ' が学校に避難した')
}

// Keep guidance tied to the world point so the HUD, map, and objective agree.
function guidance(s) {
  const remaining = s.anomalies.find((a) => !a.scanned)
  if (remaining) return [remaining, remaining.name + 'の時空異常を調べる']
  const tech = s.npcs.find((n) => n.id === 'tech')
  if (!s.memory.records.tech) return [tech, '音響技師の環を捜す']
  if (s.signalReady) return [terminal, '学校の放送室で転移を阻止する']
  return [s.anomalies[2], '研究施設で帰還、または転移阻止へ時間を巻き戻す']
}

export function objective(s) {
  if (s.time >= 660) return '崩壊まで ' + Math.ceil(720 - s.time) + '秒　帰還を急げ'
  if (s.player.hidden) return '身を隠している'
  return guidance(s)[1]
}

export function target(s) {
  const goal = guidance(s)[0]
  if (s.player.room === (goal.room || null)) return goal
  if (s.player.room) return rooms[s.player.room].exit
  return building(goal.room)
}

// Physical items reset on rewind. Transcribed voices remain in the notebook.
const notes = {
  home: [
    '留守番電話　再生 01',
    '「起きてる？　公園のスピーカー、また鳴ってる。今度はね、あんたの声で、早く逃げろって……」録音日時は明日の夜だ。',
  ],
  police: [
    '三枝中央　無線記録',
    '「二班、車のエンジンを切れ。交差点の大型個体が音を追っている。降りて茂みに入れ。動くな」その先は砂嵐。',
  ],
  house1: [
    '壁のカレンダー',
    '転移からちょうど一日で、時計の針が消えた。もう一度だけ時報を聞いたら、今度は間に合わせよう。',
  ],
  house3: [
    '赤いランドセルの作文',
    '「ぼくの町には海がありません。でも公園のすべり台の下をほると、うずまきの貝が出てきます」',
  ],
  house6: [
    '配達員の伝票',
    '給油所から市役所へ、燃料缶二つ。余白に「停電中でも研究棟のランプだけは消えない」とある。',
  ],
  house8: [
    '裏返した写真',
    '日付は一九九六年。写っているのは、森に呑まれた学校と、屋上の畑で笑う十年後の私だ。',
  ],
  house10: [
    '環の実験ノート',
    '位相を反転させた信号なら、時報を打ち消せる。連絡は研究施設の前で。私が忘れていたら、符号を聞き直して。',
  ],
  house11: [
    '東山線　運行日誌',
    '「終点、森の手前。乗客一名。切符の代わりに乾電池を受け取った。明日も迎えに来ると約束した」',
  ],
}

export function readNote(s, id) {
  if (!notes[id] || s.memory.records[id]) return
  const [title, text] = notes[id]
  s.memory.records[id] = title + '　' + text
  dialog(s, title, text, [])
}
