import { describe, expect, it } from 'vitest'
import { parseMoergo } from './parseMoergo'

const key = (value: string | number, ...params: unknown[]) => ({ value, params })
const blank = () => Array<unknown>(80).fill({ value: '&trans' })
const read = (data: unknown) => parseMoergo(JSON.stringify(data), 'Test layout.json')
const combo = { name: 'combo_esc', keyPositions: [23, 24], binding: key('&kp', key('ESC')) }

describe('MoErgo Layout Editor backups', () => {
  it('keeps positions, nested shortcuts, custom bindings, layer zero and combo scope', () => {
    const base = blank()
    const lower = blank()
    base[23] = key('&kp', key('Q'))
    base[24] = key('&kp', key('W'))
    base[35] = { ...key('Custom', key('&LeftPinky (A, LAYER_Base)')), decoration: { label: 'A' } }
    base[52] = key('&lt', key(1), key('SPACE'))
    lower[0] = key('&to', key(0))
    lower[11] = key('&bt', key('BT_SEL'), key('0'))
    lower[79] = key('&kp', key('LC', key('LS', key('TAB'))))
    const json = JSON.stringify({
      keyboard: 'glove80',
      firmware_api_version: '1',
      title: 'Two layers',
      layer_names: ['Base', 'Lower'],
      layers: [base, lower],
      combos: [
        { ...combo, timeoutMs: 42, layers: [0] },
        { ...combo, name: 'other', binding: key('&tog', key(1)), keyPositions: [0, 79], layers: [-1] },
      ],
    })
    const layout = parseMoergo('\uFEFF' + json, 'test.json')
    expect(layout.name).toBe('Two layers')
    expect(layout.layers.map((l) => l.name)).toEqual(['Base', 'Lower'])
    expect(layout.layers[0].keys).toHaveLength(80)
    expect(layout.layers[0].keys.slice(22, 25)).toEqual(['&trans', '&kp Q', '&kp W'])
    expect(layout.layers[0].keys[35]).toBe('&LeftPinky (A, LAYER_Base)')
    expect(layout.layers[0].decorations?.[35]).toEqual({ label: 'A' })
    expect(layout.layers[1].decorations).toBeUndefined()
    expect(layout.layers[0].keys[52]).toBe('&lt 1 SPACE')
    expect(layout.layers[1].keys[0]).toBe('&to 0')
    expect(layout.layers[1].keys[11]).toBe('&bt BT_SEL 0')
    expect(layout.layers[1].keys[79]).toBe('&kp LC(LS(TAB))')
    expect(layout.combos).toEqual([
      { name: 'combo_esc', keys: [23, 24], binding: '&kp ESC', layers: [0], ms: 42 },
      { name: 'other', keys: [0, 79], binding: '&tog 1', layers: [], ms: 50 },
    ])
    expect(layout.warnings).toEqual([])
  })

  it('preserves empty labels, descriptions and background RGB in key order', () => {
    const row = blank()
    row[1] = {
      value: '&none',
      decoration: { label: '', description: 'Hold for Ctrl', background: '#aAbBCCff', color: '#ffffff' },
    }
    row[79] = { value: '&magic', decoration: { background: '#654321' } }
    const decorations = read({ layers: [row] }).layers[0].decorations
    expect(decorations).toHaveLength(80)
    expect(decorations?.[0]).toBeNull()
    expect(decorations?.[1]).toEqual({ label: '', description: 'Hold for Ctrl', color: '#aAbBCC' })
    expect(decorations?.[79]).toEqual({ color: '#654321' })
  })

  it('discards invalid decoration fields independently', () => {
    const row = blank()
    row[0] = {
      value: '&none',
      decoration: {
        label: 'Keep',
        background: 'url(https://example.com)',
        description: 'x'.repeat(1025),
      },
    }
    row[1] = {
      value: '&none',
      decoration: { label: 'x'.repeat(257), description: {}, background: '#abc' },
    }
    row[2] = { value: '&none', decoration: { background: '#123456; display: none' } }
    expect(read({ layers: [row] }).layers[0].decorations?.slice(0, 3)).toEqual([
      { label: 'Keep' },
      null,
      null,
    ])
  })

  it('treats custom behavior definitions as inert even without custom device-tree code', () => {
    const row = blank()
    row[4] = key('Custom', key('&my_macro'))
    const layout = read({ layers: [row], custom_defined_behaviors: '#define my_macro kp A' })
    expect(layout.layers[0].keys[4]).toBe('&my_macro')
    expect(layout.warnings).toEqual([expect.stringContaining('custom behavior')])
    expect(read({ layers: [row], custom_defined_behaviors: '  ' }).warnings).toEqual([])
  })

  it('accepts the older keymap field and missing combo list', () => {
    const layout = read({ keymap: 'default', layer_names: ['base', 'fn'], layers: [blank(), blank()] })
    expect(layout.name).toBe('default')
    expect(layout.combos).toEqual([])
    expect(layout.warnings).toEqual([])
    expect(read({ layers: [blank()] }).name).toBe('Test layout')
  })

  it('reports ignored code and invalid combos without affecting valid ones', () => {
    const layout = read({
      layers: [blank()],
      custom_devicetree: 'combos { /* custom */ };',
      combos: [
        combo,
        { ...combo, layers: [1] },
        { ...combo, keyPositions: [23, 80] },
        { ...combo, keyPositions: [0, 0] },
        { ...combo, binding: {} },
        { ...combo, timeoutMs: -2 },
      ],
    })
    expect(layout.combos).toHaveLength(1)
    expect(layout.combos[0].layers).toEqual([])
    expect(layout.warnings).toEqual([
      expect.stringContaining('5 invalid combos'),
      expect.stringContaining('device-tree'),
    ])
  })

  it('rejects invalid files and incorrect dimensions', () => {
    expect(() => parseMoergo('{', 'bad.json')).toThrow(/Invalid JSON/)
    expect(() => read(null)).toThrow(/No layers/)
    expect(() => read({ layers: [] })).toThrow(/No layers/)
    expect(() => read({ keyboard: 'go60', layers: [blank()] })).toThrow(/another keyboard/)
    expect(() => read({ layers: [blank().slice(1)] })).toThrow(/80/)
    expect(() => read({ layers: Array(65).fill(blank()) })).toThrow(/64/)
  })

  it('bounds names, combo count and binding length', () => {
    expect(() => read({ layers: [blank()], layer_names: ['x'.repeat(257)] })).toThrow(/256/)
    expect(() => read({ layers: [blank()], combos: Array(1025).fill(combo) })).toThrow(/1,024/)
    const row = blank()
    row[1] = key('&kp', key('LC', key('x'.repeat(1024))))
    expect(() => read({ layers: [row] })).toThrow(/key position 1/)
  })

  it('rejects malformed or excessively nested bindings with their location', () => {
    let deep = key('K')
    for (let i = 0; i < 80; i++) deep = key('LS', deep)
    const row = blank()
    for (const bad of [
      null,
      {},
      key('Custom'),
      key('&kp', {}),
      key('&kp', deep),
      { value: '&kp', params: {} },
    ]) {
      row[42] = bad
      expect(() => read({ layers: [row] })).toThrow(/layer 0 at key position 42/)
    }
  })
})
