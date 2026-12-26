import { it, expect } from 'vitest'
import { table } from '../model'
import { hostMatch } from './match'
import { localCell } from '../importModel'
function match(code: string, key: string, layer = 0, ctrlKey = false, shiftKey = false) {
  return hostMatch(
    { code, key, ctrlKey, shiftKey, altKey: false, metaKey: false },
    table[layer],
    table[layer >= 32 ? 32 : 0],
  )
}
it('resolves letters, thumb keys, shifted punctuation and OS shortcut actions', () => {
  expect(match('KeyA', 'a').keys).toEqual([35])
  expect(match('Backspace', 'Backspace').keys).toEqual([69])
  expect(match('PageUp', 'PageUp').keys).toEqual([75])
  expect(match('Digit9', '(', 0, false, true).keys).toContain(53)
  expect(match('KeyC', 'c', 48, true).keys).toContain(39)
  expect(match('Tab', 'Tab', 16, false, true).keys).toContain(29)
})
it('flags ambiguous modifier holds and unresolved outputs', () => {
  expect(match('ControlLeft', 'Control').possible).toBe(true)
  expect(match('Unidentified', 'Unidentified').keys).toEqual([])
})
it('recognizes imported keycodes behind custom labels', () => {
  const cell = { ...localCell([], '&kp A'), tap: 'Work' }
  expect(
    hostMatch(
      { code: 'KeyA', key: 'a', ctrlKey: false, shiftKey: false, metaKey: false, altKey: false },
      [cell],
      [],
    ).keys,
  ).toEqual([0])
})
