import { expect, test } from 'vitest'
import { adjust, defaults, displayColor, effects, pixels } from './engine'
import type { Lighting, LightingMaps } from './types'

const red: Lighting = {
  ...defaults,
  on: true,
  effect: 'Solid',
  hue: 0,
  saturation: 100,
  brightness: 100,
}
const black = '#000000'

test('fresh settings are dark and effect changes wrap in firmware order', () => {
  expect(pixels(defaults, undefined, 0, 0)).toEqual(Array(80).fill(black))
  expect(adjust(defaults, 'RGB_TOG')).toMatchObject({ on: true, effect: 'Swirl' })
  expect(adjust(red, 'RGB_OFF').on).toBe(false)
  expect(adjust(defaults, 'RGB_ON').on).toBe(true)
  expect(effects).toEqual(['Solid', 'Breathe', 'Spectrum', 'Swirl', 'Layer'])
  const previous = adjust(red, 'RGB_EFR')
  expect(previous.effect).toBe('Layer')
  expect(adjust(previous, 'RGB_EFF')).toEqual(red)
})

test('hue wraps and the saturation, speed and brightness controls clamp', () => {
  expect(adjust(defaults, 'RGB_HUI').hue).toBe(295)
  expect(adjust(red, 'RGB_HUD').hue).toBe(350)
  expect(adjust(defaults, 'RGB_SAD').saturation).toBe(65)
  expect(adjust(red, 'RGB_SAI').saturation).toBe(100)
  expect(adjust(defaults, 'RGB_BRI').brightness).toBe(20)
  expect(adjust(red, 'RGB_BRI').brightness).toBe(100)
  expect(adjust({ ...red, brightness: 2 }, 'RGB_BRD').brightness).toBe(0)
  expect(adjust({ ...red, speed: 5 }, 'RGB_SPI').speed).toBe(5)
  expect(adjust({ ...red, speed: 1 }, 'RGB_SPD').speed).toBe(1)
})

test('solid uses the 4–80 percent output range and truncates RGB channels', () => {
  expect(pixels(red, undefined, 0, 10)).toEqual(Array(80).fill('#CC0000'))
  expect(pixels({ ...red, brightness: 0 }, undefined, 0, 0)[0]).toBe('#0A0000')
  expect(pixels({ ...defaults, on: true, effect: 'Solid' }, undefined, 0, 0)[0]).toBe('#210A28')
})

test('breathe overrides brightness and resets after the final full frame', () => {
  const s: Lighting = { ...red, brightness: 0, effect: 'Breathe' }
  const frame = (tick: number) => pixels(s, undefined, 0, tick)[0]
  expect([0, 20, 40, 60, 80, 81].map(frame)).toEqual([
    '#CC0000',
    '#660000',
    black,
    '#660000',
    '#CC0000',
    '#CC0000',
  ])
})

test('spectrum advances by speed and swirl by twice speed along each independent strip', () => {
  const s: Lighting = { ...red, hue: 200, effect: 'Spectrum' }
  expect(pixels(s, undefined, 0, 40)).toEqual(Array(80).fill('#00CC00'))
  const swirl = { ...s, effect: 'Swirl' } as const
  const first = pixels(swirl, undefined, 0, 0)
  expect(new Set(first).size).toBe(40)
  expect(first[52]).toBe('#CC0000')
  expect(first[57]).toBe(first[52])
  expect(first[4]).toBe('#66CC00')
  expect(first[5]).toBe(first[4])
  expect(first[64]).toBe('#CC001E')
  expect(first[79]).toBe(first[64])
  expect(pixels(swirl, undefined, 0, 20)[52]).toBe('#00CC00')
  expect(pixels(swirl, undefined, 0, 60)).toEqual(first)
})

test('layer uses only exact layer IDs and applies lock colors before channel scaling', () => {
  const s: Lighting = { ...defaults, on: true, effect: 'Layer', caps: true }
  const maps: LightingMaps = {
    rgb: { 0: Array(80).fill('#0000FF') },
    overrides: { 0: [{ key: 71, lock: 'caps', color: '#FF8000' }] },
  }
  expect(pixels(s, maps, 0, 5000)[71]).toBe('#100800')
  expect(pixels({ ...s, caps: false }, maps, 0, 0)[71]).toBe('#000010')
  expect(pixels(s, maps, 32, 0)).toEqual(Array(80).fill(black))
  expect(pixels(s, undefined, 0, 0)).toEqual(Array(80).fill(black))
  maps.fade = { 0: 1 }
  expect(pixels(s, maps, 0, 19)[71]).toBe('#100800')
  expect(pixels(s, maps, 0, 20)[71]).toBe('#0D0500')
  expect(pixels(s, maps, 0, 25)[71]).toBe(black)
})

test('screen correction keeps black and lifts dim LEDs without shifting the hue', () => {
  expect(displayColor(black)).toBe(black)
  expect(displayColor('#100800')).toBe('#482400')
  expect(displayColor('#FFFFFF')).toBe('#FFFFFF')
})
