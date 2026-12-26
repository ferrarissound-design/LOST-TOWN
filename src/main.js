import { letter, storm } from './title.js'
import { epilogue } from './epilogue.js'
import { render } from './render.js'
import { createGame, act, step } from './game.js'
import { distance } from './survival.js'
import { announcement } from './tape.js'
import { read, write } from './storage.js'
import { nearestRex, strideTime } from './omens.js'
import { STANDARD, SHORT, fixedClock } from './loop.js'
import { unlock, ambience, sound, silenceTape } from './sound.js'
import { listen, reset, input } from './input.js'
import { $, initHUD, quick, hud, showPanel, showStory, showSave } from './ui.js'

const settings = {
  sound: true,
  effects: 85,
  environment: 65,
  duration: STANDARD,
  crt: false,
  shake: !matchMedia('(prefers-reduced-motion:reduce)').matches,
  ...read('settings'),
}
const ctx = $('scene').getContext('2d', { alpha: false })
let closing,
  state = null,
  page = '',
  mode = 'title',
  last = 0,
  auto = 0,
  rumble = 0,
  roar = 0,
  shake = 0
let notification = '',
  expires = 0
const playing = () => mode === 'play' && !page
const buttons = () => [
  ...document.querySelectorAll(
    (page ? '#panel >' : mode === 'title' ? '#menu' : '#story') + ' button:not(:disabled)',
  ),
]
const select = listen(playing, run, buttons)
const advance = fixedClock((controls, dt) => step(state, controls, dt))
$('panel').addEventListener('input', (e) => {
  const field = e.target.dataset.volume
  if (!['effects', 'environment'].includes(field)) return
  settings[field] = e.target.valueAsNumber
  e.target.nextElementSibling.textContent = settings[field] + '%'
  unlock(settings)
  write(settings, 'settings')
})
$('panel').addEventListener('change', (e) => {
  if (e.target.dataset.volume) sound(e.target.dataset.volume === 'effects' ? 'tick' : 'testWind')
})

function resize() {
  const scale = Math.max(
    1,
    Math.min(5, innerWidth / 290, innerHeight / 234, Math.sqrt((innerWidth * innerHeight) / 134000)),
  )
  ctx.canvas.width = Math.round(innerWidth / scale)
  ctx.canvas.height = Math.round(innerHeight / scale)
  ctx.imageSmoothingEnabled = false
  if (state && mode === 'play') render(ctx, state)
}
function options() {
  document.body.classList.toggle('crt', settings.crt)
  quick(settings)
}
function panel(id = '') {
  // Hidden inputs can keep focus until the browser paints the next frame.
  if ($('panel').contains(document.activeElement)) document.activeElement.blur()
  if (page === 'dialog') silenceTape()
  page = id
  for (const key of ['title', 'hud', 'quick', 'story']) $(key).inert = !!page
  reset()
  showPanel(id, state, settings)
  select(buttons()[0])
}
function screen(id) {
  mode = id
  closing = null
  $('scene').hidden = $('hud').hidden = id !== 'play'
  $('quick').hidden = $('title').hidden = id !== 'title'
  $('story').hidden = true
  if (id === 'title') {
    state = null
    showSave(read())
  } else if (id === 'play') {
    render(ctx, state)
    hud(state, '')
  } else showStory(state.ending)
  if (id === 'end') closing = epilogue(state)
  if (id === 'play') {
    rumble = -1
    lastThreat = 0
    lastCycle = -1
    roar = state.time + 6
    shake = 0
  }
  expires = 0
  panel()
}
function notify(text) {
  notification = text
  expires = performance.now() + 2300
}
function save(show = false) {
  const ok = write(state)
  if (!ok || show) notify(ok ? 'セーブしました' : '保存できません。ブラウザの空き容量と設定をご確認ください')
  auto = state.time + 30
  return ok
}
function flash(color = '#8fffee') {
  if (!settings.shake) return
  $('flash').animate(
    [
      { background: color, opacity: 0.76 },
      { background: color, opacity: 0 },
    ],
    { duration: 720 },
  )
}
function drain() {
  for (const effect of state.events.splice(0)) {
    sound(effect)
    if (effect === 'hurt') {
      shake = 5
      flash('#af1a23')
    }
    if (effect === 'scan' || effect === 'rewind') flash()
  }
  if (state.ending && mode !== 'end') {
    screen('end')
    save()
  } else if (state.dialog && !page) panel('dialog')
}
function run(action) {
  unlock(settings)
  if (['sound', 'crt', 'shake', 'duration'].includes(action)) {
    if (action === 'duration') settings.duration = settings.duration === STANDARD ? SHORT : STANDARD
    else settings[action] = !settings[action]
    unlock(settings)
    write(settings, 'settings')
    options()
    if (page === 'settings') {
      panel('settings')
      select(buttons().find((b) => b.dataset.action === action))
    }
    sound('tick')
    return
  }
  if (action === 'full') {
    const result = document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    result.catch(() => notify('全画面表示は利用できません'))
    return
  }
  if (action === 'back' || (page === action && ['map', 'bag'].includes(action))) {
    if (!page) return
    if (page === 'dialog') {
      act(state, 'close')
      save()
    }
    return panel(mode === 'play' && ['settings', 'help', 'records'].includes(page) ? 'pause' : '')
  }
  if (page === 'dialog' && !state.dialog.choices.some((a) => a.action === action)) return
  if (['settings', 'help', 'records', 'pause', 'bag', 'map'].includes(action)) {
    if (!['play', 'title'].includes(mode) || (mode === 'title' && !['help', 'settings'].includes(action)))
      return
    sound('tick')
    panel(action)
    return
  }
  switch (action) {
    case 'new':
      if (read()) return panel('overwrite')
      return run('start')
    case 'start':
      state = createGame(null, settings.duration)
      sound('tape')
      screen('intro')
      render(ctx, state)
      return
    case 'begin':
      silenceTape()
      sound('rewind')
      flash()
      screen('play')
      save()
      return
    case 'load':
      state = read()
      if (!state) return notify('セーブを読み込めません')
      auto = state.time + 30
      screen(state.ending ? 'end' : 'play')
      if (state.dialog) panel('dialog')
      return
    case 'save':
      save(true)
      return
    case 'return':
      if (save()) screen('title')
      else panel('discard')
      return
    case 'discard':
      screen('title')
      return
  }
  if (!state) return
  if (page) panel()
  const loop = state.memory.loop
  act(state, action, settings.duration)
  if (loop !== state.memory.loop) screen('play')
  drain()
  save()
}

let lastThreat = 0,
  lastCycle = -1
function danger() {
  const p = state.player
  const rex = nearestRex(state)
  let threat
  if (!p.room && !p.hidden && !state.sheltered) {
    threat = state.dinos.find(
      (d) =>
        !d.gone &&
        d.target === 'player' &&
        (d.state === 'chase' || d.state === 'attack') &&
        distance(p, d) < 165,
    )
  }
  if (threat && state.time >= lastThreat) {
    sound(threat.type)
    lastThreat = state.time + 5
    const hints = (state.hints ??= {})
    if (!hints.chase) {
      hints.chase = true
      notify('持ち物の空き缶で音を立てて、茂みや屋内へ')
    }
  }
  if (rex) {
    const stride = strideTime(rex.d)
    const beat = Math.floor(state.time / stride) * stride
    if (beat > rumble && state.time - beat < 0.13) {
      rumble = beat
      shake = rex.dist < 95 ? 3 : rex.dist < 185 ? 1 : 0
      sound('quake', 1 - (0.64 * rex.dist) / 260)
    }
  } else if (!p.room && state.time >= roar) {
    sound('roar')
    roar = state.time + 26 + Math.random() * 23
  }
  const pa = announcement(state)
  if (pa && pa.cycle !== lastCycle) {
    lastCycle = pa.cycle
    const level = p.room ? (p.room === 'school' ? 0.6 : 0) : 1 - distance(p, pa.source) / 540
    if (level > 0) sound('intercom', level)
  }
  ambience(p.room, state.time % 100 < 60, !!rex || !!threat, false)
  $('hud').classList.toggle('danger', !!threat || p.hp < 25)
  return threat
    ? '追跡中！'
    : !p.room && state.memory.dangers.some((m) => m.loop < state.memory.loop && distance(m, p) < 75)
      ? '襲撃の記憶'
      : ''
}
let drawTime = 0
function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000)
  last = now
  if (closing && now - drawTime > 50) {
    closing(now / 1000)
    drawTime = now
  }
  if (mode === 'title' && now - drawTime > 41) {
    storm($('weather'), now / 1000)
    drawTime = now
  }
  if (playing()) {
    advance(elapsed, input)
    drain()
    if (playing()) {
      const threat = danger()
      render(ctx, state, settings.shake ? shake : 0)
      shake = Math.max(0, shake - elapsed * 18)
      hud(state, threat)
      if (state.time > auto) save()
    }
  }
  if (!playing()) ambience(null, false, false, true)
  const text = now < expires ? notification : playing() ? state.toast?.text : ''
  $('toast').hidden = !text
  if (text && $('toast').textContent !== text) $('toast').textContent = text
  requestAnimationFrame(frame)
}

letter($('logo'))
initHUD()
options()
resize()
screen('title')
addEventListener('resize', resize)
addEventListener('blur', () => {
  reset()
  if (playing()) {
    save()
    panel('pause')
  }
})
addEventListener('pagehide', () => {
  if (state && mode === 'play') save()
})
requestAnimationFrame(frame)
