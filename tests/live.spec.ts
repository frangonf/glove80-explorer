import { test, expect } from '@playwright/test'

test('live input handles overlap, release, blur, pause and text entry without storing keys', async ({
  page,
}) => {
  await page.goto('/?model=2d')
  const key = (n: number) => page.locator('.stage [data-pos="' + n + '"]')
  const lit = (n: number, value = true) => expect(key(n)).toHaveAttribute('aria-pressed', String(value))
  await lit(35, false)
  const saved = await page.evaluate(() => JSON.stringify(localStorage))
  const url = page.url()
  await page.keyboard.down('a')
  await lit(35)
  await page.keyboard.down('s')
  await lit(36)
  await page.keyboard.up('a')
  await lit(35, false)
  await lit(36)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await lit(36, false)
  await page.keyboard.up('s')
  await page.getByRole('button', { name: 'Live keys', exact: true }).click()
  await page.keyboard.down('a')
  await lit(35, false)
  await page.keyboard.up('a')
  await page.getByRole('button', { name: 'Live keys', exact: true }).click()
  await page.getByRole('button', { name: 'Test keys' }).click()
  await page.keyboard.down('/')
  await expect(page.getByRole('combobox', { name: 'Search keymap' })).not.toBeFocused()
  await expect(page.locator('.live-readout')).toContainText('/')
  await page.keyboard.up('/')
  await page.keyboard.press('Escape')
  await page.getByRole('combobox', { name: 'Search keymap' }).focus()
  await page.keyboard.down('a')
  await lit(35, false)
  await page.keyboard.up('a')
  expect(page.url()).toBe(url)
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(saved)
})
test('imported layouts also highlight the physical binding', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Import layout').click()
  await page.getByText('Try example').click()
  const key = page.locator('.local .stage [data-pos="23"]')
  await expect(key).toBeVisible()
  await page.keyboard.down('q')
  await expect(key).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.up('q')
  await expect(key).toHaveAttribute('aria-pressed', 'false')
})

test('ambiguous key outputs light all candidates and cannot score a drill', async ({ page }) => {
  await page.goto('/?tool=practice')
  await page.getByRole('button', { name: 'Start practice' }).click()
  const progress = () => page.evaluate(() => localStorage.getItem('glove.practice.1.0'))
  const initial = await progress()
  await page.keyboard.down('Shift')
  await page.keyboard.down('Digit9')
  for (const n of [19, 53])
    await expect(page.locator('.stage [data-pos="' + n + '"]')).toHaveAccessibleName(/possible match/)
  await expect(page.locator('.live-readout')).toContainText('possible')
  await page.keyboard.up('Digit9')
  await page.keyboard.up('Shift')
  await expect(page.locator('.live-readout')).toContainText('Type to highlight')
  expect(await progress()).toBe(initial)
  await page.keyboard.press('a')
  await expect(page.locator('.study-drill')).toContainText('Try again')
  expect(await progress()).not.toBe(initial)
})

test('imported display labels do not change the key that lights up', async ({ page }) => {
  await page.goto('/?model=2d')
  const layout = {
    keyboard: 'glove80',
    title: 'Decorations',
    layers: [
      [
        { value: '&mt', params: [{ value: 'LCTRL' }, { value: 'Q' }], decoration: { label: 'Work' } },
        { value: '&kp', params: [{ value: 'A' }], decoration: { label: 'Q' } },
        ...Array(78).fill('&none'),
      ],
    ],
  }
  await page.getByLabel('Import layout').click()
  await page.locator('input[accept]').setInputFiles({
    name: 'decorations.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(layout)),
  })
  const key = (n: number) => page.locator('.local .stage [data-pos="' + n + '"]')
  await expect(key(0)).toContainText('Work')
  await page.keyboard.down('q')
  await expect(key(0)).toHaveAttribute('aria-pressed', 'true')
  await expect(key(1)).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.up('q')
  await page.keyboard.down('a')
  await expect(key(1)).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.up('a')
})
