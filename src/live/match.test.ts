import { it, expect } from 'vitest'
import { table } from '../model'
import { hostMatch, livePositions, type HostKey } from './match'
import { importedData, localCell } from '../importModel'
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
function event(code: string, key: string, mods: Partial<HostKey> = {}): HostKey {
  return { code, key, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods }
}
function cells(...bindings: string[]) {
  return bindings.map((raw, k) => localCell([], raw, 0, k))
}
it('resolves keypad codes separately from the number row and navigation keys', () => {
  expect(match('NumLock', 'NumLock', 30).keys).toEqual([5])
  expect(match('NumpadDivide', '/', 30).keys).toEqual([6])
  expect(match('NumpadMultiply', '*', 30)).toMatchObject({ keys: [7, 33], possible: true })
  expect(match('Numpad1', 'End', 30).keys).toEqual([41])
  expect(match('NumpadEqual', '=', 30)).toMatchObject({ keys: [45], fromBase: false })
  expect(match('NumpadComma', ',', 30).keys).toEqual([60])
  expect(match('NumpadDecimal', '.', 30).keys).toEqual([61])
  const row = cells('&kp NUM_1', '&kp NUMBER_2', '&kp KP_NUMBER_1', '&kp KP_ASTERISK')
  expect(hostMatch(event('Digit1', '1'), row, []).keys).toEqual([0])
  expect(hostMatch(event('Digit2', '2'), row, []).keys).toEqual([1])
  expect(hostMatch(event('Numpad1', '1'), row, []).keys).toEqual([2])
  expect(hostMatch(event('NumpadMultiply', '*'), row, []).keys).toEqual([3])
})
it('matches media play, play/pause, volume and brightness labels across firmware and imports', () => {
  expect(match('MediaPlay', 'MediaPlay', 18).keys).toEqual([17])
  expect(match('MediaPlayPause', 'MediaPlayPause', 18).keys).toEqual([55])
  expect(match('AudioVolumeUp', 'AudioVolumeUp', 18).keys).toEqual([74])
  expect(match('BrightnessUp', 'BrightnessUp', 18).keys).toEqual([76])
  expect(match('BrightnessDown', 'BrightnessDown', 18).keys).toEqual([77])
  const row = cells(
    '&kp C_PLAY',
    '&kp C_PP',
    '&kp K_PLAY_PAUSE',
    '&kp C_PREVIOUS',
    '&kp C_BRIGHTNESS_INC',
  )
  expect(hostMatch(event('MediaPlayPause', 'MediaPlayPause'), row, []).keys).toEqual([1, 2])
  expect(hostMatch(event('MediaTrackPrevious', 'MediaTrackPrevious'), row, []).keys).toEqual([3])
  expect(hostMatch(event('', 'BrightnessUp'), row, []).keys).toEqual([4])
})
it('separates imported key output from labels, layer names and unknown behaviors', () => {
  const keys = ['&kp A', '&mt LCTRL Q', '&lt 1 W', '&mo 1', '&unknown']
  const {
    rows: [row],
  } = importedData({
    name: 'Custom',
    layers: [
      { name: 'Base', keys, decorations: ['Q', 'Work', 'Launch', 'Q', 'Q'].map((label) => ({ label })) },
      { name: 'Ctrl', keys: [] },
    ],
    combos: [],
    warnings: [],
  })
  expect(hostMatch(event('KeyA', 'a'), row, []).keys).toEqual([0])
  expect(hostMatch(event('KeyQ', 'q'), row, []).keys).toEqual([1])
  expect(hostMatch(event('KeyW', 'w'), row, []).keys).toEqual([2])
  expect(hostMatch(event('ControlLeft', 'Control'), row, [])).toMatchObject({
    keys: [1],
    possible: true,
  })
})
it('resolves left and right modifier aliases and nested shortcuts before shortening labels', () => {
  const row = cells(
    '&kp LEFT_GUI',
    '&kp RCMD',
    '&kp LCTL',
    '&kp RIGHT_CONTROL',
    '&kp RIGHT_ALT',
    '&kp LSHIFT',
    '&kp RC(LS(TAB))',
    '&kp LG(LC(Q))',
    '&kp LG(C)',
    '&kp LC(C)',
  )
  expect(hostMatch(event('MetaLeft', 'Meta'), row, []).keys).toEqual([0])
  expect(hostMatch(event('MetaRight', 'Meta'), row, []).keys).toEqual([1])
  expect(hostMatch(event('ControlLeft', 'Control'), row, []).keys).toEqual([2])
  expect(hostMatch(event('ControlRight', 'Control'), row, []).keys).toEqual([3])
  expect(hostMatch(event('AltRight', 'AltGraph'), row, []).keys).toEqual([4])
  expect(hostMatch(event('ShiftLeft', 'Shift'), row, []).keys).toEqual([5])
  expect(row[6].tap).toContain('…')
  expect(hostMatch(event('Tab', 'Tab', { ctrlKey: true, shiftKey: true }), row, []).keys).toEqual([6])
  expect(hostMatch(event('KeyQ', 'q', { ctrlKey: true, metaKey: true }), row, []).keys).toEqual([7])
  expect(hostMatch(event('KeyC', 'c', { metaKey: true }), row, []).keys).toEqual([8])
  expect(hostMatch(event('KeyC', 'c', { ctrlKey: true }), row, []).keys).toEqual([9])
  expect(hostMatch(event('KeyG', 'G', { shiftKey: true, metaKey: true }), table[16], []).keys).toEqual([
    67, 76,
  ])
})
it('keeps possible matches highlighted without scoring them as definite presses', () => {
  const letter = match('KeyA', 'a')
  const shifted = match('Digit9', '(', 0, false, true)
  const opposite = match('ControlRight', 'Control', 16)
  const missingSide = hostMatch(event('', 'Control'), cells('&kp LCTRL', '&kp RCTRL'), [])
  const competing = hostMatch(event('ControlLeft', 'Control'), cells('&kp LCTRL', '&mt LCTRL Q'), [])
  const fallback = hostMatch(event('KeyS', 's'), [], table[0])
  expect(shifted).toMatchObject({ label: '9 → (', keys: [19, 53], possible: true })
  expect(opposite).toMatchObject({ keys: [35], possible: true })
  expect(missingSide).toMatchObject({ keys: [0, 1], possible: true })
  expect(competing).toMatchObject({ keys: [0, 1], possible: true })
  expect(fallback).toMatchObject({ keys: [36], possible: true, fromBase: true })
  expect(livePositions([letter, letter, shifted, opposite, fallback])).toEqual({
    keys: [35, 19, 53, 36],
    certain: [35],
  })
  expect(match('Unidentified', 'Unidentified')).toMatchObject({ label: 'Unknown key', keys: [] })
})
it('recognizes implicit shift in hotkeys and keeps equivalent shortcut candidates', () => {
  const row = cells('&kp LC(PLUS)', '&kp LC(LS(EQUAL))', '&kp LG(PLUS)')
  expect(hostMatch(event('Equal', '+', { ctrlKey: true, shiftKey: true }), row, [])).toMatchObject({
    keys: [0, 1],
    possible: true,
  })
  expect(hostMatch(event('Equal', '+', { metaKey: true, shiftKey: true }), row, []).keys).toEqual([2])
  const variants = cells('&kp LS(N1)', '&kp EXCLAMATION', '&kp N1')
  expect(hostMatch(event('Digit1', '!', { shiftKey: true }), variants, [])).toMatchObject({
    keys: [0, 1, 2],
    possible: true,
  })
})
