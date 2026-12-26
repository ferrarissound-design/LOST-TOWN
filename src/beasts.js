// Pixel cels in local coordinates. Index 0 is clear; 1 is the ink contour.
// Each pose is rasterised only once, including the outline and lighting.
const palettes = {
  rex: '342531 623a37 975441 c87c50 e8a96e ffe6ab cbb289 c94034',
  raptor: '25223b 413a50 675567 9d807a d5b294 ffdfaa d4913e e95536',
  compy: '212d30 384b36 647242 9caa53 d2c372 fff3bb e89c41 ed6136',
  trike: '29263f 474260 69607b a27777 c49b77 ffebc2 bdb295 c95846',
  brachio: '183039 304b50 506f6a 839674 b6bc89 f4dc99 c39754 cf6441',
  ptera: '30243c 513147 884357 bb5d51 f09b61 ffe7ac e4ac59 ec5837',
}
const PI = Math.PI,
  round = Math.round
const W = 192,
  H = 136,
  ox = 96,
  oy = 132
const cels = new Map()

function raster(type) {
  const pixels = new Uint8Array(W * H)
  const dot = (i, x, y) => (pixels[(oy + round(y)) * W + ox + round(x)] = i)
  function poly(i, ...v) {
    let top = 0,
      bottom = -H
    for (let j = 1; j < v.length; j += 2) {
      top = Math.min(top, v[j])
      bottom = Math.max(bottom, v[j])
    }
    for (let y = Math.ceil(top); y < bottom; y++) {
      const xs = []
      for (let a = 0, b = v.length - 2; a < v.length; b = a, a += 2) {
        const y1 = v[a + 1],
          y2 = v[b + 1]
        if (y1 > y !== y2 > y) xs.push(round(v[a] + ((v[b] - v[a]) * (y - y1)) / (y2 - y1)))
      }
      xs.sort((a, b) => a - b)
      const row = (y + oy) * W + ox
      for (let j = 0; j < xs.length; j += 2) pixels.fill(i, row + xs[j], row + xs[j + 1])
    }
  }
  function oval(i, x, y, rx, ry) {
    for (let j = -ry; j <= ry; j++) {
      const span = Math.round(rx * Math.sqrt(1 - (j * j) / (ry * ry)))
      const mid = (oy + round(j + y)) * W + ox + round(x)
      pixels.fill(i, mid - span, mid + span + 1)
    }
  }
  function finish() {
    const sheet = document.createElement('canvas')
    const img = new ImageData(W, H)
    let left = W,
      right = 0,
      top = H,
      bottom = 0
    const palette = ('000000 0e1220 ' + palettes[type])
      .split(' ')
      .map((c) => [
        parseInt(c.slice(0, 2), 16),
        parseInt(c.slice(2, 4), 16),
        parseInt(c.slice(4, 6), 16),
        255,
      ])
    pixels.forEach((i, n) => {
      if (!i && !pixels[n - 1] && !pixels[n + 1] && !pixels[n - W] && !pixels[n + W]) return
      img.data.set(palette[i || 1], 4 * n)
      const x = n % W,
        y = Math.floor(n / W)
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    })
    // Trim clear pixels before caching. A compy only needs about 25 x 15 px.
    sheet.width = right - left + 1
    sheet.height = bottom - top + 1
    sheet.getContext('2d').putImageData(img, -left, -top)
    return { sheet, x: left - ox, y: top - oy }
  }
  return { dot, poly, oval, finish }
}

// The toes follow an arc in swing phase and stay grounded in stance phase.
function hind({ poly: p, oval: o }, x, y, foot, up, front, small) {
  const k = x + (small ? 5 : 8) + foot * 0.37,
    mid = y * 0.65
  const heel = x + foot * 0.72 - (small ? 3 : 6)
  const toe = x + foot + (small ? 1 : 3)
  const w = small ? 1 : 2
  const lit = front ? 4 : 2
  p(
    front ? 3 : 2,
    k - 2 * w,
    mid - 1,
    k + 2 * w,
    mid,
    heel + 2 * w,
    -up - 3 * w,
    toe + 2 * w,
    -up - 2 * w,
    toe + 4 * w,
    -up,
    toe - 2 * w,
    -up,
    heel - 2 * w,
    -up - 3 * w,
  )
  p(
    lit,
    x - 3 * w,
    y,
    x + 2 * w,
    y - w,
    k + 2 * w,
    mid - 1,
    k + w,
    mid + 2 * w,
    k - 2 * w,
    mid + w,
    x - 3 * w,
    y + 3 * w,
  )
  o(lit, x, y, 3 * w, 4 * w)
  if (!front) return
  p(5, x - 2 * w, y - 3 * w, x + w, y - 3 * w, k + 2 * w, mid, k, mid - w, x - 2 * w, y)
  p(4, k, mid + 1, heel, -up - 3 * w, k + 2 * w, mid)
  p(5, heel + w, -up - 3 * w, toe + w, -up - 1, toe, -up - 1)
  if (small) p(7, toe + 1, -up - 1, toe + 2, -up - 5, toe + 3, -up - 3)
  else p(8, toe + 4, -up - 2, toe + 8, -up, toe + 3, -up)
}

function rex(r, step, bob, a, rest) {
  const { poly: p, oval: o, dot } = r
  const y = -31 + bob + rest * 10,
    tip = y + 2 + step * 4 + r.ready * 6
  const x = 29 + round(a * 7) - r.ready * 6,
    j = y - 12 + round(a * 17) + rest * 4 - r.ready * 9 + r.sniff * 19
  hind(r, 4, y + 4, -9 * step, Math.max(0, r.lift * 3) + 2, false, false)
  // Counterweight tail, rib cage and nape
  p(
    3,
    -72,
    tip,
    -45,
    y + 1,
    -19,
    y - 7,
    5,
    y - 9,
    24,
    j + 2,
    x + 4,
    j + 10,
    20,
    y + 10,
    12,
    y + 14,
    -7,
    y + 13,
    -34,
    y + 7,
    -60,
    y + 6,
  )
  p(
    4,
    -72,
    tip,
    -46,
    y,
    -16,
    y - 9,
    7,
    y - 10,
    x + 1,
    j - 1,
    x + 2,
    j + 7,
    16,
    y + 8,
    3,
    y + 10,
    -28,
    y + 2,
    -50,
    y + 4,
  )
  p(
    5,
    -67,
    tip,
    -44,
    y - 1,
    -13,
    y - 10,
    5,
    y - 11,
    x + 1,
    j - 2,
    x - 3,
    j + 4,
    0,
    y - 6,
    -26,
    y - 4,
    -43,
    y + 1,
  )
  p(6, -37, y - 2, -12, y - 10, 6, y - 11, -3, y - 9)
  p(8, 1, y + 11, 15, y + 7, x + 1, j + 5, x + 5, j + 11, 20, y + 11, 12, y + 14)
  for (let i = 0; i < 9; i++) {
    const u = -51 + 7 * i,
      h = y - 1 - Math.min(i * 1.6, 9)
    p(3, u, h + 2, u + 5, h, u + 4, h + (i % 2 ? 9 : 6), u + 2, h + 3, u + 1, h + 6)
    dot(6, u + 1, h + 1)
    dot(5, u + 5, h + 7)
  }
  hind(r, -6, y + 3, 9 * step, Math.max(0, -r.lift * 3), true, false)
  p(3, 12, y + 3, 21, y + 8, 26, y + 7, 22, y + 12, 15, y + 10)
  p(5, 13, y + 3, 20, y + 7, 25, y + 7, 20, y + 9)
  // Hinged lower jaw, tongue, ivory teeth; the upper skull lunges out to bite.
  const gap = round(1 + 10 * a + r.ready * 5)
  p(2, x, j + 5, x + 17, j + 6, x + 15, j + 12 + gap, x - 3, j + 9)
  p(9, x + 1, j + 9, x + 12, j + 11 + gap, x + 3, j + 6)
  p(4, x - 3, j + 6, x + 4, j + 10, x + 18, j + 9 + gap, x + 16, j + 14 + gap, x + 7, j + 13 + gap)
  p(8, x + 1, j + 10, x + 16, j + 13 + gap, x + 10, j + 14 + gap)
  for (let u = 3; u <= 17; u += 3) {
    p(7, x + u, j + 5, x + u + 2, j + 5, x + u + 1, j + 10 - (u % 2))
    if (a > 0.4) dot(7, x + u, j + 8 + (gap * u) / 17)
  }
  p(
    4,
    x - 8,
    j,
    x - 2,
    j - 6,
    x + 6,
    j - 5,
    x + 16,
    j - 3,
    x + 20,
    j + 1,
    x + 19,
    j + 7,
    x + 8,
    j + 6,
    x,
    j + 7,
    x - 4,
    j + 11,
  )
  p(5, x - 7, j, x - 1, j - 6, x + 14, j - 4, x + 19, j, x + 5, j - 1, x + 1, j + 3)
  p(6, x - 4, j - 4, x, j - 7, x + 9, j - 5, x + 1, j - 4)
  p(3, x + 7, j + 3, x + 10, j - 1, x + 14, j + 4)
  o(1, x + 2, j, 3, 2)
  o(1, x + 16, j + 1, 1, 1)
  p(5, x - 3, j - 4, x + 6, j - 3, x + 4, j)
  dot(7, x + 2, j)
  dot(9, x + 3, j)
  dot(6, x + 15, j - 2)
  dot(5, x - 3, j + 5)
}

function raptor(r, step, bob, a, rest) {
  const { poly: p, oval: o, dot } = r
  const y = -16 + bob + rest * 6 + r.ready * 4,
    x = 13 + a * 5 + r.ready * 2,
    j = y - 7 + a * 9 + r.ready * 4 + r.sniff * 10
  hind(r, 2, y + 2, -step * 6, Math.max(0, r.lift * 2) + 1, false, true)
  const tip = y - 3 + step * 3 - r.ready * 10
  if (r.ready) p(3, -33, tip, -12, y - 4, -8, y, -17, y - 2, -31, tip + 2)
  p(3, -33, tip, -12, y - 2, 2, y - 4, 9, y - 4, x - 2, j, x + 2, j + 4, 9, y + 6, 2, y + 7, -12, y + 1)
  p(5, -32, tip, -7, y - 4, 2, y - 5, 8, y - 4, x, j - 2, 8, y + 1, 2, y - 2)
  p(9, -33, tip, -20, tip - 2, -23, tip, -19, tip + 2)
  p(6, 4, y + 4, x + 1, j + 3, x + 1, j + 6, 8, y + 7)
  for (let i = -17; i < 8; i += 5) p(2, i, y - 3, i + 2, y - 4, i + 3, y)
  hind(r, -4, y + 1, 6 * step, Math.max(0, -r.lift * 2), true, true)
  p(4, 4, y + 1, 7, y, 11 + a * 3, y + 4, 14 + a * 3, y + 2, 12 + a * 3, y + 7, 9, y + 6, 4, y + 8)
  p(9, 5, y + 1, 10, y + 5, 6, y + 4, 2, y + 6)
  dot(7, 14 + a * 3, y + 3)
  p(3, x - 3, j + 1, x + 8, j + 2 + 4 * a, x + 6, j + 5 + 3 * a, x - 2, j + 4)
  p(8, x, j + 3, x + 7, j + 3 + 4 * a, x + 4, j + 5 + 2 * a)
  p(5, x - 3, j + 3, x - 2, j - 2, x + 3, j - 3, x + 9, j, x + 8, j + 2, x, j + 2)
  p(9, x - 7, j - 4, x + 3, j - 3, x - 3, j, x - 6, j - 1, x - 4, j - 2)
  o(1, x + 1, j, 2, 1)
  dot(7, x + 1, j)
  dot(2, x + 7, j)
}

function compy({ poly: p, dot, ready, sniff }, step, bob, a, rest) {
  const y = -7 + bob + rest * 2 - a * 3 + ready * 2 + sniff * 2
  p(2, 0, y, 4, y + 3, 1 - step * 3, 0, step * -3, 0, 1, y + 3)
  p(4, -15, y - 3 + step * 2, -3, y - 2, 4, y - 1, 6, y - 4, 7, y - 2, 3, y + 3, -3, y + 2)
  p(6, -11, y - 2 + step, -2, y - 3, 4, y - 1, -3, y - 1)
  p(5, -3, y, 0, y, 1, y + 3, -1 + step * 2, -2, -1 + step * 2, 0, -3 + step * 2, 0, -2, y + 4)
  p(9, 3, y - 6, 8, y - 6, 6, y - 3)
  p(5, 4, y - 3, 6, y - 6, 11, y - 4, 10, y - 2, 6, y - 2)
  p(7, 7, y - 2, 11, y - 2 + a * 3, 8, y)
  dot(1, 7, y - 4)
  dot(7, 8, y - 4)
}

function pillar({ poly: p }, x, y, step, lift, front, w) {
  const foot = x + step
  p(
    front ? 3 : 2,
    x - w,
    y,
    x + w,
    y,
    foot + w - 2,
    -lift - 4,
    foot + w + 1,
    -lift,
    foot - w + 1,
    -lift,
    foot - w,
    -lift - 5,
  )
  if (!front) return
  p(4, x - w + 1, y, x + w, y + 1, foot + w - 2, -lift - 4, foot, -lift - 2)
  p(5, x + w - 2, y, x + w + 1, y + 3, foot + w - 2, -lift - 6)
  for (let i = 0; i < 3; i++) p(8, foot + i * 2, -lift - 2, foot + 2 + i * 2, -lift, foot - 1 + i * 2, -lift)
}

function trike(r, step, bob, a, rest) {
  const { poly: p, oval: o, dot } = r
  const y = -20 + bob + rest * 5
  pillar(r, -6, y + 2, 5 * step, 2, false, 4)
  pillar(r, 16, y + 2, -5 * step, 2, false, 4)
  p(3, -40, y - 3 * step, -16, y - 6, -10, y + 2, -26, y + 3)
  o(3, 0, y, 23, 12)
  o(4, -2, y - 3, 20, 10)
  o(5, -4, y - 6, 15, 7)
  p(6, -19, y - 7, -8, y - 14, 6, y - 13, -8, y - 11)
  for (let x = -14; x < 10; x += 5) p(4, x, y - 10, x + 3, y - 10, x + 1, y - 4)
  pillar(r, -13, y, -5 * step, Math.max(0, r.lift * 2), true, 5)
  pillar(r, 10, y - 2, 5 * step, Math.max(0, -r.lift * 2), true, 5)
  const x = 20 + a * 4 - r.watch * 3,
    j = y + 5 - a * 9 - r.watch * 10 + r.ready * 3
  p(2, x - 4, j - 7, x + 8, j - 5, x + 14, j + 6, x + 5, j + 8, x - 4, j + 4)
  // Bone knobs and red warning markings on the frill
  o(3, x - 6, j - 7, 9, 13)
  o(9, x - 6, j - 9, 8, 11)
  o(5, x - 5, j - 8, 6, 8)
  o(3, x - 6, j - 8, 4, 6)
  o(8, x - 6, j - 9, 2, 3)
  for (let i = 0; i < 6; i++) {
    const u = x - 6 + 9 * Math.cos(1.45 + i * 0.63),
      v = j - 8 - 12 * Math.sin(1.45 + i * 0.63)
    p(7, u - 3, v - 4, u + 2, v + 1, u, v + 2)
  }
  p(8, x + 3, j - 6, x + 16, j - 17, x + 7, j - 4)
  p(5, x - 3, j - 9, x + 6, j - 7, x + 14, j + 4, x + 10, j + 7, x + 3, j + 5, x - 4, j)
  p(7, x + 9, j, x + 14, j - 7, x + 12, j + 3)
  p(8, x - 2, j - 5, x + 16, j - 14, x + 2, j - 3)
  p(7, x - 2, j - 6, x + 16, j - 14, x, j - 4)
  o(1, x + 3, j - 1, 2, 1)
  dot(7, x + 3, j - 1)
  dot(2, x + 10, j + 2)
  p(2, x + 11, j + 4, x + 14, j + 3, x + 13, j + 8, x + 9, j + 6)
}

function brachio(r, step, bob, a, rest) {
  const { poly: p, oval: o, dot } = r
  const y = -43 + bob + rest * 6
  pillar(r, -14, y, 7 * step, 3, false, 6)
  pillar(r, 27, y, -7 * step, 3, false, 6)
  p(3, -84, y + 15, -55, y + 9, -28, y - 6, -10, y + 13, -40, y + 10, -60, y + 16)
  p(5, -84, y + 15, -55, y + 8, -26, y - 8, -29, y - 2, -51, y + 10)
  o(3, 0, y, 33, 18)
  o(4, -1, y - 3, 32, 17)
  p(6, -79, y + 14, -57, y + 8, -28, y - 7, -32, y - 3, -57, y + 10)
  for (let i = -55; i < -27; i += 4) dot(4, i, round(y + 9 - (i + 55) * 0.17))
  for (let i = -15; i < 17; i += 3) {
    const v = y + 14 - round((i * i) / 80)
    dot(3, i, v)
    dot(3, i + 1, v - 1)
    dot(4, i + 1, v + 1)
  }
  o(5, 5, y - 10, 25, 12)
  pillar(r, -24, y, -7 * step, Math.max(0, 3 * r.lift), true, 7)
  pillar(r, 18, y - 8, 7 * step, Math.max(0, -3 * r.lift), true, 7)
  const x = 40 + step * 2 + rest * 14 - r.watch * 13,
    j = y - 60 + rest * 29 + bob - r.watch * 11
  p(4, 8, y - 18, 24, y - 26, x - 6, j + 3, x + 6, j + 1, 33, y - 10, 28, y + 3, 13, y + 1)
  p(6, 25, y + 2, 32, y - 26, x + 2, j + 4, x + 6, j + 3, 34, y - 10, 29, y + 3)
  p(5, 0, y - 21, 19, y - 24, x - 6, j + 1, x, j + 5, 29, y - 21, 21, y - 11)
  p(6, -18, y - 14, 0, y - 23, 20, y - 25, x - 6, j + 1, 22, y - 23, 0, y - 20)
  for (let i = -27; i <= 24; i += 6) {
    const v = y - 11 - i * 0.22
    o(3, i, v, 2, 3)
    o(5, i + 3, v + 7, 2, 1)
    dot(6, i - 1, v + 4)
  }
  for (let i = 0; i < 5; i++) o(4, x - 5 - ((x - 26) * i) / 6, j + 7 + (i * (y - j - 22)) / 5, 2, 3)
  o(4, x, j, 8, 6)
  o(5, x - 1, j - 3, 6, 5)
  p(5, x - 2, j - 5, x + 13, j - 3, x + 14, j + 3, x + 5, j + 5)
  p(6, x + 3, j + 3, x + 14, j + 2, x + 12, j + 5, x + 4, j + 6)
  p(6, x - 7, j - 4, x - 4, j - 8, x + 2, j - 8, x, j - 6)
  p(3, x + 1, j + 3, x + 13, j + 2, x + 10, j + 4)
  o(1, x + 2, j - 2, 2, 2)
  dot(7, x + 2, j - 3)
  dot(8, x + 3, j - 2)
  dot(1, x + 11, j - 2)
}

function ptera({ poly: p, oval: o, dot, ready, sniff }, step, bob, a) {
  const y = -31 + bob * 2 + a * 18 - ready * 9 + sniff * 14
  for (const side of [-1, 1]) {
    const h = y + side * 9 + step * 13
    const tip = h + step * 14
    p(side === 1 ? 4 : 2, 1, y - 2, -2, h, -28, tip, -17, h + 4, -11, h + 2, -8, y + 2)
    p(side === 1 ? 5 : 3, 1, y, -2, h, -28, tip, -8, h + 2)
    p(2, -4, h, -17, tip, -6, h + 2)
    p(6, 2, y, -1, h - 2, -28, tip, -3, h)
    if (side === -1) {
      p(3, -15, y + 4, -5, y - 3, 7, y - 4, 13, y - 10, 13, y - 6, 4, y + 3)
      p(8, 10, y - 8, 17, y - 9, 27, y - 4, 13, y - 5)
      p(9, 5, y - 15, 15, y - 10, 11, y - 7)
      o(1, 13, y - 9, 2, 1)
      dot(7, 14, y - 9)
    }
  }
}

const paint = { rex, raptor, compy, brachio, ptera, trike }
const shadow = { rex: 34, raptor: 16, compy: 8, brachio: 41, ptera: 14, trike: 26 }

export function drawDino(ctx, d, t) {
  if (d.gone > 0) return
  const air = d.type === 'ptera'
  const rest = d.state === 'rest' ? 1 : 0
  const stride = air ? 1 : !d.moving ? 0 : d.state === 'wander' ? 0.77 : 1.18
  const frame = stride
    ? Math.floor(((d.anim || 0) * 6) / PI) % 12
    : (Math.floor(t * 1.1 + (d.id || 0)) % 4) * 3
  const a = round((d.strike || 0) * 4) / 4
  // Telegraph intent through posture even in silence. These are discrete
  // poses so movement and countdown timers never grow the cel cache.
  const watch = Number(d.state === 'watch')
  const ready = Number(d.brace > 0)
  const sniff = Number(d.target === 'lure' && !d.moving)
  const key = [d.type, frame, stride, rest, a, watch, ready, sniff].join('/')
  if (!cels.has(key)) {
    const r = raster(d.type)
    Object.assign(r, { watch, ready, sniff })
    const phase = (frame * PI) / 6
    // Lift the foot swinging forward, leaving its counterpart grounded
    // while the animal moves over that leg.
    r.lift = round(-Math.cos(phase) * stride)
    paint[d.type](r, stride * Math.sin(phase), round(Math.cos(phase)), a, rest)
    cels.set(key, r.finish())
  }
  ctx.save()
  ctx.translate(round(d.x), round(d.y))
  ctx.scale(d.face || 1, 1)
  ctx.fillStyle = 'rgba(5,8,21,.54)'
  ctx.beginPath()
  ctx.ellipse(0, 0, shadow[d.type], shadow[d.type] * 0.24, 0, 0, PI * 2)
  ctx.fill()
  const cel = cels.get(key)
  ctx.drawImage(cel.sheet, cel.x, cel.y)
  ctx.restore()
}
