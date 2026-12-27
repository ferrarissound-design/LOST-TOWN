import assert from 'node:assert/strict'
import test from 'node:test'
import { act, createGame } from '../src/game.js'
import { doorInput, input, listen, reset } from '../src/input.js'
import { building, changeRoom, distance, interactionHint, nearby, travel } from '../src/survival.js'
import { blocked, phones, rooms } from '../src/world.js'

const idle = { x: 0, y: 0 }
const down = { x: 0, y: 1 }
const close = (n, expected) => assert.ok(Math.abs(n - expected) < 0.00001, n + ' vs ' + expected)

test('all entrances support a wide approach, E exits, and walking through the threshold', () => {
  const s = createGame()
  for (const id of Object.keys(rooms)) {
    const door = building(id)
    // The parked car is directly south of the gas station.
    s.player.x = door.x + (id === 'gas' ? 35 : 0)
    s.player.y = door.y + (id === 'gas' ? 0 : 35)
    assert.equal(nearby(s).point.id, id)
    act(s, 'interact')
    assert.equal(s.player.room, id)
    act(s, 'interact')
    assert.equal(s.player.room, null)
    act(s, 'interact')
    travel(s, idle, 1 / 60)
    for (let i = 0; i < 6; i++) travel(s, down, 1 / 60)
    assert.equal(s.player.room, null)
    assert.ok(distance(door, s.player) < 5)
  }
})

test('holding down while entering never bounces out, nor does walking against a side wall', () => {
  const s = createGame()
  travel(s, down, 1 / 60)
  act(s, 'interact')
  for (let i = 0; i < 60; i++) travel(s, down, 1 / 60)
  assert.equal(s.player.room, 'home')
  travel(s, idle, 1 / 60)
  const exit = rooms.home.exit
  s.player.x = exit.x - 30
  travel(s, down, 1 / 60)
  assert.equal(s.player.room, 'home')
  s.player.x = exit.x - 10
  travel(s, down, 1 / 60)
  assert.equal(s.player.room, null)
})

test('phones are reachable from the floor in both rooms, and misses give directions', () => {
  const s = createGame()
  const home = building('home')
  s.player.x = home.x
  s.player.y = home.y + 50
  assert.equal(nearby(s), undefined)
  assert.match(interactionHint(s), /自宅.+上/)
  for (const id of ['home', 'lab']) {
    changeRoom(s, id)
    const phone = phones[id]
    Object.assign(s.player, { x: phone.x, y: phone.y + 40 })
    assert.ok(!blocked(s.player.x, s.player.y, id))
    assert.equal(nearby(s).kind, 'phone')
  }
})

test('resource drain follows loop duration, preserving legacy rates and movement speed', () => {
  for (const duration of [undefined, 720, 1800]) {
    const s = createGame()
    if (duration) s.duration = duration
    else delete s.duration
    const ratio = duration === 1800 ? 0.4 : 1
    s.player.y = 719 - 62
    const start = { ...s.player }
    for (let i = 0; i < 60; i++) travel(s, down, 1 / 60)
    close(distance(start, s.player), 62)
    close(s.player.hunger, 100 - 0.24 * ratio)
    close(s.player.battery, 100 - 0.42 * ratio)
    for (let i = 0; i < 60; i++) travel(s, { x: 1, y: 0, dash: true }, 1 / 60)
    close(s.player.x - start.x, 110)
    close(s.player.hunger, 100 - (0.24 + 0.47) * ratio)
  }
})

// Exercise the handlers without relying on the machine's IME or event timing.
function controls(t) {
  const stick = {
    firstChild: { style: {} },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }),
    setPointerCapture() {},
  }
  const dash = { classList: { add() {}, remove() {} }, setPointerCapture() {} }
  const events = {}
  const register = (name, fn) => (events[name] ??= []).push(fn)
  const fire = (type, values) => {
    for (const fn of events[type]) {
      fn({ type, target: { matches: () => false, closest: () => null }, preventDefault() {}, ...values })
    }
  }
  const { document, addEventListener } = globalThis
  globalThis.addEventListener = register
  globalThis.document = { addEventListener: register, getElementById: (id) => ({ stick, dash })[id] }
  const actions = []
  listen(
    () => true,
    (action) => actions.push(action),
    () => [],
  )
  t.after(() => {
    reset()
    Object.assign(globalThis, { document, addEventListener })
  })
  return { stick, dash, fire, actions }
}

test('IME events use the same physical key on press and release; sliders retain navigation', (t) => {
  const { fire, actions } = controls(t)
  fire('keydown', { key: 'Process', code: 'KeyW' })
  fire('keydown', { key: 'Process', code: 'KeyE' })
  fire('keydown', { key: 'Shift', code: 'ShiftLeft' })
  fire('keydown', { key: 'Shift', code: 'ShiftRight' })
  fire('keyup', { key: 'Shift', code: 'ShiftLeft' })
  assert.deepEqual(input(0.1), { x: 0, y: -1, dash: true })
  assert.deepEqual(actions, ['interact'])
  fire('keyup', { key: 'ｗ', code: 'KeyW' })
  fire('keyup', { key: 'Shift', code: 'ShiftRight' })
  const target = { matches: (selector) => selector.includes('input') }
  fire('keydown', { key: 'ArrowDown', code: 'ArrowDown', target })
  assert.deepEqual(input(), { ...idle, dash: false })
})

test('a tiny swipe or fast key press completes one short step and never drifts', (t) => {
  const { stick, fire } = controls(t)
  const s = createGame()
  const start = s.player.x
  stick.onpointerdown({ button: 0, pointerId: 1, clientX: 50, clientY: 50 })
  stick.onpointermove({ pointerId: 1, clientX: 56, clientY: 50 })
  fire('pointerup', { pointerId: 1 })
  travel(s, input(0.01), 0.01)
  close(s.player.x - start, 62 * 0.065)
  assert.deepEqual(input(), { ...idle, dash: false })
  fire('keydown', { key: 'a', code: 'KeyA' })
  fire('keyup', { key: 'a', code: 'KeyA' })
  travel(s, input(0.02), 0.02)
  close(s.player.x, start)
  assert.deepEqual(input(), { ...idle, dash: false })
})

test('unrelated fingers cannot override or release an active stick and dash', (t) => {
  const { stick, dash, fire } = controls(t)
  stick.onpointerdown({ button: 0, pointerId: 1, clientX: 90, clientY: 52 })
  dash.onpointerdown({ button: 0, pointerId: 2 })
  stick.onpointerdown({ button: 0, pointerId: 3, clientX: 10, clientY: 50 })
  fire('lostpointercapture', { pointerId: 3 })
  assert.deepEqual(input(), { x: 1, y: 0, dash: true })
  fire('pointercancel', { pointerId: 1 })
  assert.deepEqual(input(), { ...idle, dash: true })
  fire('pointerup', { pointerId: 2 })
  assert.deepEqual(input(), { ...idle, dash: false })
})

test('a secondary touch activates E once even with a compatibility click', (t) => {
  const { stick, fire, actions } = controls(t)
  const button = { dataset: { action: 'interact' } }
  const target = { closest: () => button }
  stick.onpointerdown({ button: 0, pointerId: 1, clientX: 50, clientY: 50 })
  fire('pointerup', { pointerType: 'touch', pointerId: 2, target, timeStamp: 1 })
  fire('click', { target, detail: 1, timeStamp: 20 })
  assert.deepEqual(actions, ['interact'])
  fire('pointerup', { pointerId: 1, clientX: 50, clientY: 60 })
  assert.ok(input().y > 0)
  assert.deepEqual(input(), { ...idle, dash: false })
})

test('downward movement that starts just before entry cannot trigger the exit', (t) => {
  const { fire, stick } = controls(t)
  const key = { code: 'KeyS', key: 's' }
  for (const device of ['keyboard', 'stick']) {
    const press = () =>
      device === 'keyboard'
        ? fire('keydown', key)
        : stick.onpointerdown({ button: 0, pointerId: 1, clientX: 50, clientY: 85 })
    const release = () => (device === 'keyboard' ? fire('keyup', key) : fire('pointerup', { pointerId: 1 }))
    for (const held of [true, false]) {
      const s = createGame()
      press()
      if (!held) release()
      act(s, 'interact')
      doorInput(s.player)
      // Simulate entering before the first movement tick, then releasing.
      for (let i = 0; i < 8; i++) travel(s, input(), 1 / 60)
      if (held) release()
      travel(s, input(), 1 / 60)
      assert.equal(s.player.room, 'home')
      press()
      release()
      travel(s, input(), 1 / 60)
      assert.equal(s.player.room, null)
    }
  }
})
