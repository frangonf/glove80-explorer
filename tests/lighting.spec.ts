import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const cap = (page: Page, k: number) => page.locator('.stage [data-pos="' + k + '"]')
const color = (page: Page, k: number) =>
  cap(page, k).evaluate((el) => (el as SVGGElement).style.getPropertyValue('--key-led'))
const slider = (page: Page, key: string) => page.getByRole('slider', { name: 'LED ' + key, exact: true })

test('System bindings drive the firmware effect, parameters and power', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?model=2d&layer=22')
  await cap(page, 27).click()
  const effect = page.getByLabel('LED effect', { exact: true })
  await expect(effect).toHaveValue('Swirl')
  await expect(button(page, 'LED power on/off')).toHaveAttribute('aria-pressed', 'true')
  await cap(page, 38).click()
  await expect(slider(page, 'brightness')).toHaveValue('20')
  await cap(page, 37).click()
  await expect(slider(page, 'hue')).toHaveValue('295')
  await cap(page, 36).click()
  await expect(slider(page, 'saturation')).toHaveValue('85')
  await cap(page, 35).click()
  await expect(slider(page, 'speed')).toHaveValue('4')
  await cap(page, 39).click()
  await expect(effect).toHaveValue('Layer')
  const off = await color(page, 71)
  await button(page, 'Simulate caps lock').click()
  expect(await color(page, 71)).not.toBe(off)
  expect(await color(page, 78)).toEqual(await color(page, 71))
  await cap(page, 51).click()
  await expect(effect).toHaveValue('Swirl')
  await cap(page, 27).click()
  expect(await color(page, 71)).toEqual('transparent')
  await button(page, 'LED power on/off').click()
  await effect.selectOption('Solid')
  const solid = await color(page, 0)
  await button(page, 'Decrease hue').click()
  expect(await color(page, 0)).not.toEqual(solid)
  expect(await color(page, 79)).toEqual(await color(page, 0))
  await page.reload()
  await expect(effect).toHaveValue('Solid')
  await expect(slider(page, 'brightness')).toHaveValue('20')
})

test('layer locks, missing Linux maps, animation, status and mobile controls', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.goto('/?model=2d&rgb=layer')
  const effect = page.getByLabel('LED effect', { exact: true })
  await expect(effect).toHaveValue('Layer')
  expect(await color(page, 71)).toBe('#000048')
  await button(page, 'Simulate caps lock').click()
  expect(await color(page, 71)).toBe('#482400')
  await button(page, 'Linux').click()
  await expect(page.locator('.led-panel')).toContainText('No LED map')
  expect(await color(page, 71)).toBe('transparent')
  await button(page, 'Magic status example').click()
  await expect.poll(() => color(page, 71)).not.toBe('transparent')
  expect(await color(page, 72)).toBe('transparent')
  await button(page, 'Magic status example').click()
  await effect.selectOption('Swirl')
  const started = await color(page, 52)
  await expect.poll(() => color(page, 52)).not.toEqual(started)
  await button(page, 'Pause LED animation').click()
  expect(await color(page, 52)).toEqual(await color(page, 57))
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('both Sunaku gallery layouts use the pinned LED map independently of editor colors', async ({
  page,
}) => {
  await page.goto('/?model=2d&tool=gallery')
  for (const name of ['Glorious Engrammer v42-rc6 (preview)', 'Glorious Engrammer v52']) {
    await button(page, 'Open ' + name).click()
    await button(page, 'LEDs').click()
    await page.getByLabel('LED effect', { exact: true }).selectOption('Layer')
    expect(await color(page, 35)).toBe('#480048')
    await button(page, 'Simulate caps lock').click()
    expect(await color(page, 71)).toBe(name.endsWith('v52') ? '#484848' : '#482400')
    await button(page, 'Close').click()
  }
})

// Average the red/blue difference on each half of the rendered WebGL image.
async function redBias(page: Page) {
  const shot = await page.locator('.replica canvas').screenshot()
  return page.evaluate(async (png) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + png
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 240
    canvas.height = 110
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0, 240, 110)
    return [0, 120].map((x) => {
      const data = ctx.getImageData(x, 0, 120, 110).data
      let red = 0
      for (let i = 0; i < data.length; i += 4) red += data[i] - data[i + 2]
      return red / (120 * 110)
    })
  }, shot.toString('base64'))
}

test('3D switches and keycaps respond on both halves with no shader failures', async ({ page }) => {
  test.setTimeout(110000)
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 960, height: 850 })
  await page.goto('/?model=3d&layer=31')
  await button(page, '3D settings').click()
  await button(page, 'Simulate LEDs').click()
  await page.getByLabel('LED effect', { exact: true }).selectOption('Solid')
  await slider(page, 'hue').press('Home')
  await slider(page, 'brightness').press('End')
  await slider(page, 'saturation').press('End')
  const red = await redBias(page)
  await cap(page, 27).focus()
  await page.keyboard.press('Enter')
  await expect(button(page, 'LED power on/off')).toHaveAttribute('aria-pressed', 'false')
  const off = await redBias(page)
  for (const side of [0, 1]) expect(red[side] - off[side]).toBeGreaterThan(5)
  await button(page, 'LED power on/off').click()
  await cap(page, 25).click()
  await expect(slider(page, 'hue')).toHaveValue('10')
  await button(page, 'Exit LED simulation').click()
  await expect(page.locator('.replica [data-pos]')).toHaveCount(80)
  expect(errors).toEqual([])
})

test('replaying the System layer restores each LED setting without repeated increments', async ({
  page,
}) => {
  await page.goto('/?model=2d&tool=simulate&layer=22')
  await expect(page.getByRole('region', { name: 'Gesture simulator' })).toBeVisible()
  await cap(page, 27).click()
  await expect(button(page, 'LED power on/off')).toHaveAttribute('aria-pressed', 'true')
  await cap(page, 38).click()
  await expect(slider(page, 'brightness')).toHaveValue('20')
  const timeline = page.getByLabel('Event timeline')
  await timeline.press('Home')
  await expect(button(page, 'LED power on/off')).toHaveAttribute('aria-pressed', 'false')
  await timeline.press('End')
  await expect(button(page, 'LED power on/off')).toHaveAttribute('aria-pressed', 'true')
  await expect(slider(page, 'brightness')).toHaveValue('20')
})

test('tapping Magic with LEDs off wakes just the status display and can be replayed', async ({
  page,
}) => {
  for (const simulate of [false, true]) {
    await page.goto(simulate ? '/?model=2d&tool=simulate' : '/?model=2d')
    await cap(page, 64).focus()
    await page.keyboard.press('Enter')
    const status = button(page, 'Magic status example')
    await expect(status).toHaveAttribute('aria-pressed', 'true')
    await expect(button(page, 'LED power on/off')).toHaveAttribute('aria-pressed', 'false')
    await expect.poll(() => color(page, 71)).not.toBe('transparent')
    expect(await color(page, 72)).toBe('transparent')
    if (simulate) {
      const timeline = page.getByLabel('Event timeline')
      await timeline.press('Home')
      await expect(status).toHaveAttribute('aria-pressed', 'false')
      await timeline.press('End')
      await expect(status).toHaveAttribute('aria-pressed', 'true')
    }
  }
})

test('LED controls have readable labels and contrast in each theme', async ({ page }) => {
  await page.goto('/?model=2d&rgb=layer')
  await page.getByLabel('LED effect', { exact: true }).waitFor()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const dark of [false, true]) {
    if (dark) await button(page, 'Use dark theme').click()
    const { violations } = await new AxeBuilder({ page })
      .include('.led-panel')
      .include('.led-trigger')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze()
    expect(violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])])).toEqual([])
  }
})
