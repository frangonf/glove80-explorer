import { test, expect } from '@playwright/test'
import { readFileSync, statSync } from 'node:fs'

test('embed code opens a compact, interactive guide without keyboard tracking', async ({ page }) => {
  await page.goto('/?action=previous-tab&os=linux&extra=private')
  await page.getByRole('button', { name: 'Embed this view' }).click()
  const code = await page.getByLabel('Embed code').inputValue()
  expect(code).not.toContain('private')
  expect(code).toContain('embed=1')
  await page.getByRole('button', { name: 'Close embed' }).click()
  await page.setContent(code)
  const frame = page.frameLocator('iframe')
  await expect(frame.getByLabel('Guide speed')).toBeVisible()
  await expect(frame.getByRole('button', { name: 'Live keys' })).toHaveCount(0)
  await expect(frame.getByLabel('Import layout')).toHaveCount(0)
  await frame.getByRole('button', { name: 'macOS', exact: true }).click()
  const full = frame.getByRole('link', { name: 'Open Explorer' })
  await expect(full).toHaveAttribute('href', /action=previous-tab/)
  await expect(full).not.toHaveAttribute('href', /embed=|os=linux/)
  await expect(frame.locator('.stage [data-pos]')).toHaveCount(80)
})
test('download the walkthrough poster and a playable silent guide', async ({ page }) => {
  test.setTimeout(80000)
  await page.goto('/?action=previous-tab')
  await page.getByText('Export guide', { exact: true }).click()
  const [poster] = await Promise.all([
    page.waitForEvent('download'),
    page.getByText('Download SVG poster').click(),
  ])
  const svg = readFileSync(await poster.path(), 'utf8')
  expect(svg).toContain('<svg')
  expect(svg).toContain('Tab')
  const [recording] = await Promise.all([
    page.waitForEvent('download', { timeout: 45000 }),
    page.getByText('Export video', { exact: true }).click(),
  ])
  expect(recording.suggestedFilename()).toMatch(/\.(webm|mp4)$/)
  expect(statSync(await recording.path()).size).toBeGreaterThan(10000)
  const dimensions = await page.locator('.guide-export a').evaluate(
    (link) =>
      new Promise<number[]>((resolve, reject) => {
        const video = document.createElement('video')
        video.onloadeddata = () => resolve([video.videoWidth, video.videoHeight])
        video.onerror = () => reject(video.error?.message)
        video.src = (link as HTMLAnchorElement).href
      }),
  )
  expect(dimensions).toEqual([1920, 1080])
})

test('footer links to the blog, Explorer and the firmware revision', async ({ page }) => {
  await page.goto('/?model=2d')
  const footer = page.getByRole('contentinfo')
  const link = (name: string) => footer.getByRole('link', { name })
  await expect(link('frangonf.com')).toHaveAttribute('href', 'https://frangonf.com/')
  await expect(link('Explorer on GitHub')).toHaveAttribute(
    'href',
    'https://github.com/frangonf/glove80-explorer',
  )
  await expect(link('frangonf/zmk')).toHaveAttribute(
    'href',
    /^https:\/\/github\.com\/frangonf\/zmk\/tree\/[a-f0-9]{40}$/,
  )
})

test('embed all 64 layers, navigate past layer 31 and open the same snapshot', async ({ page }) => {
  await page.goto('/?model=2d&os=linux&layer=16&key=8')
  await page.getByRole('button', { name: 'Embed this view' }).click()
  await page.getByLabel('Include full layout snapshot').check()
  const code = await page.getByLabel('Embed code').inputValue()
  expect(code).toContain('layer=48')
  expect(code).toContain('#layout=v1.')
  await page.setContent(code)
  const frame = page.frameLocator('iframe')
  const select = frame.getByLabel('Select imported layer')
  await expect(select).toHaveValue('48')
  await expect(select.locator('option')).toHaveCount(64)
  await expect(frame.locator('.stage [data-pos]')).toHaveCount(80)
  await expect(frame.getByRole('button', { name: 'Live keys' })).toHaveCount(0)
  await expect(frame.locator('header')).toHaveCount(0)
  await select.selectOption('63')
  const full = frame.getByRole('link', { name: 'Open Explorer' })
  await expect(full).toHaveAttribute('href', /layer=63.*#layout=v1\./)
  const url = await full.getAttribute('href')
  expect(url).not.toMatch(/embed=|os=|key=/)
  await page.goto(url!)
  await expect(page.getByLabel('Select imported layer')).toHaveValue('63')
  await page.reload()
  await expect(page.getByLabel('Select imported layer')).toHaveValue('63')
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Embed this view' })).toBeVisible()
  expect(new URL(page.url()).hash).toBe('')
})
test('broken snapshot links show an error instead of the bundled layout', async ({ page }) => {
  await page.goto('/?embed=1#layout=v1.bad')
  await expect(page.getByRole('alert')).toContainText('Invalid layout snapshot')
  await expect(page.locator('.stage')).toHaveCount(0)
  const recovery = page.getByRole('link', { name: 'Open Explorer' })
  await expect(recovery).toHaveAttribute('target', '_blank')
  await expect(recovery).toHaveAttribute('rel', 'noreferrer')
  await expect(recovery).toHaveAttribute('href', '/')
  await page.goto('/?embed=1#layout=v2.abc')
  await expect(page.getByRole('alert')).toContainText('Unsupported')
})

test('a bundled snapshot follows the switch guide across OS stacks', async ({ page }) => {
  await page.goto('/?model=2d&os=linux&action=switch')
  await page.locator('.steps .step').last().click()
  await page.getByRole('button', { name: 'Embed this view' }).click()
  await page.getByLabel('Include full layout snapshot').check()
  const code = await page.getByLabel('Embed code').inputValue()
  await page.setContent(code)
  const frame = page.frameLocator('iframe')
  await expect(frame.getByLabel('Select imported layer')).toHaveValue('0')
  await expect(frame.getByRole('button', { name: /Back to/ })).toHaveCount(0)
})

test('only snapshot embeds omit firmware layer lighting', async ({ page }) => {
  await page.goto('/?model=2d&rgb=layer&brightness=72')
  const embed = page.getByRole('button', { name: 'Embed this view' })
  const code = page.getByLabel('Embed code')
  await embed.click()
  await expect(code).toHaveValue(/rgb=layer/)
  await page.getByLabel('Include full layout snapshot').check()
  const src = (await code.inputValue()).split('#')[0]
  expect(src).not.toMatch(/rgb=|brightness=/)
  await page.getByLabel('Close embed').click()
  await page.getByLabel('LED effect', { exact: true }).selectOption('Swirl')
  await embed.click()
  await page.getByLabel('Include full layout snapshot').check()
  await expect(code).toHaveValue(/rgb=swirl.*brightness=72.*#layout=/)
})
