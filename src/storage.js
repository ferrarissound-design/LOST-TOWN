import { SHORT, STANDARD } from './loop.js'
import { rooms } from './world.js'
import { items } from './survival.js'
const key = 'lost-town:v1'
export const saveKey = key + 'save'
function raw(slot) {
  try {
    return localStorage.getItem(key + slot)
  } catch {
    return undefined
  }
}
function decode(text, slot) {
  try {
    const value = JSON.parse(text)
    if (slot === 'settings') return value
    if (
      !value ||
      !Number.isFinite(value.time) ||
      !Number.isFinite(value.player.x) ||
      (value.player.room !== null && !Object.hasOwn(rooms, value.player.room)) ||
      !Number.isInteger(value.memory.loop) ||
      !value.memory.records ||
      !Object.keys(value.inventory).every((k) => Object.hasOwn(items, k)) ||
      !['dinos', 'events', 'npcs', 'loot', 'cars', 'anomalies', 'noises', 'barricades'].every((k) =>
        Array.isArray(value[k]),
      )
    )
      return null
    if (value.duration !== STANDARD) value.duration = SHORT
    if (value.player.driving) value.player.boardedAt ??= value.time
    value.memory.dangers ??= []
    value.memory.sightings ??= {}
    return value
  } catch {
    return null
  }
}
export function read(slot = 'save') {
  return decode(raw(slot), slot)
}
export function write(data, slot = 'save') {
  try {
    localStorage.setItem(key + slot, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

// Bind a play session to the exact snapshot it loaded (including pre-1.1 saves).
// Menu previews must never advance this baseline. Two saves can have the same
// loop and time but different decisions, items or recordings.
export function openSave() {
  let expected = raw('save')
  return {
    data: decode(expected, 'save'),
    get stale() {
      const current = raw('save')
      return current !== undefined && current !== expected
    },
    save(data) {
      try {
        const next = JSON.stringify(data)
        // A storage event may still be queued when blur/pagehide runs.
        const current = raw('save')
        if (current === undefined) return 'error'
        if (current !== expected) return 'conflict'
        if (next !== current) localStorage.setItem(saveKey, next)
        expected = next
        return 'ok'
      } catch {
        return 'error'
      }
    },
  }
}
