import type { ImportedLayout } from './importTypes'
import { legend, type Legend } from './legend'
import { positions, type Cell, type Result } from './model'

// Only use standard ZMK names for imports. A custom macro can have a completely
// different meaning from the behavior with the same name in Fran's firmware.
const aliases = new Map(
  Object.entries({
    BACKSPACE: 'BSPC',
    BKSP: 'BSPC',
    SPC: 'SPACE',
    EQL: 'EQUAL',
    EXCLAMATION: 'EXCL',
    BANG: 'EXCL',
    AT_SIGN: 'AT',
    ATSN: 'AT',
    POUND: 'HASH',
    DOLLAR: 'DLLR',
    PERCENT: 'PRCNT',
    PRCT: 'PRCNT',
    CRRT: 'CARET',
    AMPERSAND: 'AMPS',
    ASTERISK: 'STAR',
    ASTRK: 'STAR',
    LPRN: 'LPAR',
    RPRN: 'RPAR',
    UNDERSCORE: 'UNDER',
    LCUR: 'LBRC',
    RCUR: 'RBRC',
    SCLN: 'SEMI',
    COLN: 'COLON',
    APOS: 'SQT',
    QUOT: 'SQT',
    GRAV: 'GRAVE',
    TILD: 'TILDE',
    CMMA: 'COMMA',
    LESS_THAN: 'LT',
    GREATER_THAN: 'GT',
    LABT: 'LT',
    RABT: 'GT',
    QUESTION: 'QMARK',
    CLCK: 'CAPS',
    PRINTSCREEN: 'PSCRN',
    PRSC: 'PSCRN',
    SCROLLLOCK: 'SLCK',
    SCLK: 'SLCK',
    PAUS: 'PAUSE_BREAK',
    PGUP: 'PAGE_UP',
    PGDN: 'PG_DN',
    RARW: 'RIGHT',
    LARW: 'LEFT',
    DARW: 'DOWN',
    UARW: 'UP',
    RETURN: 'RET',
    ESCAPE: 'ESC',
    SPACEBAR: 'SPACE',
    LSHIFT: 'LSHFT',
    RSHIFT: 'RSHFT',
    LSFT: 'LSHFT',
    LCTL: 'LCTRL',
    RSFT: 'RSHFT',
    RCTL: 'RCTRL',
    LEFT_SHIFT: 'LSHFT',
    RIGHT_SHIFT: 'RSHFT',
    LEFT_CONTROL: 'LCTRL',
    RIGHT_CONTROL: 'RCTRL',
    LEFT_ALT: 'LALT',
    RIGHT_ALT: 'RALT',
    LEFT_GUI: 'LGUI',
    RIGHT_GUI: 'RGUI',
    LEFT_META: 'LGUI',
    RIGHT_META: 'RGUI',
    LEFT_COMMAND: 'LGUI',
    RIGHT_COMMAND: 'RGUI',
    LEFT_WIN: 'LGUI',
    RIGHT_WIN: 'RGUI',
    LMETA: 'LGUI',
    RMETA: 'RGUI',
    LCMD: 'LGUI',
    RCMD: 'RGUI',
    LWIN: 'LGUI',
    RWIN: 'RGUI',
    C_PP: 'C_PLAY_PAUSE',
    K_PLAY_PAUSE: 'C_PLAY_PAUSE',
    K_PP: 'C_PLAY_PAUSE',
    K_PREVIOUS: 'C_PREV',
    K_PREV: 'C_PREV',
    C_PREVIOUS: 'C_PREV',
    K_NEXT: 'C_NEXT',
    K_STOP2: 'C_STOP',
    K_EJECT: 'C_EJECT',
    K_CALCULATOR: 'K_CALC',
    K_VOLUME_UP: 'C_VOL_UP',
    K_VOLUME_DOWN: 'C_VOL_DN',
    C_VOLUME_UP: 'C_VOL_UP',
    C_VOLUME_DOWN: 'C_VOL_DN',
    C_BRIGHTNESS_INC: 'C_BRI_UP',
    C_BRIGHTNESS_DEC: 'C_BRI_DN',
    C_BRI_INC: 'C_BRI_UP',
    C_BRI_DEC: 'C_BRI_DN',
    K_VOL_UP: 'C_VOL_UP',
    K_VOL_DN: 'C_VOL_DN',
    K_MUTE: 'C_MUTE',
    K_VOL_UP2: 'C_VOL_UP',
    K_VOLUME_UP2: 'C_VOL_UP',
    K_VOL_DN2: 'C_VOL_DN',
    K_VOLUME_DOWN2: 'C_VOL_DN',
    K_MUTE2: 'C_MUTE',
    K_CMENU: 'K_APP',
    SEMICOLON: 'SEMI',
    APOSTROPHE: 'SQT',
    SINGLE_QUOTE: 'SQT',
    DOUBLE_QUOTES: 'DQT',
    LEFT_PARENTHESIS: 'LPAR',
    RIGHT_PARENTHESIS: 'RPAR',
    PAGE_DOWN: 'PG_DN',
    UP_ARROW: 'UP',
    LEFT_ARROW: 'LEFT',
    RIGHT_ARROW: 'RIGHT',
    DOWN_ARROW: 'DOWN',
    PERIOD: 'DOT',
    FORWARD_SLASH: 'FSLH',
    BACKSLASH: 'BSLH',
    LEFT_BRACKET: 'LBKT',
    RIGHT_BRACKET: 'RBKT',
    LEFT_BRACE: 'LBRC',
    RIGHT_BRACE: 'RBRC',
    KP_NUMLOCK: 'KP_NUM',
    KP_NLCK: 'KP_NUM',
    KP_ASTERISK: 'KP_MULTIPLY',
    KP_SUBTRACT: 'KP_MINUS',
    KP_LEFT_PARENTHESIS: 'KP_LPAR',
    KP_RIGHT_PARENTHESIS: 'KP_RPAR',
    KP_EQUAL_AS400: 'KP_EQUAL',
  }),
)
const otherCodes = new Map(
  Object.entries({
    LGUI: 'GUI',
    RGUI: 'RGUI',
    RSHFT: 'RShift',
    LCTRL: 'Ctrl',
    C_PLAY_PAUSE: '▶Ⅱ',
    C_PAUSE: 'MediaPause',
    C_MUTE: 'Mute',
    C_VOL_UP: 'Vol+',
    C_VOL_DN: 'Vol−',
    C_NEXT: 'Next',
    C_PREV: 'Prev',
    K_CANCEL: 'Cancel',
    KP_DIVIDE: 'KP /',
    KP_MINUS: 'KP −',
    KP_ADD: 'KP +',
    KP_ENTER: 'KP ↵',
    K_UNDO: 'Undo',
    K_CUT: 'Cut',
    K_COPY: 'Copy',
    K_PASTE: 'Paste',
    K_FIND: 'Find',
    K_POWER: 'Power',
  }),
)
const mods = new Map(
  Object.entries({
    LC: 'Ctrl',
    RC: 'RCtrl',
    LS: 'Shift',
    RS: 'RShift',
    LA: 'Alt',
    RA: 'RAlt',
    LG: 'GUI',
    RG: 'RGUI',
  }),
)
export const short = (s: string) =>
  Array.from(s).length <= 9 ? s : Array.from(s).slice(0, 8).join('') + '…'
function code(raw = '') {
  const values: string[] = []
  let token = raw
  for (let depth = 0; depth < 8; depth++) {
    const wrapper = /^([LR][CSAG])\((.+)\)$/.exec(token)
    if (!wrapper) break
    values.push(mods.get(wrapper[1])!)
    token = wrapper[2]
  }
  token = aliases.get(token) ?? token.replace(/^(KP_)?NUM(?:BER)?_(\d)$/, '$1N$2')
  let name = otherCodes.get(token)
  if (!name && /^[A-Z][A-Z_0-9]{0,40}$/.test(token) && !/^(?:RIGHT_|LEFT_|MOUSE_)/.test(token)) {
    const l = legend('&kp ' + token, 0)
    if (!l.detail.startsWith('Unmapped')) name = l.tap
  }
  values.push(name || token || 'Unknown')
  return values.join('+')
}
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/^layer[_ -]?/, '')
    .replace(/[_ -]/g, '')
function layerIndex(layers: ImportedLayout['layers'], ref: string) {
  if (/^\d+$/.test(ref) && +ref < layers.length) return +ref
  return ref ? layers.findIndex((l) => norm(l.name) === norm(ref)) : -1
}
export function isMomentary(binding: string) {
  return /^&(mo|lt|layer|layer_td|lower|magic|thumb|stumb|crumb|space|thumb_engram_AT)\b/.test(binding)
}
// The keycap may have a custom label, or a long shortcut may be shortened.
// Keep the original output separately for live matching. A layer's name
// never becomes a keyboard event, even when it happens to be 'A' or 'F1'.
export type LocalCell = Cell & { to: number; custom: boolean; hostTap: string }
export function localCell(layers: ImportedLayout['layers'], raw: string, layer = 0, k = 0): LocalCell {
  const [behavior, a = '', b = ''] = raw.trim().split(/\s+/)
  const entry = (tap: string, detail: string, hold?: string, to = -1, custom = false): LocalCell => ({
    raw,
    k,
    layer,
    tap: short(tap),
    hostTap: ['&kp', '&mt', '&lt', '&sk', '&kt'].includes(behavior) ? tap : '',
    hold: hold && short(hold),
    detail,
    to,
    custom,
  })
  function use(l: Legend) {
    return entry(l.tap, l.detail, l.hold)
  }
  if (behavior === '&kp') {
    const value = code(raw.replace(/^&kp\s+/, '').replace(/\s/g, ''))
    const token = aliases.get(a) ?? a
    if (!/^[A-Z0-9_]+$/.test(token)) return entry(value, value)
    const mapped = legend('&kp ' + token, 0)
    return entry(value, mapped.tap === value ? mapped.detail : value)
  }
  if (behavior === '&reset') return entry('Reset', 'Restart the keyboard controller')
  if (behavior === '&bt' && a === 'BT_SEL') return entry('BT ' + b, 'Select Bluetooth profile ' + b)
  if (behavior === '&bt' && a === 'BT_DISC')
    return entry('Disc ' + b, 'Disconnect Bluetooth profile ' + b)
  if (behavior === '&ext_power') return entry(a.replace('EP_', 'Power '), 'External power · ' + a)
  if (behavior === '&out') return entry(a.replace('OUT_', ''), 'Output · ' + a)

  if (behavior === '&mt') return entry(code(b), 'Tap ' + code(b) + ' or hold for ' + code(a), code(a))
  if (behavior === '&sk') return entry('•' + code(a), 'Sticky ' + code(a))
  if (behavior === '&kt') return entry('↔' + code(a), 'Toggle ' + code(a))
  if (['&none', '&trans', '&caps_word', '&bootloader', '&sys_reset'].includes(behavior))
    return use(legend(behavior, 0))
  if (
    ['&bt', '&out', '&rgb_ug', '&mkp', '&mmv', '&msc'].includes(behavior) &&
    a &&
    /^[A-Z0-9_]{1,48}$/.test(a)
  ) {
    const l = legend(raw, 0)
    if (!l.detail.startsWith('Unmapped')) return use(l)
  }
  const layerControls = new Map([
    ['&mo', 'Momentary'],
    ['&sl', 'Sticky'],
    ['&lt', 'Hold'],
    ['&tog', 'Toggle'],
    ['&to', 'Switch to'],
    ['&layer', 'Hold or double-tap'],
    ['&lt_tog', 'Toggle'],
  ])
  const layerAction = layerControls.get(behavior)
  if (layerAction) {
    const to = layerIndex(layers, a)
    const name = layers[to]?.name || a || 'Layer'
    if (behavior === '&lt') return entry(code(b), 'Tap ' + code(b) + ' or hold for ' + name, name, to)
    return entry((behavior === '&tog' ? '↔' : '') + name, layerAction + ' · ' + name, undefined, to)
  }
  // These names are conventions for editor-generated behaviors. Show the
  // possible destination but do not assume custom tap timing or macro output.
  const custom = /^&(magic|lower|layer_td|thumb|stumb|crumb|space|thumb_engram_AT)$/.test(behavior)
  const to = custom ? layerIndex(layers, a || (behavior === '&magic' ? 'Magic' : 'Lower')) : -1
  const name = behavior.slice(1).split('(')[0] || 'Custom'
  const meaning = 'Custom behavior · ' + raw
  if (to >= 0 && b && b !== '0') {
    const tap = (behavior === '&stumb' ? '•' : '') + code(b)
    return { ...entry(tap, meaning, layers[to].name, to, true), hostTap: tap }
  }
  const args = raw.match(/^&_?(?:Left|Right|Middy)\w*\s*\((\w+),/)
  const hostTap = args ? code(args[1]) : ''
  return { ...entry(hostTap || name, meaning, undefined, to, true), hostTap }
}
export function importedData(layout: ImportedLayout) {
  const rows = layout.layers.map((l, i) =>
    l.keys.map((raw, k) => {
      const c = localCell(layout.layers, raw, i, k)
      const d = l.decorations?.[k]
      if (!d) return c
      return {
        ...c,
        tap: d.label !== undefined ? short(d.label) : c.tap,
        detail: d.description || c.detail,
      }
    }),
  )
  const combos = layout.combos.map((c) => ({ ...c, action: localCell(layout.layers, c.binding) }))
  const index: Result[] = [
    ...layout.layers.map((l, i) => ({
      id: 'layer-' + i,
      title: l.name,
      subtitle: 'Layer ' + i,
      terms: 'layer ' + i,
      layer: i,
    })),
    ...combos.map((c, i) => ({
      id: 'combo-' + i,
      title: c.name,
      subtitle: 'Combo · ' + c.action.tap,
      terms: c.binding,
    })),
  ]
  for (const row of rows)
    for (const c of row) {
      if (c.raw === '&none' || c.raw === '&trans') continue
      index.push({
        id: 'binding-' + c.layer + '-' + c.k,
        title: (c.tap || short(c.raw)) + (c.hold ? ' / ' + c.hold : ''),
        subtitle: short(layout.layers[c.layer].name) + ' · ' + positions[c.k].id,
        terms: [
          c.tap,
          c.raw,
          c.detail,
          layout.layers[c.layer].decorations?.[c.k]?.label,
          positions[c.k].id,
        ].join(' '),
        layer: c.layer,
        key: c.k,
      })
    }
  return { rows, combos, index }
}
