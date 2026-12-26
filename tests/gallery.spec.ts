import { test, expect } from '@playwright/test'

test('browse community layouts offline-ready and return from a preview', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 })
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Tools').click()
  await button('Gallery').click()
  await expect(page.locator('.gallery-card')).toHaveCount(4)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375)
  await button('Next layer in MoErgo default').click()
  await expect(page.getByLabel('Preview layer in MoErgo default')).toHaveValue('1')
  for (const name of [
    'MoErgo default',
    'Glorious Engrammer v52',
    'Glorious Engrammer v42-rc6 (preview)',
    'QWERTY with home-row combos',
  ]) {
    await button('Open ' + name).click()
    await expect(page.getByRole('heading', { name, exact: true })).toBeVisible()
    await expect(page.locator('.stage [data-pos]')).toHaveCount(80)
    await button('Close').click()
  }
  await button('Close tool').click()
  await expect(page.locator('.layout-gallery')).toHaveCount(0)
  await expect(button('Live keys')).toBeVisible()
})

test('compare the two pinned Sunaku layouts on the board', async ({ page }) => {
  await page.goto('/?tool=history')
  await page
    .getByLabel('Before layout', { exact: true })
    .selectOption({ label: 'Glorious Engrammer v42-rc6 (preview)' })
  await page
    .getByLabel('After layout', { exact: true })
    .selectOption({ label: 'Glorious Engrammer v52' })
  await expect(page.locator('.atlas-list button').first()).toBeVisible()
  await page.getByRole('button', { name: 'Show before on board' }).click()
  await expect(page.locator('.stage [data-pos]')).toHaveCount(80)
})
