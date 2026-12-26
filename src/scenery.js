import {
  W,
  H,
  buildings,
  streets,
  avenues,
  trees,
  lamps,
  forest,
  park,
  ruins,
  fixtures,
  bushes,
  rooms,
} from './world.js'

// Pixel art in world pixels. Rasterize still details once, then blit only the visible area.
function surface(w, h) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')
}

function pen(c) {
  let paint
  function box(x, y, w, h, color) {
    if (paint !== color) c.fillStyle = paint = color
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  function line(x, y, endX, endY, color) {
    const n = Math.max(Math.abs(endX - x), Math.abs(endY - y), 1)
    for (let i = 0; i <= n; i++) box(x + ((endX - x) * i) / n, y + ((endY - y) * i) / n, 1, 1, color)
  }
  function oval(x, y, w, h, color) {
    for (let i = -h; i <= h; i++) {
      const r = Math.round(Math.sqrt(1 - (i * i) / (h * h)) * w)
      box(x - r, y + i, 2 * r + 1, 1, color)
    }
  }
  function label(x, y, str, size, color, maxWidth) {
    c.font = 'bold ' + size + 'px sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = paint = color
    c.fillText(str, Math.round(x), Math.round(y), maxWidth)
  }
  return { box, line, oval, label }
}

function rng(seed) {
  let n = seed | 0
  return (cap) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return Math.floor((n * cap) / 4294967296)
  }
}
const black = '#101523',
  shadow = '#080f1d83',
  ink = '#192438',
  dark = '#26354b',
  steel = '#566980',
  silver = '#8ca1a8'
const chalk = '#cccdc1',
  gold = '#ffcd79',
  cream = '#fff8c5',
  red = '#c9423d'
// An irregular repeating tile keeps first-frame construction inexpensive.
function forestFloor(c) {
  const tile = surface(256, 256),
    R = rng(347)
  const { box, line, oval } = pen(tile)
  box(0, 0, 256, 256, '#193537')
  for (let i = 0; i < 350; i++) {
    const x = R(256),
      y = R(256),
      w = 4 + R(30),
      h = 2 + R(13)
    const tint = ['#284639', '#213e38', '#2b4940', '#1e3c3e', '#153139'][R(5)]
    for (const X of [x, x > 128 ? x - 256 : x + 256])
      for (const Y of [y, y > 128 ? y - 256 : y + 256]) {
        if (X + w >= 0 && X - w < 256 && Y + h >= 0 && Y - h < 256) oval(X, Y, w, h, tint)
      }
  }
  for (let i = 0; i < 620; i++) {
    const x = R(256),
      y = R(256),
      col = R(2) ? '#426048' : '#102c31'
    line(x, y, x - 2, y - 2, col)
    line(x, y, x + 1, y - 3, col)
  }
  for (let i = 0; i < 27; i++) {
    const x = 12 + R(232),
      y = 8 + R(240)
    oval(x, y, 7, 2, '#0f292d')
    for (let j = -2; j <= 2; j++) {
      const h = 4 + R(5)
      line(x, y, x + j * 3, y - h, '#607d54')
      line(x + 1, y, x + j * 3 + 1, y - h + 1, '#345541')
    }
  }
  c.fillStyle = c.createPattern(tile.canvas, 'repeat')
  c.fillRect(0, 0, W, H)
}

// Record centres while painting the road so tremors always disturb real water.
export const puddles = []
function outdoors() {
  const c = surface(W, H)
  const { box, line, oval, label } = pen(c),
    random = rng(347)
  forestFloor(c)
  // Raised pavements, slabs, kerbs and drainage channels
  box(247, 105, 1426, 1097, '#3f505b')
  for (let x = 247; x < 1666; x += 16) box(x, 105, 1, 1097, '#374753')
  for (let y = 105; y < 1201; y += 12) box(247, y, 1426, 1, '#374753')
  for (let dx of avenues.slice(0, 4))
    for (let dy of streets) {
      let x = dx + 45,
        y = dy - 175
      const playground = dx === 625 && dy === 939
      box(x, y, 245, 129, playground ? '#89775c' : '#333f4b')
      for (let i = 0; i < 40; i++) {
        const X = x + random(240),
          Y = y + random(124)
        box(X, Y, 5, 2, playground ? '#706754' : '#3e4a53')
      }
      if (playground) {
        oval(park.x, park.y - 9, 26, 14, '#a08d66')
        oval(park.x, park.y - 9, 23, 12, '#86795d')
        continue
      }
      if (random(2)) {
        for (let k = 0; k < 4; k++) {
          box(x + 2, y + 12 + k * 28, 45, 1, '#a3a797')
          box(x + 242, y + k * 28, 1, 16, steel)
        }
      }
      const isGarden = (dx === 290 && dy >= 719) || (dy === 719 && dx === 960)
      if (isGarden) {
        box(x, y, 245, 122, '#345546')
        for (let i = 0; i < 400; i++)
          box(x + random(240), y + random(120), 2, 1, random(2) ? '#4b684b' : '#2a4540')
        for (const k of [0, 121, 244]) {
          box(x + k - 2, y, 4, 113, ink)
          box(x + k - 1, y, 2, 111, '#899193')
          for (let i = 0; i < 11; i++) box(x + k - 1, y + i * 10, 2, 1, dark)
        }
      }
    }
  for (const { x, y, w } of buildings) {
    box(x - 18, y - 13, 36, 24, '#626a6c')
    for (let i = 0; i < 5; i++) box(x - 18, y - 12 + i * 5, 36, 1, '#485356')
    box(x - w / 2 - 17, y - 66, w, 57, shadow)
    box(x - w / 2 - 8, y - 35, w + 15, 30, shadow)
  }
  const asphalt = '#263343',
    marking = '#9aa9a8'
  function road(x, y, w, h, horizontal) {
    box(x - 4, y - 4, w + 8, h + 8, '#77868c')
    box(x - 2, y - 2, w + 4, h + 4, ink)
    box(x, y, w, h, asphalt)
    if (horizontal) {
      for (let offset of [4, h - 5]) box(x, y + offset, w, 1, marking)
      for (let k = 0; k < w - 12; k += 32) box(x + k, y + 29, 15, 2, marking)
    } else {
      for (let offset of [4, w - 5]) box(x + offset, y, 1, h, marking)
      for (let k = 0; k < h - 12; k += 32) box(x + 29, y + k, 2, 15, marking)
    }
  }
  for (const x of avenues) road(x - 30, 110, 60, 1080, false)
  for (const y of streets) road(260, y - 30, 1400, 60, true)
  for (const x of avenues)
    for (const y of streets) {
      box(x - 30, y - 30, 60, 60, asphalt)
      box(x - 24, y - 34, 48, 68, asphalt)
      box(x - 34, y - 24, 68, 48, asphalt)
      for (let sign of [-1, 1]) {
        if (sign === -1 ? x > 290 : x < 1630) {
          for (let i = -22; i <= 21; i += 6) box(x + sign * 36 - 5, y + i, 11, 3, marking)
          box(x + sign * 46, y + (sign > 0 ? 1 : -24), 2, 23, marking)
        }
        if (sign === -1 || y < 1159) {
          for (let i = -22; i <= 21; i += 6) box(x + i, y + sign * 36 - 5, 3, 11, marking)
          box(x + (sign > 0 ? -24 : 1), y + sign * 46, 23, 2, marking)
        }
      }
      if (x < 1630) {
        oval(x + 121, y + 9, 8, 6, ink)
        oval(x + 121, y + 8, 7, 5, steel)
        oval(x + 121, y + 8, 6, 4, dark)
        for (let k = 0; k < 4; k++) box(x + 117, y + 5 + k * 2, 9, 1, ink)
        // Rough, reflective rain puddles and cracked asphalt
        for (let i = 0; i < 5; i++) {
          let X = x + 61 + random(211),
            Y = y - 19 + random(38)
          const radius = 8 + random(11)
          puddles.push({ x: X, y: Y, radius })
          oval(X, Y, radius, 3 + random(2), '#36485b')
          box(X - 9, Y - 1, 11, 1, '#546379')
          box(X + 3, Y + 1, 5, 1, '#6a7f89')
          for (let j = 0; j < 5; j++) {
            const nx = X - 7 + random(17)
            line(X, Y, nx, Y - 4, ink)
            X = nx
            Y -= 4
          }
        }
      }
    }
  for (const x of avenues)
    for (const y of streets.slice(0, -1)) {
      const X = x + 12,
        Y = y + 115
      oval(X, Y, 10, 5, '#36485b')
      oval(X - 2, Y + 4, 6, 4, '#36485b')
      box(X - 6, Y - 2, 9, 1, '#546379')
      puddles.push({ x: X, y: Y, radius: 10 })
    }
  for (let i = 0; i < 25500; i++) {
    const x = 250 + random(1420),
      y = 110 + random(1080)
    box(x, y, 1 + random(3), 1, random(2) ? '#f8ffda14' : '#01081936')
  }
  for (const [x, y] of trees) oval(x - 7, y - 2, 19, 7, shadow)
  for (const { x, y } of bushes) oval(x, y - 1, 15, 6, shadow)
  for (const { x, y } of lamps) {
    line(x, y, x - 16, y - 14, shadow)
  }
  // Lane markings on the northbound approach to each junction.
  for (const x of avenues)
    for (const y of streets.slice(0, -1)) {
      label(x - 13, y + 60, '止', 11, marking, 11)
      label(x - 13, y + 72, 'ま', 11, marking, 11)
      label(x - 13, y + 84, 'れ', 11, marking, 11)
    }
  // The wire running into the ancient strata is an investigation clue.
  const { x: fx, y: fy } = forest
  for (let i = 0; i < 34; i++) {
    const x = fx - 41 + random(81),
      y = fy - 21 + random(41)
    oval(x, y, 6, 4, '#21322c')
    oval(x, y - 1, 6, 3, '#51453a')
  }
  for (let j = 0; j < 3; j++) {
    let px = fx - 52,
      py = fy - 5
    for (let i = 1; i < 12; i++) {
      const x = fx - 52 + i * 10,
        y = fy + Math.round(Math.cos(i * 0.9 + j) * 9)
      line(px, py, x, y, black)
      line(px, py - 1, x, y - 1, j === 2 ? '#597984' : ink)
      px = x
      py = y
    }
  }
  // Rusted scrape marks, shed leaves, heavy three-toed tracks
  for (const [X, Y, n] of [
    [474, 780, 7],
    [1090, 699, 8],
    [1314, 429, 5],
    [784, 1210, 9],
    [998, 354, 6],
  ]) {
    for (let i = 0; i < n; i++) {
      const x = X + i * 17,
        y = Y - i * 9 + (i % 2) * 12
      oval(x, y, 4, 3, '#0b142684')
      for (let d = -1; d <= 1; d++) {
        line(x, y - 1, x + 4 + 3 * d, y - 5 + 2 * d, '#101a2a')
        line(x + 1, y - 1, x + 5 + 3 * d, y - 5 + 2 * d, '#101a2a')
      }
    }
  }
  for (const [x, y] of trees.slice(0, 20)) {
    for (let i = 0; i < 30; i++) {
      const X = x - 29 + random(60),
        Y = y - 7 + random(25)
      box(X, Y, 2, 1, random(3) ? '#666442' : '#998353')
    }
  }
  // Scatter debris and outline damaged lots
  for (const [x, y, w] of ruins) {
    oval(x, y - 34, w / 2 + 13, 38, ink)
    for (let i = 0; i < 110; i++) {
      const X = x - w / 2 + random(w + 14) - 7,
        Y = y - 63 + random(65)
      box(X, Y, 5, 3, black)
      box(X, Y, 4, 1, steel)
    }
  }
  return c.canvas
}

function facade(c, id, w, seed) {
  const { box, line, oval, label } = pen(c),
    R = rng(seed)
  const home = id === 'home' || id.startsWith('house')
  const shop = id === 'store' || id === 'gas',
    damaged = id === 'ruin'
  const n = home ? 2 : shop || damaged ? 1 : id === 'hospital' || id === 'school' ? 3 : 2
  const floor = home ? 27 : shop ? 43 : 31
  const wall = -n * floor - 2
  const L = -w / 2,
    Q = w / 2,
    body = damaged ? '#545257' : home ? ['#8f8479', '#90989b', '#949284', '#70828d'][R(4)] : '#87989e'
  const trim =
    {
      school: '#6b483d',
      police: '#294377',
      lab: '#27656b',
      hospital: '#35726b',
      gas: '#c43d30',
      store: '#007a67',
    }[id] || '#485265'
  function window(x, y, width, height, lit) {
    box(x - 1, y - 1, width + 2, height + 3, ink)
    box(x, y, width, height, lit ? '#926543' : '#18273e')
    box(x + 1, y + 1, width - 2, height - 3, lit ? gold : '#305066')
    box(x + 2, y + 1, 2, height - 5, lit ? cream : '#547588')
    box(x + width - 5, y + 2, 3, height - 5, lit ? '#e8a559' : '#203851')
    box(x, y + height - 1, width, 1, silver)
    box(x + width / 2 - 1, y, 1, height - 1, dark)
    box(x, y + height * 0.33, width, 1, dark)
  }
  box(L - 2, wall - 2, w + 4, 4 - wall, black)
  box(L, wall, w, -wall, body)
  box(L, -6, w, 5, dark)
  box(L + 1, -5, w - 2, 1, steel)
  for (let y = wall; y < -6; y += 4) box(L, y, w, 1, '#29314122')
  for (let i = 0; i < n; i++) {
    const y = -floor * (i + 1)
    box(L, y, w, 5, '#15213463')
    box(L, y, w, 2, trim)
    const span = shop ? 28 : home ? 32 : 24
    for (const side of [-1, 1]) {
      for (let k = 0; k < Math.floor((Q - 14) / span); k++) {
        const cx = side * (17 + span * k + span / 2)
        window(cx - span / 2 + 2, y + 6, span - 5, floor - 14, !damaged && (shop || R(5) === 0))
        if (damaged || R(12) === 0) {
          line(cx - 7, y + 5, cx + 4, y + 12, black)
          line(cx + 4, y + 12, cx + 1, y + 21, ink)
        }
      }
    }
    box(L + 2, y, 3, floor, '#333d5755')
    box(Q - 6, y, 4, floor, '#d4d4c644')
    if (i > 0 && home) {
      window(-10, y + 6, 20, 14, false)
      box(L + 11, y + 15, w - 22, 2, dark)
      for (let x = L + 12; x < Q - 10; x += 4) box(x, y + 16, 1, 10, dark)
      box(L + 9, y + 24, w - 18, 4, black)
    }
  }
  // Recess, lintel, sliding door tracks
  box(-16, -30, 32, 30, black)
  box(-13, -27, 26, 27, home ? '#473337' : '#4c6a7a')
  for (const s of [-1, 1]) {
    const l = s < 0 ? -12 : 1
    box(l, -26, 11, 20, home ? '#875d3d' : '#6a9cb1')
    box(l + 1, -25, 9, 18, home ? '#483030' : '#2a435b')
    box(l + 2, -24, 2, 17, home ? '#6a4330' : '#447486')
    box(s * 3, -14, 1, 6, cream)
  }
  box(-18, -2, 36, 5, ink)
  box(-17, -2, 34, 2, silver)
  box(-15, 1, 30, 1, steel)
  box(-20, -31, 40, 4, black)
  box(-20, -31, 40, 2, steel)
  box(-5, -29, 10, 2, gold)
  box(-4, -29, 8, 1, cream)
  if (home) {
    // Sloped tiled roofs, ridge caps, pipes, terrestrial TV aerial
    const tint = ['#474967', '#384e62', '#61454c', '#335465'][R(4)]
    function tileRoof(x, y, width, height) {
      box(x - 2, y - 2, width + 4, height + 4, black)
      box(x, y, width, height, tint)
      for (let i = 0; i < width; i += 5) {
        box(x + i, y, 1, height, '#090f255e')
        box(x + i + 1, y, 1, height, '#abbbc239')
      }
      for (let i = 0; i < height; i += 5) {
        box(x, y + i, width, 1, '#0d112648')
        box(x, y + i + 1, width, 1, '#c6c6c713')
      }
      box(x - 1, y - 3, width + 2, 2, steel)
      box(x - 2, y + height - 1, width + 4, 1, ink)
    }
    tileRoof(L - 4, wall - 29, w + 8, 34)
    tileRoof(L - 3, -34, w + 6, 7)
    tileRoof(-21, -34, 42, 5)
    for (let i = 0; i < 21; i++) {
      box(-21 + i, wall + 2 - i, 2, 1, steel)
      box(20 - i, wall + 2 - i, 2, 1, steel)
      box(-21 + i, wall + 4 - i, 42 - i * 2, 1, i % 3 ? dark : black)
    }
    box(-4, wall - 8, 8, 4, ink)
    box(Q - 5, wall - 4, 2, 2 - wall, steel)
    box(Q - 4, wall - 4, 1, 2 - wall, ink)
    const x = L + 12
    box(x, wall - 50, 1, 33, ink)
    box(x + 1, wall - 50, 1, 32, silver)
    line(x - 14, wall - 46, x + 11, wall - 54, silver)
    for (let i = 0; i < 4; i++)
      line(x - 16 + i * 6, wall - 50 - i * 2, x - 10 + i * 6, wall - 42 - i * 2, ink)
    box(18, -18, 5, 9, ink)
    box(19, -17, 3, 7, chalk)
    if (id !== 'home' && R(3) === 0) {
      // Laundry still hangs in the rain
      box(-30, -46, 60, 1, silver)
      for (let x of [-25, -12, 3, 18]) {
        line(x, -46, x + 3, -43, ink)
        line(x + 3, -43, x + 6, -46, ink)
        const laundry = R(2) ? '#84504c' : '#bdb49c'
        box(x, -44, 7, 11, laundry)
        box(x - 2, -44, 11, 4, laundry)
        box(x + 1, -42, 1, 9, '#36344b3d')
      }
    }
    if (id === 'home') {
      box(-36, -19, 12, 10, red)
      box(-35, -17, 10, 2, black)
      box(-31, -9, 2, 11, ink)
    }
    return
  }
  const roof = wall - 35
  box(L - 2, roof - 2, w + 4, 40, black)
  box(L, roof, w, 36, steel)
  box(L + 2, roof + 2, w - 4, 30, dark)
  box(L + 4, roof + 5, w - 8, 26, '#45596a')
  for (let i = 0; i < 4; i++) box(L + 5, roof + 6 + i * 7, w - 10, 1, '#4d6578')
  box(L, roof, w, 1, silver)
  // Air conditioners and extractor fans
  for (const x of [L + 13, L + 37, Q - 31]) {
    box(x - 5, roof + 13, 21, 11, ink)
    box(x, roof + 6, 18, 15, dark)
    box(x, roof + 6, 18, 10, silver)
    for (let k = 0; k < 3; k++) box(x + 3, roof + 8 + k * 2, 12, 1, dark)
    box(x + 1, roof + 16, 16, 1, steel)
  }
  if (damaged) {
    for (let i = 0; i < 80; i++) {
      let x = L + R(w - 6),
        y = roof - 2 + R(58)
      box(x, y, 4 + R(8), 10 + R(8), R(3) ? ink : black)
      box(x, y, 6, 2, steel)
      line(x, y, x - 3, y - 18, black)
    }
    return
  }
  if (shop) {
    box(L - 3, wall - 8, w + 6, 19, black)
    box(L - 2, wall - 7, w + 4, 16, cream)
    box(L - 2, wall - 6, w + 4, 4, trim)
    box(L - 2, wall + 4, w + 4, 4, id === 'gas' ? red : '#f19334')
    box(-38, wall - 7, 76, 16, cream)
    label(0, wall + 1, id === 'gas' ? '旭 石 油' : 'ミニマート', 12, trim, 72)
    for (let i = 0; i < 2; i++) box(L + 6, wall + 15 + i * 7, w - 12, 1, '#f4efb0a0')
    return
  }
  const sign = { lab: '時空研究所', school: '市立小学校', hospital: '市民病院', police: '警 察 署' }[id]
  if (id === 'school') {
    oval(0, wall - 11, 14, 14, black)
    oval(0, wall - 11, 12, 12, chalk)
    box(0, wall - 20, 1, 10, black)
    line(0, wall - 11, 7, wall - 7, black)
  }
  if (id === 'hospital') {
    box(-15, wall - 27, 30, 27, chalk)
    box(-4, wall - 25, 8, 23, red)
    box(-12, wall - 17, 24, 7, red)
  }
  if (id === 'lab') {
    box(-1, wall - 56, 3, 41, ink)
    for (let i = 0; i < 4; i++) {
      line(-5, wall - 51 + i * 9, 6, wall - 42 + i * 9, silver)
      line(5, wall - 51 + i * 9, -6, wall - 42 + i * 9, silver)
    }
    box(-2, wall - 57, 5, 4, red)
  }
  if (id === 'police') {
    box(L + 6, -27, 9, 13, black)
    oval(L + 10, -22, 4, 5, red)
    oval(L + 9, -23, 2, 2, '#ffb1ab')
  }
  box(L, -35, w, 4, trim)
  box(-42, -47, 84, 17, black)
  box(-41, -46, 82, 14, trim)
  label(0, -39, sign, 11, cream, 75)
  for (const x of [L + 4, Q - 8]) {
    box(x, wall, 4, -wall, steel)
    box(x, wall, 1, -wall, silver)
  }
}

// Irregular leaf clusters. The upper and left edges catch cool sky light.
function foliage(c, seed, shrub = false) {
  const { box, line, oval } = pen(c),
    R = rng(seed)
  const palette = shrub
    ? ['#132e29', '#255442', '#407056', '#72954f', '#a0b879']
    : [
        ['#102529', '#17383a', '#1d4841', '#2e5e51', '#5a8365'],
        ['#142932', '#183a43', '#255357', '#3b6a5e', '#669874'],
        ['#122329', '#163433', '#24483b', '#385a42', '#53785e'],
      ][R(3)]
  function mass(x, y, w, h, col) {
    oval(x, y, w, h, palette[col])
    for (let i = 0; i < 14; i++) {
      const dx = R(w * 2) - w,
        dy = R(h * 2) - h
      box(x + dx, y + dy, 2 + R(3), 1 + R(3), palette[dy < 0 ? col + 1 : col])
    }
  }
  if (shrub) {
    oval(0, -6, 16, 7, palette[0])
    for (let x of [-8, 7, 0]) {
      mass(x, -9, 7, 5, 1)
      mass(x, -12 - R(3), 5, 3, 2)
    }
    for (let i = 0; i < 22; i++) box(R(24) - 12, -R(9) - 10, 2, 1, palette[3 + R(2)])
    return
  }
  let h = 32 + R(18)
  for (let s of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      line(0, -17, s * (9 + k), 1, black)
      line(s * 2, -15, s * (10 + k), 0, '#463638')
      line(0, -15, s * (14 + k), -39, black)
    }
  }
  box(-5, -h, 10, h, black)
  box(-4, -h, 6, h, '#473839')
  box(-3, -h, 2, h - 2, '#634b43')
  for (let i = 0; i < 6; i++) box(R(8) - 4, -R(25) - 8, 1, 5, '#342a2f')
  oval(0, -h, 23, 16, palette[0])
  for (let k = 0; k < 16; k++) mass(R(39) - 19, -h + R(23) - 9, 9, 6, 0)
  for (let k = 0; k < 14; k++) mass(R(38) - 20, -h + R(21) - 16, 8, 6, 1)
  for (let k = 0; k < 12; k++) mass(R(32) - 17, -h + R(17) - 20, 6, 4, 2)
  for (let k = 0; k < 7; k++) mass(R(23) - 14, -h + R(14) - 25, 4, 3, 3)
}

function pole(c, dir, sign) {
  const { box, line, oval, label } = pen(c)
  box(-3, -58, 6, 59, black)
  box(-2, -58, 4, 57, steel)
  box(-2, -57, 1, 50, silver)
  for (let k = 0; k < 3; k++) {
    box(-3, -7 - k * 4, 6, 2, '#c29443')
    box(-9 + k * 2, -55 + k * 5, 19 - k * 3, 2, dark)
    box(-7 + k * 2, -57 + k * 5, 2, 2, silver)
    box(7 - k, -57 + k * 5, 2, 2, silver)
  }
  box(-5, -40, 9, 11, ink)
  box(-5, -39, 7, 8, '#475769')
  box(-4, -38, 2, 6, steel)
  line(0, -41, dir * 11, -47, silver)
  line(0, -40, dir * 11, -46, ink)
  box(dir * 13 - 6, -48, 13, 4, ink)
  box(dir * 13 - 5, -47, 11, 1, steel)
  box(dir * 13 - 5, -45, 11, 2, gold)
  box(dir * 13 - 4, -45, 9, 1, cream)
  if (sign) {
    const X = dir * 6
    box(Math.min(X, 0), -25, 9, 2, ink)
    if (sign === 1) {
      oval(X, -23, 7, 7, black)
      oval(X, -23, 6, 6, red)
      oval(X, -23, 4, 4, chalk)
      label(X, -23, '30', 6, ink, 8)
    }
    if (sign === 2) {
      for (let i = 0; i < 8; i++) box(X - 7 + i, -28 + i * 2, 15 - 2 * i, 2, chalk)
      for (let i = 0; i < 6; i++) box(X - 5 + i, -27 + i * 2, 11 - 2 * i, 2, red)
    }
    if (sign === 3) {
      oval(X, -23, 7, 7, chalk)
      oval(X, -23, 6, 6, red)
      box(X - 4, -24, 9, 2, chalk)
    }
  }
}

function outdoorItem(c, type, w) {
  const { box, line, oval, label } = pen(c),
    l = -Math.floor(w / 2)
  oval(-2, 0, -l + 2, 4, shadow)
  if (type === 'ambulance') {
    box(-25, -28, 41, 25, black)
    box(12, -16, 15, 13, black)
    box(-24, -27, 38, 21, '#adb3ae')
    box(-24, -20, 48, 14, '#868e97')
    box(-23, -23, 33, 10, ink)
    box(-21, -22, 29, 7, '#324d61')
    box(-12, -23, 2, 10, ink)
    for (let i = 0; i < 8; i++) {
      box(12, -24 + i, 5 + i, 1, ink)
      box(14, -23 + i, 2 + i, 1, '#314457')
    }
    box(-24, -13, 48, 3, '#a74640')
    box(21, -12, 4, 3, '#aaa293')
    box(-22, -30, 25, 3, '#905b53')
    box(-23, -31, 26, 2, '#873c42')
    box(-16, -24, 8, 9, chalk)
    box(-13, -23, 2, 7, red)
    box(-15, -21, 6, 2, red)
    line(19, -15, 28, -23, steel)
    line(20, -15, 29, -23, black)
    for (const dx of [-15, 15]) {
      oval(dx, -5, 6, 6, black)
      oval(dx, -5, 4, 4, dark)
      box(dx - 2, -7, 4, 3, steel)
    }
  }
  if (type === 'bicycle') {
    for (let dx of [-8, 8]) {
      oval(dx, -6, 6, 6, black)
      oval(dx, -6, 5, 5, steel)
      oval(dx, -6, 4, 4, dark)
      line(dx, -6, dx - 1, -12, silver)
    }
    line(-8, -6, 0, -6, silver)
    line(0, -6, 7, -12, silver)
    line(-8, -6, -3, -12, chalk)
    line(-3, -12, 0, -6, silver)
    box(-3, -12, 11, 1, silver)
    box(-5, -15, 5, 2, black)
    box(7, -15, 1, 5, ink)
    box(5, -16, 5, 1, steel)
    box(9, -13, 6, 4, '#857866')
  }
  if (type === 'post') {
    box(-3, -11, 5, 11, ink)
    box(-6, -23, 13, 17, black)
    box(-5, -22, 11, 15, red)
    box(-5, -21, 10, 2, '#f79672')
    box(-4, -17, 9, 2, black)
    label(0, -11, '〒', 6, cream, 6)
  }
  if (type === 'speaker') {
    box(-2, -51, 4, 51, ink)
    box(-1, -51, 2, 50, silver)
    box(-4, -21, 9, 11, dark)
    box(-3, -20, 7, 9, steel)
    box(0, -19, 1, 1, red)
    for (let s of [-1, 1]) {
      for (let j = 0; j < 14; j++) {
        const r = 2 + Math.floor(j * 0.28)
        box(j * s, -48 - r, 1, 2 * r + 1, ink)
        box(j * s, -47 - r, 1, 2 * r - 1, silver)
        box(j * s, -47, 1, r - 1, steel)
      }
      oval(s * 14, -48, 3, 7, silver)
      oval(s * 14, -48, 2, 6, black)
      box(s * 14, -49, 1, 3, dark)
    }
  }
  if (type === 'stall') {
    box(l, -37, w, 34, ink)
    box(l + 2, -35, w - 4, 28, '#2b3c4e')
    for (let i = 5; i < w - 7; i += 12) box(l + i, -36, 1, 26, steel)
    box(l, -10, w, 4, '#856350')
    for (let x of [l + 1, -l - 3]) box(x, -43, 3, 43, steel)
    box(l - 3, -46, w + 6, 12, black)
    box(l - 1, -45, w + 2, 10, '#495f72')
    for (let i = 0; i < w; i += 5) box(l + i, -45, 1, 9, steel)
    box(-20, -43, 40, 10, chalk)
    label(0, -37, '三枝バス', 8, ink, 38)
    box(7, -31, 12, 17, silver)
    for (let i = 0; i < 4; i++) box(8, -28 + 3 * i, 10, 1, dark)
  }
  if (type === 'vend') {
    box(l, -38, w, 39, black)
    box(l + 1, -37, w - 2, 35, red)
    box(l + 2, -36, w - 4, 17, '#93cbdb')
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 5; j++) {
        box(l + 3 + j * 3, -35 + i * 5, 2, 4, [cream, red, '#547785', gold][(i + j) % 4])
      }
      box(l + 2, -31 + i * 5, w - 4, 1, steel)
    }
    box(l + 3, -17, 11, 7, '#be302e')
    box(5, -17, 4, 8, ink)
    box(6, -16, 2, 2, gold)
    box(l + 5, -8, w - 10, 4, black)
    label(0, -13, '青 空', 6, cream, 10)
  }
  if (type === 'bench') {
    for (let dx of [-13, 13]) box(dx, -17, 2, 17, ink)
    for (let j = 0; j < 4; j++) {
      box(l, -18 + j * 4, w, 4, '#564645')
      box(l, -18 + j * 4, w, 3, '#967356')
      box(l, -18 + j * 4, w, 1, '#baa078')
    }
  }
  if (type === 'sign') {
    box(-2, -55, 4, 55, ink)
    box(-2, -54, 1, 52, silver)
    box(-13, -54, 26, 24, black)
    box(-12, -53, 24, 22, chalk)
    box(-12, -51, 24, 3, '#008664')
    box(-12, -36, 24, 3, '#e89647')
    label(0, -41, 'ミニ', 10, red, 22)
    box(-10, -27, 20, 11, '#2d489e')
    label(0, -21, 'P →', 9, chalk, 18)
  }
  if (type === 'fuel') {
    box(l, -34, w, 35, ink)
    box(l + 1, -33, w - 2, 27, chalk)
    box(l, -33, w, 5, red)
    box(l + 4, -26, w - 8, 9, black)
    label(0, -21, '104.0', 8, gold, w - 11)
    box(l + 2, -15, w - 4, 9, '#a64d3f')
    for (const dx of [-17, 17]) {
      oval(dx, -15, 4, 12, ink)
      box(dx - 2, -20, 3, 14, steel)
    }
  }
  if (type === 'swing') {
    for (const dx of [-26, 26]) {
      for (let k = 0; k < 2; k++) {
        line(dx + k, -42, dx + k - 5, -1, red)
        line(dx + k, -42, dx + k + 5, -7, red)
      }
    }
    box(l, -44, w, 3, '#dfaa57')
    for (let x of [-13, 13]) {
      box(x - 7, -42, 1, 33, steel)
      box(x + 7, -42, 1, 33, steel)
      box(x - 8, -12, 17, 4, '#9e5146')
    }
  }
  if (type === 'slide') {
    for (let k = 0; k < 6; k++) box(l + k, -34, 1, 34, steel)
    for (let k = 0; k < 5; k++) box(l, -30 + k * 6, 6, 1, ink)
    box(l + 4, -37, 11, 3, red)
    for (let k = 0; k <= 34; k++) {
      box(l + 11 + k, -36 + k, 2, 4, '#8a4b3d')
      box(l + 11 + k, -37 + k, 2, 2, '#e49849')
    }
  }
}
function wreck(c, x) {
  const { box, line, oval } = pen(c)
  const color = ['#726352', '#7a4f43', '#536273'][x % 3]
  oval(-2, -5, 29, 10, shadow)
  for (let y = 0; y < 11; y++) box(-15 - y, -26 + y, 28 + y * 2, 1, black)
  box(-26, -20, 52, 17, black)
  box(-24, -19, 48, 14, color)
  box(-22, -15, 47, 2, '#3a3540')
  box(-14, -25, 28, 5, color)
  box(-18, -20, 35, 8, black)
  box(-16, -18, 13, 5, dark)
  box(0, -20, 14, 6, ink)
  box(-2, -18, 2, 13, color)
  box(8, -11, 4, 1, black)
  line(-14, -20, -4, -12, steel)
  line(-9, -21, -6, -18, steel)
  box(-25, -14, 5, 4, '#6f3531')
  box(20, -14, 4, 2, '#91553c')
  box(-25, -6, 5, 2, steel)
  line(16, -10, 28, -3, steel)
  for (const x of [-16, 15]) {
    oval(x, -5, 6, 5, black)
    oval(x, -5, 3, 3, dark)
    box(x - 2, -7, 3, 2, steel)
  }
  line(15, -16, 22, -27, black)
  line(16, -16, 23, -27, color)
  box(18, -19, 8, 2, black)
  for (let i = 0; i < 6; i++) box(11 + i * 3, (i % 3) - 2, 2, 1, steel)
}

const sprites = new Map()
function sprite(key, w, h, paint) {
  if (!sprites.has(key)) {
    const c = surface(w, h)
    c.translate(w / 2, h - 6)
    paint(c)
    sprites.set(key, c.canvas)
  }
  return sprites.get(key)
}

function city(queue, view, player) {
  const X = view.x + view.w,
    Y = view.y + view.h
  function object(x, y, w, h, key, paint, overhead = false) {
    if (x + w / 2 < view.x || x - w / 2 > X || y + 6 < view.y || y - h > Y) return
    const texture = sprite(key, w, h, paint)
    const height = overhead ? y + 20 : y
    const fade = player && player.y < height && player.y > y - h + 7 && Math.abs(player.x - x) < w / 2 - 2
    queue(y, (c) => {
      const alpha = c.globalAlpha
      if (fade) c.globalAlpha = alpha * 0.33
      c.drawImage(texture, x - w / 2, y - h + 6)
      c.globalAlpha = alpha
    })
  }

  for (const { x, y, w, id } of buildings) {
    const tall = id === 'hospital' || id === 'lab' || id === 'school'
    object(x, y - 10, w + 14, tall ? 172 : 117, id, (c) => facade(c, id, w, x + y))
  }
  for (const [x, y, w] of ruins) object(x, y - 12, w + 30, 110, 'ruin' + x, (c) => facade(c, 'ruin', w, x))
  for (const [type, x, y, w] of fixtures) {
    if (type === 'wreck') object(x, y, 68, 36, 'wreck' + (x % 3), (c) => wreck(c, x))
    else {
      const dx = type === 'vend' ? view.shudder || 0 : 0
      object(x + dx, y, w + (w % 2) + 22, 67, type + w, (c) => outdoorItem(c, type, w))
    }
  }
  for (const [x, y] of trees) {
    if (x + 36 < view.x || x - 36 > X || y + 6 < view.y || y - 88 > Y) continue
    const seed = (x * 31 + y) % 21
    object(x, y, 72, 88, 'tree' + seed, (c) => foliage(c, seed * 37151))
  }
  for (const { x, y } of bushes) object(x, y, 42, 31, 'bush' + (x % 4), (c) => foliage(c, x, true))
  for (const { x, y, dir } of lamps) {
    const sign = (x + y) % 6
    object(x, y, 46, 70, 'light' + sign + dir, (c) => pole(c, dir, sign))
  }
  // Utility wires sag between two poles on the same side of the street.
  for (let i = 0; i < lamps.length; i++) {
    const a = lamps[i],
      b = lamps[i + 2]
    if (!b || b.y !== a.y || a.x > X || b.x < view.x || a.y - 61 > Y || a.y - 29 < view.y) continue
    const span = b.x - a.x
    object(
      a.x + span / 2,
      a.y - 29 + (view.shudder || 0),
      span + (span % 2) + 8,
      40,
      'line' + span,
      (c) => {
        const { box } = pen(c)
        for (let j = 0; j < 3; j++) {
          for (let k = 0; k < span; k++) {
            const dip = 4 * (10 + j * 2) * (k / span) * (1 - k / span)
            box(k - span / 2, -26 + dip + j * 4, 1, 1, '#0d142099')
          }
        }
      },
      true,
    )
  }
}

function shell(id, room) {
  const { w, h } = room
  const c = surface(w, h)
  const { box, line, oval, label } = pen(c)
  const residential = id === 'home' || id.startsWith('house')
  const wood = residential || id === 'school'
  const warm = wood ? '#7f6251' : id === 'lab' ? '#445875' : '#667b82'
  const R = rng(id.charCodeAt(id.length - 1) * 54777)
  box(0, 0, w, h, black)
  box(5, 5, w - 10, h - 10, warm)
  for (let y = 30; y < h - 5; y += wood ? 7 : 16) {
    for (let x = 5; x < w - 5; x += wood ? 38 : 16) {
      if (wood) {
        box(x, y, 38, 1, '#533f39')
        box(x + R(25), y, 1, 7, '#533f39')
        box(x + R(10), y + 2 + R(4), R(23), 1, '#94745c')
      } else {
        box(x, y, 15, 15, R(5) ? '#14243e29' : '#9ea6a43f')
        box(x, y + 1, 15, 1, '#dfeeda20')
      }
    }
  }
  if (id === 'store') {
    // Reflections of the fluorescent tubes. One burst bottle, one toppled
    // basket, then just a single set of muddy footprints to the exit.
    for (const x of [28, 104, 181, 254, 294]) {
      for (const y of [64, 112, 160]) {
        if (x === 28 && y === 160) continue
        for (const k of [0, 5]) {
          box(x + k - 1, y, 5, 28, '#99e3e320')
          box(x + k, y, 2, 25, k ? '#bbfff036' : '#bbfff078')
          box(x + k, y + 4, 2, 4, '#3e64636e')
          box(x + k, y + 16, 2, 1, '#4755576e')
        }
      }
    }
    for (let i = 0; i < 13; i++) oval(249 + R(28), 124 + R(16), 3 + R(8), 1 + R(4), '#3a302bbe')
    for (let i = 0; i < 10; i++) {
      const x = 240 + R(46),
        y = 103 + R(40)
      box(x, y, 5, 4, ink)
      box(x + 1, y, 3, 3, i % 2 ? red : '#fbc784')
      box(x, y - 1, 4, 1, silver)
    }
    box(260, 115, 23, 12, ink)
    box(261, 116, 21, 9, '#933b34')
    for (let k = 0; k < 5; k++) box(263 + k * 4, 118, 2, 6, '#53252d')
    line(261, 115, 278, 107, black)
    line(278, 107, 282, 115, black)
    for (let i = 0; i < 11; i++) {
      const x = 258 - i * 9,
        y = 136 + i * 5 + (i % 2) * 6
      box(x, y, 5, 2, '#292024b8')
      box(x - 2, y + 2, 2, 2, '#37292aaf')
    }
  }
  if (id === 'lab') {
    for (const s of [-1, 1]) {
      for (let k = -3; k <= 3; k += 3) {
        line(w / 2 + s * 66 + k, 38, w / 2 + s * 66 + k, 83, ink)
        line(w / 2 + s * 66 + k, 83, w / 2 + s * 29 + k, 112, dark)
      }
    }
    oval(w / 2, 126, 32, 23, ink)
    oval(w / 2, 126, 30, 21, silver)
    oval(w / 2, 126, 29, 20, dark)
    oval(w / 2, 126, 24, 17, '#11283b')
  }
  if (id === 'school') {
    // Cable from the chalkboard to the paging station.
    line(180, 36, 246, 36, dark)
    line(246, 36, 246, 73, dark)
    box(224, 10, 42, 13, chalk)
    label(245, 16, '防災無線', 9, ink, 40)
  }
  if (id === 'hospital') {
    box(160, 117, 48, 2, '#548f8c')
    box(183, 117, 2, 91, '#548f8c')
    line(183, 146, 178, 151, '#548f8c')
    line(184, 146, 189, 151, '#548f8c')
  }
  if (id === 'police') {
    box(163, 10, 22, 16, chalk)
    label(174, 15, '手配', 7, red, 20)
    oval(174, 21, 3, 3, ink)
  }
  if (id === 'gas') {
    for (let k = 0; k < 12; k++) {
      const X = 78 + R(24),
        Y = 73 + R(26)
      oval(X, Y, 4 + R(5), 3 + R(2), '#293744')
      box(X - 2, Y - 1, 4, 1, steel)
    }
  }
  if (residential) {
    box(101, 72, 109, 49, '#7e403e')
    box(103, 74, 105, 45, '#c49463')
    box(104, 75, 103, 43, '#754340')
    for (let x = 108; x < 207; x += 12) box(x, 76, 2, 40, '#694141')
  }
  for (let x = 7; x < w - 12; x += 13) box(x, 7, 12, 23, '#dadace19')
  box(7, 6, w - 14, 3, ink)
  box(7, 27, w - 14, 3, dark)
  for (let x of [Math.floor(w * 0.23), Math.floor(w * 0.67)]) {
    box(x - 1, 8, 37, 17, ink)
    box(x, 9, 35, 13, '#223753')
    for (let k = 0; k < 4; k++) line(x + 4 + k * 6, 20, x + 11 + k * 6, 10, '#34556a')
    box(x + 16, 9, 2, 14, steel)
    box(x - 2, 22, 39, 2, silver)
    if (residential) {
      for (let j = 0; j < 6; j++) {
        box(x - 1 + j * 6, 7, 6, R(7) + 5, '#704646')
      }
    }
  }
  const t = w / 2
  oval(t, 17, 8, 8, ink)
  oval(t, 17, 6, 6, chalk)
  line(t, 17, t - 4, 18, black)
  line(t, 17, t, 11, black)
  // Cutaway section and the marked threshold at the south wall
  box(0, 0, 7, h, black)
  box(w - 7, 0, 7, h, black)
  box(7, 6, 2, h, silver)
  box(w - 9, 6, 2, h, silver)
  box(0, h - 8, w, 8, black)
  box(7, h - 10, w - 14, 3, steel)
  box(t - 22, h - 10, 44, 10, warm)
  box(t - 20, h - 10, 40, 10, dark)
  for (let k = 0; k < 4; k++) box(t - 20, h - 9 + k * 2, 40, 1, steel)
  box(t + 23, h - 16, 28, 11, '#157658')
  label(t + 37, h - 10, '出口', 9, cream, 24)
  for (let r = 0; r < 3; r++) {
    line(t - 5, h - 8 + r, t, h - 5 + r, gold)
    line(t + 5, h - 8 + r, t, h - 5 + r, gold)
  }
  // Directional wall shadows and scattered papers
  box(7, 30, w - 14, 9, '#191b3161')
  box(7, 30, 8, h - 38, '#191b3142')
  for (let i = 0; i < 18; i++) {
    const x = 18 + R(w - 44),
      y = 44 + R(h - 71)
    box(x, y, 5, 4, '#b9b29b')
    box(x + 1, y + 1, 3, 1, '#726b68')
  }
  for (const [, x, y, a, b] of room.items) box(x - 5, y + 3, a + 6, b + 1, shadow)
  return c.canvas
}

function furnishing(c, type, w, h, aisle) {
  const { box, line, oval, label } = pen(c)
  const l = -w / 2
  const t = -h
  if (['table', 'desk', 'counter', 'bench'].includes(type)) {
    const wood = type === 'table' || type === 'desk' || type === 'bench'
    box(l + 1, -12, w - 2, 12, ink)
    box(l + 3, -9, w - 6, 8, wood ? '#735346' : steel)
    box(l, t - 12, w, h + 4, ink)
    box(l + 1, t - 11, w - 2, h + 1, wood ? '#b0835b' : silver)
    box(l + 1, t - 10, w - 2, 1, wood ? '#ce9f6d' : chalk)
    if (type === 'bench') {
      box(l, t - 18, w, 7, dark)
      box(l, t - 17, w, 5, steel)
      return
    }
    box(l + 6, t - 6, 8, 7, chalk)
    box(l + 7, t - 4, 4, 1, steel)
    if (w > 40) {
      box(l + 20, t - 9, 3, 4, '#b44d41')
      box(l + 20, t - 10, 3, 1, cream)
      box(7, t - 14, 13, 9, ink)
      box(8, t - 13, 11, 7, '#345368')
      box(8, t - 5, 12, 4, dark)
      box(9, t - 4, 8, 1, steel)
    }
  } else if (['bed', 'mat', 'cot'].includes(type)) {
    const sheet = type === 'cot' ? '#43877f' : type === 'mat' ? '#7a5842' : '#53698e'
    box(l, t - 7, w, h + 7, ink)
    box(l + 1, t - 6, w - 2, h + 1, silver)
    box(l + 2, t - 5, w - 4, h - 1, chalk)
    box(l + 8, t - 7, w - 16, 10, '#a3a49f')
    box(l + 9, t - 7, w - 18, 8, '#ddd6b9')
    box(l + 1, t + 5, w - 2, h - 8, sheet)
    box(l + 1, t + 6, w - 2, 3, '#ffffff4d')
    for (let k = 0; k < 4; k++) line(l + 3 + k * 5, -6, l + 6 + k * 5, -13, '#1223432f')
    box(l + 1, -8, w - 2, 4, '#00002236')
    box(l + 3, -7, w - 6, 1, '#a9bdad')
  } else if (type === 'tv') {
    box(l, t - 9, w, h + 9, black)
    box(l + 2, t - 6, w - 4, h, steel)
    box(l + 4, t - 4, w - 8, h - 4, ink)
    line(l + 6, t - 2, l + 10, t + 3, dark)
    box(l + 5, -4, 2, 2, red)
  } else if (type === 'drum') {
    oval(0, -6, 11, 6, ink)
    box(-11, -22, 23, 16, '#843d39')
    oval(0, -22, 11, 6, '#b85c42')
    oval(2, -24, 2, 2, ink)
    box(-11, -15, 23, 1, ink)
    box(-11, -9, 23, 1, ink)
    box(-8, -18, 2, 11, '#b45540')
  } else if (type === 'board') {
    box(l, t - 23, w, 30, '#53362e')
    box(l + 2, t - 21, w - 4, 25, '#244442')
    label(0, t - 8, '避難者名簿　　 ３年２組', 11, chalk, w - 10)
  } else {
    if (type === 'goods') {
      // Aisle endcaps. Most of the stock is gone.
      const R = rng(aisle * 512)
      box(l, t - 15, w, h + 16, black)
      box(l + 1, t - 14, w - 2, h + 12, dark)
      for (let j = 0; j < 10; j++) {
        const y = t - 13 + j * 7
        box(l + 1, y, w - 2, 6, '#22303b')
        for (let k = 2; k < w - 3; k += 5) {
          if (R(100) < (aisle === 129 ? 88 : 60)) continue
          box(l + k, y + 1, 4, 5, [silver, '#b39861', '#a34030'][R(3)])
          box(l + k, y + 2, 3, 1, chalk)
        }
        box(l + 1, y + 6, w - 2, 1, steel)
      }
      box(l + 1, t - 15, w - 2, 1, silver)
      box(l + 1, -14, w - 2, 13, '#4b5961')
      box(l + 1, -12, w - 2, 10, aisle === 52 ? '#833b38' : '#175454')
      label(0, -7, aisle === 52 ? '特売' : aisle === 129 ? '菓子' : '食品', 8, chalk, w - 3)
      return
    }
    const stock = ['#ddd0b0', '#b6543e', '#62889b', '#759261', '#dcc46d']
    const tech = type === 'rack' || type === 'server'
    const depth = 23
    box(l, t - depth, w, h + depth, ink)
    box(l + 1, t - depth + 1, w - 2, h - 1, steel)
    for (let j = 0; j < h; j += 7) {
      if (tech || type === 'med') break
      for (let k = 3; k < w - 3; k += 5) {
        if ((k + j) % 11 === 0) continue
        box(l + k, t - depth + 2 + j, 4, 5, stock[(j + k * 2 + Math.floor(k / 13)) % stock.length])
        box(l + k, t - depth + 3 + j, 3, 1, chalk)
      }
      box(l + 1, t - depth + 6 + j, w - 2, 2, dark)
    }
    box(l, -depth, w, depth, ink)
    for (let j = 0; j < depth - 4; j += 6) {
      box(l + 2, -depth + 1 + j, w - 4, 5, tech ? dark : '#35485c')
      for (let k = 3; k < w - 3; k += 5) {
        if (tech) box(l + k, -depth + 3 + j, 2, 1, (j + k) % 3 ? '#57c1b7' : red)
        else
          box(
            l + k,
            -depth + 1 + j,
            3,
            4,
            type === 'med' ? chalk : stock[(j + k * 2 + Math.floor(k / 7)) % stock.length],
          )
      }
    }
    if (type === 'med') {
      box(-13, -23, 26, 22, chalk)
      box(-3, -20, 6, 16, red)
      box(-8, -15, 16, 6, red)
    }
    if (type === 'fridge') {
      box(l, -depth, w, depth, '#8abedf36')
      for (let k = 2; k < w - 6; k += 22) {
        box(l + k, -depth, 2, depth, silver)
        box(l + k + 2, -12, 1, 5, black)
        if (w >= 200 && k % 4 === 2) {
          box(l + k + 2, -depth, 19, depth, '#15222eac')
          line(l + k + 3, -5, l + k + 13, -20, '#98e5ec44')
          line(l + k + 4, -5, l + k + 14, -20, '#98e5ec44')
        }
      }
      if (w >= 200) {
        box(l, t - depth, w, 16, ink)
        box(l + 1, t - depth + 1, w - 2, 13, '#26584d')
        box(l + 1, t - depth + 12, w - 2, 2, '#e1a45e')
        label(-68, t - depth + 7, 'お 弁 当', 9, cream, 55)
        label(0, t - depth + 7, 'サンドイッチ', 9, cream, 60)
        label(72, t - depth + 7, '飲　料', 9, cream, 50)
        box(l + 1, t - depth + 15, w - 2, 2, '#ccfff3')
      }
    }
  }
}

let town
const floors = new Map()
export function ground(ctx, room, view) {
  if (!room) {
    town ??= outdoors()
    const { x, y, w, h } = view
    ctx.drawImage(town, x, y, w, h, x, y, w, h)
    return
  }
  if (!floors.has(room)) floors.set(room, shell(room, rooms[room]))
  ctx.drawImage(floors.get(room), 0, 0)
}

export function scenery(queue, room, view, t, player = view.player) {
  if (!room) return city(queue, view, player)
  for (const [type, x, y, w, h] of rooms[room].items) {
    const width = w + (w % 2) + 6
    const key = type + w + 'x' + h + (type === 'goods' ? '-' + x : '')
    const texture = sprite(key, width, h + 35, (c) => furnishing(c, type, w, h, x))
    queue(y + h, (c) => {
      const alpha = c.globalAlpha
      if (player && player.y < y && player.y > y - 26 && player.x >= x && player.x < x + w)
        c.globalAlpha = alpha * 0.4
      c.drawImage(texture, x - 3, y - 29)
      c.globalAlpha = alpha
    })
  }
}
