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

test.describe('keyboard and mouse', () => {
  test.use({ hasTouch: false, isMobile: false, viewport: { width: 1280, height: 720 } })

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
