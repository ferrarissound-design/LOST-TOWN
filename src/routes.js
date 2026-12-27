import { W, H, blocked } from './world.js'

// Residents and grounded dinosaurs share an eight-pixel graph for each body
// radius. Only the remaining waypoints need to be stored in a save.
const unit = 8
const columns = Math.floor(W / unit)
const rows = Math.floor(H / unit)
const size = columns * rows
const grids = new Map()
// Searches complete synchronously. Reuse the scratch space for the whole pack
// when several animals hear the same broadcast on one simulation step.
const parent = new Int32Array(size)
const queue = new Int32Array(size)
const coords = (i) => ({ x: (i % columns) * unit, y: Math.floor(i / columns) * unit })
function grid(radius) {
  if (grids.has(radius)) return grids.get(radius)
  const terrain = new Uint8Array(size)
  function walkable(i) {
    if (i < 0 || i >= size) return false
    if (!terrain[i]) {
      const { x, y } = coords(i)
      // One extra pixel of clearance prevents tangential collisions at grid corners.
      terrain[i] = blocked(x, y, null, radius + 1) ? 1 : 2
    }
    return terrain[i] === 2
  }
  grids.set(radius, walkable)
  return walkable
}

function nearest(x, y, walkable) {
  const i = Math.round(x / unit) + Math.round(y / unit) * columns
  if (walkable(i)) return i
  return [
    i - 1,
    i + 1,
    i - columns,
    i + columns,
    i - columns - 1,
    i - columns + 1,
    i + columns - 1,
    i + columns + 1,
  ].find(walkable)
}

export function pathTo(body, tx, ty, radius = 5) {
  const walkable = grid(radius)
  const start = nearest(body.x, body.y, walkable)
  const end = nearest(tx, ty, walkable)
  if (start === undefined || end === undefined) return []
  parent.fill(0)
  parent[start] = start
  queue[0] = start
  let front = 0,
    tail = 1
  while (front < tail && !parent[end]) {
    const i = queue[front++]
    for (const neighbor of [i - 1, i + 1, i - columns, i + columns]) {
      if (parent[neighbor] || !walkable(neighbor)) continue
      parent[neighbor] = i
      queue[tail++] = neighbor
    }
  }
  if (!parent[end]) return []
  // Reverse order lets the caller pop each corner it passes.
  const path = []
  let direction = 0
  for (let i = end; i !== start; i = parent[i]) {
    if (i - parent[i] !== direction) path.push(coords(i))
    direction = i - parent[i]
  }
  path.push(coords(start))
  return path
}
