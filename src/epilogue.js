import { human } from './actors.js'
import { drawDino } from './beasts.js'

// Paint the distant hills once. Only the actors, rain and bus move.
const skies = {
  true: ['#327dad', '#ffcf96', '#fff3cd', '#879bae', '#536589'],
  solo: ['#233358', '#686385', '#e1968e', '#434266', '#272e50'],
  rescue: ['#834761', '#f6ad74', '#ffe895', '#944455', '#603952'],
  stay: ['#257f9b', '#9dd5aa', '#fffeb7', '#48858a', '#2c5567'],
  failure: ['#110c23', '#af443d', '#ffad64', '#542336', '#280f2b'],
}
const ink = '#10152a'
function brush(c) {
  return (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
}
function paint(id) {
  const canvas = document.createElement('canvas')
  canvas.width = 480
  canvas.height = 270
  const c = canvas.getContext('2d'),
    r = brush(c)
  const [top, bottom, sun, far, near] = skies[id]
  const sky = c.createLinearGradient(0, 0, 0, 180)
  sky.addColorStop(0, top)
  sky.addColorStop(1, bottom)
  r(0, 0, 480, 270, sky)
  for (let y = -32; y <= 32; y++) {
    const w = Math.round(Math.sqrt(32 * 32 - y * y))
    r(358 - w, 114 + y, w * 2, 1, sun)
  }
  let seed = 103
  const rand = (n) => Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n)
  for (let i = 0; i < 70; i++) r(rand(480), 80 + rand(80), 12 + rand(90), 1 + rand(3), '#fff1d247')
  for (const layer of [0, 1]) {
    for (let x = 0; x < 480; x++) {
      const y = 143 + layer * 22 + 13 * Math.sin(x * 0.05 + layer) + 10 * Math.cos(x * 0.024) + rand(6)
      r(x, y, 1, 90, layer ? near : far)
      if (id === 'stay' && rand(9) === 0) {
        for (let k = 0; k <= 7; k++) r(x - k, y - 23 + k * 3, 2 * k + 1, 5, near)
      }
    }
  }
  if (id === 'true' || id === 'failure') {
    for (let x = 0; x < 480;) {
      const w = rand(28) + 12,
        y = 180 - rand(32)
      r(x, y, w, 62, near)
      r(x - 1, y - 2, w + 2, 2, ink)
      for (let j = y + 5; j < 188; j += 8)
        for (let i = x + 2; i < x + w - 3; i += 6) r(i, j, 4, 4, rand(4) ? ink : sun)
      x += w + rand(4)
    }
  }
  r(0, 188, 480, 90, ink)
  r(0, 190, 480, 8, near)
  for (let i = 0; i < 480; i++) {
    r(rand(480), 190 + rand(77), rand(15), 1, rand(2) ? '#050b1c' : '#ffffff0f')
  }
  if (id !== 'stay') {
    for (const x of [217, 444]) {
      r(x, 52, 5, 152, ink)
      r(x - 9, 61, 24, 3, ink)
      r(x - 7, 73, 19, 2, ink)
      r(x + 5, 78, 7, 16, ink)
    }
    for (let x = 0; x < 480; x++) {
      for (const y of [61, 72, 76]) r(x, y + Math.abs(Math.sin(((x - 217) * Math.PI) / 227)) * 19, 1, 1, ink)
    }
    if (id === 'rescue' || id === 'solo') {
      r(407, 142, 3, 63, ink)
      r(386, 137, 45, 19, ink)
      c.font = 'bold 11px sans-serif'
      c.fillStyle = '#e3e7cb'
      c.fillText('三枝市', 391, 150)
    }
  }
  return canvas
}

function bus(c, t) {
  const r = brush(c)
  const x = Math.round(505 - ((t * 40) % 640))
  r(x, 152, 96, 39, ink)
  r(x + 1, 153, 94, 33, '#eddbb6')
  r(x + 1, 175, 94, 6, '#ab4431')
  for (let i = 0; i < 7; i++) {
    r(x + 2 + i * 13, 157, 12, 15, '#222d45')
    r(x + 2 + i * 13, 157, 12, 5, '#56647b')
  }
  for (const i of [11, 74]) {
    r(x + i, 184, 10, 10, ink)
    r(x + i + 3, 187, 4, 4, '#886d6b')
  }
  r(x, 178, 5, 3, '#ffdb79')
}
export function epilogue(s) {
  const id = s.ending.id,
    backdrop = paint(id)
  const scene = document.createElement('canvas')
  scene.width = 480
  scene.height = 270
  const c = scene.getContext('2d')
  document.getElementById('story').prepend(scene)
  return (t) => {
    c.drawImage(backdrop, 0, 0)
    if (id === 'true') bus(c, t)
    if (id === 'stay') {
      for (let i = 0; i < 2; i++) {
        drawDino(
          c,
          {
            x: 570 - ((t * 9 + 138 + i * 90) % 640),
            y: 187,
            type: 'brachio',
            face: -1,
            moving: true,
            anim: t * 1.5 + i,
          },
          t,
        )
      }
    }
    if (id === 'failure' || id === 'solo') {
      for (let i = 0; i < 150; i++)
        brush(c)((i * 73 + 480 - ((t * 18) % 480)) % 480, (i * 91 + t * 137) % 270, 1, 4, '#bfe7ff50')
    }
    if (id === 'failure') return
    c.save()
    c.translate(355, 224)
    c.scale(2, 2)
    const pose = { x: 0, y: 0, facing: { x: 0, y: -1 } }
    human(c, pose, t)
    if (id === 'rescue' || id === 'stay') {
      let j = 0
      s.npcs.forEach((n, i) => {
        if (n.rescued) human(c, { ...pose, x: [-14, 14, -29, 30][j++], y: (i % 3) - 2 }, t, i + 1)
      })
    }
    c.restore()
  }
}
