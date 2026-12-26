import { expect, test } from 'vitest'
import { defaults } from './engine'
import { statusFrame } from './status'

const black = '#000000'
const raw = Array<string>(80).fill('#030303')

test('Magic overlays only the left strip, showing batteries, USB, BLE slots and active layers 0–5', () => {
  const frame = statusFrame(raw, defaults, [3, 5, 6, 32], 500)
  expect(frame.slice(10, 16)).toEqual(['#500050', black, black, '#500050', black, '#500050'])
  expect(frame.slice(22, 28)).toEqual([...Array(5).fill('#005000'), black])
  expect(frame.slice(34, 40)).toEqual([...Array(4).fill('#005000'), black, black])
  for (const key of [69, 70, 52, 53]) expect(frame[key]).toBe('#210940')
  expect(frame[71]).toBe('#505050')
  expect(frame[68]).toBe(black)
  expect(frame[79]).toBe('#030303')
  expect(raw[10]).toBe('#030303')
})

test('status shows locks in red even with normal lighting off', () => {
  const locks = { ...defaults, caps: true, scroll: true }
  const frame = statusFrame(Array(80).fill(black), locks, [], 7000)
  expect(frame.slice(2, 5)).toEqual(['#500000', black, '#500000'])
  expect(statusFrame(raw, { ...defaults, num: true }, [], 500)[3]).toBe('#500000')
})

test('status fades in over 500 ms, stays through 8 seconds, then fades out over 2 seconds', () => {
  const at = (ms: number) => statusFrame(raw, defaults, [], ms)[71]
  expect(at(0)).toBe('#030303')
  expect(at(250)).toBe('#292929')
  expect(at(500)).toBe('#505050')
  expect(at(8000)).toBe('#505050')
  expect(at(9000)).toBe('#292929')
  expect(at(10000)).toBe('#030303')
})
