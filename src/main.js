import { letter, storm } from './title.js'
import { epilogue } from './epilogue.js'
import { render } from './render.js'
import { createGame, act, step } from './game.js'
import { distance } from './survival.js'
import { read, write } from './storage.js'
import { unlock, ambience, sound } from './sound.js'
import { listen, reset, input } from './input.js'
import { $, initHUD, quick, hud, showPanel, showStory } from './ui.js'

const settings = {
  sound: true,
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
    document.querySelector('#menu [data-action=load]').disabled = !read()
  } else if (id === 'play') {
    render(ctx, state)
    hud(state, '')
  } else showStory(state.ending)
  if (id === 'end') closing = epilogue(state)
  if (id === 'play') {
    rumble = state.time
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
  unlock(settings.sound)
  if (action === 'sound' || action === 'crt' || action === 'shake') {
    settings[action] = !settings[action]
    unlock(settings.sound)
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
      state = createGame()
      sound('radio')
      screen('intro')
      render(ctx, state)
      return
    case 'begin':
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
  act(state, action)
  if (loop !== state.memory.loop) screen('play')
  drain()
  save()
}

function danger() {
  const p = state.player
  let danger = false
  if (!p.room) {
    for (const d of state.dinos) {
      if (d.gone > 0) continue
      const dist = distance(p, d)
      if (d.alert > 0 && dist < 150 && ['chase', 'attack'].includes(d.state)) danger = true
      if (d.type === 'rex' && dist < 185 && d.moving && state.time >= rumble) {
        shake = dist < 95 ? 3 : 1
        rumble = state.time + 0.68
        sound('quake')
      }
    }
    if (state.time >= roar) {
      sound('roar')
      roar = state.time + 26 + Math.random() * 23
    }
  }
  $('hud').classList.toggle('danger', danger || p.hp < 25)
  return danger
    ? '追跡中！'
    : !p.room && state.memory.dangers.some((m) => m.loop < state.memory.loop && distance(m, p) < 75)
      ? '襲撃の記憶'
      : ''
}

let drawTime = 0,
  ambientLevel = 0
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
    const movement = input()
    const steps = Math.ceil(elapsed * 60)
    for (let i = 0; i < steps; i++) step(state, movement, elapsed / steps)
    drain()
    if (playing()) {
      const threat = danger()
      render(ctx, state, settings.shake ? shake : 0)
      shake = Math.max(0, shake - elapsed * 18)
      hud(state, threat)
      if (state.time > auto) save()
    }
  }
  const level = playing() && !state.player.room ? (state.time % 100 < 60 ? 0.09 : 0.025) : 0
  if (ambientLevel !== level) {
    ambience(level)
    ambientLevel = level
  }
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
