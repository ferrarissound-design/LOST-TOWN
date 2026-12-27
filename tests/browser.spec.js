import { test, expect } from '@playwright/test'
import { createGame } from '../src/game.js'

let errors
test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto('/')
})
test.afterEach(() => expect(errors).toEqual([]))
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('lost-town:v1save')))
const click = (page, action) =>
  page
    .locator('[data-action="' + action + '"]:visible')
    .first()
    .click()

test('tab and home screen icons decode at their advertised sizes', async ({ page }) => {
  const manifest = await page.locator('link[rel="manifest"]').evaluate((link) => link.href)
  const response = await page.request.get(manifest)
  expect(response.ok()).toBe(true)
  const { icons } = await response.json()
  const links = await page
    .locator('link[rel="icon"], link[rel="apple-touch-icon"]')
    .evaluateAll((nodes) => nodes.map((link) => ({ src: link.href, sizes: link.sizes.value, rel: link.rel })))
  expect(links.map((link) => link.rel)).toEqual(expect.arrayContaining(['icon', 'apple-touch-icon']))
  expect(icons.length).toBeGreaterThan(0)
  for (const { src, sizes } of [...links, ...icons]) {
    const url = new URL(src, response.url()).href
    const actual = await page.evaluate(async (url) => {
      const image = new Image()
      image.src = url
      await image.decode()
      return `${image.naturalWidth}x${image.naturalHeight}`
    }, url)
    expect(actual, url).toBe(sizes)
  }
})

test('keyboard, building, inventory, map, settings and save/load', async ({ page }) => {
  const key = (k) => page.keyboard.press(k)
  await expect(page.getByText('続きから')).toBeDisabled()
  await key('ArrowDown')
  await key('Enter')
  await expect(page.locator('h2:visible')).toHaveText('遊び方')
  await key('Escape')
  await key('Enter')
  await key('Enter')
  await expect(page.locator('#prompt')).toHaveText('自宅に入る')
  await key('e')
  await expect(page.locator('#clock')).toContainText('自宅')
  expect((await saved(page)).player.room).toBe('home')
  await key('e')
  await key('i')
  await click(page, 'use:board')
  expect((await saved(page)).barricades).toHaveLength(1)
  await key('m')
  await expect(page.locator('.map')).toBeVisible()
  await key('m')
  await key('c')
  await key('f')
  await page.keyboard.down('d')
  await page.waitForTimeout(450)
  await page.keyboard.up('d')
  await key('Escape')
  await click(page, 'settings')
  await click(page, 'crt')
  await expect(page.locator('body')).toHaveClass('crt')
  await key('Escape')
  await click(page, 'save')
  const snapshot = await saved(page)
  expect(snapshot.player.x).toBeGreaterThan(396)
  await page.reload()
  await click(page, 'load')
  await expect(page.locator('#status')).toHaveText('しゃがみ')
  await expect(page.locator('body')).toHaveClass('crt')
  await key('Escape')
  await click(page, 'rewind')
  await click(page, 'confirm')
  await expect(page.locator('#clock')).toContainText('第2周')
  expect((await saved(page)).barricades).toHaveLength(0)
})

test('load a prepared second loop, prevent transfer, rewind from credits', async ({ page }) => {
  const state = createGame({ loop: 1, records: { park: 'p', forest: 'f', lab: 'l', tech: 't' } })
  Object.assign(state.player, state.terminal)
  await page.evaluate((s) => localStorage.setItem('lost-town:v1save', JSON.stringify(s)), state)
  await page.reload()
  await click(page, 'load')
  await page.keyboard.press('e')
  await click(page, 'end:true')
  await expect(page.locator('#story h2')).toContainText('真相')
  await click(page, 'again')
  await expect(page.locator('#clock')).toContainText('第3周')
  expect((await saved(page)).memory.endings).toEqual(['true'])
})

test.describe('touch', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } })
  test('touch buttons and simultaneous joystick + sprint, rotate to landscape', async ({ page }) => {
    const tap = (action) =>
      page
        .locator('[data-action="' + action + '"]:visible')
        .first()
        .tap()
    await tap('new')
    await tap('begin')
    await tap('interact')
    await expect(page.locator('#clock')).toContainText('自宅')
    await tap('interact')
    await tap('bag')
    await tap('use:lure')
    expect((await saved(page)).inventory.lure).toBe(1)
    await tap('crouch')
    await expect(page.locator('#status')).toHaveText('しゃがみ')
    await tap('crouch')
    const touch = await page.context().newCDPSession(page)
    const send = (type, touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints })
    const center = async (selector) => {
      const b = await page.locator(selector).boundingBox()
      return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
    }
    const stick = await center('#stick')
    const dash = await center('#dash')
    await send('touchStart', [stick, dash])
    await send('touchMove', [{ x: stick.x, y: stick.y + 38 }, dash])
    // Hold long enough to cover an entire road, without repeating touchMove.
    await page.waitForFunction(() => parseInt(document.querySelector('#stamina').style.width) < 92, null, {
      timeout: 5000,
    })
    await send('touchEnd', [])
    await tap('pause')
    await tap('save')
    expect((await saved(page)).player.y).toBeGreaterThan(715)
    await page.setViewportSize({ width: 844, height: 390 })
    await tap('back')
    await tap('map')
    await expect(page.locator('.map')).toBeInViewport()
    await tap('back')
    await expect(page.locator('#scene')).toBeVisible()
  })
})

test('accelerated full day, drawing a travelling camera every simulated second', async ({ page }) => {
  test.setTimeout(90000)
  const report = await page.evaluate(async () => {
    const { createGame, step, act } = await import('./src/game.js')
    const { render } = await import('./src/render.js')
    const { buildings } = await import('./src/world.js')
    const { write, read } = await import('./src/storage.js')
    const canvas = document.createElement('canvas')
    canvas.width = 480
    canvas.height = 270
    const c = canvas.getContext('2d')
    let s = createGame()
    act(s, 'interact')
    const idle = { x: 0, y: 0 }
    const start = performance.now()
    for (let second = 0; second < 1801 && !s.ending; second++) {
      if (second === 825) act(s, 'use:food')
      for (let j = 0; j < 60; j++) step(s, idle, 1 / 60)
      const point = buildings[second % buildings.length]
      render(c, { ...s, player: { ...s.player, x: point.x, y: point.y, room: null } })
      if (second % 30 === 0) {
        c.getImageData(0, 0, 1, 1)
        write(s)
        s = read()
      }
    }
    return {
      milliseconds: Math.round(performance.now() - start),
      ending: s.ending?.id,
      seconds: s.time,
      bytes: new Blob([JSON.stringify(s)]).size,
    }
  })
  console.log('Full-day simulation', report)
  expect(report.seconds).toBeGreaterThanOrEqual(1800)
  expect(report.ending).toBe('failure')
  expect(report.bytes).toBeLessThan(100000)
})

test('blocked storage leaves play and return-to-title available', async ({ page }) => {
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error('disabled')
    }
  })
  await click(page, 'new')
  await click(page, 'begin')
  await expect(page.locator('#toast')).toContainText('保存できません')
  await click(page, 'pause')
  await click(page, 'return')
  await click(page, 'discard')
  await expect(page.locator('#title')).toBeVisible()
})

test('call the previous night, rewind, reload and walk to the answering machine', async ({ page }) => {
  const s = createGame({ loop: 1, records: { park: 'p', lab: 'l' } })
  Object.assign(s.player, { room: 'lab', x: 255, y: 149 })
  await page.evaluate((s) => localStorage.setItem('lost-town:v1save', JSON.stringify(s)), s)
  await page.reload()
  await click(page, 'load')
  await page.keyboard.press('e')
  await click(page, 'call:warning')
  await expect(page.locator('#panel')).toContainText('今は学校へ行くな')
  await click(page, 'close')
  await click(page, 'pause')
  await click(page, 'settings')
  await click(page, 'duration')
  await expect(page.locator('#panel')).toContainText('12分')
  await click(page, 'back')
  await expect(page.locator('#panel h2')).toContainText(/残り (29|30):/)
  await click(page, 'rewind')
  await click(page, 'confirm')
  expect((await saved(page)).duration).toBe(720)
  await page.reload()
  await click(page, 'load')
  await expect(page.locator('#goal')).toContainText('新しい留守電')
  await page.keyboard.press('e')
  await page.keyboard.down('w')
  await expect(page.locator('#prompt')).toContainText('留守番電話')
  await page.keyboard.up('w')
  await page.keyboard.press('e')
  await expect(page.locator('#panel')).toContainText('新着')
  await click(page, 'close')
  await expect(page.locator('#goal')).toContainText('東の森')
  expect((await saved(page)).memory.records.feedback).toContain('公園')
  await page.keyboard.down('s')
  await expect(page.locator('#clock')).toContainText('三枝市')
  await page.keyboard.up('s')
})

test('Web Audio plays the decoded deck, has signal and mutes, and mixer settings survive reload', async ({
  page,
}) => {
  await page.evaluate(() => {
    // Tap the real output mix and observe the deck buffer without replacing playback.
    const connect = AudioNode.prototype.connect
    AudioNode.prototype.connect = function (destination, ...args) {
      if (destination === this.context.destination) {
        window.mix = this.context.createAnalyser()
        connect.call(this, window.mix)
      }
      if (this instanceof AudioBufferSourceNode && this.buffer?.duration > 5) window.deck = this
      return connect.call(this, destination, ...args)
    }
  })
  const response = page.waitForResponse((r) => r.url().endsWith('/assets/deck.mp3'))
  await click(page, 'new')
  expect((await response).ok()).toBe(true)
  await page.waitForFunction(() => window.deck?.context.state === 'running')
  const peak = () =>
    page.evaluate(() => {
      const wave = new Float32Array(window.mix.fftSize)
      window.mix.getFloatTimeDomainData(wave)
      return Math.max(...wave.map(Math.abs))
    })
  await expect.poll(peak).toBeGreaterThan(0.001)
  await click(page, 'begin')
  await click(page, 'pause')
  await click(page, 'settings')
  await click(page, 'sound')
  await expect.poll(peak).toBe(0)
  for (const field of ['effects', 'environment']) {
    const input = page.locator('input[data-volume="' + field + '"]')
    await input.focus()
    await input.press('Home')
    await input.press('ArrowRight')
    await expect(input).toHaveValue('1')
  }
  await page.reload()
  await click(page, 'settings')
  await expect(page.locator('#panel [data-action="sound"]')).toContainText('オフ')
  await expect(page.locator('output')).toHaveText(['1%', '1%'])
})

test('END 04 shows the collapse time and survival duration', async ({ page }) => {
  const s = createGame()
  s.time = s.duration - 0.2
  await page.evaluate((s) => localStorage.setItem('lost-town:v1save', JSON.stringify(s)), s)
  await page.reload()
  await click(page, 'load')
  await expect(page.locator('#story .result')).toContainText(/22:17.*30:00.*時空崩壊/)
  await expect(page.locator('#story .advice')).toContainText('次の周回')
})

test('reloading an old paused tab preserves a newer loop and its records', async ({ context, page }) => {
  await click(page, 'new')
  await click(page, 'begin')
  await click(page, 'pause')
  const b = await context.newPage()
  await b.goto('/')
  await click(b, 'load')
  await b.keyboard.press('e')
  await b.keyboard.down('w')
  await expect(b.locator('#prompt')).toContainText('留守番電話')
  await b.keyboard.up('w')
  await b.keyboard.press('e')
  await click(b, 'close')
  await click(b, 'pause')
  await click(b, 'rewind')
  await click(b, 'confirm')
  await click(b, 'pause')
  await click(b, 'return')
  const latest = await saved(b)
  expect(latest.memory.loop).toBe(2)
  expect(latest.memory.records.home).toContain('017')
  await expect(page.locator('#saveConflict')).toBeVisible()
  await click(page, 'save')
  await expect(page.locator('#panel h2')).toContainText('セーブが更新')
  await page.reload()
  expect(await saved(b)).toEqual(latest)
  await expect(page.locator('#saved')).toContainText('第2周')
  await click(b, 'load')
  await expect(b.locator('#clock')).toContainText('第2周')
})

test('conflict recovery loads the new save, while a title preview follows changes', async ({
  context,
  page,
}) => {
  await click(page, 'new')
  await click(page, 'begin')
  await click(page, 'pause')
  const b = await context.newPage()
  await b.goto('/')
  await click(b, 'load')
  await b.keyboard.press('e')
  await click(b, 'pause')
  await click(b, 'return')
  await expect(page.locator('#saveConflict')).toBeVisible()
  await click(page, 'return')
  await expect(page.locator('#panel h2')).toContainText('セーブが更新')
  await expect(page.locator('#toast')).toBeHidden()
  await click(page, 'load')
  await expect(page.locator('#clock')).toContainText('自宅')
  await page.keyboard.press('e')
  await expect(b.locator('#saved')).toContainText('三枝市')
})

test('overwrite confirmation does not authorize replacing a later save', async ({ context, page }) => {
  await click(page, 'new')
  await click(page, 'begin')
  await click(page, 'pause')
  const b = await context.newPage()
  await b.goto('/')
  await click(b, 'new')
  await click(b, 'start')
  await click(page, 'back')
  await page.keyboard.press('e')
  await click(page, 'pause')
  await click(page, 'save')
  const latest = await saved(page)
  await click(b, 'begin')
  await expect(b.locator('#title')).toBeVisible()
  await expect(b.locator('#saved')).toContainText('自宅')
  expect(await saved(page)).toEqual(latest)
})

test('deleting the slot in another tab removes the load choice and does not recreate the save', async ({
  context,
  page,
}) => {
  await click(page, 'new')
  await click(page, 'begin')
  await click(page, 'pause')
  const b = await context.newPage()
  await b.goto('/')
  await click(b, 'load')
  await b.keyboard.press('e')
  await click(b, 'pause')
  await click(b, 'return')
  await click(page, 'save')
  const latest = page.locator('#panel [data-action="load"]')
  await expect(latest).toBeVisible()
  await b.evaluate(() => localStorage.removeItem('lost-town:v1save'))
  await expect(latest).toBeHidden()
  await page.keyboard.press('ArrowDown')
  await expect(page.locator('#panel [data-action="discard"]')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#title')).toBeVisible()
  expect(await saved(page)).toBeNull()
})
