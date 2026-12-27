import test from 'node:test'
import assert from 'node:assert/strict'
import { createGame } from '../src/game.js'
import { openSave, read, saveKey, write } from '../src/storage.js'

function mockStorage(t) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const slots = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (k) => slots.get(k) ?? null, setItem: (k, v) => slots.set(k, v) },
  })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor)
    else delete globalThis.localStorage
  })
  return slots
}

test('同じ周回・時刻でも、他のタブで更新された記録を上書きしない', (t) => {
  const slots = mockStorage(t)
  const initial = createGame()
  delete initial.duration
  write(initial)
  const a = openSave(),
    b = openSave()
  assert.equal(a.data.duration, 720)
  b.data.memory.records.home = '留守番電話'
  assert.equal(b.save(b.data), 'ok')
  const saved = slots.get(saveKey)
  assert.equal(a.stale, true)
  assert.equal(read().memory.records.home, '留守番電話')
  a.data.inventory.food = 0
  assert.equal(a.save(a.data), 'conflict')
  assert.equal(slots.get(saveKey), saved)
  assert.equal(b.stale, false)
  assert.equal(b.save(b.data), 'ok')
  const latest = openSave()
  latest.data.player.light = false
  assert.equal(latest.save(latest.data), 'ok')
  assert.equal(b.save(b.data), 'conflict')
})

test('設定の変更や一時的な保存失敗では競合しない。外部のセーブ削除は取り消さない', (t) => {
  const slots = mockStorage(t)
  const a = openSave()
  const data = createGame()
  write({ sound: false }, 'settings')
  assert.equal(a.stale, false)
  const setItem = localStorage.setItem
  localStorage.setItem = () => {
    throw Error('quota exceeded')
  }
  assert.equal(a.save(data), 'error')
  localStorage.setItem = setItem
  assert.equal(a.save(data), 'ok')
  slots.clear()
  assert.equal(a.save(data), 'conflict')
  assert.equal(slots.has(saveKey), false)
})
