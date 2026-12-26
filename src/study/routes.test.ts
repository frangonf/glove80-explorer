import { describe, it, expect } from 'vitest'
import { boardFrame, buildIndex, sequence, units } from './routes'
import { glyphs, table, target } from '../model'
describe('study routes', () => {
  it('finds every printable ASCII character, line break, tab and published glyph on every base', () => {
    for (const offset of [0, 32])
      for (let n = 0; n < 7; n++) {
        const base = offset + n
        const index = buildIndex(base)
        const sample =
          Array.from({ length: 95 }, (_, i) => String.fromCodePoint(i + 32)).join('') + '\r\n\t'
        expect(sequence(index, sample).missing).toEqual([])
        const missing = glyphs.filter((g) => !index.symbols.has(g.glyph.replaceAll('\ufe0f', '')))
        expect(missing).toEqual([])
        const invalid = [...index.symbols.values(), ...index.actions.values()].filter((path) =>
          path.steps.some(
            (s) =>
              s.keys.some((k) => s.held.includes(k)) ||
              (s.kind === 'Hold' &&
                s.layer !== base &&
                !s.held.length &&
                target(table[base][s.keys[0]]) !== s.layer),
          ),
        )
        expect(invalid).toEqual([])
      }
  })

  it('handles decomposed accents, variant selectors, joined emoji and unmapped text', () => {
    expect([...units('e\u0301☀️🧑‍🚀\r\n')]).toEqual(['é', '☀', '🧑‍🚀', '\n'])
    const { beats, missing } = sequence(buildIndex(0), '€界界')
    expect(beats.slice(0, 4).map((b) => b.gesture?.steps[b.step].keys)).toEqual([[75], [42], [46], [75]])
    expect(missing).toEqual(['界'])
    expect(beats).toHaveLength(6)
    expect(boardFrame(0, beats[2].gesture!, 2)).toMatchObject({
      layer: 20,
      selected: [46],
      held: [75],
      legends: { 46: '€' },
    })
  })
  it('routes shortcuts, modifier holds and combos from their real active bases', () => {
    const mac = buildIndex(0),
      linux = buildIndex(32)
    const previous = mac.actions.get('Previous tab')!
    expect(boardFrame(0, previous, 2)).toMatchObject({
      layer: 16,
      held: [69, 35],
      legends: { 35: 'Ctrl' },
    })
    expect(linux.actions.get('Copy')?.detail).toContain('Ctrl')
    expect(mac.actions.get('Copy')?.detail).toContain('Cmd')
    const combo = '⟦Caps Word · left⟧'
    expect(sequence(linux, combo).missing).toEqual([combo])
    expect(sequence(mac, combo).beats[0].gesture?.steps[0].keys).toEqual([69, 70])
    expect(mac.symbols.get('a')?.steps.map((s) => s.keys)).toEqual([[35]])
    expect(mac.symbols.get('A')?.steps.map((s) => s.keys)).toEqual([[41], [35], [41]])
    expect(mac.symbols.get('!')?.steps.map((s) => s.keys)).toEqual([[74], [22], [74]])
  })
})
