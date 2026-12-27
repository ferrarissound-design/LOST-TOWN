import test from 'node:test'
import assert from 'node:assert/strict'
import { act, clock, createGame, objective, step, target, terminal } from '../src/game.js'
import { fixedClock, remaining, SHORT, STANDARD } from '../src/loop.js'
import { read, write } from '../src/storage.js'
import { building } from '../src/survival.js'
import { park, phones, rooms, start } from '../src/world.js'
import { announcement, warning } from '../src/tape.js'

const idle = { x: 0, y: 0 }
const lab = { room: 'lab', x: 255, y: 149 }
const home = { room: 'home', x: 134, y: 65 }
function inspect(s, point) {
  Object.assign(s.player, { room: null, ...point })
  act(s, 'interact')
  assert.ok(s.dialog)
}
function choose(s, action = 'close') {
  assert.ok(
    s.dialog.choices.some((c) => c.action === action),
    action,
  )
  act(s, action)
}
function rewind(s) {
  act(s, 'rewind')
  choose(s, 'confirm')
}
function storage(t) {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const store = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => store.get(key),
      setItem: (key, v) => store.set(key, v),
    },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
}

test('内線017 → 保存・巻き戻し → 自宅 → 公園への放送 → 真相', (t) => {
  storage(t)
  let s = createGame()
  inspect(s, lab)
  assert.equal(s.dialog.choices.length, 1)
  choose(s)
  inspect(s, park)
  choose(s)
  inspect(s, { room: 'lab', x: 175, y: 126 })
  assert.match(s.dialog.text, /内線電話/)
  choose(s)
  inspect(s, lab)
  assert.ok(!s.dialog.choices.some((c) => c.action === 'call:clerk'))
  choose(s, 'call:warning')
  choose(s)
  inspect(s, lab)
  assert.match(s.dialog.text, /送信済/)
  choose(s)
  inspect(s, home)
  assert.ok(!s.memory.records.feedback)
  assert.equal(s.memory.pendingCall.id, 'warning')
  choose(s)
  assert.ok(write(s))
  s = read()
  rewind(s)
  assert.match(objective(s), /留守電/)
  act(s, 'interact')
  assert.deepEqual(target(s), { ...phones.home, room: 'home' })
  inspect(s, home)
  assert.ok(s.dialog.text.includes(warning))
  assert.match(s.memory.records.tape_warning, /第1周/)
  assert.equal(s.memory.pendingCall, null)
  choose(s)
  assert.match(objective(s), /森/)
  inspect(s, terminal)
  choose(s, 'speaker:listen')
  choose(s, 'speaker:park')
  assert.equal(s.dialog, null)
  assert.ok(s.noises.some((n) => n.kind === 'lure' && n.x === park.x && n.y === park.y && n.ttl === 18))
  assert.equal(announcement(s).source.pa, 'park')
  assert.equal(announcement(s).cycle, 0)
  for (let i = 0; i < 20 * 60; i++) step(s, idle, 1 / 60)
  assert.equal(announcement(s), null)
  inspect(s, terminal)
  assert.ok(!s.dialog.choices.some((c) => c.action === 'speaker:listen'))
  choose(s)
  inspect(s, s.anomalies[1])
  choose(s)
  inspect(
    s,
    s.npcs.find((n) => n.id === 'tech'),
  )
  choose(s, 'save:tech')
  rewind(s)
  assert.equal(s.speakerUsed, false)
  inspect(s, terminal)
  choose(s, 'end:true')
  assert.match(s.ending.text, /何も入っていなかった/)
})
test('次の夜の直人だけを避難させる。再生しても物資や避難者は増えない', () => {
  const s = createGame({ loop: 1, records: { clerk: '0410', lab: 'l', park: 'p' } })
  inspect(s, lab)
  choose(s, 'call:clerk')
  choose(s)
  rewind(s)
  const clerk = s.npcs.find((n) => n.id === 'clerk')
  assert.equal(clerk.rescued, false)
  const inventory = { ...s.inventory }
  inspect(s, home)
  assert.equal(clerk.rescued, true)
  choose(s)
  inspect(s, home)
  assert.match(s.dialog.text, /直人/)
  assert.deepEqual(s.inventory, inventory)
  assert.equal(s.npcs.filter((n) => n.rescued).length, 1)
  choose(s)
  rewind(s)
  assert.ok(s.npcs.every((n) => !n.rescued))
  assert.match(s.memory.records.tape_clerk, /直人/)
})
test('校内放送への返事は恐竜を呼ぶ。黙って待つと手掛かりが残る', () => {
  for (const action of ['answer', 'wait']) {
    const s = createGame()
    inspect(s, terminal)
    choose(s, 'speaker:listen')
    assert.ok(!s.dialog.choices.some((c) => c.action === 'speaker:park'))
    choose(s, 'speaker:' + action)
    assert.equal(
      s.noises.some((n) => n.kind === 'scream'),
      action === 'answer',
    )
    assert.match(s.memory.records.school, /017/)
  }
})
test('最初の90秒の保護は自宅前限定。二周目にはない', () => {
  const s = createGame()
  step(s, idle, 1 / 60)
  assert.ok(s.sheltered)
  Object.assign(s.player, { x: start.x + 110 })
  step(s, idle, 1 / 60)
  assert.ok(!s.sheltered)
  Object.assign(s.player, start)
  s.time = 89.95
  step(s, idle, 1 / 60)
  assert.ok(s.sheltered)
  step(s, idle, 0.05)
  assert.ok(!s.sheltered)
  rewind(s)
  step(s, idle, 1 / 60)
  assert.ok(!s.sheltered)
})
test('END04 に捕食者の種類、飢餓、時空崩壊を区別して表示する', () => {
  const s = createGame()
  s.dinos.length = 1
  Object.assign(s.dinos[0], { x: 690, y: 719, tx: 790, ty: 719, think: 0, vx: 1 })
  Object.assign(s.player, { x: 720, y: 719, invulnerable: 0, hp: 1 })
  for (let i = 0; i < 100; i++) step(s, idle, 1 / 60)
  assert.match(s.ending.report, /ティラノサウルスの襲撃/)
  assert.match(s.ending.advice, /空き缶/)
  act(s, 'again')
  assert.equal(s.fatalAttack, null)
  Object.assign(s.player, { hp: 0.001, hunger: 0 })
  step(s, idle, 1 / 60)
  assert.match(s.ending.report, /飢餓/)
  act(s, 'again')
  s.time = STANDARD - 1 / 60
  step(s, idle, 1 / 60)
  assert.match(s.ending.report, /22:17.*30:00.*時空崩壊/)
})
test('旧セーブは12分の時刻を維持し、巻き戻しから標準の30分に変更できる', (t) => {
  storage(t)
  const old = createGame()
  delete old.duration
  delete old.hints
  old.time = SHORT / 2
  write(old)
  const s = read()
  assert.equal(remaining(s), 360)
  assert.equal(clock(s), 10 * 60 + 17)
  act(s, 'rewind')
  act(s, 'confirm', STANDARD)
  assert.equal(remaining(s), 1800)
  assert.equal(s.duration, STANDARD)
  s.player.battery = 24
  s.toast = null
  step(s, idle, 1 / 60)
  assert.match(s.toast.text, /乾電池/)
})
test('30、60、120 Hz で移動と恐竜・住民の行動が一致する', () => {
  function simulate(rate) {
    const s = createGame()
    const advance = fixedClock((keys, dt) => step(s, keys, dt))
    for (let i = 0; i < 4 * rate; i++) advance(1 / rate, () => ({ x: 1, y: 0 }))
    return s
  }
  const standard = simulate(60)
  assert.ok(Math.abs(standard.time - 4) < 1e-8)
  for (const rate of [30, 120]) assert.deepEqual(simulate(rate), standard)
})

test('室内で保留した環の無線は、送信時点の居場所を伝える', () => {
  const s = createGame()
  s.dinos = []
  act(s, 'interact')
  for (let i = 0; i < 360 * 60; i++) step(s, idle, 1 / 60)
  const tech = s.npcs.find((n) => n.id === 'tech')
  assert.equal(tech.called, false)
  assert.equal(tech.state, 'shelter')
  act(s, 'interact')
  for (let i = 0; i < 25 * 60 && !tech.called; i++) step(s, idle, 1 / 60)
  assert.equal(tech.called, true)
  assert.match(s.toast.text, /環.*学校/)
  assert.doesNotMatch(s.toast.text, /研究棟/)
})

test('残り60秒は帰還可能な研究施設へ。地図、室内の矢印、実際の選択肢が一致する', () => {
  for (const wave of ['park', 'forest']) {
    const s = createGame({ loop: 1, records: { [wave]: '波形' } })
    s.time = s.duration - 61
    assert.equal(target(s).id, wave === 'park' ? 'forest' : 'park')
    s.time++
    assert.match(objective(s), /60秒.*研究施設.*帰還/)
    assert.equal(target(s), building('lab'))
    Object.assign(s.player, home)
    assert.equal(target(s), rooms.home.exit)
    Object.assign(s.player, lab)
    const receiver = s.anomalies.find((a) => a.id === 'lab')
    assert.equal(target(s), receiver)
    inspect(s, receiver)
    choose(s, 'end:solo')
    assert.equal(s.ending.id, 'solo')
  }
})

test('残り1分で実行できない帰還を促さず、学校の結末も案内する', () => {
  const s = createGame()
  s.time = s.duration - 42
  assert.match(objective(s), /42秒.*公園/)
  assert.doesNotMatch(objective(s), /帰還/)
  assert.equal(target(s).id, 'park')
  s.npcs[0].rescued = true
  assert.match(objective(s), /42秒.*学校.*残留/)
  assert.equal(target(s), building('school'))
  const ready = createGame({
    loop: 1,
    records: { park: 'p', forest: 'f', lab: 'l', tech: 't' },
    pendingCall: { id: 'warning', loop: 1 },
  })
  ready.time = ready.duration - 58
  assert.match(objective(ready), /58秒.*学校.*阻止/)
  assert.equal(target(ready), building('school'))
})

test('自宅の物資を先に拾っても机の新着伝言は消費されない', () => {
  for (const id of ['warning', 'clerk']) {
    const pendingCall = { id, loop: 1 }
    const s = createGame({ loop: 1, records: { park: 'p', lab: 'l', clerk: 'c' }, pendingCall })
    const clerk = s.npcs.find((n) => n.id === 'clerk')
    const before = s.inventory.food
    Object.assign(s.player, { room: 'home', ...rooms.home.loot })
    act(s, 'interact')
    assert.ok(s.inventory.food > before)
    assert.equal(s.dialog, null)
    assert.deepEqual(s.memory.pendingCall, pendingCall)
    assert.equal(clerk.rescued, false)
    assert.ok(!s.memory.records.feedback)
    assert.match(objective(s), /留守電/)
    inspect(s, home)
    assert.match(s.dialog.title, /新着/)
    assert.equal(s.memory.pendingCall, null)
    assert.equal(clerk.rescued, id === 'clerk')
    assert.equal(!!s.memory.records.feedback, id === 'warning')
  }
})

test('旧版の留守電を残して内線017を一度だけ手記に加える', (t) => {
  storage(t)
  const old = createGame()
  delete old.duration
  const original =
    '留守番電話　再生 01　「起きてる？　公園のスピーカー、また鳴ってる。今度はね、あんたの声で、早く逃げろって……」録音日時は明日の夜だ。'
  old.memory.records.home = original
  write(old)
  const s = read()
  for (let i = 0; i < 2; i++) {
    inspect(s, home)
    assert.match(s.dialog.text, /内線017/)
    choose(s)
    rewind(s)
  }
  write(s)
  const notes = Object.values(read().memory.records)
  assert.ok(notes.includes(original))
  assert.equal(notes.filter((note) => note.includes('内線017') && note.includes(warning)).length, 1)
})
