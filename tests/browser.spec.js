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
  const links = await page.locator('link[rel="icon"], link[rel="apple-touch-icon"]').evaluateAll((nodes) =>
    nodes.map((link) => ({ src: link.href, sizes: link.sizes.value, rel: link.rel })),
  )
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
    await send('touchMove', [{ x: stick.x + 38, y: stick.y }, dash])
    await expect
      .poll(() => page.locator('#stamina').evaluate((e) => parseInt(e.style.width)))
      .toBeLessThan(99)
    await send('touchEnd', [])
    await tap('pause')
    await tap('save')
    expect((await saved(page)).player.x).toBeGreaterThan(395)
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
    for (let second = 0; second < 721 && !s.ending; second++) {
      if (second === 330) act(s, 'use:food')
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
  expect(report.seconds).toBeGreaterThanOrEqual(720)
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
