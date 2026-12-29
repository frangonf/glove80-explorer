import { expect, test } from '@playwright/test'

test('reloads a deep link and opens a new lazy tool offline', async ({ page, context }) => {
  await page.goto('/?os=linux&layer=16')
  const board = page.getByRole('group', { name: '3D Glove80 · Cursor', exact: true })
  await expect(board).toBeVisible()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await context.setOffline(true)
  try {
    const response = await page.reload()
    expect(response?.fromServiceWorker()).toBe(true)
    await expect(board).toBeVisible()
    await expect(page.getByRole('button', { name: 'Linux', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await page.getByRole('button', { name: 'Tools', exact: true }).click()
    await page.getByRole('button', { name: 'Layer graph', exact: true }).click()
    await expect(page.getByRole('region', { name: 'Layer graph' })).toBeVisible()
    await page.getByRole('button', { name: 'Tools', exact: true }).click()
    await page.getByRole('button', { name: 'Gallery', exact: true }).click()
    await page.getByRole('button', { name: 'Open MoErgo default' }).click()
    await expect(page.locator('.local .stage [data-pos]')).toHaveCount(80)
    await page.getByLabel('Import another layout').click()
    await page.getByText('Try example').click()
    await expect(page.locator('.local')).toContainText('4 layers')
    const paths = await page.evaluate(async () => {
      const storage = await caches.open(
        (await caches.keys()).find((name) => name.startsWith('glove80:'))!,
      )
      return (await storage.keys()).map((request) => request.url)
    })
    expect(paths.some((url) => url.endsWith('.woff2'))).toBe(true)
    expect(paths.some((url) => url.endsWith('manifest.webmanifest'))).toBe(true)
    expect(
      paths.every((url) => new URL(url).origin === new URL(page.url()).origin && !new URL(url).search),
    ).toBe(true)
  } finally {
    await context.setOffline(false)
  }
})

test('neither a compact page nor an iframe registers an offline worker', async ({ page }) => {
  await page.goto('/?embed=1')
  await expect(page.getByRole('link', { name: 'Open Explorer' })).toBeVisible()
  await page.setContent('<iframe src="/" width="900" height="700"></iframe>')
  await expect(page.frameLocator('iframe').getByRole('link', { name: 'Open Explorer' })).toBeVisible()
  expect(
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length),
  ).toBe(0)
})
