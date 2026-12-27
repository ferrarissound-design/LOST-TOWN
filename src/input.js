import { $ } from './ui.js'

// Track physical keys separately, including the two Shift keys. With a Japanese
// IME, key may be "Process" on press and a character on release.
const down = new Map()
const held = (key) => {
  for (const value of down.values()) if (value === key) return true
  return false
}
function keyName(e) {
  if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3).toLowerCase()
  if (/^Shift(Left|Right)$/.test(e.code)) return 'shift'
  if (e.code === 'Space') return ' '
  if (e.code === 'NumpadEnter' || e.code === 'Enter') return 'enter'
  if (e.code === 'Escape') return 'escape'
  return (e.code?.startsWith('Arrow') ? e.code : e.key).toLowerCase()
}
const directions = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']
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

let stickOwner = null,
  dashOwner = null
let x = 0,
  y = 0
const tapDuration = 0.065
let motion = null,
  tap = null
function updateMotion(released = false) {
  const key = (a, b) => Number(held(a) || held(b))
  const dx = x + key('d', 'arrowright') - key('a', 'arrowleft')
  const dy = y + key('s', 'arrowdown') - key('w', 'arrowup')
  if (dx || dy) {
    motion = { x: dx, y: dy, elapsed: motion?.elapsed || 0 }
    tap = null
  } else {
    // A fast press can begin and end entirely between animation frames.
    // Complete only the missing part of a 65 ms step, on one frame.
    if (released && motion && motion.elapsed < tapDuration) tap = motion
    motion = null
  }
}

export function input(elapsed = 1 / 60) {
  const dash = dashOwner !== null || held('shift')
  if (motion) {
    motion.elapsed += elapsed
    return { x: motion.x, y: motion.y, dash }
  }
  if (tap && elapsed > 0) {
    const { x, y, elapsed: seen } = tap
    tap = null
    return { x, y, dash, tapScale: (tapDuration - seen) / elapsed }
  }
  return { x: 0, y: 0, dash }
}

// A released tap may still be queued for the next tick, or a held direction
// may not have reached the simulation yet. Neither should turn into an exit.
export function doorInput(player) {
  tap = null
  if (motion) motion.elapsed = Math.max(motion.elapsed, tapDuration)
  player.waitForRelease = !!(player.room && motion)
}

export function reset() {
  down.clear()
  motion = tap = null
  stickOwner = dashOwner = null
  x = y = 0
  $('stick').firstChild.style.transform = ''
  $('dash').classList.remove('active')
}

function bindStick(playing) {
  const stick = $('stick')
  const dash = $('dash')
  function drag(e) {
    const r = stick.getBoundingClientRect()
    let dx = e.clientX - r.left - r.width / 2
    let dy = e.clientY - r.top - r.height / 2
    // Ignore centre jitter and give straight roads a little steering tolerance.
    if (Math.hypot(dx, dy) < 3) dx = dy = 0
    if (Math.abs(dx) < Math.abs(dy) * 0.17) dx = 0
    if (Math.abs(dy) < Math.abs(dx) * 0.17) dy = 0
    const length = Math.max(32, Math.hypot(dx, dy))
    x = dx / length
    y = dy / length
    stick.firstChild.style.transform = 'translate(' + x * 32 + 'px,' + y * 32 + 'px)'
    updateMotion()
  }
  stick.onpointerdown = (e) => {
    if (!playing() || stickOwner !== null || e.button !== 0) return
    stickOwner = e.pointerId
    stick.setPointerCapture(e.pointerId)
    drag(e)
  }
  stick.onpointermove = (e) => {
    if (e.pointerId === stickOwner) drag(e)
  }
  dash.onpointerdown = (e) => {
    if (!playing() || dashOwner !== null || e.button !== 0) return
    dashOwner = e.pointerId
    dash.setPointerCapture(e.pointerId)
    dash.classList.add('active')
  }
  function release(e) {
    if (e.pointerId === stickOwner) {
      // Browsers may coalesce every move of a very short swipe.
      if (!motion && e.type === 'pointerup' && Number.isFinite(e.clientX)) drag(e)
      stickOwner = null
      x = y = 0
      stick.firstChild.style.transform = ''
      updateMotion(e.type === 'pointerup')
    }
    if (e.pointerId === dashOwner) {
      dashOwner = null
      dash.classList.remove('active')
    }
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    document.addEventListener(type, release)
  }
}

export function listen(playing, run, buttons) {
  let active
  function select(b) {
    if (active) active.classList.remove('active', 'chosen')
    active = playing() ? null : b
    if (active) {
      b.classList.add(b.closest('#menu') ? 'active' : 'chosen')
      if (b.closest('#panel')) b.scrollIntoView({ block: 'nearest' })
    }
  }
  // A second finger does not generate a click on many mobile browsers.
  // Dispatch touch controls on pointerup, retaining native keyboard clicks.
  let lastTouch
  document.addEventListener('pointerdown', () => {
    lastTouch = null
  })
  document.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'touch') return
    const inGame = playing()
    // Keep ordinary panel taps native. With a finger still on the stick, the
    // other thumb must also be able to choose an item or close the panel.
    if (!inGame && e.isPrimary !== false) return
    const b = e.target.closest?.(inGame ? '#hud button[data-action]' : '#panel button[data-action]')
    if (!b || b.disabled) return
    if (!inGame && !b.contains(document.elementFromPoint(e.clientX, e.clientY))) return
    lastTouch = { id: e.pointerId, time: e.timeStamp }
    run(b.dataset.action)
  })
  document.addEventListener('click', (e) => {
    // A compatibility click may target a dialog that just appeared under the
    // finger. Match the gesture, not the button. Safari may omit pointerId.
    if (
      lastTouch &&
      e.detail &&
      e.timeStamp - lastTouch.time < 500 &&
      (e.pointerId == null || e.pointerId === lastTouch.id)
    ) {
      lastTouch = null
      e.preventDefault()
      return
    }
    const b = e.target.closest('button[data-action]')
    if (b && !b.disabled) run(b.dataset.action)
  })
  document.addEventListener('pointermove', (e) => {
    const b = e.target.closest('#menu button')
    if (b && !b.disabled) select(b)
  })
  // Keep browser focus and the menu highlight in sync when alternating
  // between Tab and arrow navigation. A native slider has no menu selection.
  document.addEventListener('focusin', (e) => {
    if (!playing()) select(buttons().includes(e.target) ? e.target : null)
  })
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const k = keyName(e)
    if (k !== 'escape' && e.target.matches('input, textarea, select, [contenteditable]')) return
    // On read-only panels the focused dialog handles native keyboard scrolling.
    if (!playing() && (k === 'arrowup' || k === 'arrowdown') && !buttons().length) return
    if (!shortcuts[k] && !directions.includes(k) && k !== 'shift') return
    if (
      e.target.matches('button:focus-visible') &&
      (!active || e.target === active) &&
      (k === 'enter' || k === ' ')
    )
      return
    e.preventDefault()
    if (playing()) {
      if (directions.includes(k) || k === 'shift') {
        down.set(e.code || k, k)
        updateMotion()
      }
      if (!e.repeat && shortcuts[k]) run(shortcuts[k])
    } else if (!e.repeat) {
      const list = buttons()
      if (['arrowup', 'arrowdown', 'w', 's'].includes(k)) {
        const i = list.indexOf(active)
        select(list[i < 0 ? 0 : (i + (['w', 'arrowup'].includes(k) ? -1 : 1) + list.length) % list.length])
        active?.focus({ preventScroll: true })
      } else if (k === 'enter' || k === ' ' || k === 'e') {
        const b = list.includes(active) ? active : list[0]
        if (b) run(b.dataset.action)
      } else if (k === 'escape' || k === 'm' || k === 'i') run(k === 'escape' ? 'back' : shortcuts[k])
    }
  })
  addEventListener('keyup', (e) => {
    if (down.delete(e.code || keyName(e))) updateMotion(true)
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) reset()
  })
  bindStick(playing)
  return select
}
