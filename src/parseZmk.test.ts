import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseZmk } from './parseZmk'

const padding = (count: number) => '&trans '.repeat(count)
const base = 'base_layer { bindings = <' + padding(80) + '>; };'
const keymap = (layers: string) => '/ { keymap { compatible = "zmk,keymap";\n' + layers + '\n}; };'

describe('ZMK Glove80 imports', () => {
  it('reads the bundled MoErgo example including the Magic layer reference', () => {
    const source = readFileSync(new URL('../public/sample.keymap', import.meta.url), 'utf8')
    const layout = parseZmk(source, 'sample.keymap')
    expect(layout.layers.map((l) => l.name)).toEqual(['default', 'lower', 'magic', 'factory_test'])
    expect(layout.layers[0].keys[0]).toBe('&kp F1')
    expect(layout.layers[0].keys[64]).toBe('&magic 2 0')
    expect(layout.layers[0].keys[79]).toBe('&kp PG_DN')
    expect(layout.warnings).toEqual([])
  })

  it('keeps parenthesized numeric layer aliases and bitwise key expressions intact', () => {
    const src =
      '#define NAV (0)\n' +
      keymap('layer { bindings = <&mo NAV &kp (CODE & 255) ' + padding(78) + '>; };')
    expect(parseZmk(src, 'test.keymap').layers[0].keys.slice(0, 2)).toEqual([
      '&mo 0',
      '&kp (CODE & 255)',
    ])
  })

  it('keeps source order and custom behaviors, ignoring macros, comments and sensor bindings', () => {
    const source = `
      #include <dt-bindings/zmk/keys.h>
      #define NAV 1
      #define JUMP &mo NAV
      #define HM(mod, code) &mt mod code
      /* false_layer { bindings = <&kp C>; }; */
      / {
        behaviors { ht: hold_tap { bindings = <&mo>, <&kp>; }; };
        macros { hi { bindings = <&kp H &kp I>; }; };
        map {
          compatible = "zmk,keymap";
          label_one: layer_first {
            display-name = "Base // {;}";
            sensor-bindings = <&inc_dec_kp C_VOL_UP C_VOL_DN>;
            bindings = <&kp LC(LS(TAB)) &LeftPinky (A, NAV)
              JUMP HM(LCTL, LS(F)) /* &kp D */>, // &kp C
              <${padding(75)} &lt NAV SPACE>;
          };
          nav_layer { label = "Move"; bindings = <${padding(80)}>; };
        };
      };`
    const layout = parseZmk(source, 'folder/work.keymap')
    expect(layout.name).toBe('work')
    expect(layout.layers.map((l) => l.name)).toEqual(['Base // {;}', 'Move'])
    expect(layout.layers[0].keys.slice(0, 4)).toEqual([
      '&kp LC(LS(TAB))',
      '&LeftPinky(A, 1)',
      '&mo 1',
      '&mt LCTL LS(F)',
    ])
    expect(layout.layers[0].keys[79]).toBe('&lt 1 SPACE')
    expect(layout.warnings).toEqual([])
  })

  it('follows selected relative includes and flattens simple #defines without accessing system headers', () => {
    const source = '#include "includes/defs.dtsi"\n' + keymap('#include "includes/layers/base.dtsi"')
    const files = {
      'board/includes/defs.dtsi': '#pragma once\n#define TEST\n#define HERE 0\n#define ACTIVE HERE',
      'board/includes/layers/base.dtsi': `
        #include "../defs.dtsi"
        #if defined(TEST) && HERE == 0
        #define ROW &kp A \\
                    &kp B
        layer_QWERTY { bindings = <ROW &mo ACTIVE ${padding(77)}>; };
        #else
        unused { bindings = <&none>; };
        #endif`,
      'base.dtsi': 'wrong { bindings = <&none>; };',
    }
    const layout = parseZmk(source, 'board/glove80.keymap', files)
    expect(layout.layers[0].name).toBe('QWERTY')
    expect(layout.layers[0].keys.slice(0, 3)).toEqual(['&kp A', '&kp B', '&mo 0'])
    expect(layout.warnings).toEqual([])
  })

  it('merges repeated DTS combo nodes and resolves positions, timeout and scope', () => {
    const combo = `/ { combos { compatible = "zmk,combos";
      chord { key-positions = <FIRST LAST>; timeout-ms = <WINDOW>; bindings = <&tog BASE>; layers = <BASE>; };
      escape { key-positions = <0x12 23>; bindings = <&kp ESC>; };
    }; };`
    const definitions = '#define BASE 0\n#define FIRST 0\n#define LAST 79\n#define WINDOW 35\n'
    const layout = parseZmk(definitions + combo + keymap(base) + combo, 'map.keymap')
    expect(layout.combos).toEqual([
      { name: 'chord', keys: [0, 79], ms: 35, binding: '&tog 0', layers: [0] },
      { name: 'escape', keys: [18, 23], ms: 50, binding: '&kp ESC', layers: [] },
    ])
  })

  it('skips invalid combos without treating unknown layer aliases as global', () => {
    const bad =
      '/ { combos { broken { key-positions = <0 1>; bindings = <&kp A>; layers = <UNKNOWN>; }; }; };'
    const layout = parseZmk(keymap(base) + bad, 'map.keymap')
    expect(layout.combos).toEqual([])
    expect(layout.warnings[0]).toContain('broken')
  })

  it('accepts standalone layer fragments and flattened file selections', () => {
    const direct = parseZmk(base, 'test.dtsi')
    const wrapped = parseZmk(keymap('#include "layers/test.dtsi"'), 'test.keymap', { 'test.dtsi': base })
    expect(wrapped).toEqual(direct)
    expect(direct.layers[0].name).toBe('base')
  })

  it('does not silently renumber layers when an include is missing', () => {
    expect(() => parseZmk(keymap('#include "base.dtsi"\n' + base), 'map.keymap')).toThrow(/base.dtsi/)
    const layout = parseZmk('#include "combos.dtsi"\n' + keymap(base), 'map.keymap')
    expect(layout.warnings[0]).toContain('combos.dtsi')
  })

  it.each([0, 8, 79, 81])('rejects a layer with %i bindings', (count) => {
    expect(() =>
      parseZmk(keymap('bad { bindings = <' + padding(count) + '>; };'), 'bad.keymap'),
    ).toThrow(/80/)
  })

  it('rejects malformed, oversized, and recursive input', () => {
    expect(() => parseZmk('"invalid', 'bad.keymap')).toThrow(/quoted string/i)
    expect(() => parseZmk('/* invalid', 'bad.keymap')).toThrow(/comment/i)
    expect(() => parseZmk(keymap(base).slice(0, -2), 'bad.keymap')).toThrow(/unclosed/i)
    expect(() => parseZmk('#include "bad.keymap"', 'bad.keymap')).toThrow(/circular/i)
    expect(() =>
      parseZmk('#define X Y\n#define Y X\n' + keymap('a {bindings = <X>;};'), 'bad.keymap'),
    ).toThrow(/recursive/i)
    expect(() =>
      parseZmk(
        keymap(Array.from({ length: 65 }, (_, i) => 'n' + i + '_' + base).join('')),
        'bad.keymap',
      ),
    ).toThrow(/64/)
  })
})

describe('zmk-helpers imports', () => {
  it('preserves order across helpers, ordinary nodes and includes, and excludes sensors', () => {
    const source = `
      #include "zmk-helpers/helper.h"
      #define NAV 2
      #define HM(mod, code) &mt mod code
      ZMK_LAYER(first,
        HM(LCTL, A) &lt NAV TAB &LeftPinky (A, 0)
        ${padding(77)},
        &inc_dec_kp C_VOL_UP C_VOL_DN
      )
      ${keymap(base)}
      #include "navigation.dtsi"
    `
    const layout = parseZmk(source, 'helpers.keymap', {
      'navigation.dtsi': 'ZMK_LAYER(nav, ' + padding(80) + ')',
    })
    expect(layout.layers.map((l) => l.name)).toEqual(['first', 'base', 'nav'])
    expect(layout.layers[0].keys.slice(0, 3)).toEqual(['&mt LCTL A', '&lt 2 TAB', '&LeftPinky(A, 0)'])
    expect(layout.warnings).toEqual([])
  })

  it('supports optional combo scope, timeout, prior idle and extra properties', () => {
    const source = `
      #include <zmk-helpers/helper.h>
      #include "zmk-helpers/key-labels/glove80.h"
      #define HOME 0
      ZMK_COMBO(copy, &kp LC(C), LB2 LB3)
      #undef COMBO_TERM
      #define COMBO_TERM 45
      ZMK_COMBO(nav, &mo HOME, LH0 RH0, HOME) ZMK_COMBO(reset, &to HOME, LC5 RF5, ALL, 55)
      ZMK_COMBO(esc, &kp ESC, LH3 RH3, HOME, 60, 100, slow-release;)
      ${keymap(base)}
    `
    const layout = parseZmk(source, 'helpers.keymap')
    expect(layout.combos).toEqual([
      { name: 'combo_copy', binding: '&kp LC(C)', keys: [49, 48], layers: [], ms: 30 },
      { name: 'combo_nav', binding: '&mo 0', keys: [71, 72], layers: [0], ms: 45 },
      { name: 'combo_reset', binding: '&to 0', keys: [0, 79], layers: [], ms: 55 },
      { name: 'combo_esc', binding: '&kp ESC', keys: [54, 55], layers: [0], ms: 60 },
    ])
    expect(layout.warnings).toEqual([])
  })

  it('prefers selected key-label headers over library defaults', () => {
    const source =
      '#include "zmk-helpers/key-labels/glove80.h"\nZMK_COMBO(save, &kp LC(S), LM0 RM0)\n' + keymap(base)
    const files = { 'zmk-helpers/key-labels/glove80.h': '#define LM0 1\n#define RM0 78' }
    expect(parseZmk(source, 'test.keymap', files).combos[0].keys).toEqual([1, 78])
  })

  it('interleaves both thumb groups exactly in GLV80_LAYER', () => {
    const keys = Array.from({ length: 80 }, (_, i) => '&kp K' + i)
    const source =
      'GLV80_LAYER(test, ' +
      [keys.slice(0, 52), keys.slice(58, 69), keys.slice(75), keys.slice(52, 58), keys.slice(69, 75)]
        .map((row) => row.join(' '))
        .join(', ') +
      ')'
    expect(parseZmk(source, 'helpers.keymap').layers[0].keys).toEqual(keys)
  })

  it('rejects malformed or oversized helpers and ignores disabled declarations', () => {
    expect(() => parseZmk('ZMK_LAYER(test, &kp X', 'bad.keymap')).toThrow(/unclosed/i)
    expect(() => parseZmk('ZMK_LAYER(test, &kp X, &kp Y, &kp Z)', 'bad.keymap')).toThrow(/expects/i)
    expect(() =>
      parseZmk('ZMK_COMBO(c, &kp A, 0 1, 0, 10, 20, slow-release;, bad)', 'bad.keymap'),
    ).toThrow(/arguments/i)
    expect(
      parseZmk('#if 0\nZMK_LAYER(hidden, &kp A)\n#endif\n' + keymap(base), 'ok.keymap').layers,
    ).toHaveLength(1)
  })
})
