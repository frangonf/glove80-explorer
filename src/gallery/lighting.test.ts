import { describe, expect, it } from 'vitest'
import { catalog } from './catalog'
import { galleryLighting } from './lighting'

const preview = catalog.find((entry) => entry.layout.name.includes('v42-rc6'))!.layout
const current = catalog.find((entry) => entry.layout.name.endsWith('v52'))!.layout
const v42 = galleryLighting(preview)!
const v52 = galleryLighting(current)!

describe('Sunaku underglow', () => {
  it('uses only pinned gallery objects and leaves editor decorations alone', () => {
    expect(galleryLighting({ ...current })).toBeUndefined()
    for (const entry of catalog.filter((c) => c.author !== 'Sunaku')) {
      expect(galleryLighting(entry.layout)).toBeUndefined()
    }
    expect(preview.layers[0].decorations).toBeUndefined()
    expect(current.layers[0].decorations?.[35]?.color).toBe('#ffcdd2')
    for (const maps of [v42, v52]) {
      expect(maps.rgb[0][35]).toBe('#FF00FF')
      expect(maps.rgb[0].filter((c) => c !== '#000000')).toHaveLength(20)
      expect(maps.fade).toBeUndefined()
      expect(maps.rgb[31]).toBeUndefined()
      expect(Object.keys(maps.rgb)).toHaveLength(25)
      for (const row of Object.values(maps.rgb)) {
        expect(row).toHaveLength(80)
        expect(row.every((color) => /^#[A-F0-9]{6}$/.test(color))).toBe(true)
      }
    }
  })

  it('resolves named layers and the four mouse-speed aliases across both editions', () => {
    expect(v42.rgb[16]).toBe(v52.rgb[15]) // Cursor
    expect(v42.rgb[20]).toBe(v52.rgb[24]) // World
    expect(v42.rgb[24][37]).toBe('#FF7C4D') // MouseFine
    expect(v52.rgb[28][37]).toBe('#FF80BF') // Mouse_slow
    expect(v52.rgb[29][37]).toBe('#FFD900') // Mouse_fast
    expect(v52.rgb[30][37]).toBe('#80FF00') // Mouse_warp
    expect(v42.rgb[4]).toBeUndefined() // Dvorak
    expect(v52.rgb[4][35]).toBe('#00FF00') // macOS
  })

  it('preserves both colors of every lock binding, including the second System cluster', () => {
    expect(Object.values(v42.overrides).flat()).toHaveLength(33)
    expect(Object.values(v52.overrides).flat()).toHaveLength(36)
    expect(v42.rgb[0].slice(69, 72)).toEqual(['#6B1FCE', '#6B1FCE', '#0000FF'])
    expect(v52.rgb[0].slice(69, 72)).toEqual(['#6B1FCE', '#6B1FCE', '#000000'])
    expect(v42.overrides[22].map((o) => o.key)).toEqual([69, 70, 71, 76, 77, 78])
    expect(v52.overrides[21].map((o) => o.key)).toEqual([59, 60, 61, 69, 70, 71])
    for (const maps of [v42, v52]) {
      for (const row of Object.values(maps.overrides)) {
        expect(row.every((o) => o.color === (maps === v42 ? '#FF8000' : '#FFFFFF'))).toBe(true)
        expect(row.map((o) => o.lock)).toEqual(
          Array(row.length / 3)
            .fill(['scroll', 'num', 'caps'])
            .flat(),
        )
      }
    }
  })

  it('keeps the System controls aligned with each edition’s LED map', () => {
    expect(preview.layers[22].keys[27]).toBe('&rgb_ug RGB_TOG')
    expect(current.layers[21].keys[51]).toBe('&rgb_ug RGB_TOG')
    expect(v42.rgb[22][27]).toBe('#FF7C4D')
    expect(v52.rgb[21][51]).toBe('#FF7C4D')
  })
})
