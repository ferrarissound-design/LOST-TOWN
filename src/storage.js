import { SHORT, STANDARD } from './loop.js'
import { rooms } from './world.js'
import { items } from './survival.js'
const key = 'lost-town:v1'
export function read(slot = 'save') {
  try {
    const value = JSON.parse(localStorage.getItem(key + slot))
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
    value.memory.dangers ??= []
    value.memory.sightings ??= {}
    return value
  } catch {
    return null
  }
}
export function write(data, slot = 'save') {
  try {
    localStorage.setItem(key + slot, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
