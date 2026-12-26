import { nearestRex, strideTime } from './omens.js'
import { fixtures, lamps, buildings, streets } from './world.js'
import { puddles } from './scenery.js'

const vending = fixtures.filter(([type]) => type === 'vend').map(([, x, y]) => ({ x, y }))
const shop = buildings.find((b) => b.id === 'store')

export function glow(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'transparent')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
}

// The camera, the street and the animals use simulation time. Do not keep a
// separate animation clock, as pausing, loading and rewinding must stop it too.
export function footfall(s) {
  const rex = nearestRex(s)
  if (!rex) return { strength: 0, phase: 0, shudder: 0 }
  const period = strideTime(rex.d)
  const phase = (s.time % period) / period
  const strength = 1 - (0.64 * rex.dist) / 260
  const shudder = phase < 0.31 ? Math.round(Math.sin(phase * 62) * (1 - phase / 0.31) * (strength + 1.3)) : 0
  return { strength, phase, shudder }
}

// Skip pixels at the crests to leave the same broken outlines as the sprite art.
function ripple(c, x, y, r, opacity, color) {
  c.globalAlpha = opacity
  c.fillStyle = color
  for (let i = -r; i <= r; i++) {
    const dy = Math.round(Math.sqrt(r * r - i * i) * 0.34)
    if ((i + 2 * r) % 5) c.fillRect(x + i, y - dy, 1, 1)
    if ((i + r) % 7) c.fillRect(x + i, y + dy, 1, 1)
  }
}

function reflection(c, x, y, width, length, color, opacity, wobble) {
  c.fillStyle = color
  for (let i = 0; i < length; i += 2) {
    const span = Math.round(width * (1 - i / length))
    const offset = Math.round(Math.sin(i * 3.7 + wobble) * 3)
    c.globalAlpha = opacity * (0.45 + 0.55 * Math.cos(i) ** 2)
    c.fillRect(x - span + offset, y + i, 2 * span, 1)
  }
  c.globalAlpha = 1
}

export function wetPavement(c, v, t, night) {
  const { strength, phase, shudder } = v
  c.save()
  for (const pool of puddles) {
    const { x, y, radius } = pool
    if (x < v.x - 22 || x > v.x + v.w + 22 || y < v.y - 9 || y > v.y + v.h + 9) continue
    const rain = (x * 0.01 + y * 0.037 + t * 1.3) % 1
    if (t % 100 < 60 && rain < 0.55)
      ripple(c, x - 3, y, Math.round(2 + rain * 8), 0.35 - rain * 0.62, '#b5edf1')
    if (strength) {
      // One impact, then a weaker secondary wave.
      const radius1 = 3 + Math.floor((radius + 6) * phase)
      ripple(c, x, y, radius1, strength * (1 - phase), '#e2ffff')
      if (radius1 > 7) ripple(c, x, y, radius1 - 5, strength * (1 - phase) * 0.76, '#8cdee9')
    }
  }
  if (night > 0.05) {
    for (const lamp of lamps) {
      if (!v.visible(lamp)) continue
      const onRoad = streets.includes(lamp.y + 39)
      reflection(c, lamp.top.x, lamp.y + 2, 7, onRoad ? 36 : 8, '#ffd186', night * 0.24, t * 0.7 + shudder)
    }
    for (const machine of vending)
      if (v.visible(machine)) {
        reflection(c, machine.x, machine.y + 3, 10, 30, '#8bfff7', night * 0.26, shudder)
      }
    if (v.visible(shop)) {
      for (const side of [-1, 1]) {
        reflection(c, shop.x + side * 48, shop.y - 7, 27, 48, '#b4faf2', night * 0.17, t * 0.45 + shudder)
        reflection(c, shop.x + side * 43, shop.y + 10, 18, 39, '#ffb869', night * 0.21, t * 0.45 + shudder)
      }
    }
  }
  c.restore()
}

// A faulty ballast takes two attempts to relight. Confine the drop in brightness
// to its tube and small pool of light; there is no whole-screen flash.
function ballast(t) {
  const drift = t % 11.7
  return drift < 0.09 || (drift > 0.24 && drift < 0.4) ? 0.22 : 1
}

export function nightLights(c, v, t, night) {
  if (!night) return
  const shake = v.strength * Math.max(0, 1 - v.phase * 4)
  c.save()
  for (const lamp of lamps) {
    if (!v.visible(lamp)) continue
    const top = lamp.top
    const power = night * (1 - shake * 0.87)
    const x = top.x + v.shudder
    glow(c, x, lamp.y, 53, 'rgba(255,164,61,' + power * 0.35 + ')')
    glow(c, x, top.y, 17, 'rgba(255,212,130,' + power * 0.65 + ')')
    c.fillStyle = '#fff3c5'
    c.globalAlpha = power * 0.046
    c.beginPath()
    c.moveTo(x - 4, top.y)
    c.lineTo(x + 4, top.y)
    c.lineTo(x + 21, lamp.y + 5)
    c.lineTo(x - 21, lamp.y + 5)
    c.fill()
    c.globalAlpha = 1
  }
  for (const b of buildings)
    if (v.visible(b)) {
      glow(c, b.x, b.y - 13, 22, 'rgba(242,165,56,' + night * 0.21 + ')')
    }
  for (const m of vending)
    if (v.visible(m)) {
      const power = night * ballast(t + m.x)
      glow(c, m.x + v.shudder, m.y - 28, 25, 'rgba(98,228,255,' + power * 0.46 + ')')
      glow(c, m.x, m.y + 2, 20, 'rgba(74,196,226,' + power * 0.21 + ')')
    }
  if (v.visible(shop)) {
    const flicker = night * ballast(t + 4.1)
    for (let i = -2; i <= 2; i++) {
      const x = shop.x + i * 32
      glow(c, x, shop.y - 54, 32, 'rgba(74,240,223,' + flicker * 0.28 + ')')
      glow(c, x, shop.y - 26, 26, 'rgba(255,198,95,' + night * 0.34 + ')')
    }
    glow(c, shop.x, shop.y, 53, 'rgba(78,238,224,' + flicker * 0.21 + ')')
  }
  c.restore()
}

export function fluorescent(c, t) {
  // Downlights over the dark aisles. Hum is interrupted by a single failing tube.
  c.fillStyle = '#52efe810'
  c.fillRect(8, 8, 310, 182)
  for (const x of [27, 104, 181, 254, 294]) {
    const light = x === 181 ? ballast(t + 3.8) : 1
    for (const y of [54, 106, 158]) {
      if (x === 27 && y === 158) continue
      glow(c, x, y, 48, 'rgba(112,250,237,' + light * 0.22 + ')')
    }
  }
  for (let x = 48; x <= 275; x += 40) glow(c, x, 27, 33, '#77f7f561')
}
