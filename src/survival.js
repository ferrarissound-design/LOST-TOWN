import { SHORT, duration } from './loop.js'
import { blocked, bushes, rooms, start, buildings, phones } from './world.js'

export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const building = (id) => buildings.find((b) => b.id === id)
export const toast = (s, text) => {
  s.toast = { text, ttl: 3 }
}
export function sound(s, name) {
  // Avoid unbounded growth if audio is disabled or the simulation runs headless.
  if (s.events.length < 24) s.events.push(name)
}
export function noise(s, point, kind, r, ttl) {
  const event = { x: point.x, y: point.y, kind, r, ttl }
  s.noises.push(event)
  return event
}

// Separate axes to slide along walls. Small substeps also cover cars at low fps.
export function move(body, dx, dy, r = 5) {
  const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4)
  const x = body.x,
    y = body.y
  for (let i = 0; i < steps; i++) {
    if (!blocked(body.x + dx / steps, body.y, body.room, r)) body.x += dx / steps
    if (!blocked(body.x, body.y + dy / steps, body.room, r)) body.y += dy / steps
  }
  return body.x !== x || body.y !== y
}

export function newPlayer() {
  return {
    ...start,
    room: null,
    facing: { x: 0, y: 1 },
    moving: false,
    running: false,
    hidden: false,
    crouch: false,
    driving: false,
    car: -1,
    footsteps: 0,
    hp: 100,
    stamina: 100,
    hunger: 100,
    armor: 0,
    invulnerable: 4,
    light: true,
    battery: 100,
  }
}

export function newCars() {
  return [
    [451, 710, 42],
    [1460, 1145, 10],
  ].map(([x, y, fuel]) => ({
    x,
    y,
    fuel,
    facing: { x: 1, y: 0 },
  }))
}

export function toggleCar(s, car) {
  const p = s.player
  if (p.driving) {
    p.car = -1
    p.driving = false
    // A quick re-entry cannot refresh protection or shorten a recent hit's grace period.
    if (s.time - p.boardedAt >= 2) p.invulnerable = Math.max(p.invulnerable, 1)
    delete p.boardedAt
    toast(s, '車を降りた')
  } else {
    if (car.fuel <= 0) return toast(s, '燃料切れ。車のそばで燃料缶を使おう')
    p.x = car.x
    p.y = car.y
    p.car = s.cars.indexOf(car)
    p.boardedAt = s.time
    p.driving = true
    p.crouch = false
    p.facing = car.facing
    noise(s, p, 'car', 300, 1)
    sound(s, 'car')
    toast(s, 'エンジン音に注意。もう一度調べると降車')
  }
  p.moving = false
  p.running = false
}

export function changeRoom(s, id) {
  const p = s.player
  const door = building(id || p.room)
  const { x, y } = id ? rooms[id].exit : door
  // Don't bounce out again if the player held Down while using the door.
  p.waitForRelease = !!id && p.moving && p.facing.y > 0.35
  Object.assign(p, { x, y, room: id, moving: false, running: false, invulnerable: 2 })
  sound(s, 'door')
  noise(s, door, 'door', 54, 0.6)
  toast(s, id ? door.name : '三枝市')
}

export function damage(s, amount) {
  const p = s.player
  if (p.invulnerable > 0 || p.hidden || p.room) return
  // Coalesce bites from the same pack, and keep the notebook bounded across loops.
  const marks = s.memory.dangers
  if (!marks.some((m) => distance(m, p) < 56)) {
    marks.push({ x: Math.round(p.x), y: Math.round(p.y), loop: s.memory.loop })
    if (marks.length > 12) marks.shift()
  }
  let fraction = 1
  if (p.driving) {
    fraction = 0.25
    const car = s.cars[p.car]
    car.fuel = Math.max(0, car.fuel - 4)
  } else if (p.armor > 0) {
    fraction = 0.3
    p.armor--
    toast(s, '防護服が衝撃を吸収した　残り ' + p.armor + ' 回')
  }
  p.hp = Math.max(0, p.hp - Math.ceil(amount * fraction))
  p.invulnerable = 1.8
  sound(s, 'hurt')
}

export function travel(s, input, dt) {
  const p = s.player
  p.invulnerable = Math.max(0, p.invulnerable - dt)
  const length = Math.hypot(input.x, input.y)
  const moving = length > 0.08 && !p.hidden
  if (moving) p.facing = { x: input.x / length, y: input.y / length }
  p.running = moving && !!input.dash && !p.driving && !p.crouch && !p.wind
  const speed = p.driving ? 174 : p.crouch ? 35 : p.running ? 110 : 62
  const stride = dt * speed * (input.tapScale ?? 1)
  if (p.room) {
    const exit = rooms[p.room].exit
    if (!moving || p.facing.y <= 0.35) p.waitForRelease = false
    else if (!p.waitForRelease && Math.abs(p.x - exit.x) <= 23 && p.y + p.facing.y * stride >= exit.y + 3) {
      return changeRoom(s, null)
    }
  }
  p.moving = moving && move(p, p.facing.x * stride, p.facing.y * stride, p.driving ? 13 : 5)
  if (!p.moving) p.running = false

  p.stamina = Math.max(0, Math.min(100, p.stamina + (p.running ? -14 : 10) * dt))
  if (!p.stamina) p.wind = true
  if (p.stamina >= 26) p.wind = false
  // Pre-1.1 saves have no duration and retain their original resource pacing.
  const resourceTime = (dt * SHORT) / duration(s)
  p.hunger = Math.max(0, p.hunger - (p.running ? 0.47 : 0.24) * resourceTime)
  if (p.hunger === 0) p.hp = Math.max(0, p.hp - 0.8 * resourceTime)
  if (p.light && !p.driving && !p.hidden) {
    p.battery = Math.max(0, p.battery - resourceTime * 0.42)
    if (!p.battery) {
      p.light = false
      toast(s, '懐中電灯の電池が切れた')
    }
  }

  p.footsteps -= dt
  if (p.driving) {
    const car = s.cars[p.car]
    Object.assign(car, { x: p.x, y: p.y, facing: p.facing })
    car.fuel = Math.max(0, car.fuel - (p.moving ? 1.25 : 0.2) * dt)
    if (p.footsteps <= 0) {
      noise(s, p, 'car', 300, 0.5)
      p.footsteps = 0.45
    }
    if (!car.fuel) {
      toggleCar(s, car)
      toast(s, '燃料切れ。ガソリンスタンドで燃料缶を探そう')
    }
  } else if (p.moving && p.footsteps <= 0) {
    p.footsteps = p.running ? 0.19 : p.crouch ? 0.52 : 0.34
    sound(s, 'step')
    if (!p.room && !p.crouch) noise(s, p, 'step', p.running ? 132 : 32, 0.3)
  }
}

export const items = {
  food: { name: 'おにぎり', desc: '空腹を55回復。体力も10回復する。' },
  water: { name: '麦茶', desc: 'スタミナを全回復。空腹も15回復する。' },
  med: { name: '救急箱', desc: '体力を60回復する。' },
  battery: { name: '乾電池', desc: '懐中電灯の電池を交換して点灯する。' },
  lure: { name: '空き缶', desc: '向いている方向へ投げて恐竜の気を引く。屋外専用。' },
  board: { name: '角材', desc: '自分の足元にバリケードを設置する。屋外専用。' },
  armor: { name: '防護服', desc: '装着すると3回まで被害を軽減する。' },
  fuel: { name: '燃料缶', desc: '車の近く、または乗車中に使用。燃料を補充する。' },
}

const supplies = {
  home: { food: 1, lure: 2, board: 1 },
  store: { food: 3, water: 2, battery: 2 },
  hospital: { med: 3, water: 1 },
  school: { board: 3, food: 2 },
  police: { armor: 1, lure: 3, board: 2 },
  gas: { fuel: 2, board: 1 },
  lab: { battery: 2, water: 1 },
}
const household = ['food', 'water', 'lure', 'board', 'battery', 'med']

export function newLoot() {
  return buildings.map(({ id }, i) => ({
    id,
    room: id,
    ...rooms[id].loot,
    taken: false,
    contents: { ...(supplies[id] || { [household[i % household.length]]: 2 }) },
  }))
}

export function grant(s, contents) {
  const labels = []
  for (const [id, count] of Object.entries(contents)) {
    s.inventory[id] = (s.inventory[id] || 0) + count
    labels.push(items[id].name + '×' + count)
  }
  if (labels.length) {
    toast(s, labels.join('　') + ' を入手')
    sound(s, 'pickup')
  }
}

export function useItem(s, id) {
  const p = s.player
  if (!(s.inventory[id] > 0)) return toast(s, '持っていない')
  switch (id) {
    case 'food':
      if (p.hp >= 100 && p.hunger >= 100) return toast(s, '今は満腹だ')
      p.hp = Math.min(100, p.hp + 10)
      p.hunger = Math.min(100, p.hunger + 55)
      break
    case 'water':
      if (p.stamina >= 100 && p.hunger >= 100) return toast(s, '今は必要ない')
      p.hunger = Math.min(100, p.hunger + 15)
      p.stamina = 100
      p.wind = false
      break
    case 'med':
      if (p.hp >= 100) return toast(s, '体力は十分だ')
      p.hp = Math.min(100, p.hp + 60)
      break
    case 'battery':
      if (p.battery >= 100) return toast(s, '電池は満タンだ')
      p.battery = 100
      p.light = true
      break
    case 'armor':
      if (p.armor === 3) return toast(s, 'すでに装着している')
      p.armor = 3
      break
    case 'fuel': {
      const car = p.driving ? s.cars[p.car] : nearestCar(s)
      if (!car) return toast(s, '車の近くで使おう')
      if (car.fuel >= 100) return toast(s, '満タンだ')
      car.fuel = 100
      break
    }
    case 'lure': {
      if (p.room || p.hidden) return toast(s, '屋外の開けた場所で使おう')
      const can = { x: p.x, y: p.y }
      // Stop before walls instead of throwing through buildings.
      for (let i = 0; i < 53; i++) {
        const x = can.x + p.facing.x * 2,
          y = can.y + p.facing.y * 2
        if (blocked(x, y, null, 1)) break
        can.x = x
        can.y = y
      }
      if (distance(can, p) < 20) return toast(s, '目の前に障害物がある')
      s.noises.push({ ...can, fromX: p.x, fromY: p.y, kind: 'lure', r: 240, ttl: 5 })
      sound(s, 'lure')
      break
    }
    case 'board':
      if (p.room || p.hidden || p.driving) return toast(s, '屋外で車から降りて使おう')
      if (s.barricades.some((b) => b.hp > 0 && distance(p, b) < 24)) return toast(s, '少し離れて置こう')
      s.barricades.push({ x: p.x, y: p.y, hp: 3 })
      noise(s, p, 'door', 80, 0.6)
      break
    default:
      return
  }
  s.inventory[id]--
  sound(s, 'pickup')
  toast(s, items[id].name + ' を使った')
}

// Keep the car shown by the interaction prompt and the one fuelled on foot in sync.
function nearestCar(s, extra = 0) {
  if (s.player.room) return
  let closest
  let best = 42 + extra
  for (const car of s.cars) {
    const d = distance(s.player, car)
    if (d <= best && (!closest || d < best)) {
      closest = car
      best = d
    }
  }
  return closest
}

export function nearby(s, extra = 0) {
  const p = s.player
  if (p.driving) return { label: '車を降りる', kind: 'car', point: s.cars[p.car] }
  if (p.hidden) return { label: '茂みを出る', kind: 'hide' }
  let nearest,
    best = Infinity
  function offer(point, kind, label, radius = 36) {
    const d = distance(p, point)
    if (d <= radius + extra && d < best) {
      best = d
      nearest = { point, kind, label }
    }
  }

  if (p.room) {
    offer(rooms[p.room].exit, 'exit', '外へ出る', 40)
    const phone = phones[p.room]
    if (phone) offer(phone, 'phone', p.room === 'home' ? '留守番電話を聞く' : '内線電話を調べる', 42)
    for (const l of s.loot) if (!l.taken && l.room === p.room) offer(l, 'loot', '物資を入手')
    if (p.room === 'school') offer(s.terminal, 'terminal', '校内放送設備を調べる', 42)
  } else {
    for (const n of s.npcs) if (!n.rescued) offer(n, 'talk', n.name + 'と話す', 42)
    for (const b of buildings) offer(b, 'enter', b.name + 'に入る', 38)
    for (const b of bushes) offer(b, 'hide', '茂みに隠れる', 28)
    const car = nearestCar(s, extra)
    if (car) offer(car, 'car', '車に乗る', 42)
  }
  for (const a of s.anomalies) {
    if (a.room === p.room) offer(a, 'scan', a.id === 'lab' ? '時空受信機を調べる' : '時空異常を調べる', 42)
  }
  return nearest
}

// Give a direction only on a missed action. The standing prompt must always
// describe an action the player can perform immediately.
export function interactionHint(s) {
  const near = nearby(s, 64)
  if (!near?.point) return '目印や建物の入口に近づいて調べよう'
  const dx = near.point.x - s.player.x
  const dy = near.point.y - s.player.y
  const vertical = Math.abs(dy) > Math.abs(dx) * 0.5 ? (dy > 0 ? '下' : '上') : ''
  const horizontal = Math.abs(dx) > Math.abs(dy) * 0.5 ? (dx > 0 ? '右' : '左') : ''
  return near.label + 'には、もう少し' + horizontal + vertical + 'へ'
}
