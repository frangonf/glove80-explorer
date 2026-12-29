import { expect, it } from 'vitest'
import { importedData, isMomentary, localCell } from './importModel'
import { search } from './model'

const layers = ['Base', 'World', 'Emoji'].map((name) => ({
  name,
  keys: Array<string>(80).fill('&trans'),
}))

it('translates the volume keys in the MoErgo fn layer, retaining raw code and search terms', () => {
  const keys = [...layers[0].keys]
  keys[27] = '&kp K_VOL_UP'
  keys[39] = '&kp K_VOL_DN'
  keys[51] = '&kp K_MUTE'
  const { rows, index } = importedData({
    name: 'Audio',
    layers: [{ name: 'fn', keys }],
    combos: [],
    warnings: [],
  })
  expect(rows[0][27]).toMatchObject({ tap: 'Vol+', raw: '&kp K_VOL_UP' })
  expect(rows[0][39].tap).toBe('Vol−')
  expect(rows[0][51].tap).toBe('Mute')
  expect(search(index, 'volume up', 0)[0].key).toBe(27)
  expect(search(index, 'volume down', 0)[0].key).toBe(39)
})

it('links the World and Emoji thumb holds in the community editor layout', () => {
  expect(localCell(layers, '&stumb LAYER_Emoji LSFT')).toMatchObject({
    tap: '•Shift',
    hold: 'Emoji',
    to: 2,
  })
  expect(localCell(layers, '&stumb LAYER_World RSFT')).toMatchObject({
    tap: '•RShift',
    hold: 'World',
    to: 1,
  })
  expect(isMomentary('&stumb LAYER_World RSFT')).toBe(true)
  expect(isMomentary('&to 2')).toBe(false)
  expect(localCell(layers, '&mt LCTRL TAB')).toMatchObject({ tap: 'Tab', hold: 'Ctrl' })
})

it('keeps unfamiliar keycodes as plain text in shared layouts', () => {
  expect(localCell(layers, '&kp constructor').detail).toBe('constructor')
})
