import { expect, it, vi } from 'vitest'
import * as T from 'three'
import { buildKeys, faces, plateWeights, tintCap } from './key'
import { defaults, finishes, glowModes } from './setup'
import { capGeometry } from './geometry'

const simulator = {
  base: 0,
  layer: 0,
  lights: true,
  colors: ['#ff5533'],
  ledFrame: () => () => {},
}

it('keeps animated RGB independent of static artwork and decorative glow modes', () => {
  for (const glow of glowModes) {
    const labels = faces({ ...simulator, selected: [0], held: [2] }, { ...defaults, glow })
    expect(labels.every((face) => !face.led)).toBe(true)
    expect(labels[0].lit).toBe(true)
    expect(labels[2].held).toBe(true)
  }
  expect(faces({ ...simulator, ledFrame: undefined })[0].led).toBe('#ff5533')
})

it('projects local spill across the upper housing without illuminating the bottom', () => {
  const geo = new T.BufferGeometry()
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute([0, 0, 0, 0.5, 0, 0, 0, -0.15, 0, 2.5, 0, 0], 3),
  )
  geo.setAttribute('normal', new T.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 1, 0], 3))
  plateWeights(geo, [new T.Vector3(), new T.Vector3(1, 0, 0)])
  const energy = geo.getAttribute('ledWeight')
  const sources = geo.getAttribute('ledIndex')
  expect(energy.getX(0)).toBeGreaterThan(energy.getX(1))
  expect(energy.getX(1)).toBeGreaterThan(0)
  expect(energy.getX(1)).toBe(energy.getY(1))
  expect([sources.getX(1), sources.getY(1)]).toEqual([0, 1])
  expect(Array.from(energy.array.slice(8)).every((v) => v === 0)).toBe(true)
  geo.dispose()
})

it('retains the LED hue on every finish, including when a key is held or selected', () => {
  const material = new T.MeshStandardMaterial()
  for (const finish of finishes) {
    const labels = faces({ ...simulator, selected: [1], held: [2] }, { ...defaults, finish })
    for (const face of labels.slice(0, 3)) {
      tintCap(material, new T.Color('#00ff00'), face, false)
      expect(material.color.g).toBeGreaterThan(material.color.r)
      expect(material.emissive.g * material.emissiveIntensity).toBeGreaterThan(0)
      expect(material.emissiveIntensity).toBeLessThan(0.1)
    }
  }
  material.dispose()
})

it('changes LED uniforms without repainting the map and restores static output on cleanup', () => {
  const paint = vi.fn()
  const ctx = {
    createRadialGradient: () => ({ addColorStop() {} }),
    fillRect: paint,
    fillText() {},
    measureText: () => ({ width: 65 }),
  }
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) })
  try {
    const key = buildKeys(capGeometry())[0]
    const { material } = key.cap
    const face = faces(simulator)[0]
    key.update(face, false, false, false)
    const version = material.map!.version
    paint.mockClear()
    expect(key.illuminate('#ff0000')).toBe(true)
    expect(key.illuminate('#ff0000')).toBe(false)
    expect(key.illuminate('#00ff00')).toBe(true)
    expect(key.source.getHexString()).toBe('00ff00')
    expect(material.map!.version).toBe(version)
    expect(paint).not.toHaveBeenCalled()
    key.illuminate()
    expect(key.source.getHex()).toBe(0)
    expect(material.color.getHexString()).toBe('ffffff')
    key.update(faces({ ...simulator, ledFrame: undefined })[0], false, false, false)
    expect(material.emissive.getHexString()).toBe('ff5533')
  } finally {
    vi.unstubAllGlobals()
  }
})
