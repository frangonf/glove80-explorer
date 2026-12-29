import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const sample = readFileSync('public/sample.keymap', 'utf8')
function json() {
  const base = Array(80).fill({ value: '&trans' })
  const nav = Array(80).fill({ value: '&trans' })
  const slow = Array(80).fill({ value: '&trans' })
  nav[43] = { value: '&mo', params: [{ value: 2 }], decoration: { label: 'Slow' } }
  base[23] = { value: '&kp', params: [{ value: 'Q' }] }
  base[24] = { value: '&kp', params: [{ value: 'W' }] }
  base[69] = { value: '&lt', params: [{ value: 1 }, { value: 'SPACE' }] }
  nav[23] = { value: '&kp', params: [{ value: 'LC', params: [{ value: 'C' }] }] }
  return JSON.stringify({
    keyboard: 'glove80',
    title: 'Private keyboard',
    layer_names: ['Work', 'Movement', 'Precision'],
    layers: [base, nav, slow],
    combos: [
      {
        name: 'Escape chord',
        binding: { value: '&kp', params: [{ value: 'ESC' }] },
        keyPositions: [23, 24],
        timeoutMs: 40,
        layers: [0],
      },
    ],
  })
}

test('open a MoErgo export, switch layers, inspect combos and return to the original board', async ({
  page,
}) => {
  await page.goto('/?model=2d')
  const posts: string[] = []
  page.on('request', (req) => {
    if (req.method() !== 'GET' || req.url().includes('Private')) posts.push(req.url())
  })
  await page.getByLabel('Import layout').click()
  await page
    .locator('input[accept]')
    .setInputFiles({ name: 'mapping.json', mimeType: 'application/json', buffer: Buffer.from(json()) })
  await expect(page.getByRole('heading', { name: 'Private keyboard' })).toBeVisible()
  await expect(page.locator('.stage [data-pos="69"]')).toContainText('Movement')
  await page.locator('.stage [data-pos="69"]').click()
  await page.getByRole('button', { name: 'Open Movement' }).click()
  await expect(page.locator('.stage [data-pos="23"]')).toContainText('Ctrl+C')
  await expect(page.locator('.stage [data-pos="24"]')).toHaveText('W')
  await page.locator('.stage [data-pos="43"]').click()
  await page.getByRole('button', { name: 'Open Precision' }).click()
  await expect(page.locator('.stage [data-pos="23"]')).toContainText('Ctrl+C')
  await expect(page.locator('.stage [data-pos="24"]')).toHaveText('W')
  await page.getByRole('button', { name: 'Back to Movement' }).click()
  await expect(page.locator('.local-picker select')).toHaveValue('1')
  await page.getByRole('button', { name: /Escape chord/ }).click()
  await expect(page.locator('.inspector')).toContainText('40 ms')
  await page.getByText('Show active layer').click()
  await expect(page.locator('.local-picker select')).toHaveValue('0')
  await expect(page.locator('.board [aria-pressed=true]')).toHaveCount(2)
  expect(posts).toEqual([])
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Private keyboard')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.locator('.board')).toHaveAccessibleName('Glove80 · QWERTY')
})
test('bundled example and paste work, invalid file leaves the previous layout available', async ({
  page,
}) => {
  await page.goto('/?model=2d')
  await page.getByLabel('Import layout').click()
  await page.getByText('Try example').click()
  await expect(page.locator('.local-picker option')).toHaveCount(4)
  await page.getByLabel('Import another layout').click()
  await page.getByText('Paste source').click()
  await page.getByLabel('Layout source').fill('{"keyboard":"glove80","layers":[[]]}')
  await page.getByRole('button', { name: 'Open layout' }).click()
  await expect(page.getByRole('alert')).toContainText('80')
  await page.getByLabel('Layout source').fill(sample.replaceAll('&kp F10', '&kp F19'))
  await page.getByRole('button', { name: 'Open layout' }).click()
  await expect(page.locator('.stage [data-pos="9"]')).toHaveText('F19')
  await page.reload()
  await expect(page.locator('.stage [data-pos="9"]')).toHaveText('F10')
})
test('imports a local ZMK file with a relative layer include and searches it', async ({ page }) => {
  await page.goto('/?model=2d')
  await page.getByLabel('Import layout').click()
  await page.locator('input[accept]').setInputFiles([
    {
      name: 'test.keymap',
      mimeType: 'text/plain',
      buffer: Buffer.from('/ { keymap {\n#include "base.dtsi"\n}; };'),
    },
    {
      name: 'base.dtsi',
      mimeType: 'text/plain',
      buffer: Buffer.from('layer_base {bindings=<&kp F18 ' + '&none '.repeat(79) + '>;};'),
    },
  ])
  await expect(page.locator('.local .stage .board')).toBeVisible()
  const input = page.getByRole('combobox', { name: 'Search keymap' })
  await input.fill('F18')
  await input.press('Enter')
  await expect(page.locator('.inspector')).toContainText('&kp F18')
})
test('WebGL scene has 80 projected targets, supports clicks, orbit reset and imported faces', async ({
  page,
}) => {
  test.setTimeout(80000)
  await page.goto('/?model=3d&camera=profile&rests=1')
  const board = page.locator('.replica')
  await expect(board.locator('canvas')).toBeVisible({ timeout: 30000 })
  await expect(board.locator('[data-pos]')).toHaveCount(80)
  const palm = page.getByRole('button', { name: 'Palm rests' })
  const angle = page.getByLabel('Camera angle')
  await expect(palm).toHaveAttribute('aria-pressed', 'true')
  await expect(angle).toHaveValue('Profile')
  await palm.click()
  await page.getByRole('button', { name: 'Reset camera' }).click()
  await expect(page).toHaveURL('/')
  const key = board.locator('[data-pos="35"]')
  await expect(key).toBeInViewport()
  await key.click()
  await expect(page.locator('.inspector')).toContainText('LH C5R4')
  const start = await key.boundingBox()
  const canvas = (await board.locator('canvas').boundingBox())!
  await page.mouse.move(canvas.x + canvas.width * 0.5, canvas.y + canvas.height * 0.2)
  await page.mouse.down()
  await page.mouse.move(canvas.x + canvas.width * 0.6, canvas.y + canvas.height * 0.32, { steps: 4 })
  await page.mouse.up()
  await expect.poll(async () => Math.abs((await key.boundingBox())!.x - start!.x)).toBeGreaterThan(3)
  await page.getByRole('button', { name: 'Reset camera' }).click()
  await expect.poll(async () => Math.abs((await key.boundingBox())!.x - start!.x)).toBeLessThan(3)
  await palm.click()
  await expect(palm).toHaveAttribute('aria-pressed', 'true')
  await angle.selectOption('Underside')
  await expect(page).toHaveURL(/camera=underside/)
  await angle.selectOption('Rear')
  await expect(angle).toHaveValue('Rear')
  const explode = page.getByRole('button', { name: 'Exploded view' })
  await explode.click()
  await expect(explode).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(/explode=1/)
  await expect(angle).toHaveValue('Perspective')
  await explode.click()
  await page.getByRole('button', { name: 'Linux', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Choose layer, 32 QWERTY' })).toBeVisible()
  await page.getByLabel('Import layout').click()
  await page.getByText('Try example').click()
  await expect(board).toHaveAccessibleName('3D Glove80 · default', { timeout: 20000 })
  await expect(board.locator('[data-pos="22"]')).toHaveAccessibleName(/Tab/)
  await page.getByRole('button', { name: '2D' }).click()
  await expect(page.locator('.stage .board [data-pos="22"]')).toHaveText('Tab')
})
test('WebGL-unavailable browsers keep a usable two-dimensional layout', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/')
  await expect(page.locator('.replica-fallback')).toBeVisible()
  await expect(page.locator('.stage .board [data-pos]')).toHaveCount(80)
})

test('share a private layout explicitly, preserve layer inheritance and reopen the JSON', async ({
  page,
}) => {
  await page.goto('/?model=2d&action=previous-tab&extra=private')
  await page.getByLabel('Import layout').click()
  await page
    .locator('input[accept]')
    .setInputFiles({ name: 'mapping.json', mimeType: 'application/json', buffer: Buffer.from(json()) })
  await page.locator('.stage [data-pos="69"]').click()
  await page.getByRole('button', { name: 'Open Movement' }).click()
  await page.locator('.stage [data-pos="43"]').click()
  await page.getByRole('button', { name: 'Open Precision' }).click()
  await page.locator('.stage [data-pos="23"]').click()
  await page.getByRole('button', { name: 'Share layout' }).click()
  const code = await page.getByLabel('Embed code').inputValue()
  expect(code).toContain('#layout=v1.')
  expect(code).not.toMatch(/action=|extra=|Private keyboard/)
  expect(new URL(page.url()).hash).toBe('')
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Download layout snapshot').click(),
  ])
  const file = readFileSync(await download.path())
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: undefined })
  })
  await page.getByRole('button', { name: 'Copy share link' }).click()
  const link = await page.getByLabel('Share link', { exact: true }).inputValue()
  await expect
    .poll(() =>
      page
        .locator('dialog[open] textarea')
        .evaluate((e: HTMLTextAreaElement) => e.selectionEnd - e.selectionStart),
    )
    .toBe(link.length)
  expect(link).not.toContain('embed=')
  await page.goto(link)
  await expect(page.getByRole('heading', { name: 'Private keyboard' })).toBeVisible()
  await expect(page.locator('.local-picker select')).toHaveValue('2')
  await expect(page.locator('.stage [data-pos="23"]')).toContainText('Ctrl+C')
  await expect(page.locator('.inspector')).toContainText('Inherited from Movement')
  await page.getByRole('button', { name: /Escape chord/ }).click()
  await page.reload()
  await expect(page.locator('.inspector')).toContainText('Escape chord')
  await page.getByLabel('Import another layout').click()
  await page
    .locator('input[accept]')
    .setInputFiles({ name: download.suggestedFilename(), mimeType: 'application/json', buffer: file })
  await expect(page.locator('.local-picker select')).toHaveValue('0')
  await expect(page.getByRole('heading', { name: 'Private keyboard' })).toBeVisible()
  expect(new URL(page.url()).hash).toBe('')
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Private keyboard')
})

test('a ZMK snapshot opens in 3D with the shared camera, even in a narrow iframe', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/?camera=profile')
  await page.getByLabel('Import layout').click()
  await page.getByText('Try example').click()
  await expect(page.getByLabel('Camera angle')).toHaveValue('Profile', { timeout: 20000 })
  await page.getByRole('button', { name: 'Share layout' }).click()
  const code = await page.getByLabel('Embed code').inputValue()
  await page.setViewportSize({ width: 390, height: 900 })
  await page.setContent(code)
  const frame = page.frameLocator('iframe')
  await expect(frame.getByLabel('Camera angle')).toHaveValue('Profile', { timeout: 20000 })
  await expect(frame.locator('.replica [data-pos]')).toHaveCount(80)
  const link = frame.getByRole('link', { name: 'Open Explorer' })
  await frame.getByLabel('Camera angle').selectOption('Rear')
  await link.dispatchEvent('contextmenu')
  await expect(link).toHaveAttribute('href', /camera=rear.*#layout=/)
  await frame.getByLabel('Camera angle').selectOption('Top')
  await link.dispatchEvent('pointerdown', { button: 1 })
  await expect(link).toHaveAttribute('href', /camera=top.*#layout=/)
  const [full] = await Promise.all([page.waitForEvent('popup'), link.click()])
  await expect(full.getByLabel('Camera angle')).toHaveValue('Top', { timeout: 20000 })
  await expect(full.locator('.local-picker option')).toHaveCount(4)
})
