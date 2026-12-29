import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('keyboard navigation, live results and dismissal', async ({ page }) => {
  await page.goto('/')
  const search = page.getByRole('combobox', { name: 'Search keymap' })
  await page.keyboard.press('/')
  await expect(search).toBeFocused()
  await search.fill('Ctrl+Shift+Tab')
  await search.press('Enter')
  await expect(page.getByRole('heading', { name: 'Previous tab' })).toBeVisible()
  await page.keyboard.press('Escape')
  const key = page.locator('[data-pos="0"]')
  await key.focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[data-pos="1"]')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.inspector')).toContainText('Position 1')
})
test('keyboard and guide controls fit small screens', async ({ page }) => {
  for (const width of [320, 390, 640, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    await page.locator('.guide-grid button').first().click()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await expect(page.locator('.step')).toHaveCount(4)
  }
})
for (const dark of [false, true])
  test('automated accessibility scan · ' + (dark ? 'dark' : 'light'), async ({ page }) => {
    await page.goto('/')
    await page.locator('.replica').waitFor()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    if (dark) await page.getByLabel('Use dark theme').click()
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect(
      results.violations.map((v) => [v.id, v.nodes.slice(0, 2).map((n) => n.failureSummary)]),
    ).toEqual([])
  })

test('touch screen switches hands and opens an inspector', async ({ browser }) => {
  const page = await browser.newPage({
    viewport: { width: 375, height: 720 },
    hasTouch: true,
    isMobile: true,
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Right', exact: true }).tap()
  const thumb = page.locator('[data-pos="73"]')
  await expect(thumb).toBeInViewport()
  await thumb.tap()
  await expect(page.locator('.inspector')).toContainText('RH T5')
  await page.getByRole('button', { name: 'Open Mouse', exact: true }).tap()
  await expect(page.locator('.replica')).toHaveAccessibleName('3D Glove80 · Mouse')
  await page.close()
})
