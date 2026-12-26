import { describe, expect, it } from 'vitest'
import type { ImportedLayout } from '../importTypes'
import { positions } from '../model'
import { compare, current, links, linksFor, pathsFrom, previous, previewRow } from './data'

function layout(): ImportedLayout {
  return {
    name: 'Example',
    layers: ['Base', 'Navigation', 'Utility'].map((name) => ({ name, keys: Array(80).fill('&trans') })),
    combos: [{ name: 'escape', keys: [12, 13], binding: '&kp ESC', layers: [0, 1], ms: 35 }],
    warnings: [],
  }
}

describe('layer links', () => {
  it('finds real hold keys, scoped combos, mouse paths, and the OS switch', () => {
    expect(links.find((e) => e.from === 0 && e.to === 16)).toMatchObject({ kind: 'Hold', keys: [69] })
    expect(links.find((e) => e.from === 0 && e.to === 28)).toMatchObject({
      kind: 'Toggle',
      combo: 'combo_gaming_layer_toggle',
    })
    expect(links.some((e) => e.from === 32 && e.to === 60)).toBe(false)
    expect(links.find((e) => e.from === 31 && e.to === 32)).toMatchObject({ kind: 'Switch', keys: [19] })
    const paths = pathsFrom(links, 0)
    expect(paths.get(24)?.map((e) => e.to)).toEqual([23, 24])
    expect(paths.get(32)?.map((e) => e.to)).toEqual([31, 32])
    expect(paths.has(60)).toBe(false)
  })
  it('keeps combo alternatives, honors scope and stops at cycles', () => {
    const l = layout()
    l.layers[0].keys[0] = '&lt 1 TAB'
    l.layers[1].keys[1] = '&to 0'
    l.combos[0].binding = '&tog 2'
    l.combos[0].layers = [1]
    expect(
      pathsFrom(linksFor(l), 0)
        .get(2)
        ?.map((e) => e.keys),
    ).toEqual([[0], [12, 13]])
    l.combos[0].layers = []
    expect(
      pathsFrom(linksFor(l), 0)
        .get(2)
        ?.map((e) => e.keys),
    ).toEqual([[12, 13]])
    l.layers[0].keys[0] = '&mo UNKNOWN'
    expect(pathsFrom(linksFor(l), 0).has(1)).toBe(false)
  })
})

describe('revision comparison', () => {
  it('guards the verified QWERTY swap when the bundled snapshot changes', () => {
    if (current.name !== 'Fran · e6f483a9') {
      expect(previous).toBeUndefined()
      return
    }
    expect(previous).toBeDefined()
    const diff = compare(previous!, current)
    expect(diff.map((x) => [x.before.layer, ...x.before.keys])).toEqual([
      [0, 22],
      [0, 34],
      [32, 22],
      [32, 34],
    ])
    expect(diff[0]).toMatchObject({
      name: positions[22].id,
      oldValue: '&kp GRAVE',
      newValue: '&kp EQUAL',
    })
    expect(previewRow(previous!, 0)[22].tap).toBe('`')
    expect(previewRow(current, 0)[22].tap).toBe('=')
  })
  it('ignores binding whitespace and order of chord positions and layer scopes', () => {
    const a = layout(),
      b = layout()
    b.layers[0].keys[1] = ' &trans '
    b.combos[0].layers.reverse()
    b.combos[0].keys.reverse()
    expect(compare(a, b)).toEqual([])
  })
  it('isolates timeouts, changes to combo actions and added or removed layers', () => {
    const a = layout(),
      b = layout()
    b.layers[0].name = 'Home'
    b.layers.pop()
    b.combos[0].binding = '&kp DEL'
    b.combos[0].ms = 50
    const changes = compare(a, b)
    expect(changes.filter((c) => c.category === 'Layers')).toHaveLength(2)
    expect(changes.filter((c) => c.category === 'Keys')).toHaveLength(80)
    expect(changes.find((c) => c.category === 'Combos')?.after.keys).toEqual([12, 13])
    expect(changes.find((c) => c.category === 'Timeouts')).toMatchObject({
      oldValue: '35 ms',
      newValue: '50 ms',
    })
    expect(compare(b, a).find((c) => c.category === 'Keys')?.oldValue).toBeUndefined()
  })
  it('matches duplicate combo names by occurrence and preserves decoration labels in previews', () => {
    const a = layout(),
      b = layout()
    b.combos.push({ ...b.combos[0], binding: '&kp RET' })
    b.layers[0].decorations = [{ label: '☺' }]
    expect(compare(a, b)).toHaveLength(1)
    expect(previewRow(b, 0)[0].tap).toBe('☺')
  })
})
