import { spawnDinos, updateDinos } from './dinos.js'
import { spawnResidents, updateResidents, talk, rescue } from './residents.js'
import { broadcast, finish, newAnomalies, prepared, readNote, scan, school, terminal } from './story.js'
import {
  changeRoom,
  damage,
  grant,
  nearby,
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

// The world lasts a single day. Only the notebook is copied across loops.
export const clock = (s) => Math.floor(22 * 60 + 17 + 2 * s.time) % 1440

export function createGame(previous) {
  const memory = {
    loop: (previous?.loop || 0) + 1,
    records: { ...previous?.records },
    dangers: [...(previous?.dangers || [])],
    sightings: { ...previous?.sightings },
    endings: [...(previous?.endings || [])],
  }
  return {
    memory,
    signalReady: prepared(memory.records),
    time: 0,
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
  if (!near) return toast(s, '調べたいものに近づこう')
  const { point, kind } = near
  switch (kind) {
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
      return readNote(s, point.id)
    case 'hide':
      s.player.hidden = !s.player.hidden
      s.player.moving = false
      s.player.running = false
      if (s.player.hidden) toast(s, '息をひそめた。もう一度調べると出られる')
      return
  }
}

function restart(s) {
  Object.assign(s, createGame(s.memory))
  sound(s, 'rewind')
  toast(s, '第' + s.memory.loop + '周　調査記録を引き継いだ')
}

export function act(s, action) {
  if (s.ending) {
    if (action === 'again') restart(s)
    return
  }
  if (s.dialog) {
    if (!s.dialog.choices.some((c) => c.action === action)) return
    s.dialog = null
    if (action === 'confirm') restart(s)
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
      text: '街も人も、転移直後に戻る。調査記録と避難者の連絡先だけを持って、あの夜をやり直す。',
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
  if (s.toast && (s.toast.ttl -= dt) <= 0) s.toast = null
  s.noises = s.noises.filter((noise) => (noise.ttl -= dt) > 0)
  s.barricades = s.barricades.filter((b) => b.hp > 0)
  travel(s, input, dt)
  updateDinos(s, dt, (amount) => damage(s, amount))
  updateResidents(s, dt)
  if (!s.player.room) {
    for (const d of s.dinos) {
      if (d.gone || s.memory.sightings[d.type]) continue
      if (Math.hypot(d.x - s.player.x, d.y - s.player.y) < 110) s.memory.sightings[d.type] = true
    }
  }
  if (s.player.hp <= 0 || s.time >= 720) finish(s, 'failure')
}
