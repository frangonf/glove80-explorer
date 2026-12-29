import { expect, test, type Page } from '@playwright/test'

// Positions stay stable when a press changes the key's own accessible name.
const cap = (page: Page, position: number) => page.locator('[data-pos="' + position + '"]')
const board = (page: Page, name: string) =>
  page.getByRole('group', { name: 'Glove80 · ' + name, exact: true })
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true })

async function chooseLayer(page: Page, id: number, name: string) {
  const picker = button(page, /^Choose layer,/)
  await picker.click()
  await button(page, new RegExp('^' + String(id).padStart(2, '0') + '\\s*' + name + '$')).click()
  await expect(board(page, name)).toBeVisible()
  await expect(picker).toContainText(String(id).padStart(2, '0'))
}

test.beforeEach(async ({ page }) => {
  await page.goto('/?model=2d')
  await expect(board(page, 'QWERTY').getByRole('button')).toHaveCount(80)
})

test('a short thumb press inspects the binding and opens the layer with its source', async ({
  page,
}) => {
  const cursor = cap(page, 69)
  await expect(cursor).toHaveAccessibleName(/LH T4 .*Backspace.*Cursor/)
  await cursor.click()
  await expect(page.getByRole('heading', { name: 'LH T4' })).toBeVisible()
  await expect(page.getByText('&thumb LAYER_Cursor BACKSPACE', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'View source' })).toHaveAttribute(
    'href',
    /\/base-layers\.dtsi#L\d+$/,
  )
  await button(page, 'Open Cursor').click()
  await expect(board(page, 'Cursor')).toBeVisible()
  await expect(cap(page, 39)).toHaveAccessibleName(/Copy.*Cmd/)
  await button(page, 'Return to base').click()
  await expect(cap(page, 39)).toHaveText('G')
})

test('holding a thumb previews Cursor and releasing outside the key restores QWERTY', async ({
  page,
}) => {
  await cap(page, 69).hover()
  await page.mouse.down()
  try {
    await expect(board(page, 'Cursor')).toBeVisible()
    await expect(cap(page, 69)).toHaveAttribute('aria-pressed', 'true')
    await expect(cap(page, 39)).toHaveText('⌘C')
    await page.mouse.move(5, 5)
  } finally {
    await page.mouse.up()
  }
  await expect(board(page, 'QWERTY')).toBeVisible()
  await expect(cap(page, 69)).toHaveAttribute('aria-pressed', 'false')
  await expect(cap(page, 39)).toHaveText('G')
  await expect(page.getByRole('heading', { name: 'Quick guides' })).toBeVisible()
})

test('switches OS with a non-default base and preserves Linux layer 63 on reload', async ({ page }) => {
  await chooseLayer(page, 6, 'ColemakDH')
  await button(page, 'Linux').click()
  await expect(button(page, 'Choose layer, 38 ColemakDH')).toContainText('38')
  await chooseLayer(page, 63, 'Magic')
  await expect(cap(page, 19)).toHaveText('macOS')
  await expect(page).toHaveURL(
    (url) =>
      url.searchParams.get('os') === 'linux' &&
      url.searchParams.get('base') === '6' &&
      url.searchParams.get('layer') === '31',
  )
  await page.reload()
  await expect(button(page, 'Choose layer, 63 Magic')).toContainText('63')
  await expect(button(page, 'Linux')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'macOS').click()
  await expect(button(page, 'Choose layer, 31 Magic')).toContainText('31')
  await expect(cap(page, 19)).toHaveText('Linux')
  await button(page, 'Return to base').click()
  await expect(button(page, 'Choose layer, 06 ColemakDH')).toContainText('06')
})

test('MouseFine inherits movement keys from Mouse while changing the scale', async ({ page }) => {
  await chooseLayer(page, 24, 'MouseFine')
  await page.mouse.move(5, 5)
  await expect(page.locator('.stage').getByRole('status')).toContainText('1/16×')
  await cap(page, 38).click()
  await expect(page.getByText(/Inherited from Mouse\..*Move pointer right/)).toBeVisible()
  await expect(page.getByText('&mmv MOVE_RIGHT', { exact: true })).toBeVisible()
  await button(page, 'Linux').click()
  await expect(button(page, 'Choose layer, 56 MouseFine')).toContainText('56')
  await expect(page.getByRole('link', { name: 'View source' })).toHaveAttribute(
    'href',
    /mouse-layers-linux\.dtsi#L\d+$/,
  )
})

test('searching € opens a linkable four-step World guide with the correct held and tapped keys', async ({
  page,
}) => {
  const input = page.getByRole('combobox', { name: 'Search keymap' })
  await input.fill('€')
  await expect(page.getByRole('option', { name: /Euro sign/, selected: true })).toBeVisible()
  await input.press('Enter')
  await expect(page).toHaveURL((url) => /^glyph-\d+$/.test(url.searchParams.get('action') ?? ''))
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Euro sign' })).toBeVisible()
  await expect(board(page, 'World')).toBeVisible()
  await expect(cap(page, 75)).toHaveAttribute('aria-pressed', 'true')
  await button(page, /Tap .*World.*Left Ctrl/).click()
  await expect(cap(page, 42)).toHaveAttribute('aria-pressed', 'true')
  await expect(cap(page, 75)).toHaveAttribute('aria-pressed', 'true')
  await button(page, /Tap .*World.*LH C6R5/).click()
  await expect(cap(page, 46)).toHaveText('€')
  await expect(cap(page, 46)).toHaveAttribute('aria-pressed', 'true')
  await button(page, /Release .*QWERTY/).click()
  await expect(board(page, 'QWERTY')).toBeVisible()
  await expect(board(page, 'QWERTY').getByRole('button', { pressed: true })).toHaveCount(0)
  await expect(button(page, 'Replay')).toBeVisible()
})

test('pinned instructions survive reload and print without application controls', async ({ page }) => {
  await button(page, /^Euro sign/).click()
  await button(page, 'Pin to cheat sheet').click()
  await button(page, /^Cheat sheet/).click()
  const sheet = page.getByRole('region', { name: 'Cheat sheet preview' })
  await expect(sheet.getByRole('heading', { name: 'Euro sign' })).toBeVisible()
  await expect(page).toHaveURL((url) => url.searchParams.get('view') === 'cheat sheet')
  await page.reload()
  await expect(sheet.getByRole('listitem')).toHaveCount(4)
  await expect(sheet.getByRole('table')).toContainText('Caps Word')
  await expect(sheet.getByRole('img', { name: /Glove80/ })).toBeVisible()
  await button(page, 'Letter').click()
  await expect(button(page, 'Letter')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Print / Save PDF')).toBeEnabled()
  await page.emulateMedia({ media: 'print' })
  await expect(sheet).toBeVisible()
  await expect(sheet.getByRole('heading', { name: 'Euro sign' })).toBeVisible()
  await expect(page.locator('.toolbar')).toBeHidden()
  await expect(page.locator('nav')).toBeHidden()
  await expect(page.locator('.print-options')).toBeHidden()
  await page.emulateMedia({ media: 'screen' })
  await button(page, 'Remove Euro sign from pins').click()
  await expect(page.getByRole('checkbox', { name: /Pinned guides/ })).toBeDisabled()
})

test('Compare reveals the raw copy bindings for the same physical position', async ({ page }) => {
  await chooseLayer(page, 16, 'Cursor')
  await button(page, 'Compare').click()
  await button(page, /LH C1R4.*⌘C.*Ctrl\+C/).click()
  await expect(page.getByRole('heading', { name: 'LH C1R4' })).toBeVisible()
  await expect(page.getByText('&kp _COPY', { exact: true })).toBeVisible()
  await expect(page.getByText('&kp _LINUX_COPY', { exact: true })).toBeVisible()
  await button(page, 'Linux').click()
  await expect(cap(page, 39)).toHaveText('Ctrl+C')
  await expect(cap(page, 39)).toHaveAttribute('aria-pressed', 'true')
})

test('Combos marks the correct two thumb keys and respects layer scope', async ({ page }) => {
  await button(page, 'Combos').click()
  await expect(page.getByText(/^20 of 20 active/)).toBeVisible()
  const chord = button(page, /Caps Word.*LH T4.*LH T5/)
  await chord.click()
  await expect(chord).toHaveAttribute('aria-pressed', 'true')
  await expect(board(page, 'QWERTY').getByRole('button', { pressed: true })).toHaveCount(2)
  for (const k of [69, 70]) await expect(cap(page, k)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.stage').getByRole('status')).toContainText('50 ms')
  await button(page, 'Linux').click()
  await expect(page.getByText(/^0 of 20 active/)).toBeVisible()
  await expect(chord).toContainText('Inactive')
  await expect(page.locator('.stage').getByRole('status')).toContainText('Inactive')
})
test('walk through the Euro sign by tapping the board itself', async ({ page }) => {
  await button(page, /^Euro sign/).click()
  for (const k of [75, 42, 46]) {
    await expect(cap(page, k)).toHaveAttribute('aria-pressed', 'true')
    await cap(page, k).click()
  }
  await expect(board(page, 'QWERTY')).toBeVisible()
  await expect(button(page, 'Replay')).toBeVisible()
})
test('combo threshold is exclusive and stack restrictions take precedence', async ({ page }) => {
  await button(page, 'Combos').click()
  const gap = page.getByRole('slider')
  await gap.focus()
  await gap.press('Home')
  for (let i = 0; i < 5; i++) await gap.press('PageUp')
  await expect(gap).toHaveValue('50')
  await expect(page.locator('.timing output')).toContainText('Too late')
  await gap.press('ArrowLeft')
  await expect(page.locator('.timing output')).toContainText('Inside')
  await button(page, 'Linux').click()
  await expect(page.locator('.timing output')).toContainText('Inactive')
})
