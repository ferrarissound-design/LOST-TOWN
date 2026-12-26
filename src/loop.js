// Only a newly started day uses the new length. Unversioned saves tick at the
// original rate, including their resource costs, until the next rewind.
export const STANDARD = 1800
export const SHORT = 720
export const duration = (s) => s.duration ?? SHORT
export const clock = (s) => Math.floor(22 * 60 + 17 + (1440 * s.time) / duration(s)) % 1440
const pad = (n) => String(Math.floor(n)).padStart(2, '0')
export const minutes = (n) => pad(n / 60) + ':' + pad(n % 60)
export const remaining = (s) => Math.max(0, Math.ceil(duration(s) - s.time))

// Frame timing should not change the animals' paths. No debt after pause or tab switches.
export function fixedClock(tick) {
  const dt = 1 / 60
  let debt = 0
  return (elapsed, getInput) => {
    debt += Math.min(0.1, elapsed)
    const count = Math.floor((debt + 1e-9) / dt)
    if (!count) return
    debt -= count * dt
    const controls = getInput(count * dt)
    for (let n = 0; n < count; n++) tick(controls, dt)
  }
}
