import { start } from './world.js'
import { STANDARD, SHORT, duration } from './loop.js'
import { telephone, recordCall, intercom } from './tape.js'
import { spawnDinos, updateDinos } from './dinos.js'
import { spawnResidents, updateResidents, talk, rescue } from './residents.js'
import { broadcast, finish, newAnomalies, prepared, readNote, scan, school, terminal } from './story.js'
import {
  changeRoom,
  damage,
  grant,
  nearby,
  interactionHint,
  distance,
  newCars,
  newLoot,
  newPlayer,
  sound,
  toast,
  toggleCar,
  travel,
  useItem,
} from './survival.js'

export { items } from './survival.js'
export { objective, target, terminal, endings } from './story.js'

// The town resets each day. The notebook and recorded calls survive.
export { clock } from './loop.js'

export function createGame(previous, length = STANDARD) {
  const memory = {
    pendingCall: previous?.pendingCall ?? null,
    lastTape: previous?.lastTape ?? null,
    loop: (previous?.loop || 0) + 1,
    records: { ...previous?.records },
    dangers: [...(previous?.dangers || [])],
    sightings: { ...previous?.sightings },
    endings: [...(previous?.endings || [])],
  }
  return {
    memory,
    signalReady: prepared(memory.records),
    duration: length === SHORT ? SHORT : STANDARD,
    time: 0,
    speakerUsed: false,
    sheltered: false,
    fatalAttack: null,
    hints: {},
    player: newPlayer(),
    dinos: spawnDinos(),
    noises: [],
    events: [],
    barricades: [],
    npcs: spawnResidents(),
    anomalies: newAnomalies(memory.records),
    terminal: { ...terminal },
    cars: newCars(),
    loot: newLoot(),
    inventory: { food: 1, med: 1, lure: 2, board: 1 },
    dialog: null,
    ending: null,
    toast: null,
  }
}

export const prompt = (s) => nearby(s)?.label || ''

function interact(s) {
  const near = nearby(s)
  if (!near) return toast(s, interactionHint(s))
  const { point, kind } = near
  switch (kind) {
    case 'phone':
      return telephone(s)
    case 'enter':
      return changeRoom(s, point.id)
    case 'exit':
      return changeRoom(s, null)
    case 'car':
      return toggleCar(s, point)
    case 'talk':
      return talk(s, point)
    case 'terminal':
      return school(s)
    case 'scan':
      return scan(s, point)
    case 'loot':
      point.taken = true
      grant(s, point.contents)
      // Saved calls are only played by interacting with the phone itself.
      if (point.id === 'home' && !s.memory.records.home && !s.memory.pendingCall) return telephone(s)
      return readNote(s, point.id)
    case 'hide':
      s.player.hidden = !s.player.hidden
      s.player.moving = false
      s.player.running = false
      if (s.player.hidden) toast(s, '息をひそめた。もう一度調べると出られる')
      return
  }
}

function restart(s, length) {
  Object.assign(s, createGame(s.memory, length))
  sound(s, 'rewind')
  toast(
    s,
    s.memory.pendingCall
      ? '自宅の留守番電話に、新しい伝言がある。'
      : '第' + s.memory.loop + '周　調査記録を引き継いだ',
  )
}

export function act(s, action, length = s.duration) {
  if (s.ending) {
    if (action === 'again') restart(s, length)
    return
  }
  if (s.dialog) {
    if (!s.dialog.choices.some((c) => c.action === action)) return
    s.dialog = null
    if (action === 'confirm') restart(s, length)
    if (action.startsWith('call:')) recordCall(s, action.slice(5))
    if (action.startsWith('speaker:')) intercom(s, action.slice(8))
    if (action === 'broadcast') broadcast(s)
    if (action.startsWith('save:'))
      rescue(
        s,
        s.npcs.find((n) => n.id === action.slice(5)),
      )
    if (action.startsWith('end:')) finish(s, action.slice(4))
    return
  }
  const p = s.player
  if (action === 'interact') interact(s)
  if (action === 'crouch' && !p.driving && !p.hidden) p.crouch = !p.crouch
  if (action === 'light') {
    if (!p.battery) return toast(s, '乾電池が必要だ')
    p.light = !p.light
  }
  if (action.startsWith('use:')) useItem(s, action.slice(4))
  if (action === 'rewind') {
    s.dialog = {
      title: '時間を巻き戻す',
      text:
        '街も人も、転移直後に戻る。調査記録と避難者の連絡先を持って、あの夜をやり直す。' +
        (s.memory.pendingCall ? '　自宅の留守番電話に伝言が届く。' : ''),
      choices: [
        { label: '巻き戻す', action: 'confirm' },
        { label: '戻る', action: 'close' },
      ],
    }
  }
}

export function step(s, input, dt) {
  if (s.dialog || s.ending) return
  s.time += dt
  if (duration(s) - s.time < 1e-8) s.time = duration(s)
  if (s.toast && (s.toast.ttl -= dt) <= 0) s.toast = null
  s.noises = s.noises.filter((noise) => (noise.ttl -= dt) > 0)
  s.barricades = s.barricades.filter((b) => b.hp > 0)
  travel(s, input, dt)
  s.sheltered = s.memory.loop === 1 && s.time < 90 && !s.player.room && distance(s.player, start) <= 90
  if (s.player.hp <= 0) return finish(s, 'failure')
  updateDinos(s, dt, (amount, type) => {
    if (s.sheltered || s.player.hp <= 0) return
    damage(s, amount)
    if (s.player.hp === 0) s.fatalAttack = type
  })
  updateResidents(s, dt)
  if (!s.player.room) {
    for (const d of s.dinos) {
      if (d.gone || s.memory.sightings[d.type]) continue
      if (Math.hypot(d.x - s.player.x, d.y - s.player.y) < 110) s.memory.sightings[d.type] = true
    }
  }
  const hints = (s.hints ??= {})
  if (!s.toast && !hints.battery && s.player.battery <= 25) {
    hints.battery = true
    toast(s, '電池残り25%以下。コンビニの乾電池を持ち物から使おう')
  }
  if (s.player.hp <= 0 || s.time >= duration(s)) finish(s, 'failure')
}
