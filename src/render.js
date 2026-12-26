import { ground, scenery } from './scenery.js'
import { rooms, lamps, ruins, buildings } from './world.js'
import { drawDino } from './beasts.js'
import { clock, target } from './game.js'
import { human, crate, vehicle, barricade } from './actors.js'
import { distance } from './survival.js'

function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

function fire(c, x, y, t) {
  glow(c, x, y - 5, 40, '#ff642495')
  for (let i = 0; i < 24; i++) {
    const h = (i * 13 + t * 25) % 20
    c.fillStyle = h < 6 ? '#ffec89' : h < 12 ? '#ff982e' : h < 17 ? '#e04e27' : '#a2483b'
    c.fillRect(
      Math.floor(x + Math.sin(i * 3 + h * 0.24) * 8),
      Math.floor(y - h),
      h > 13 ? 1 : 3,
      h > 13 ? 2 : 5,
    )
  }
}

function beacon(c, a, t) {
  const { x, y, scanned } = a
  glow(c, x, y - 10, 42, scanned ? '#60ffe64a' : '#b096ff99')
  c.fillStyle = scanned ? '#89ffe8' : '#e8beff'
  for (let i = 0; i < 36; i++) {
    const angle = (i * Math.PI) / 18 + t * 2
    c.fillRect(Math.round(x + Math.cos(angle) * 10), Math.round(y - 1 + Math.sin(angle) * 4), 2, 1)
    if (i % 2 === 0)
      c.fillRect(Math.round(x + Math.sin(angle) * 5), Math.round(y - ((i * 7 + t * 18) % 29)), 1, 2)
  }
}

function marker(c, x, y, color, t) {
  y = Math.round(y + Math.sin(t * 4) * 1.5)
  x = Math.round(x)
  c.fillStyle = '#040e1d'
  c.fillRect(x - 2, y - 8, 5, 10)
  c.fillStyle = color
  c.fillRect(x - 1, y - 7, 3, 5)
  c.fillRect(x - 1, y, 3, 2)
}

function direction(c, p, goal, v) {
  if (!goal || distance(p, goal) < 25) return
  const dx = goal.x - p.x,
    dy = goal.y - p.y
  const k = Math.min(1, (v.w * 0.34) / Math.abs(dx), (v.h * 0.27) / Math.abs(dy))
  c.save()
  c.translate(Math.round(p.x + dx * k), Math.round(p.y + dy * k))
  c.rotate(k === 1 ? Math.PI / 2 : Math.atan2(dy, dx))
  c.beginPath()
  c.moveTo(-5, -4)
  c.lineTo(4, 0)
  c.lineTo(-5, 4)
  c.lineTo(-3, 0)
  c.closePath()
  c.strokeStyle = '#120f10'
  c.lineWidth = 2
  c.stroke()
  c.fillStyle = '#ffc44f'
  c.fill()
  c.restore()
}

function atmosphere(c, v, s, night) {
  const p = s.player,
    t = s.time
  const { x, y, w, h } = v
  c.fillStyle = 'rgba(1,9,37,' + night * 0.38 + ')'
  c.fillRect(x, y, w, h)
  c.globalCompositeOperation = 'lighter'
  if (!p.room) {
    for (const lamp of lamps) {
      const top = lamp.top
      if (!v.visible(lamp)) continue
      glow(c, top.x, lamp.y, 46, 'rgba(255,164,61,' + night * 0.3 + ')')
      glow(c, top.x, top.y, 13, 'rgba(255,212,130,' + night * 0.55 + ')')
    }
    for (const b of buildings)
      if (v.visible(b)) glow(c, b.x, b.y - 13, 22, 'rgba(242,165,56,' + night * 0.2 + ')')
  }
  if ((p.light || p.driving) && !p.hidden) {
    const r = p.driving ? 130 : 85
    c.save()
    c.translate(p.x, p.y - 11)
    c.rotate(Math.atan2(p.facing.y, p.facing.x))
    c.beginPath()
    c.moveTo(0, -2)
    c.lineTo(r, -r * 0.38)
    c.lineTo(r, r * 0.38)
    c.lineTo(0, 2)
    c.clip()
    glow(c, r * 0.36, 0, r * 0.69, 'rgba(255,227,138,' + (0.09 + night * 0.24) + ')')
    c.restore()
  }
  glow(c, p.x, p.y - 12, 40, '#ffce9626')
  c.globalCompositeOperation = 'source-over'
  if (p.room) return
  const weather = t % 100
  if (weather < 60) {
    c.fillStyle = '#abdfff4a'
    for (let i = 0; i < (w * h) / 1020; i++) {
      const sx = (x + ((i * 117.39 - ((t * 38) % w) + w) % w)) | 0,
        sy = (y + ((i * 173.58 + t * 168) % h)) | 0
      c.fillRect(sx, sy, 1, 3)
      if (i % 3 === 0) c.fillRect(sx - 1, sy + 3, 1, 2)
    }
  }
  if (weather > 42) {
    c.save()
    c.scale(1, 0.4)
    for (let i = 0; i < 10; i++)
      glow(c, x + ((i * 223 + t * 15) % (w + 200)) - 100, (y + ((i * 157) % h)) * 2.5, 115, '#d1eef929')
    c.restore()
  }
}

let tracks = [],
  lastStep = 0,
  foot = 1
function footprints(c, p, t) {
  if (lastStep > t) {
    tracks = []
    lastStep = 0
  }
  if (p.moving && !p.driving && t - lastStep > 0.22) {
    tracks.push({ x: Math.round(p.x), y: Math.round(p.y), room: p.room, time: t, side: foot })
    foot = -foot
    lastStep = t
  }
  tracks = tracks.filter((q) => t - q.time < 4)
  tracks.forEach((q) => {
    if (q.room !== p.room) return
    c.fillStyle = 'rgba(3,11,20,' + (0.5 - (t - q.time) / 8) + ')'
    c.fillRect(q.x + 2 * q.side, q.y, 2, 3)
  })
}

export function render(c, s, shake = 0) {
  const { player: p, time: t } = s
  const w = c.canvas.width,
    h = c.canvas.height
  const offset = () => Math.random() * shake * 2 - shake
  // Keep a small room centred even when the player stands at the exit.
  const room = rooms[p.room]
  const origin = (pos, extent, size) =>
    Math.round(
      !room
        ? pos - size / 2 + offset()
        : extent < size * 0.8
          ? (extent - size) / 2
          : Math.max(-size * 0.1, Math.min(pos - size / 2, extent - size * 0.9)),
    )
  const x = origin(p.x, room?.w, w),
    y = origin(p.y, room?.h, h)
  const v = {
    x,
    y,
    w,
    h,
    player: p,
    visible: (a) => a.x > x - 125 && a.x < x + w + 125 && a.y > y - 90 && a.y < y + h + 150,
  }
  c.save()
  c.fillStyle = '#060c16'
  c.fillRect(0, 0, w, h)
  c.translate(-x, -y)
  ground(c, p.room, v, t)
  footprints(c, p, t)
  const layers = []
  const queue = (z, draw) => layers.push({ z, draw })
  scenery(queue, p.room, v, t, p)
  if (!p.room) {
    for (const [i, [fx, fy]] of ruins.entries())
      if (i % 3 === 0 && v.visible({ x: fx, y: fy })) queue(fy + 1, () => fire(c, fx, fy - 31, t))
    for (const b of s.barricades) queue(b.y, () => barricade(c, b))
    for (const [i, car] of s.cars.entries()) queue(car.y - 1, () => vehicle(c, car, p.car === i))
    for (const d of s.dinos)
      if (v.visible(d)) queue(d.type === 'ptera' ? Infinity : d.y, () => drawDino(c, d, t))
    s.npcs.forEach((n, i) => {
      if (v.visible(n) && !n.rescued) queue(n.y, () => human(c, n, t, i + 1))
    })
    for (const a of s.noises)
      if (a.kind === 'lure') {
        c.strokeStyle = '#ffda6c'
        c.beginPath()
        c.arc(a.x, a.y, 20 - (a.ttl % 1) * 16, 0, Math.PI * 2)
        c.stroke()
      }
  } else {
    if (p.room === 'school') {
      crate(c, s.terminal.x, s.terminal.y, true)
      s.npcs.forEach((n, i) => {
        const occupant = { x: 286 + 28 * (i % 2), y: 81 + 49 * Math.floor(i / 2) }
        if (n.rescued) queue(occupant.y, () => human(c, occupant, t, i + 1))
      })
    }
    const l = s.loot.find((a) => a.room === p.room && !a.taken)
    if (l) crate(c, l.x, l.y)
  }
  queue(p.y, () => human(c, p, t))
  layers.sort((a, b) => a.z - b.z).forEach((layer) => layer.draw(c))
  const night = p.room
    ? 0.38
    : Math.max(0, Math.min(1, (-Math.cos(((clock(s) - 720) * Math.PI) / 720) + 0.15) * 2))
  c.save()
  if (room) {
    c.beginPath()
    c.rect(0, 0, room.w, room.h)
    c.clip()
  }
  atmosphere(c, v, s, night)
  c.restore()
  for (const a of s.anomalies) if (a.room === p.room && v.visible(a)) beacon(c, a, t)
  if (!p.room) {
    for (const n of s.npcs) if (!n.rescued) marker(c, n.x, n.y - 30, n.help ? '#ff5947' : '#7affde', t)
    for (const car of s.cars)
      if (!p.driving && distance(p, car) < 84) marker(c, car.x, car.y - 29, '#e0ebf0', t)
  } else {
    const room = rooms[p.room]
    if (p.room === 'school') marker(c, s.terminal.x, s.terminal.y - 16, '#7affde', t)
    if (s.loot.some((a) => a.room === p.room && !a.taken))
      marker(c, room.loot.x, room.loot.y - 16, '#ffcd55', t)
  }
  direction(c, p, target(s), v)
  c.restore()
}
