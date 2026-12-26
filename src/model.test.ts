import { describe, it, expect } from 'vitest'
import {
  caps,
  comboGuide,
  combos,
  euro,
  examples,
  fromId,
  glyphGuide,
  glyphs,
  groups,
  indexFor,
  isDifferent,
  keyGuide,
  laugh,
  layers,
  positions,
  resolve,
  revision,
  rgb,
  route,
  scales,
  search,
  stack,
  table,
  target,
  type Guide,
} from './model'

function path(guide: Guide) {
  return guide.steps.map(({ kind, keys, held, layer }) => [kind, keys, held, layer])
}

describe('firmware snapshot', () => {
  it('covers both complete stacks with the same physical position order', () => {
    expect(groups.flatMap((g) => layers.slice(g.start, g.end))).toEqual(layers.slice(0, 32))
    expect(table).toHaveLength(64)
    expect(layers.slice(32).map((l) => l.name)).toEqual(layers.slice(0, 32).map((l) => l.name))
    expect(new Set(positions.map((p) => p.id)).size).toBe(80)
    expect(
      table.every(
        (row, l) =>
          row.length === 80 &&
          row.every((cell, k) => cell.layer === l && cell.k === k && cell.raw === layers[l].keys[k]),
      ),
    ).toBe(true)
    const thumbs = positions.filter((p) => p.id.includes(' T'))
    expect(thumbs.map((p) => p.id)).toEqual([
      'LH T1',
      'LH T2',
      'LH T3',
      'RH T3',
      'RH T2',
      'RH T1',
      'LH T4',
      'LH T5',
      'LH T6',
      'RH T6',
      'RH T5',
      'RH T4',
    ])
    expect(thumbs.map((p) => p.rot)).toEqual([30, 45, 60, -60, -45, -30, 20, 40, 60, -60, -40, -20])
  })
  it('does not invent lighting maps on the alternate bases, Magic or Linux layers', () => {
    expect(Object.keys(rgb).map(Number)).toEqual([0, ...Array.from({ length: 24 }, (_, i) => 7 + i)])
    for (const colors of Object.values(rgb)) {
      expect(colors).toHaveLength(80)
      expect(colors.every((color) => /^#[0-9A-F]{6}$/i.test(color))).toBe(true)
    }
    expect(rgb[0].slice(69, 72)).toEqual(['#6B1FCE', '#6B1FCE', '#0000FF'])
  })
})

describe('active layers and key lookup', () => {
  it('retains the firmware default and keeps layer 63 separate from layer 31', () => {
    expect(stack(0, 0)).toEqual([0])
    expect(stack(38, 38)).toEqual([0, 38])
    expect(stack(38, 63)).toEqual([0, 38, 63])
    const unordered = [31, 0, 63, 32]
    expect(resolve(unordered, 19).raw).toBe('&to 0')
    expect(unordered).toEqual([31, 0, 63, 32])
    expect(resolve([0, 31], 19).raw).toBe('&to 32')
  })
  it('falls through transparent positions but stops at a blocked binding', () => {
    expect(resolve(stack(1, 7), 23)).toBe(table[1][23])
    expect(resolve(stack(32, 56), 0)).toMatchObject({ layer: 55, raw: '&none' })
    expect(resolve(stack(32, 56), 38)).toMatchObject({ layer: 55, raw: '&mmv MOVE_RIGHT' })
    expect(resolve([7], 0)).toBe(table[0][0])
  })
  it('links all four mouse scales to the matching pointer layer', () => {
    expect(Object.values(scales)).toEqual(['1/16×', '1/4×', '4×', '12×'])
    for (const offset of [0, 32]) {
      for (const scale of [24, 25, 26, 27]) {
        const active = stack(offset, offset + scale)
        expect(active).toContain(offset + 23)
        expect(resolve(active, 35).raw).toBe('&msc MOUSE_SCROLL_UP')
      }
    }
  })
  it('distinguishes OS shortcuts, hold actions and combo availability from equivalent keys', () => {
    for (const [layer, k] of [
      [16, 39],
      [0, 25],
      [0, 35],
      [0, 53],
    ]) {
      expect(isDifferent(table[layer][k], table[layer + 32][k])).toBe(true)
    }
    expect(isDifferent(table[0][23], table[32][23])).toBe(false)
    expect(isDifferent(table[0][64], table[32][64])).toBe(false)
  })
  it.each([
    [0, 35, 8],
    [1, 35, -1],
    [0, 25, -1],
    [32, 35, 40],
    [38, 41, 47],
    [3, 68, 19],
    [5, 71, 7],
    [32, 74, 53],
    [32, 78, 59],
    [40, 69, 16], // The shared LAY_LH_T4 macro still points at macOS Cursor.
    [62, 69, 48],
    [31, 19, 32],
    [63, 19, 0],
    [63, 54, 61],
    [29, 54, 30],
    [61, 54, 30], // Both Factory layers use the same &lower dance.
  ])('links layer %i position %i to %i', (layer, key, expected) => {
    expect(target(table[layer][key])).toBe(expected)
  })
})

describe('guided gestures', () => {
  it('chooses a different physical trigger or inspection if the destination occupies its own hold key', () => {
    for (const layer of [7, 39]) {
      const guide = keyGuide(layer - 7, layer, 71)
      expect(guide.steps.length).toBeGreaterThan(0)
      for (const step of guide.steps) {
        expect(step.keys.some((k) => step.held.includes(k))).toBe(false)
      }
    }
  })
  it('inspects unreachable, blocked and sensitive keys without telling the user to press them', () => {
    for (const [layer, k] of [
      [16, 0],
      [7, 0],
      [28, 23],
      [31, 9],
      [31, 34],
      [31, 46],
      [63, 0],
    ]) {
      expect(path(keyGuide(layer >= 32 ? 32 : 0, layer, k))).toEqual([['Inspect', [k], [], layer]])
    }
    expect(route(0, 28, 23)).toEqual([])
    expect(route(0, 20, 46, ['invalid'])).toEqual([])
  })
  it.each([0, 32])('shows physical Ctrl + Shift + Tab and copy sequences from base %i', (base) => {
    const cursor = base + 16
    expect(path(fromId('previous-tab', base)!)).toEqual([
      ['Hold', [69], [], cursor],
      ['Hold', [35], [69], cursor],
      ['Tap', [29], [69, 35], cursor],
      ['Release', [35, 69], [], base],
    ])
    expect(table[cursor][35].tap).toBe('Ctrl')
    expect(table[cursor][29].raw).toBe('&kp LS(TAB)')
    expect(path(fromId('copy', base)!)).toEqual([
      ['Hold', [69], [], cursor],
      ['Tap', [39], [69], cursor],
      ['Release', [69], [], base],
    ])
    expect(table[cursor][39].raw).toBe(base === 0 ? '&kp _COPY' : '&kp _LINUX_COPY')
  })
  it.each([0, 32])('releases mouse speed before the pointer layer on base %i', (base) => {
    expect(path(fromId('fine', base)!)).toEqual([
      ['Hold', [73], [], base + 23],
      ['Hold', [43], [73], base + 24],
      ['Tap', [38], [73, 43], base + 24],
      ['Release', [43, 73], [], base],
    ])
  })
  it('switches between the two QWERTY stacks from every alternate layout', () => {
    for (const offset of [0, 32]) {
      for (let i = 0; i < 7; i++) {
        const base = offset + i
        expect(path(fromId('switch', base)!)).toEqual([
          ['Hold', [64], [], offset + 31],
          ['Tap', [19], [64], offset + 31],
          ['Release', [64], [], 32 - offset],
        ])
        for (const guide of examples(base)) {
          expect(guide.steps.length).toBeGreaterThan(0)
          expect(guide.url).toContain('/blob/' + revision + '/')
        }
      }
    }
  })
  it('uses the right-hand sticky Ctrl position for € and different Shift positions for World and Emoji', () => {
    expect(path(glyphGuide(0, euro))).toEqual([
      ['Hold', [75], [], 20],
      ['Tap', [42], [75], 20],
      ['Tap', [46], [75], 20],
      ['Release', [75], [], 0],
    ])
    for (const [glyph, keys] of [
      ['Ü', [75, 41, 42, 25, 75]],
      ['🥳', [68, 38, 16, 68]],
    ] as const) {
      const guide = glyphGuide(
        32,
        glyphs.findIndex((g) => g.glyph === glyph),
      )
      expect(guide.steps.flatMap((step) => step.keys)).toEqual(keys)
    }
    expect(glyphGuide(32, laugh).subtitle).toContain('U+1F602')
  })
  it('gives every indexed glyph a reachable terminal key in both stacks', () => {
    const missing: string[] = []
    for (const offset of [0, 32]) {
      glyphs.forEach((g, n) => {
        const { steps } = glyphGuide(offset, n)
        const terminal = steps.at(-2)
        if (
          steps.length !== g.mods.length + 3 ||
          terminal?.keys[0] !== g.key ||
          terminal?.layer !== offset + g.layer ||
          terminal?.kind !== 'Tap'
        )
          missing.push(offset + ' ' + g.name)
      })
    }
    expect(missing).toEqual([])
  })
  it('uses combo masks and identifies the triple-thumb reset as a switch', () => {
    expect(new Set(combos.map((c) => c.name)).size).toBe(20)
    expect(comboGuide(0, caps).unavailable).toBe(false)
    expect(comboGuide(7, caps).unavailable).toBe(true)
    expect(comboGuide(32, caps).unavailable).toBe(true)
    const reset = combos.findIndex((c) => c.name === 'combo_sticky_base_layer_reset_right')
    const guide = comboGuide(30, reset)
    expect(path(guide)).toEqual([['Chord', [57, 56, 55], [], 30]])
    expect(guide.note).toContain('50 ms')
    expect(guide.note).toMatch(/clears overlays/i)
    expect(guide.url).toMatch(/combos\.dtsi#L170$/)
    expect(comboGuide(31, reset).unavailable).toBe(true)
  })
})

describe('search and shareable guide IDs', () => {
  const mac = indexFor(0),
    linux = indexFor(32)
  it('returns the featured guides for an empty query and avoids duplicate results', () => {
    for (const [base, index] of [
      [0, mac],
      [32, linux],
    ] as const) {
      expect(search(index, ' ', base).map((r) => r.id)).toEqual(examples(base).map((g) => g.id))
      const ids = index.map((r) => r.id)
      expect(ids.filter((id, i) => ids.indexOf(id) !== i)).toEqual([])
    }
  })
  it('accepts shortcut symbols, aliases, names and the literal Unicode character', () => {
    for (const [query, id] of [
      ['Control + Shift + Tab', 'previous-tab'],
      ['Ctrl ⇧ Tab', 'previous-tab'],
      ['command+c', 'copy'],
      ['⌘ C', 'copy'],
      ['euro', 'glyph-' + euro],
      ['€', 'glyph-' + euro],
      ['😂', 'glyph-' + laugh],
      ['tears of joy', 'glyph-' + laugh],
      ['Caps Word', 'combo-' + caps],
    ]) {
      expect(search(mac, query, 0)[0]?.id, query).toBe(id)
    }
    expect(search(linux, 'Ctrl+C', 32)[0]?.id).toBe('copy')
    expect(search(linux, 'nonexistent-behavior-xyz', 32)).toEqual([])
  })
  it('keeps results on the selected OS and translates relative guide IDs on lookup', () => {
    expect(linux.filter((r) => r.layer !== undefined).every((r) => r.layer! >= 32)).toBe(true)
    expect(search(linux, '_LINUX_COPY', 32)).toContainEqual(
      expect.objectContaining({ layer: 48, key: 39 }),
    )
    expect(search(linux, 'layer 63', 32)[0]?.layer).toBe(63)
    expect(fromId('key-16-39', 32)?.steps[1]).toMatchObject({ layer: 48, keys: [39] })
    for (const id of ['', 'key-32-0', 'key-0-80', 'key-0', 'combo-20', 'glyph-9999', 'bad']) {
      expect(fromId(id, 0)).toBeUndefined()
    }
  })
})
describe('search disambiguation', () => {
  const index = indexFor(0)
  it('prefers a physical base letter over character descriptions', () => {
    expect(search(index, 'A', 0)[0]).toMatchObject({ key: 35, layer: 0 })
  })
  it('finds the named layer before a similar guide', () => {
    expect(search(index, 'Mouse slow', 0)[0].layer).toBe(25)
  })
  it('looks up code points including the euro sign', () => {
    expect(search(index, 'U+20AC', 0)[0].id).toBe('glyph-' + euro)
  })
  it('checks combo scope against the highest layer even on inherited keys', () => {
    expect(isDifferent(table[0][70], table[32][70], 16, 48)).toBe(false)
  })
})
