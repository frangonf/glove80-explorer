import { expect, test } from '@playwright/test'

test('layer graph follows source bindings and navigates to another OS', async ({ page }) => {
  await page.goto('/?tool=graph')
  const graph = page.getByRole('region', { name: 'Layer graph' })
  await expect(graph).toBeVisible()
  await graph.getByRole('button', { name: 'Inspect 23 Mouse · macOS', exact: true }).click()
  await expect(graph.locator('.atlas-source')).toContainText('&thumb LAYER_Mouse TAB')
  await graph.getByRole('button', { name: 'Open Mouse', exact: true }).click()
  await expect(graph.locator('.atlas-hub')).toContainText('23 Mouse')
  await graph.getByRole('button', { name: 'Zoom in graph' }).click()
  await expect(graph.getByRole('button', { name: 'Reset graph zoom' })).toHaveText('120%')
  await graph.getByRole('button', { name: 'Reset graph zoom' }).click()
  const input = graph.getByRole('textbox', { name: 'Find layer in graph' })
  await input.fill('31')
  await input.press('Enter')
  await graph.getByRole('button', { name: 'Inspect 32 QWERTY · Linux' }).click()
  await expect(graph.locator('.atlas-source')).toContainText('&to 32')
  await graph.getByRole('button', { name: 'Open QWERTY' }).click()
  await expect(graph.locator('.atlas-hub')).toContainText('Linux')
})

test('verified revision preview updates the board and plays key changes', async ({ page }) => {
  await page.goto('/?model=2d&tool=history')
  const history = page.getByRole('region', { name: 'Revision comparison' })
  await expect(history).toBeVisible()
  if (!(await history.getByRole('button', { name: 'Reset example' }).count())) {
    await expect(history.getByLabel('After layout', { exact: true })).toBeVisible()
    return
  }
  await expect(history.locator('.atlas-list button')).toHaveCount(4)
  const key = page.locator('.stage [data-pos="22"]').first()
  await expect(key).toHaveText('=')
  await history.getByRole('button', { name: 'Show before on board' }).click()
  await expect(key).toHaveText('`')
  await history.getByRole('button', { name: 'Play changes' }).click()
  await expect(history.locator('.atlas-list button').nth(1)).toHaveAttribute('aria-pressed', 'true')
  await history.getByRole('button', { name: 'Pause changes' }).click()
  await history.getByLabel('Filter differences by layer').selectOption('32')
  await expect(history.locator('.atlas-list button')).toHaveCount(2)
})

test('compare two local snapshots with separate combo timing changes', async ({ page }) => {
  await page.goto('/?tool=history')
  const history = page.getByRole('region', { name: 'Revision comparison' })
  for (const side of ['before', 'after']) {
    const changed = side === 'after'
    const doc = {
      keyboard: 'glove80',
      title: 'Local ' + side,
      layer_names: ['Home'],
      layers: [[changed ? '&kp B' : '&kp A', ...Array(79).fill('&trans')]],
      combos: [
        { name: 'Quit', keyPositions: [10, 11], binding: '&kp ESC', timeoutMs: changed ? 52 : 30 },
      ],
    }
    await history.getByRole('button', { name: 'Import ' + side + ' layout' }).click()
    await page.locator('dialog input[accept]').setInputFiles({
      name: side + '.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(doc)),
    })
    await expect(page.locator('dialog[open]')).toHaveCount(0)
  }
  await expect(history.locator('.atlas-list button')).toHaveCount(2)
  await history.getByRole('button', { name: 'Timeouts 1' }).click()
  await expect(history.locator('.atlas-sides')).toContainText('52 ms')
  await history.getByRole('button', { name: 'Swap layouts' }).click()
  await expect(history.locator('.atlas-list button').first().locator('code').first()).toHaveText('&kp B')
})
