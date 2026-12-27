import test from 'node:test'
import assert from 'node:assert/strict'
import { isDanger, spawnDinos, updateDinos } from '../src/dinos.js'
import { act, createGame, step } from '../src/game.js'
import { pathTo } from '../src/routes.js'
import { building, distance } from '../src/survival.js'
import { blocked, park, rooms } from '../src/world.js'
import { strideTime } from '../src/omens.js'

function scene(...types) {
  const animals = spawnDinos()
  const dinos = types.map((type, i) => {
    const index = animals.findIndex((d) => d.type === type)
    const [d] = animals.splice(index, 1)
    return { ...d, id: i, x: 690 + i * 40, y: 719, tx: 790, ty: 719, think: 0, vx: 1 }
  })
  return {
    dinos,
    player: { x: 790, y: 719 },
    noises: [],
    barricades: [],
    hits: [],
    time: 0,
  }
}

function run(s, sec) {
  for (let i = 0; i < Math.round(sec * 60); i++) {
    s.time += 1 / 60
    updateDinos(s, 1 / 60, (n) => s.hits.push(n))
  }
}

test('六種が出現し、初期座標に衝突はない', () => {
  const dinos = spawnDinos()
  assert.equal(new Set(dinos.map((d) => d.type)).size, 6)
  for (const d of dinos) assert.equal(blocked(d.x, d.y), false, d.type)
})

test('建物で視界が遮られ、しゃがむと索敵範囲が狭まる', () => {
  const s = scene('rex')
  const d = s.dinos[0]
  s.player.crouch = true
  run(s, 0.1)
  assert.equal(d.state, 'wander')
  Object.assign(d, { x: 790, y: 559, vy: 1, vx: 0 })
  Object.assign(s.player, { x: 790, y: 683, crouch: false })
  run(s, 0.2)
  assert.notEqual(d.state, 'chase')
})

test('発見から追跡、姿を隠すと捜索に移行する', () => {
  const s = scene('raptor')
  run(s, 0.2)
  assert.equal(s.dinos[0].state, 'chase')
  s.player.hidden = true
  run(s, 0.2)
  assert.equal(s.dinos[0].state, 'search')
  run(s, 4)
  assert.deepEqual(s.hits, [])
  assert.equal(s.dinos[0].alert, 0)
})

test('車で目覚め、視界に入った後でも空き缶に誘導できる', () => {
  const s = scene('rex')
  const d = s.dinos[0]
  d.state = 'rest'
  s.player.x = 450
  run(s, 0.2)
  assert.equal(d.state, 'rest')
  s.noises.push({ ...s.player, kind: 'car', r: 300, ttl: 1 })
  run(s, 0.2)
  assert.equal(d.state, 'investigate')
  assert.equal(d.tx, 450)
  s.player.x = 580
  run(s, 0.2)
  assert.equal(d.state, 'chase')
  s.noises.push({ x: 840, y: 719, kind: 'lure', r: 240, ttl: 4 })
  run(s, 0.3)
  assert.equal(d.state, 'investigate')
  assert.equal(d.tx, 840)
})

test('攻撃予備動作の後にだけダメージが入る。バリケードが身代わりになる', () => {
  for (const guarded of [true, false]) {
    const s = scene('rex')
    s.player.x = 720
    if (guarded) s.barricades.push({ ...s.player, hp: 3 })
    run(s, 0.25)
    assert.equal(s.dinos[0].state, 'attack')
    assert.deepEqual(s.hits, [])
    run(s, 0.5)
    assert.deepEqual(s.hits, guarded ? [] : [46])
    if (guarded) assert.equal(s.barricades[0].hp, 2)
  }
})

test('草食種は中立。トリケラトプスだけが接近した走者に反撃する', () => {
  for (const type of ['trike', 'brachio']) {
    const s = scene(type)
    s.player.x = 730
    run(s, 0.5)
    assert.equal(isDanger(s.dinos[0]), false)
    s.player.running = true
    run(s, 1)
    assert.deepEqual(s.hits, type === 'trike' ? [32] : [])
  }
})

test('群れの死角にいる個体も仲間の警戒に応じて捜索する', () => {
  const s = scene('raptor', 'raptor')
  s.dinos[1].vx = -1
  run(s, 0.03)
  assert.equal(s.dinos[0].state, 'chase')
  assert.equal(s.dinos[1].state, 'search')
  assert.ok(s.dinos[1].alert > 0)
})

test('画面外でも捕食・逃走が進み、再読込後も同じ挙動になる', () => {
  const s = scene('rex', 'compy')
  s.player.room = 'home'
  // Cornered on the west side of the store.
  Object.assign(s.dinos[0], { x: 642, y: 620 })
  Object.assign(s.dinos[1], { x: 693, y: 620 })
  run(s, 0.3)
  assert.equal(s.dinos[0].state, 'chase')
  assert.equal(s.dinos[1].state, 'flee')
  run(s, 4)
  assert.ok(s.dinos[1].gone > 0)
  assert.equal(isDanger(s.dinos[1]), false)
  const copy = JSON.parse(JSON.stringify(s))
  run(s, 40)
  run(copy, 40)
  assert.deepEqual(copy, s)
})

test('散り散りになった群れは、警戒が解けると再び合流しようとする', () => {
  const s = scene('compy', 'compy')
  s.player.room = 'home'
  const follower = s.dinos[1]
  follower.x = 460
  follower.memory = 0
  run(s, 0.4)
  assert.equal(follower.state, 'wander')
  assert.ok(follower.tx > follower.x)
})

test('翼竜はバリケードを越えられるが、室内の住民は襲えない', () => {
  const s = scene('ptera')
  s.player.x = 708
  s.barricades.push({ ...s.player, hp: 3 })
  run(s, 0.5)
  assert.deepEqual(s.hits, [11])
  assert.equal(s.barricades[0].hp, 3)
  s.player.room = 'home'
  run(s, 5)
  assert.deepEqual(s.hits, [11])
})

test('草食恐竜は大型捕食者の足音を察知し、頭を向けてから逃走する', () => {
  for (const type of ['trike', 'brachio']) {
    const s = scene(type, 'rex')
    const [herbivore, rex] = s.dinos
    Object.assign(herbivore, { state: 'rest', face: -1 })
    Object.assign(rex, { x: 887, tx: 662 })
    s.player.hidden = true
    run(s, 0.25)
    assert.equal(herbivore.state, 'watch')
    assert.equal(herbivore.face, 1)
    assert.equal(herbivore.moving, false)
    assert.equal(isDanger(herbivore), false)
    run(s, 1)
    assert.equal(herbivore.state, 'flee')
    assert.equal(herbivore.face, -1)
    assert.ok(herbivore.x < 690)
  }
})

test('休眠中や捕食後に不在のティラノサウルスに反応しない', () => {
  for (const other of [{ state: 'rest' }, { gone: 10 }]) {
    const s = scene('brachio', 'rex')
    Object.assign(s.dinos[1], other)
    s.player.room = 'home'
    run(s, 0.6)
    assert.equal(s.dinos[0].state, 'wander')
  }
})

test('発見直後に捕食者は一旦立ち止まる。旧セーブでも予備動作が働く', () => {
  const s = scene('raptor')
  const d = s.dinos[0]
  delete d.brace
  delete d.pursuit
  run(s, 0.25)
  assert.equal(d.state, 'chase')
  assert.equal(d.x, 690)
  assert.ok(d.brace > 0)
  run(s, 0.25)
  assert.equal(d.brace, 0)
  assert.ok(d.x > 690)
  assert.ok(d.pursuit > 0)
})

test('空き缶は至近距離で始まった噛みつきにも間に合う', () => {
  const s = scene('rex')
  const d = s.dinos[0]
  s.player.x = 720
  run(s, 0.65)
  assert.equal(d.state, 'attack')
  assert.ok(d.strike > 0)
  s.noises.push({ x: 614, y: 719, kind: 'lure', r: 240, ttl: 5 })
  run(s, 0.12)
  assert.equal(d.state, 'investigate')
  assert.equal(d.target, 'lure')
  assert.equal(d.alert, 0)
  assert.equal(d.strike, 0)
  assert.ok(d.x < 690)
  assert.equal(isDanger(d), false)
  assert.deepEqual(s.hits, [])
})

test('自宅の保護中は未発見状態を維持し、保護圏へ逃げ込むと攻撃も回避できる', () => {
  const s = scene('rex')
  const d = s.dinos[0]
  s.player.x = 720
  s.sheltered = true
  run(s, 0.4)
  assert.equal(d.alert, 0)
  s.sheltered = false
  run(s, 0.25)
  assert.equal(d.state, 'attack')
  s.sheltered = true
  run(s, 1)
  assert.deepEqual(s.hits, [])
})

test('攻撃方向を固定し、背後に回避可能。命中時のみ原因と威力を通知する', () => {
  for (const dodge of [true, false]) {
    const s = scene('rex')
    const hits = []
    s.player.x = 720
    run(s, 0.3)
    if (dodge) s.player.x = 665
    for (let i = 0; i < 30; i++) updateDinos(s, 1 / 60, (...args) => hits.push(args))
    assert.deepEqual(hits, dodge ? [] : [[46, 'rex']])
  }
})

test('長く振り切れないときも捕食者が息を整える間に距離を取れる', () => {
  const s = scene('raptor')
  const d = s.dinos[0]
  for (let i = 0; i < 330; i++) {
    s.player.x = d.x + 80
    run(s, 1 / 60)
  }
  assert.equal(d.state, 'search')
  assert.equal(d.alert, 0)
  assert.ok(d.recovery > 0)
  const last = d.x
  run(s, 0.5)
  assert.equal(d.x, last)
})

test('校内放送の陽動音は画面外でも空き缶より遠くの恐竜を引きつける', () => {
  const s = scene('rex')
  s.player.room = 'school'
  const d = s.dinos[0]
  Object.assign(d, { x: park.x - 360, y: 719, state: 'rest' })
  s.noises.push({ ...park, kind: 'lure', r: 240, ttl: 5 })
  run(s, 0.35)
  assert.equal(d.state, 'rest')
  s.noises.push({ ...park, kind: 'lure', r: 480, ttl: 18 })
  run(s, 1)
  assert.equal(d.state, 'investigate')
  assert.equal(d.target, 'lure')
  assert.equal(d.tx, park.x)
  assert.equal(d.ty, park.y)
  assert.equal(d.moving, true)
})

test('ティラノサウルスの手前の脚が、地響きの周期と同時に着地する', () => {
  for (const chase of [false, true]) {
    const s = scene('rex')
    const d = s.dinos[0]
    d.think = 1
    if (chase) Object.assign(d, { state: 'chase', target: 'player' })
    s.time = 4 * strideTime(d)
    updateDinos(s, 1 / 60, () => {})
    assert.ok(Math.abs(d.anim - Math.PI / 2) < 1e-6)
  }
})

test('翼竜は急降下した後その場で連撃せず、獲物を通り過ぎて上昇する', () => {
  const s = scene('ptera')
  s.player.x = 708
  run(s, 2)
  assert.deepEqual(s.hits, [11])
  assert.ok(s.dinos[0].x > s.player.x + 48)
  assert.equal(s.dinos[0].strike, 0)
})

test('学校から公園へ放送を切り替えると、校門前の群れはコンビニを迂回して公園に着く', () => {
  const s = createGame({
    loop: 1,
    records: { lab: '研究施設', park: '公園' },
    pendingCall: { id: 'warning', loop: 1 },
  })
  const walk = (point) => {
    for (let n = 0; n < 1200 && distance(s.player, point) > 1.1; n++) {
      step(s, { x: point.x - s.player.x, y: point.y - s.player.y }, 1 / 60)
    }
    assert.ok(distance(s.player, point) <= 1.1)
  }
  act(s, 'interact')
  walk({ x: 134, y: 70 })
  act(s, 'interact')
  act(s, 'close')
  walk(rooms.home.exit)
  act(s, 'interact')
  const school = building('school')
  for (const p of pathTo(s.player, school.x, school.y).reverse()) walk(p)
  act(s, 'interact')
  walk(s.terminal)
  for (const action of ['interact', 'speaker:listen', 'speaker:park']) act(s, action)
  assert.ok(s.noises.some((n) => n.pa === 'park'))
  const pack = s.dinos.filter((d) => d.type === 'raptor' && distance(d, school) < 150)
  assert.equal(pack.length, 3)
  // A rex also answers the PA, so the pack may flee again after reaching the park.
  const arrived = new Set()
  for (let i = 0; i < 18 * 60; i++) {
    step(s, { x: 0, y: 0 }, 1 / 60)
    for (const d of pack) {
      assert.equal(blocked(d.x, d.y, null, 6), false)
      if (distance(d, park) < 85) arrived.add(d.id)
    }
  }
  assert.equal(arrived.size, pack.length)
})

test('公園に向かう地上の恐竜は体格に合う道を選び、再読み込み後も同じ位置に着く', () => {
  for (const [type, radius, reach] of [
    ['rex', 13, 41],
    ['raptor', 6, 23],
    ['trike', 11, 31],
    ['compy', 3, 11],
  ]) {
    const s = scene(type)
    s.player.room = 'school'
    Object.assign(s.dinos[0], { x: 790, y: 540 })
    s.noises.push({ ...park, kind: 'lure', pa: 'park', r: 480, ttl: 18 })
    run(s, 1)
    const copy = JSON.parse(JSON.stringify(s))
    for (let i = 0; i < 17 * 60; i++) {
      run(s, 1 / 60)
      const [d] = s.dinos
      assert.equal(blocked(d.x, d.y, null, radius), false, type)
    }
    run(copy, 17)
    assert.deepEqual(copy, s)
    assert.ok(distance(s.dinos[0], park) <= reach, type)
  }
})

test('公園への迂回中に空き缶が投げられたら、新しい音源を優先する', () => {
  const s = scene('raptor')
  const [d] = s.dinos
  s.player.hidden = true
  Object.assign(d, { x: 790, y: 540 })
  s.noises.push({ ...park, kind: 'lure', pa: 'park', r: 480, ttl: 18 })
  run(s, 0.4)
  const can = { x: 825, y: 540, kind: 'lure', r: 240, ttl: 5 }
  s.noises.push(can)
  run(s, 1.5)
  assert.ok(distance(d, can) <= 23)
})
