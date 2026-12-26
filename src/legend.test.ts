import { describe, expect, it } from 'vitest'
import { legend, comboLabel } from './legend'
import firmware from './firmware.json'

const at = (layer: number, pos: number) => legend(firmware.layers[layer].keys[pos], layer)

describe('Glove80 legends', () => {
  it('covers the entire source keymap with compact keycaps', () => {
    const missing = new Set<string>()
    const long = new Set<string>()
    firmware.layers.forEach(({ keys }, layer) =>
      keys.forEach((raw) => {
        const { tap, hold, detail } = legend(raw, layer)
        if (!tap.trim() || !detail.trim() || detail.includes('Unmapped') || detail.includes('undefined'))
          missing.add(raw)
        for (const label of [tap, hold]) if (label && [...label].length > 9) long.add(label)
      }),
    )
    expect([...missing]).toEqual([])
    expect([...long]).toEqual([])
  })
  it('models position-dependent home-row modifiers, with extra Ctrl on macOS only', () => {
    expect(at(0, 35)).toMatchObject({ tap: 'A', hold: 'Ctrl' })
    expect(at(0, 37)).toMatchObject({ tap: 'D', hold: 'Cmd' })
    expect(at(32, 35)).toMatchObject({ tap: 'A', hold: 'Super' })
    expect(at(32, 37)).toMatchObject({ tap: 'D', hold: 'Ctrl' })
    expect(at(0, 25)).toMatchObject({ tap: 'E', hold: 'Ctrl' })
    expect(at(32, 25).hold).toBeUndefined()
    expect(legend('  &RightPinky(SEMI,  LAYER_QWERTY) ', 0)).toEqual(at(0, 44))
    expect(at(0, 35).detail).toContain('280 ms')
    expect(at(0, 38).detail).toContain('190 ms')
  })
  it('keeps literal thumb actions and alternative bases independent', () => {
    expect(at(0, 69)).toMatchObject({ tap: '⌫', hold: 'Cursor' })
    expect(at(1, 69)).toMatchObject({ tap: 'Space', hold: 'Cursor' })
    expect(at(1, 74)).toMatchObject({ tap: 'R', hold: 'Symbol' })
    expect(at(3, 68)).toMatchObject({ tap: '@', hold: 'Emoji' })
    expect(at(5, 71).detail).toContain('Retro-tap')
    expect(at(32, 79)).toMatchObject({ tap: 'RGB', hold: 'Magic' })
    expect(at(0, 53).detail).toContain('<')
    expect(at(3, 11).detail).toContain('|')
  })
  it('separates inherited keys from blocked keys and positional fallback macros', () => {
    expect(at(24, 0).detail).toContain('Transparent')
    expect(at(23, 0).detail).toContain('Blocked')
    expect(at(8, 23).tap).toBe('AQ')
    expect(at(8, 36)).toMatchObject({ tap: 'AS', hold: 'Alt' })
    expect(at(8, 0).tap).toBe('A')
    expect(at(40, 69).detail).toContain('16, macOS')
    expect(at(7, 72).detail).toContain('usage 0')
  })
  it('uses the actual shortcuts and layer targets on each OS', () => {
    expect(at(16, 39).tap).toBe('⌘C')
    expect(at(48, 39).tap).toBe('Ctrl+C')
    expect(at(48, 47).tap).toBe('⌘A')
    expect(at(31, 19).tap).toBe('Linux')
    expect(at(63, 19).tap).toBe('macOS')
    expect(at(31, 54).detail).toContain('Toggle Factory')
    expect(at(31, 69).detail).toContain('disconnect')
  })
  it('shows the unmodified Unicode output including special invisible and empty cases', () => {
    expect(at(19, 28).tap).toBe('😂')
    expect(at(51, 28).tap).toBe('😂')
    expect(at(20, 37).tap).toBe('é')
    expect(at(52, 37).tap).toBe('é')
    expect(at(19, 69).tap).toBe('ZWJ')
    expect(at(19, 35).detail).toContain('no output')
  })
  it('explains combo effects from this firmware rather than inferring them from names', () => {
    for (const combo of firmware.combos) {
      expect(legend(combo.binding, combo.layers[0]).detail).not.toContain('Unmapped')
    }
    expect(comboLabel('combo_alt_tab_switcher_left')).toBe('Cmd + Tab')
    expect(comboLabel('combo_win_tab_switcher_left')).toBe('Alt + Tab')
    expect(comboLabel('combo_sticky_base_layer_reset_left')).toBe('Return to QWERTY')
  })
})
