// All points use the same feet-level projection in pixels. Building locations
// are the space just in front of a door, and rooms use a local coordinate system.
export const W = 1920,
  H = 1440
export const start = { x: 395, y: 681 }
export const park = { x: 790, y: 845 }
export const forest = { x: 1720, y: 300 }
export const avenues = [290, 625, 960, 1295, 1630]
export const streets = [279, 499, 719, 939, 1159]

export const buildings = [
  ['home', '自宅', 395, 661, 106, 68],
  ['store', 'コンビニ', 790, 661, 182, 76],
  ['school', '学校', 790, 441, 210, 84],
  ['lab', '研究施設', 1125, 221, 190, 78],
  ['hospital', '病院', 1460, 441, 202, 80],
  ['gas', 'ガソリンスタンド', 1460, 1101, 120, 70],
  ['police', '警察署', 1120, 881, 168, 77],
  ['house1', '隣家', 520, 661, 92, 70],
  ['house2', '西の民家', 396, 441, 110, 75],
  ['house3', '南の民家', 522, 881, 96, 71],
  ['house4', '東の民家', 1048, 661, 90, 63],
  ['house5', '商店街の民家', 1185, 661, 106, 76],
  ['house6', '坂下の民家', 397, 1101, 104, 70],
  ['house7', '高台の民家', 1523, 881, 96, 68],
  ['house8', '通りの民家', 718, 1101, 100, 74],
  ['house9', '橋向こうの民家', 524, 1101, 94, 68],
  ['house10', '北の民家', 852, 221, 96, 70],
  ['house11', '森の民家', 1402, 661, 98, 66],
].map(([id, name, x, y, w, h]) => ({ id, name, x, y, w, h }))

export const bushes = [
  [330, 647],
  [579, 649],
  [680, 643],
  [892, 591],
  [1251, 644],
  [1575, 637],
  [333, 844],
  [583, 859],
  [708, 879],
  [868, 799],
  [1227, 863],
  [1450, 855],
  [671, 375],
  [911, 428],
  [1008, 413],
  [1584, 365],
  [581, 398],
  [400, 221],
  [655, 218],
  [1010, 208],
  [1232, 216],
  [1480, 193],
  [600, 1050],
  [803, 1053],
  [1200, 1090],
  [1573, 1072],
  [1682, 355],
  [211, 776],
  [343, 1249],
  [975, 1256],
  [1559, 1267],
  [1702, 839],
].map(([x, y]) => ({ x, y }))

export const lamps = []
for (const [row, y] of streets.entries()) {
  for (const [i, x] of avenues.entries()) {
    const dir = (row + i) % 2 ? 1 : -1
    const sx = x + (i === 4 ? -58 : 58)
    const sy = y - 39
    lamps.push({ x: sx, y: sy, top: { x: sx + dir * 13, y: sy - 45 }, dir })
    if (i < 4) lamps.push({ x: x + 238, y: y + 36, top: { x: x + 225, y: y - 9 }, dir: -1 })
  }
}

export const ruins = [
  [527, 441, 85],
  [1123, 439, 182],
  [398, 881, 105],
  [872, 1099, 90],
  [1115, 1101, 155],
  [1390, 876, 96],
  [1524, 658, 86],
  [480, 216, 166],
]

// Furniture coordinates are the northwest corner of each floor footprint.
// Type, x, y, width, depth
const privateRooms = [
  [
    ['bed', 16, 34, 50, 54],
    ['desk', 110, 33, 48, 21],
    ['shelf', 208, 34, 42, 16],
    ['table', 161, 106, 57, 29],
    ['tv', 20, 130, 33, 18],
  ],
  [
    ['table', 57, 72, 60, 34],
    ['shelf', 26, 35, 77, 15],
    ['bed', 198, 35, 49, 65],
    ['desk', 192, 141, 51, 18],
  ],
  [
    ['bed', 68, 33, 50, 63],
    ['desk', 177, 31, 57, 18],
    ['shelf', 16, 119, 30, 23],
    ['table', 148, 86, 57, 33],
    ['tv', 203, 134, 43, 18],
  ],
  [
    ['bed', 15, 34, 43, 54],
    ['bed', 79, 34, 43, 54],
    ['tv', 181, 38, 33, 18],
    ['table', 171, 110, 60, 28],
    ['bench', 174, 144, 52, 13],
  ],
  [
    ['mat', 180, 33, 68, 35],
    ['shelf', 22, 33, 83, 16],
    ['tv', 20, 88, 34, 18],
    ['table', 106, 92, 52, 30],
    ['mat', 180, 125, 68, 35],
  ],
  [
    ['mat', 20, 48, 68, 35],
    ['desk', 118, 33, 41, 18],
    ['fridge', 221, 34, 30, 17],
    ['counter', 151, 83, 96, 19],
    ['bench', 199, 120, 41, 13],
  ],
]
function room(w, h, x, y, items) {
  return { w, h, exit: { x: w / 2, y: h - 16 }, loot: { x, y }, items }
}
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
export const rooms = {
  home: room(268, 188, 215, 73, privateRooms[0]),
  store: room(326, 202, 266, 87, [
    ['counter', 22, 158, 75, 18],
    ['fridge', 32, 32, 254, 17],
    ...repeat(3, (i) => ['goods', 52 + i * 77, 77, 24, 63]),
  ]),
  hospital: room(368, 218, 315, 75, [
    ...repeat(4, (i) => ['cot', 26 + i * 67, 34, 42, 64]),
    ['med', 289, 32, 53, 17],
    ['counter', 227, 142, 106, 22],
    ['bench', 38, 158, 75, 13],
  ]),
  school: room(384, 226, 65, 73, [
    ['board', 35, 34, 148, 9],
    ['desk', 126, 63, 59, 15],
    ...repeat(6, (i) => ['desk', 38 + (i % 3) * 70, 114 + Math.floor(i / 3) * 46, 34, 18]),
    ['mat', 270, 49, 68, 35],
    ['mat', 270, 98, 68, 35],
    ['shelf', 286, 173, 64, 15],
  ]),
  lab: room(352, 213, 180, 70, [
    ['rack', 16, 35, 65, 26],
    ['rack', 271, 35, 65, 26],
    ['server', 113, 32, 122, 16],
    ['desk', 56, 113, 63, 29],
    ['desk', 225, 113, 63, 29],
    ['rack', 16, 151, 36, 31],
    ['rack', 300, 151, 36, 31],
  ]),
  police: room(292, 190, 230, 80, [
    ['rack', 212, 34, 57, 18],
    ['desk', 46, 67, 77, 27],
    ['shelf', 39, 33, 80, 13],
    ['bench', 62, 139, 52, 12],
    ['counter', 184, 115, 87, 20],
  ]),
  gas: room(300, 202, 53, 114, [
    ['counter', 164, 122, 96, 19],
    ['shelf', 27, 35, 112, 19],
    ['drum', 30, 72, 24, 19],
    ['drum', 60, 72, 24, 19],
    ['desk', 202, 41, 63, 22],
  ]),
}
for (const [i, b] of buildings.filter((b) => b.id.startsWith('house')).entries()) {
  // Each pair of houses on the street has a reversed floor plan.
  const mirror = i % 2 === 0
  const floor = privateRooms[Math.floor((i + 1) / 2)]
  const items = floor.map(([type, x, y, w, h]) => [type, mirror ? 268 - x - w : x, y, w, h])
  rooms[b.id] = room(268, 188, mirror ? 194 : 74, 130, items)
}

export const fixtures = [
  ['wreck', 488, 746, 52, 15],
  ['wreck', 726, 519, 52, 15],
  ['wreck', 906, 298, 52, 15],
  ['ambulance', 1385, 520, 52, 15],
  ['wreck', 1160, 961, 52, 15],
  ['wreck', 813, 1182, 52, 15],
  ['wreck', 444, 953, 52, 15],
  ['wreck', 1495, 745, 52, 15],
  ['stall', 1414, 205, 89, 15],
  ['stall', 698, 189, 60, 15],
  ['bicycle', 367, 667, 28, 9],
  ['bicycle', 850, 663, 28, 9],
  ['bicycle', 496, 444, 28, 9],
  ['post', 815, 1090, 14, 8],
  ['post', 487, 666, 14, 8],
  ['speaker', 789, 815, 11, 6],
  ['swing', 730, 818, 60, 8],
  ['slide', 844, 841, 45, 8],
  ['bench', 740, 873, 38, 9],
  ['bench', 815, 785, 36, 9],
  ['fuel', 1373, 1083, 36, 13],
  ['fuel', 1545, 1083, 36, 13],
  ['sign', 664, 650, 10, 5],
  ['bench', 714, 443, 35, 7],
  ['vend', 901, 656, 25, 14],
  ['vend', 587, 1080, 23, 13],
  ['vend', 1232, 884, 24, 13],
  ['vend', 1569, 416, 23, 13],
  ['vend', 1590, 851, 22, 13],
]
export const trees = [
  [458, 580],
  [584, 610],
  [677, 568],
  [906, 565],
  [1245, 570],
  [676, 827],
  [899, 883],
  [757, 780],
  [675, 416],
  [909, 397],
  [1337, 414],
  [1246, 800],
  [804, 1090],
  [1015, 1080],
  [595, 807],
  [345, 1034],
  [1363, 594],
  [1024, 207],
  [1222, 181],
  [1157, 585],
  [676, 1068],
  [455, 398],
]
let seed = 36933
function rand(n) {
  seed = Math.imul(seed, 48271) >>> 0
  return seed % n
}
for (let y = 0; y < H + 55; y += 34) {
  for (let x = 0; x < W + 24; x += 44) {
    const X = x + rand(36),
      Y = y + rand(28)
    if (X >= 241 && X <= 1678 && Y >= 110 && Y <= 1205) continue
    if (Math.hypot(X - forest.x, Y - forest.y) < 57) continue
    if (X > 66 && X < W - 66 && Y > 67 && Y < H - 65 && rand(100) < 57) continue
    trees.push([X, Y])
  }
}

const grid = new Map()
function solid(left, top, w, h) {
  const right = left + w,
    bottom = top + h
  for (let x = left >> 6; x <= right >> 6; x++) {
    for (let y = top >> 6; y <= bottom >> 6; y++) {
      const key = y * 64 + x
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push({ left, right, top, bottom })
    }
  }
}
for (const { x, y, w, h } of buildings) solid(x - w / 2, y - h - 10, w, h)
for (const [x, y, w] of ruins) solid(x - w / 2, y - 73, w, 61)
for (const [, x, y, w, h] of fixtures) solid(x - w / 2, y - h, w, h)
for (const [x, y] of trees) solid(x - 5, y - 5, 10, 7)
for (const { x, y } of lamps) solid(x - 2, y - 3, 4, 4)

export function blocked(x, y, room = null, r = 5) {
  if (room) {
    const { w, h, items } = rooms[room]
    if (x < 7 + r || y < 30 + r || x > w - 7 - r || y > h - 7 - r) return true
    for (const [, l, t, width, height] of items) {
      if (x + r > l && x - r < l + width && y + r > t && y - r < t + height) return true
    }
    return false
  }
  if (x < r || y < r || x > W - r || y > H - r) return true
  for (let i = (x - r) >> 6; i <= (x + r) >> 6; i++) {
    for (let j = (y - r) >> 6; j <= (y + r) >> 6; j++) {
      const shapes = grid.get(j * 64 + i)
      if (!shapes) continue
      for (const q of shapes) {
        if (x + r > q.left && x - r < q.right && y + r > q.top && y - r < q.bottom) return true
      }
    }
  }
  return false
}

// Coordinates on the two desks. Interaction range extends onto the floor.
export const phones = {
  home: { x: 134, y: 51 },
  lab: { x: 255, y: 137 },
}
