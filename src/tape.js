import { noise, sound, toast, building } from './survival.js'
import { rescue } from './residents.js'
import { park } from './world.js'

export const warning = '「今は学校へ行くな。私の声がしても、絶対に返事をするな」'
export const homeNote = '自宅の留守番電話　' + warning + '　録音日は明日。ラベルには「研究棟　内線017」。'
const messages = {
  warning,
  clerk: '「直人、聞こえたら店の裏から逃げて。レジの横にある、あのポケベルを持って」',
}
const back = { label: '受話器を置く', action: 'close' }

function playback(s, title, text, choices = [], effect = 'tape') {
  s.dialog = { title, text, choices: [...choices, back], tape: effect }
  sound(s, effect)
}

// A message travels to an earlier night. It cannot be heard in the loop that sent it.
export function telephone(s) {
  const m = s.memory
  const r = m.records
  if (s.player.room === 'lab') {
    if (m.pendingCall)
      return playback(
        s,
        '研究棟　内線 017',
        '送信済み。宛先は転移の一分前、自宅の留守番電話。\n時間を巻き戻したら、机の上の赤いランプを確かめよう。',
        [],
        'dial',
      )
    if (!r.park || !r.lab)
      return playback(
        s,
        '研究棟　内線 017',
        '受話器の奥で公園の時報が繰り返される。\n「公園と研究施設の波形を受信後、転移直前の回線に接続」',
        [],
        'dial',
      )
    const options = [{ action: 'call:warning', label: '学校のことを警告する' }]
    if (r.clerk) options.push({ action: 'call:clerk', label: '直人に避難の伝言を残す' })
    return playback(
      s,
      '研究棟　内線 017',
      '市外局番も押していないのに、聞き慣れた留守電の応答が流れた。\n「八月十七日、午後十時十六分。発信音のあとに……」\n一件だけ、転移前の自宅に吹き込める。',
      options,
      'dial',
    )
  }

  // The pre-1.1 answering machine contained a different message.
  if (r.home && r.home !== homeNote) r.previousHome = r.home
  r.home = homeNote
  const call = m.pendingCall
  if (call && call.loop < m.loop) {
    const text = messages[call.id]
    m.pendingCall = null
    m.lastTape = call.id
    let change
    if (call.id === 'clerk') {
      const clerk = s.npcs.find((n) => n.id === 'clerk')
      rescue(s, clerk, true)
      change =
        '受話器を置いた途端、ポケベルが鳴った。\n「0410　ブジ　ガッコウニイル」\n直人はもう避難している。'
    } else {
      // The copied call can now be played through the park instead of the school.
      r.feedback = '放送室の声は私の留守電の反響だ。公園の拡声器へ流せば、学校から恐竜を遠ざけられる。'
      change =
        '「私」の前で、一度だけ息がつかえる。昔からの癖だ。あの夜、私を止めようとしたのは、私だった。\n学校の放送を公園へ切り替えられる。'
    }
    r['tape_' + call.id] = '第' + call.loop + '周からの留守電　' + text
    playback(s, '留守番電話　新着 01', text + '\n\n' + change)
    return
  }
  const msg = messages[m.lastTape] || warning
  if (m.lastTape) {
    playback(s, '留守番電話　再生 01', msg + '\n\nテープが止まる。無意識に、同じ言葉を口にしていた。')
    return
  }
  playback(
    s,
    '留守番電話　再生 01',
    msg + '\n\n録音日は明日だ。背後から公園の拡声器が聞こえる。\nテープのラベルに鉛筆で「研究棟　内線017」。',
  )
}

export function recordCall(s, id) {
  s.memory.pendingCall = { id, loop: s.memory.loop }
  playback(
    s,
    '留守番電話　録音',
    messages[id] +
      '\n\n受話器を持つ手が震えた。この声には聞き覚えがある。\n次の周回で、自宅の机の電話を調べよう。',
  )
}

// The remaining time is saved with the noise, so audio and lights keep their
// phase through a pause or a reload. Both announcements last whole cycles.
export function announcement(s) {
  const source = s.noises.find((n) => n.pa)
  if (!source) return null
  const elapsed = (source.pa === 'park' ? 18 : 12) - source.ttl
  return { source, cycle: Math.floor(elapsed / 3), phase: elapsed % 3 }
}

export function intercom(s, action) {
  const r = s.memory.records
  if (action === 'listen') {
    const options = [
      { label: 'マイクで返事をする', action: 'speaker:answer' },
      { label: '息をひそめて待つ', action: 'speaker:wait' },
    ]
    if (r.feedback) options.unshift({ label: '公園の拡声器に切り替える', action: 'speaker:park' })
    return playback(
      s,
      '校内放送　受信中',
      '無人の教室から椅子を引く音がする。スピーカーがひとりずつ出席を取っている。\n\n最後に、私の名前を呼んだ。',
      options,
      'radio',
    )
  }
  s.speakerUsed = true
  if (action === 'park') {
    noise(s, park, 'lure', 480, 18).pa = 'park'
    sound(s, 'radio')
    toast(s, '公園から私の声が響いた。今のうちに学校を離れよう')
  } else if (action === 'answer') {
    noise(s, building('school'), 'scream', 340, 12).pa = 'school'
    playback(
      s,
      '校内放送　送信中',
      '「はい」と言ったのは一度だけだった。校庭から、百人分の私の返事がした。\n\n門の外に足音が集まってくる。しばらく中で待とう。',
      [],
      'radio',
    )
  } else {
    playback(
      s,
      '校内放送　停止',
      '出席簿の最後に、赤い鉛筆で「欠席」と書きこまれた。\nその下に私の字で「研究棟から家へ電話を」とある。',
      [],
      'radio',
    )
  }
  r.school =
    '学校の放送室が、まだ吹き込んでいない私の声を拾っている。公園と研究施設で波形を調べ、内線017を使おう。'
}
