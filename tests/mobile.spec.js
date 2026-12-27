import { test, expect } from '@playwright/test'
import { createGame } from '../src/game.js'

// At this viewport the phone dialog's close button appears directly under
// the finger that opened it. Chromium retargets the compatibility click.
test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 568 } })

test('one tap opens the phone without also activating a dialog choice', async ({ page }) => {
  const state = createGame()
  Object.assign(state.player, { room: 'home', x: 134, y: 78 })
  await page.addInitScript((save) => localStorage.setItem('lost-town:v1save', JSON.stringify(save)), state)
  await page.goto('/')
  await page.locator('button[data-action="load"]').tap()
  const interact = page.locator('#touch button[data-action="interact"]')
  const hangUp = page.locator('#panel button[data-action="close"]')
  await interact.tap()
  await expect(hangUp).toBeVisible()
  await expect(page.locator('#panel h2')).toContainText('留守番電話')

  // A fresh mouse click, key press or tap is intentional even at the same spot.
  await hangUp.click()
  await expect(hangUp).toBeHidden()
  await page.keyboard.press('e')
  await expect(hangUp).toBeVisible()
  await hangUp.tap()
  await expect(hangUp).toBeHidden()
})

test('a second finger can use each HUD tool while steering', async ({ page }) => {
  await page.goto('/')
  await page.locator('#menu [data-action=new]').tap()
  await page.locator('#story [data-action=begin]').tap()
  const touch = await page.context().newCDPSession(page)
  const send = (type, ...touchPoints) => touch.send('Input.dispatchTouchEvent', { type, touchPoints })
  const center = async (selector, id) => {
    const { x, y, width, height } = await page.locator(selector).boundingBox()
    return { id, x: x + width / 2, y: y + height / 2 }
  }
  const stick = await center('#stick', 1)
  const held = { ...stick, y: stick.y + 30 }
  const tapWithSecondFinger = async (selector) => {
    const tool = await center(selector, 2)
    await send('touchStart', held, tool)
    await send('touchEnd', tool)
  }
  for (const [action, heading] of [
    ['bag', '持ち物'],
    ['map', '三枝市　市街図'],
    ['pause', '一時停止'],
  ]) {
    await send('touchStart', stick)
    await send('touchMove', held)
    if (action === 'bag') {
      await tapWithSecondFinger('#tools [data-action=light]')
      await expect(page.locator('#tools [data-action=light]')).not.toHaveClass(/active/)
    }
    await tapWithSecondFinger('#tools [data-action=' + action + ']')
    await expect(page.locator('#panel h2')).toContainText(heading)
    if (action === 'bag') {
      await tapWithSecondFinger('#panel [data-action="use:lure"]')
      expect(
        await page.evaluate(() => JSON.parse(localStorage.getItem('lost-town:v1save')).inventory.lure),
      ).toBe(1)
    } else {
      await tapWithSecondFinger('#panel header button')
    }
    await send('touchEnd')
    await expect(page.locator('#shade')).toBeHidden()
  }
})

test.describe('keyboard and mouse', () => {
  test.use({ hasTouch: false, isMobile: false, viewport: { width: 1280, height: 720 } })

  test('a quick S before E does not walk out on the next frame', async ({ page }) => {
    await page.clock.install()
    await page.goto('/')
    const key = (k) => page.keyboard.press(k)
    await key('Enter')
    await key('Enter')
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 500)))
    await key('s')
    await key('e')
    await page.clock.runFor(150)
    await expect(page.locator('#clock')).toContainText('自宅')
    await key('s')
    await page.clock.runFor(150)
    await expect(page.locator('#clock')).toContainText('三枝市')
  })

  test('read-only panels accept native scrolling without tabbing to the close button', async ({ page }) => {
    const s = createGame()
    for (const d of s.dinos) s.memory.sightings[d.type] = true
    await page.addInitScript((save) => localStorage.setItem('lost-town:v1save', JSON.stringify(save)), s)
    await page.setViewportSize({ width: 760, height: 320 })
    await page.goto('/')
    const key = (k) => page.keyboard.press(k)
    for (const k of ['ArrowDown', 'Enter', 'Escape', 'ArrowDown', 'Enter']) await key(k)
    const panel = page.locator('#panel')
    const position = () => panel.evaluate((el) => el.scrollTop)
    const bottomGap = () => panel.evaluate((el) => el.scrollHeight - el.scrollTop - el.clientHeight)
    await expect(panel.locator('h2')).toHaveText('調査記録')
    await key('ArrowDown')
    await expect.poll(position).toBeGreaterThan(0)
    await key('End')
    await expect.poll(bottomGap).toBeLessThan(2)
    await key('Home')
    await expect.poll(position).toBe(0)
    await key('Escape')
    await page.locator('#panel [data-action=help]').click()
    await key('PageDown')
    await expect.poll(position).toBeGreaterThan(0)
    await key('Escape')
    await expect(panel.locator('h2')).toContainText('一時停止')
  })

  test('Tab and arrows agree on the selected action and leave sliders native', async ({ page }) => {
    await page.goto('/')
    const press = (key) => page.keyboard.press(key)
    const button = (action) => page.locator('#panel button[data-action="' + action + '"]')
    await page.locator('#menu button[data-action="settings"]').click()
    await button('duration').focus()
    await press('Tab')
    await expect(button('sound')).toBeFocused()
    await press('ArrowDown')
    await expect(button('crt')).toBeFocused()
    await expect(button('crt')).toHaveClass(/chosen/)
    await press('Enter')
    await expect(page.locator('body')).toHaveClass(/crt/)
    await expect(button('sound')).toContainText('オン')

    await button('sound').focus()
    await press('Tab')
    const slider = page.locator('input[data-volume="effects"]')
    await expect(slider).toBeFocused()
    const before = Number(await slider.inputValue())
    await press('ArrowUp')
    await expect(slider).toHaveValue(String(before + 1))
    await press('ArrowDown')
    await expect(slider).toHaveValue(String(before))
    await expect(slider).toBeFocused()
    await press('Escape')
    await expect(page.locator('#shade')).toBeHidden()
    await press('Enter')
    await expect(page.locator('#story button[data-action="begin"]')).toBeVisible()
    await press('Enter')
    await press('i')
    await press('ArrowDown')
    await expect(button('use:med')).toBeFocused()
    await press('Escape')
    await expect(page.locator('#shade')).toBeHidden()
    await press('Enter')
    await expect(page.locator('#clock')).toContainText('自宅')
  })
})
