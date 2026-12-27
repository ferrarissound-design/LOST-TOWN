import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame, step, act, prompt, objective, target, terminal, clock } from '../src/game.js'
import { buildings, bushes, rooms, start, blocked } from '../src/world.js'
import { building, damage, distance, move } from '../src/survival.js'
import { pathTo } from '../src/routes.js'

const idle = { x: 0, y: 0 }
const east = { x: 1, y: 0 }
const interact = (s) => act(s, 'interact')
const choose = (s, action) => {
  assert.ok(
    s.dialog?.choices.some((c) => c.action === action),
    action + ' not offered',
  )
  act(s, action)
}
const place = (s, point) => Object.assign(s.player, { x: point.x, y: point.y, room: point.room || null })
function tick(s, seconds, input = idle) {
  for (let i = 0; i < Math.round(seconds * 30); i++) step(s, input, 1 / 30)
}
function quietTown() {
  const s = createGame()
  s.dinos = []
  return s
}

test('movement normalizes diagonal input, slides along walls and prevents tunnelling', () => {
  const s = quietTown()
  tick(s, 1, { x: 1, y: 1 })
  assert.ok(Math.abs(distance(start, s.player) - 62) < 0.01)
  place(s, start)
  move(s.player, 25, -200)
  assert.ok(s.player.x > start.x + 24)
  assert.ok(s.player.y >= building('home').y - 5)
  assert.equal(blocked(s.player.x, s.player.y), false)
})

test('dash uses stamina and makes noise, crouch is silent, bushes prevent moving and damage', () => {
  const s = quietTown()
  tick(s, 0.5, { ...east, dash: true })
  assert.ok(s.player.stamina < 100)
  assert.equal(s.noises.at(-1).r, 132)
  act(s, 'crouch')
  tick(s, 0.8, { ...east, dash: true })
  assert.equal(s.player.running, false)
  assert.equal(s.noises.length, 0)
  place(s, bushes[0])
  interact(s)
  assert.ok(s.player.hidden)
  tick(s, 4, east)
  assert.equal(distance(s.player, bushes[0]), 0)
  damage(s, 20)
  assert.equal(s.player.hp, 100)
  interact(s)
  damage(s, 20)
  assert.equal(s.player.hp, 80)
})

test('all doors, exits and supply points are accessible; opening a cache twice never grants twice', () => {
  const s = createGame()
  for (const b of buildings) {
    const room = rooms[b.id]
    assert.ok(!blocked(b.x, b.y))
    assert.ok(!blocked(room.exit.x, room.exit.y, b.id))
    assert.ok(!blocked(room.loot.x, room.loot.y, b.id))
    place(s, b)
    assert.match(prompt(s), /入る/)
    interact(s)
    assert.equal(s.player.room, b.id)
    assert.equal(distance(s.player, room.exit), 0)
    place(s, { ...room.loot, room: b.id })
    interact(s)
    if (s.dialog) choose(s, 'close')
    const inventory = { ...s.inventory }
    assert.equal(s.loot.find((l) => l.id === b.id).taken, true)
    interact(s)
    assert.deepEqual(s.inventory, inventory)
    place(s, { ...room.exit, room: b.id })
    interact(s)
    assert.equal(s.player.room, null)
    assert.equal(distance(s.player, b), 0)
  }
})

test('inventory checks preconditions, heals, places barricades and throws distractions', () => {
  const s = quietTown()
  act(s, 'use:med')
  assert.equal(s.inventory.med, 1)
  s.player.hp = 25
  act(s, 'use:med')
  assert.equal(s.inventory.med, 0)
  assert.equal(s.player.hp, 85)
  act(s, 'use:board')
  assert.equal(s.barricades[0].hp, 3)
  act(s, 'use:lure')
  const lure = s.noises.at(-1)
  assert.equal(lure.kind, 'lure')
  assert.ok(distance(s.player, lure) >= 100)
  tick(s, 5.1)
  assert.equal(s.noises.length, 0)
  Object.assign(s.inventory, { battery: 1, armor: 1, water: 1 })
  act(s, 'use:battery')
  assert.equal(s.player.battery, 100)
  act(s, 'use:armor')
  damage(s, 40)
  assert.equal(s.player.hp, 73)
  assert.equal(s.player.armor, 2)
  s.player.stamina = 0
  act(s, 'use:water')
  assert.equal(s.player.stamina, 100)
})

test('driving, fuel, automatic exit and refuelling', () => {
  const s = quietTown()
  const car = s.cars[0]
  place(s, car)
  interact(s)
  assert.ok(s.player.driving)
  tick(s, 1, east)
  assert.ok(car.x > 600)
  assert.equal(s.player.x, car.x)
  assert.equal(s.noises.at(-1).kind, 'car')
  car.fuel = 0.1
  tick(s, 0.2, east)
  assert.equal(s.player.driving, false)
  s.inventory.fuel = 1
  act(s, 'use:fuel')
  assert.equal(car.fuel, 100)
})

test('residents gather extra supplies, call for help and seek shelter on their own', () => {
  const s = quietTown()
  tick(s, 100)
  assert.ok(s.npcs.every((n) => n.called && n.gathered))
  const clerk = s.npcs[0]
  place(s, clerk)
  interact(s)
  choose(s, 'save:clerk')
  assert.ok(s.inventory.battery)
  place(s, start)
  tick(s, 220)
  for (const n of s.npcs.slice(1)) {
    assert.equal(n.state, 'shelter')
    assert.ok(distance(n, building('school')) < 75)
  }
})

test('a resident flees an approaching carnivore', () => {
  const s = createGame()
  const n = s.npcs[0]
  const d = s.dinos[0]
  Object.assign(d, { x: n.x - 65, y: n.y })
  const x = n.x
  tick(s, 0.2)
  assert.equal(n.state, 'flee')
  assert.ok(n.x > x)
  assert.ok(s.noises.some((noise) => noise.kind === 'scream'))
})

test('save round-trip preserves play state, including AI decisions and dialogue', () => {
  const s = createGame()
  tick(s, 6)
  place(s, s.npcs[0])
  interact(s)
  const restored = JSON.parse(JSON.stringify(s))
  const now = restored.time
  tick(restored, 2, east)
  assert.equal(restored.time, now)
  for (const state of [s, restored]) {
    choose(state, 'save:clerk')
    tick(state, 1, east)
  }
  assert.deepEqual(JSON.parse(JSON.stringify(s)), JSON.parse(JSON.stringify(restored)))
})

function scan(s, index) {
  place(s, s.anomalies[index])
  interact(s)
  assert.ok(s.dialog)
}
function save(s, id) {
  place(
    s,
    s.npcs.find((n) => n.id === id),
  )
  interact(s)
  choose(s, 'save:' + id)
}

test('rewind resets the world but keeps evidence; prior contacts enable early broadcast', () => {
  const s = createGame()
  save(s, 'nurse')
  scan(s, 0)
  choose(s, 'close')
  s.time = 60
  s.player.hp = 1
  act(s, 'use:board')
  act(s, 'rewind')
  choose(s, 'confirm')
  assert.equal(s.memory.loop, 2)
  assert.ok(s.anomalies[0].scanned)
  assert.equal(target(s).id, 'forest')
  assert.equal(s.time, 0)
  assert.equal(s.barricades.length, 0)
  assert.equal(s.inventory.med, 1)
  assert.equal(s.player.hp, 100)
  assert.ok(!s.npcs.some((n) => n.rescued))
  place(s, terminal)
  interact(s)
  choose(s, 'broadcast')
  assert.ok(s.npcs.find((n) => n.id === 'nurse').rescued)
})

test('five endings require their respective decisions and persist across restarts', () => {
  const s = createGame()
  scan(s, 2)
  act(s, 'end:solo')
  assert.equal(s.ending, null)
  choose(s, 'close')
  scan(s, 0)
  choose(s, 'close')
  scan(s, 2)
  choose(s, 'end:solo')
  assert.equal(s.ending.id, 'solo')
  act(s, 'again')
  save(s, 'officer')
  place(s, terminal)
  interact(s)
  choose(s, 'end:stay')
  act(s, 'again')
  save(s, 'nurse')
  save(s, 'tech')
  scan(s, 1)
  choose(s, 'close')
  scan(s, 2)
  choose(s, 'end:rescue')
  act(s, 'again')
  s.player.hp = 0
  step(s, idle, 1 / 30)
  assert.equal(s.ending.id, 'failure')
  act(s, 'again')
  assert.match(objective(s), /阻止/)
  place(s, terminal)
  interact(s)
  choose(s, 'end:true')
  assert.deepEqual(s.memory.endings, ['solo', 'stay', 'rescue', 'failure', 'true'])
})

// Walk the same simulation used in the browser. No coordinate edits, direct
// mutations of progress, skipped time, or disabled threats on this route.
function followGuidance(s, hz) {
  const goal = target(s)
  const route = s.player.room ? [goal] : pathTo(s.player, goal.x, goal.y).reverse()
  assert.ok(route.length > 0)
  for (const point of route) {
    for (let i = 0; i < 20 * hz && distance(point, s.player) > 1.1; i++) {
      step(s, { x: point.x - s.player.x, y: point.y - s.player.y }, 1 / hz)
    }
    assert.ok(distance(point, s.player) <= 1.1)
  }
  interact(s)
}

for (const hz of [30, 60])
  test('normal movement from home to the true ending through a complete rewind at ' + hz + ' Hz', () => {
    const s = createGame()
    followGuidance(s, hz) // park
    choose(s, 'close')
    followGuidance(s, hz) // forest
    choose(s, 'close')
    followGuidance(s, hz) // enter lab
    followGuidance(s, hz) // receiver
    choose(s, 'close')
    followGuidance(s, hz) // exit lab
    for (let i = 0; i < 4 && !s.dialog; i++) followGuidance(s, hz) // locate engineer
    choose(s, 'save:tech')
    assert.match(objective(s), /巻き戻す/)
    act(s, 'rewind')
    choose(s, 'confirm')
    followGuidance(s, hz) // school
    followGuidance(s, hz) // PA
    choose(s, 'end:true')
    assert.equal(s.ending.id, 'true')
    assert.equal(s.memory.loop, 2)
  })

test('full 12-minute cycle keeps simulation data bounded and ends in collapse', (t) => {
  const s = createGame(null, 720)
  assert.equal(clock(s), 22 * 60 + 17)
  interact(s)
  assert.equal(s.player.room, 'home')
  const before = performance.now()
  tick(s, 330)
  act(s, 'use:food')
  tick(s, 390.1)
  t.diagnostic('21603 simulation steps in ' + Math.round(performance.now() - before) + ' ms')
  assert.equal(s.ending.id, 'failure')
  assert.ok(s.time >= 720)
  assert.ok(JSON.stringify(s).length < 100000)
  assert.ok(s.events.length <= 24 && s.noises.length < 20)
})

test('diary transcriptions persist, while the supply cache resets', () => {
  const s = createGame()
  place(s, { ...rooms.home.loot, room: 'home' })
  interact(s)
  assert.match(s.dialog.title, /留守番電話/)
  choose(s, 'close')
  act(s, 'rewind')
  choose(s, 'confirm')
  assert.match(s.memory.records.home, /明日/)
  assert.ok(!s.loot.find((l) => l.id === 'home').taken)
  place(s, { ...rooms.home.loot, room: 'home' })
  interact(s)
  assert.equal(s.dialog, null)
  assert.ok(s.inventory.food > 1)
})

test('saving while driving or during evacuation preserves all numeric values and decisions', () => {
  const s = createGame()
  place(s, s.cars[0])
  interact(s)
  tick(s, 2, east)
  const roundTrip = (state) =>
    JSON.parse(
      JSON.stringify(state, (key, value) => {
        if (typeof value === 'number') assert.ok(Number.isFinite(value), key)
        return value
      }),
    )
  let restored = roundTrip(s)
  for (const state of [s, restored]) {
    tick(state, 1, { x: 0, y: 1 })
    interact(state)
    place(state, building('home'))
    interact(state)
    tick(state, 260)
  }
  assert.deepEqual(roundTrip(s), roundTrip(restored))
  restored = roundTrip(s)
  tick(s, 18)
  tick(restored, 18)
  assert.deepEqual(roundTrip(s), roundTrip(restored))
})

test('preventing transfer requires evidence prepared before the current loop', () => {
  const s = createGame()
  act(s, 'rewind')
  choose(s, 'confirm')
  save(s, 'tech')
  for (let i = 0; i < 3; i++) {
    scan(s, i)
    choose(s, 'close')
  }
  place(s, terminal)
  interact(s)
  assert.ok(!s.dialog.choices.some((c) => c.action === 'end:true'))
  assert.match(s.dialog.text, /巻き戻そう/)
  choose(s, 'close')
  act(s, 'rewind')
  choose(s, 'confirm')
  place(s, terminal)
  interact(s)
  choose(s, 'end:true')
  assert.equal(s.ending.id, 'true')
})

test('attack sites persist as bounded, deduplicated warnings across loops', () => {
  const s = quietTown()
  for (let i = 0; i < 20; i++) {
    s.player.x = 90 + i * 80
    s.player.invulnerable = 0
    damage(s, 1)
  }
  s.player.invulnerable = 0
  damage(s, 1)
  act(s, 'rewind')
  choose(s, 'confirm')
  assert.equal(s.memory.dangers.length, 12)
  assert.equal(s.memory.dangers.at(-1).x, 1610)
  assert.equal(s.memory.dangers.at(-1).loop, 1)
  assert.equal(s.player.hp, 100)
})

test('the notebook remembers nearby animals across a rewind', () => {
  const s = createGame()
  place(s, s.dinos[0])
  tick(s, 0.2)
  assert.equal(s.memory.sightings.rex, true)
  act(s, 'rewind')
  choose(s, 'confirm')
  assert.equal(s.memory.sightings.rex, true)
})

test('近くに車が複数あるときは乗車中の車、徒歩では最寄りの車に給油する', () => {
  const s = quietTown()
  const [left, right] = s.cars
  left.x = right.x - 35
  left.y = right.y
  s.inventory.fuel = 3
  place(s, right)
  interact(s)
  assert.equal(s.player.car, 1)
  act(s, 'use:fuel')
  assert.deepEqual(
    s.cars.map((c) => c.fuel),
    [42, 100],
  )
  act(s, 'use:fuel')
  assert.equal(s.inventory.fuel, 2)
  assert.match(s.toast.text, /満タン/)
  interact(s)
  right.fuel = 5
  s.player.x -= 7
  act(s, 'use:fuel')
  assert.deepEqual(
    s.cars.map((c) => c.fuel),
    [42, 100],
  )
  place(s, left)
  act(s, 'use:fuel')
  assert.equal(left.fuel, 100)
  assert.equal(s.inventory.fuel, 0)
})

test('短時間の乗降を繰り返しても無敵時間を更新しない。通常の降車では保護を付ける', () => {
  const s = createGame()
  // Use the second loop so protection near home doesn't affect the result.
  act(s, 'rewind')
  choose(s, 'confirm')
  place(s, s.cars[0])
  s.dinos = []
  tick(s, 5)
  for (let i = 0; i < 10; i++) {
    interact(s)
    tick(s, 0.4)
    interact(s)
    tick(s, 0.4)
  }
  assert.equal(s.player.invulnerable, 0)
  damage(s, 18)
  assert.equal(s.player.hp, 82)
  interact(s)
  interact(s)
  assert.equal(s.player.invulnerable, 1.8)
  interact(s)
  tick(s, 2.2)
  interact(s)
  assert.equal(s.player.invulnerable, 1)
  tick(s, 1.1)
  assert.equal(s.player.invulnerable, 0)
})
