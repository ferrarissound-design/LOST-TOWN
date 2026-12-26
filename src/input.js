import { $ } from './ui.js'
const down = new Set()
let x = 0,
  y = 0,
  dash = false
export function input() {
  const key = (a, b) => Number(down.has(a) || down.has(b))
  return {
    x: x + key('d', 'arrowright') - key('a', 'arrowleft'),
    y: y + key('s', 'arrowdown') - key('w', 'arrowup'),
    dash: dash || down.has('shift'),
  }
}
function resetStick() {
  x = y = 0
  $('stick').firstChild.style.transform = ''
}
export function reset() {
  down.clear()
  resetStick()
  dash = false
  $('dash').classList.remove('active')
}
const shortcuts = {
  i: 'bag',
  m: 'map',
  c: 'crouch',
  f: 'light',
  e: 'interact',
  escape: 'pause',
  enter: 'interact',
  ' ': 'interact',
}
export function listen(playing, run, buttons) {
  let active
  function select(b) {
    if (active) active.classList.remove('active', 'chosen')
    active = b
    if (b) {
      b.classList.add(b.closest('#menu') ? 'active' : 'chosen')
      if (b.closest('#panel')) b.scrollIntoView({ block: 'nearest' })
    }
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-action]')
    if (b && !b.disabled) run(b.dataset.action)
  })
  document.addEventListener('pointermove', (e) => {
    const b = e.target.closest('#menu button')
    if (b && !b.disabled) select(b)
  })
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const k = e.key.toLowerCase()
    if (!shortcuts[k] && !k.startsWith('arrow') && !['w', 's', 'a', 'd', 'shift'].includes(k)) return
    if (e.target.matches('button:focus-visible') && (k === 'enter' || k === ' ')) return
    e.preventDefault()
    if (playing()) {
      down.add(k)
      if (!e.repeat && shortcuts[k]) run(shortcuts[k])
    } else if (!e.repeat) {
      const list = buttons()
      if (['arrowup', 'arrowdown', 'w', 's'].includes(k)) {
        const i = list.indexOf(active)
        select(list[i < 0 ? 0 : (i + (['w', 'arrowup'].includes(k) ? -1 : 1) + list.length) % list.length])
      } else if (k === 'enter' || k === ' ' || k === 'e') {
        const b = list.includes(active) ? active : list[0]
        if (b) run(b.dataset.action)
      } else if (k === 'escape' || k === 'm' || k === 'i') run(k === 'escape' ? 'back' : shortcuts[k])
    }
  })
  addEventListener('keyup', (e) => down.delete(e.key.toLowerCase()))
  const stick = $('stick')
  function drag(e) {
    const r = stick.getBoundingClientRect(),
      dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2
    const length = Math.max(32, Math.hypot(dx, dy))
    x = dx / length
    y = dy / length
    stick.firstChild.style.transform = 'translate(' + x * 32 + 'px,' + y * 32 + 'px)'
  }
  stick.onpointerdown = (e) => {
    stick.setPointerCapture(e.pointerId)
    drag(e)
  }
  stick.onpointermove = (e) => {
    if (stick.hasPointerCapture(e.pointerId)) drag(e)
  }
  stick.onlostpointercapture = resetStick
  $('dash').onpointerdown = (e) => {
    $('dash').setPointerCapture(e.pointerId)
    dash = true
    $('dash').classList.add('active')
  }
  $('dash').onlostpointercapture = () => {
    dash = false
    $('dash').classList.remove('active')
  }
  return select
}
