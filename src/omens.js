import { distance } from './survival.js'

// The same footfall drives the ripples, loose cans, sound and camera.
export function nearestRex(s) {
  if (s.player.room) return null
  let nearest = null
  for (const d of s.dinos) {
    if (d.type !== 'rex' || d.gone || !d.moving) continue
    const dist = distance(s.player, d)
    if (dist <= 260 && (!nearest || dist < nearest.dist)) nearest = { d, dist }
  }
  return nearest
}

export const strideTime = (d) => (d.state === 'chase' ? 0.57 : 1.15)
