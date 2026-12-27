import { W, H, blocked } from './world.js'
import { distance, move } from './survival.js'
import { strideTime } from './omens.js'
import { pathTo } from './routes.js'

export const names = {
  rex: 'ティラノサウルス',
  raptor: 'ヴェロキラプトル',
  trike: 'トリケラトプス',
  brachio: 'ブラキオサウルス',
  ptera: 'プテラノドン',
  compy: 'コンプソグナトゥス',
}

const traits = {
  rex: { walk: 24, run: 83, sight: 169, reach: 41, damage: 46, radius: 13, stride: 33 },
  raptor: { walk: 30, run: 102, sight: 132, reach: 23, damage: 18, radius: 6, stride: 23 },
  trike: { walk: 19, run: 77, sight: 89, reach: 31, damage: 32, radius: 11, stride: 25 },
  brachio: { walk: 13, run: 30, sight: 90, reach: 0, damage: 0, radius: 16, stride: 46 },
  ptera: { walk: 43, run: 85, sight: 100, reach: 21, damage: 11, radius: 3, stride: 35 },
  compy: { walk: 27, run: 67, sight: 75, reach: 11, damage: 5, radius: 3, stride: 15 },
}

const preyTypes = {
  rex: ['raptor', 'trike', 'compy'],
  raptor: ['compy'],
}

const groups = [
  ['rex', 1480, 279],
  ['rex', 980, 1159],
  ['raptor', 615, 420, 3],
  ['raptor', 1470, 719, 3],
  ['trike', 1060, 499],
  ['trike', 370, 939],
  ['brachio', 545, 679, 1, -1],
  ['brachio', 1630, 928],
  ['ptera', 1200, 952],
  ['ptera', 630, 234],
  ['compy', 820, 940, 4],
  ['compy', 1660, 320, 4],
]
const tau = 2 * Math.PI
const clamp = (x, min, max) => Math.min(max, Math.max(min, x))

// Each animal's RNG belongs to the save, so loading never re-rolls a decision.
function roll(d) {
  d.seed = Math.imul(d.seed, 48271) >>> 0
  return d.seed / 4294967296
}

export function spawnDinos() {
  const dinos = []
  groups.forEach(([type, x, y, count = 1, facing], pack) => {
    for (let n = 0; n < count; n++) {
      const id = dinos.length
      const face = facing ?? (id % 2 ? -1 : 1)
      const a = (n * tau) / count
      const start = {
        x: x + (n ? Math.round(Math.cos(a) * 27) : 0),
        y: y + (n ? Math.round(Math.sin(a) * 27) : 0),
      }
      dinos.push({
        ...start,
        start,
        id,
        pack,
        type,
        face,
        seed: 13791491 * (id + 3),
        state: 'wander',
        moving: false,
        anim: id,
        strike: 0,
        brace: 0,
        pursuit: 0,
        vx: face,
        vy: 0,
        tx: start.x + face * 55,
        ty: start.y,
        memory: 2,
        target: null,
        alert: 0,
        anger: 0,
        gone: 0,
        recovery: 0,
        think: (id % 5) * 0.035,
        elapsed: 0,
      })
    }
  })
  return dinos
}

export function isDanger(d) {
  return (
    !d.gone &&
    d.type !== 'brachio' &&
    (d.type !== 'trike' || d.anger > 0) &&
    d.target !== 'lure' &&
    d.state !== 'watch' &&
    d.state !== 'rest' &&
    d.state !== 'flee'
  )
}

function clearPath(d, p, dist, radius = 1) {
  if (d.type === 'ptera') return true
  for (let i = 3; i < dist; i += 5) {
    if (blocked(d.x + ((p.x - d.x) * i) / dist, d.y + ((p.y - d.y) * i) / dist, null, radius)) return false
  }
  return true
}

function sees(d, p, dist) {
  const range = traits[d.type].sight * (p.crouch ? 0.36 : p.driving ? 1.4 : 1)
  if (dist > range) return false
  const angle = d.vx * (p.x - d.x) + d.vy * (p.y - d.y)
  // A blind spot behind the head; at very short range even crouching is risky.
  return (dist < range * 0.31 || angle > -0.14 * dist) && clearPath(d, p, dist)
}

function plan(d, state, x, y, seconds, target = null) {
  if (state !== 'chase') {
    d.brace = 0
    d.pursuit = 0
  }
  const tx = clamp(x, 18, W - 18)
  const ty = clamp(y, 18, H - 18)
  if (d.path && (target !== 'lure' || d.tx !== tx || d.ty !== ty)) d.path = null
  d.state = state
  d.tx = tx
  d.ty = ty
  d.memory = seconds
  d.target = target
}

function scatter(d, p) {
  const a = Math.atan2(d.y - p.y, d.x - p.x) + roll(d) * 0.6 - 0.3
  d.alert = 0
  plan(d, 'flee', d.x + Math.cos(a) * 146, d.y + Math.sin(a) * 146, 2)
}

// Heavy footsteps carry farther than sight. A startled grazer first raises
// its head toward the sound, then bolts if the tyrannosaur is still nearby.
function herdWarning(d, rex, dist) {
  d.anger = 0
  d.alert = 0
  if (dist < 115 || d.state === 'flee' || (d.state === 'watch' && d.memory <= 0)) {
    return scatter(d, rex)
  }
  d.face = Math.sign(rex.x - d.x) || d.face
  plan(d, 'watch', rex.x, rex.y, d.state === 'watch' ? d.memory : 0.85)
}

function distract(d, lure) {
  d.alert = 0
  d.anger = 0
  d.strike = 0
  plan(d, 'investigate', lure.x, lure.y, 1.4, 'lure')
  // Repeated perception ticks for the same sound must preserve the detour.
  // An empty path means the creature can approach the source directly.
  if (!d.path && d.type !== 'ptera') {
    const radius = traits[d.type].radius
    d.path = clearPath(d, lure, distance(d, lure), radius) ? [] : pathTo(d, d.tx, d.ty, radius)
  }
}

function wander(d, leader) {
  // Separated animals drift back towards their pack after escaping a predator.
  // Vary the heading so several attempts can take them round a building.
  if (leader && distance(d, leader) > 150) {
    const a = Math.atan2(leader.y - d.y, leader.x - d.x) + (roll(d) - 0.5) * 1.8
    return plan(d, 'wander', d.x + 128 * Math.cos(a), d.y + 128 * Math.sin(a), 4)
  }
  if (roll(d) < 0.16 && d.state !== 'rest' && d.type !== 'ptera') {
    plan(d, 'rest', d.x, d.y, 2 + roll(d) * 6)
    return
  }
  const a = roll(d) * tau
  const r = leader ? 31 : 60 + roll(d) * 144
  const cx = leader ? leader.tx : d.x
  const cy = leader ? leader.ty : d.y
  plan(d, 'wander', cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3 + roll(d) * 6)
}

function chase(d, p, id) {
  if (id === 'player' && !d.alert && distance(d, p) > traits[d.type].reach) {
    d.brace = d.type === 'rex' ? 0.65 : 0.38
  }
  // Members of a pack fan out until they're in striking distance.
  const flank = distance(d, p) > 64 ? ((d.id % 3) - 1) * 22 : 0
  plan(d, 'chase', p.x - flank * d.vy, p.y + flank * d.vx, 3, id)
  if (id === 'player') d.alert = 3
}

function senses(s, d) {
  const p = s.player
  const pd = p.room || p.hidden || s.sheltered ? Infinity : distance(p, d)
  const grazer = d.type === 'trike' || d.type === 'brachio'
  let lure, noise, prey, threat, leader, packSignal
  let loudest = 0,
    preyDist = 118,
    threatDist = 108
  for (const n of s.noises) {
    const volume = n.r - distance(n, d)
    if (n.ttl <= 0 || volume <= 0) continue
    if (n.kind === 'lure') lure = n
    if (volume > loudest) {
      loudest = volume
      noise = n
    }
  }
  const asleep = d.state === 'rest' && !noise && pd > 39 && d.memory > 0
  if (asleep && !grazer) return
  if (grazer) threatDist = 248
  for (const other of s.dinos) {
    if (d === other || other.gone) continue
    const dist = distance(d, other)
    if (other.pack === d.pack) {
      if (other.id < d.id && !leader) leader = other
      if (dist < 190 && other.alert > 1 && other.state === 'chase') packSignal = other
      continue
    }
    const dangerous = grazer
      ? other.type === 'rex' && other.state !== 'rest'
      : preyTypes[other.type]?.includes(d.type)
    if (dist < threatDist && dangerous) {
      threat = other
      threatDist = dist
    }
    if (dist < preyDist && preyTypes[d.type]?.includes(other.type) && sees(d, other, dist)) {
      prey = other
      preyDist = dist
    }
  }
  if (threat && grazer) return herdWarning(d, threat, threatDist)
  if (threat) return scatter(d, threat)
  if (asleep) return
  if (d.type === 'brachio') {
    if (noise?.kind === 'car') return scatter(d, noise)
  } else {
    if (
      d.type === 'trike' &&
      (((p.running || p.driving) && pd < 61) || (noise?.kind === 'car' && loudest > 219))
    )
      d.anger = 6
    if (lure) return distract(d, lure)
    if (d.type !== 'trike' || d.anger > 0) {
      if (sees(d, p, pd)) return chase(d, p, 'player')
      if (d.state === 'chase' && d.target === 'player') {
        plan(d, 'search', d.tx, d.ty, 3)
      }
      if (packSignal) {
        d.alert = 2
        return plan(d, 'search', packSignal.tx, packSignal.ty, 2)
      }
      if (prey) return chase(d, prey, prey.id)
      if (d.state === 'chase') plan(d, 'search', d.tx, d.ty, 2)
    } else if (d.state === 'chase') d.memory = 0
    if (noise) return plan(d, 'investigate', noise.x, noise.y, 2)
  }

  if (d.memory <= 0) wander(d, leader)
  else if (d.state === 'investigate' && Math.hypot(d.tx - d.x, d.ty - d.y) < 6) {
    plan(d, 'search', d.tx, d.ty, 2)
  }
}

function barrierBetween(s, d, x, y) {
  if (d.type === 'ptera') return null
  const dx = x - d.x,
    dy = y - d.y
  for (const b of s.barricades) {
    if (b.hp <= 0) continue
    const ratio = clamp(((b.x - d.x) * dx + (b.y - d.y) * dy) / (dx * dx + dy * dy || 1), 0, 1)
    if (Math.hypot(b.x - d.x - ratio * dx, b.y - d.y - ratio * dy) < 18) return b
  }
  return null
}

function strike(s, d, hit) {
  const cfg = traits[d.type]
  const victim = d.target === 'player' ? s.player : s.dinos[d.target]
  // The head commits to the last position seen before wind-up. A lateral
  // dash can dodge a bite even when the player ends up within tail reach.
  const b = barrierBetween(s, d, d.tx, d.ty)
  if (b) b.hp--
  else if (
    victim &&
    !(victim === s.player && s.sheltered) &&
    !victim.room &&
    !victim.hidden &&
    !victim.gone &&
    distance(victim, d) < cfg.reach + 6 &&
    Math.hypot(victim.x - d.tx, victim.y - d.ty) < cfg.reach + 5 &&
    clearPath(d, victim, distance(victim, d))
  ) {
    if (victim === s.player) hit(cfg.damage, d.type)
    else {
      victim.gone = 18 + roll(d) * 20
      d.recovery = 4
    }
  }
  d.recovery = Math.max(d.recovery, d.type === 'rex' ? 2.3 : 1.45)
  d.think = 0
  // A diving animal must climb past the target and turn for another pass.
  if (d.type === 'ptera') {
    const angle = Math.atan2(d.ty - d.y, d.tx - d.x)
    return plan(d, 'search', d.x + 116 * Math.cos(angle), d.y + 116 * Math.sin(angle), 2.6)
  }
  plan(d, 'search', d.tx, d.ty, 1.5)
}

function advance(s, d, dt) {
  if (d.state === 'rest' || d.state === 'watch') return
  const cfg = traits[d.type]
  while (d.path?.length && distance(d, d.path.at(-1)) < 0.2) d.path.pop()
  const corner = d.path?.at(-1)
  const dx = (corner?.x ?? d.tx) - d.x,
    dy = (corner?.y ?? d.ty) - d.y,
    length = Math.hypot(dx, dy)
  const chasing = d.state === 'chase'
  if (chasing && d.target === 'player') {
    if (d.brace > 0) {
      d.face = Math.sign(dx) || d.face
      return
    }
    // Don't let an entire pack sprint indefinitely behind a tired player.
    d.pursuit += dt
    if (d.pursuit > 4.5 + (d.id % 3) * 0.3) {
      d.alert = 0
      d.recovery = 2
      return plan(d, 'search', d.tx, d.ty, 3)
    }
  }
  if (chasing && length < cfg.reach) {
    d.state = 'attack'
    d.memory = d.type === 'rex' ? 0.68 : 0.45
    d.face = Math.sign(dx) || d.face
    return
  }
  // Stop with the snout over the can rather than walking past it.
  if (d.target === 'lure' ? Math.hypot(d.tx - d.x, d.ty - d.y) < cfg.reach : length < 4) {
    if (d.target === 'lure') d.face = Math.sign(d.tx - d.x) || d.face
    if (d.state === 'search') {
      d.vx = Math.cos(s.time * 3)
      d.vy = Math.sin(s.time * 3)
      d.face = Math.sign(d.vx) || 1
    } else if (d.state === 'wander') d.memory = 0
    return
  }
  const speed = chasing || d.state === 'flee' ? cfg.run : d.state === 'wander' ? cfg.walk : cfg.run * 0.72
  const amount = Math.min(length, speed * dt)
  d.vx = dx / length
  d.vy = dy / length
  if (Math.abs(d.vx) > 0.08) d.face = Math.sign(dx)
  const x = d.x + d.vx * amount,
    y = d.y + d.vy * amount
  if (barrierBetween(s, d, x, y)) {
    d.state = 'attack'
    d.memory = 0.45
    d.tx = x
    d.ty = y
    d.target = null
  } else if (d.type === 'ptera') {
    d.x = x
    d.y = y
    d.moving = true
  } else {
    d.moving = move(d, x - d.x, y - d.y, cfg.radius)
    if (!d.moving) {
      // Sidestep a jammed corner. Wanderers will choose a fresh heading.
      d.moving = move(d, -d.vy * amount * d.face, d.vx * amount * d.face, cfg.radius)
      if (d.state === 'wander') d.memory = 0
    }
  }
  if (d.moving) {
    // The near leg plants at a quarter turn. Match that impact to the
    // shared rumble, puddles and lamp shudder, including after reload.
    d.anim =
      d.type === 'rex'
        ? ((s.time / strideTime(d) + 0.25) % 1) * tau
        : (d.anim + (tau * amount) / cfg.stride) % tau
  }
}

export function updateDinos(s, dt, hit) {
  for (const d of s.dinos) {
    d.elapsed += dt
    const far = s.player.room || Math.abs(d.x - s.player.x) > 334 || Math.abs(d.y - s.player.y) > 235
    // Off camera the ecosystem continues at 5 Hz; perception runs at ~2 Hz.
    if (far && d.elapsed < 0.2) continue
    const step = d.elapsed
    d.elapsed = 0
    d.moving = false
    if (d.gone > 0) {
      d.gone = Math.max(0, d.gone - step)
      if (!d.gone) {
        Object.assign(d, d.start, { strike: 0, alert: 0, recovery: 0 })
        wander(d)
      }
      continue
    }
    d.alert = Math.max(0, d.alert - step)
    d.brace = Math.max(0, (d.brace ?? 0) - step)
    d.pursuit ??= 0
    d.anger = Math.max(0, d.anger - step)
    d.memory -= step
    d.think -= step
    d.recovery = Math.max(0, d.recovery - step)
    // Process a last-second throw before resolving the bite. Normal
    // perception ticks are too sparse to handle this reliably.
    if (d.state === 'attack' && d.target === 'player') {
      for (let i = s.noises.length - 1; i >= 0; i--) {
        const n = s.noises[i]
        if (n.kind === 'lure' && n.ttl > 0 && distance(d, n) < n.r) {
          distract(d, n)
          break
        }
      }
    }
    if (d.state === 'attack') {
      d.strike = Math.min(1, d.strike + step * (d.type === 'rex' ? 1.7 : 2.6))
      if (d.memory <= 0) strike(s, d, hit)
    } else if (d.recovery) {
      d.strike = Math.max(0, d.strike - step * 5)
      if (d.type === 'ptera') advance(s, d, step)
    } else {
      d.strike = 0
      if (d.think <= 0) {
        senses(s, d)
        d.think = far ? 0.45 : 0.14
      }
      advance(s, d, step)
    }
    if (d.type === 'ptera' && !d.moving) d.anim = (d.anim + step * 7) % tau
  }
}
