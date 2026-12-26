import firmware from './firmware.json'
import glyphs from './glyphs.json'

export interface Legend {
  tap: string
  hold?: string
  detail: string
}

type Labels = Record<string, [string, string]>
const key = (tap: string, detail = tap): Legend => ({ tap, detail })
const unknown = (name: string) => key('?', 'Unmapped binding ' + name)

// The fixed aliases in definitions.dtsi are selected at compile time. In particular,
// most Linux editing keys have a _LINUX_ prefix, but some shared macros still send GUI.
const codes: Labels = {
  // Finger helpers pass SCRL_UP/DOWN to &kp. MOVE_Y masks ±10 to 16 bits,
  // and keycode_state_changed.h treats a missing HID page as a keyboard usage.
  MOUSE_SCROLL_UP: ['G', 'G (scroll-up value sent as keyboard usage 0x0A)'],
  MOUSE_SCROLL_DOWN: ['∅', 'unassigned keyboard usage 0xFFF6 from the scroll-down value'],
  '0': ['∅', 'No keycode (HID usage 0)'],
  ESC: ['Esc', 'Escape'],
  BACKSPACE: ['⌫', 'Backspace'],
  DELETE: ['Del', 'Delete forward'],
  ENTER: ['↵', 'Enter / Return'],
  SPACE: ['Space', 'Space'],
  TAB: ['Tab', 'Tab'],
  INSERT: ['Ins', 'Insert'],
  PAGE_UP: ['PgUp', 'Page up'],
  PG_DN: ['PgDn', 'Page down'],
  HOME: ['Home', 'Home'],
  END: ['End', 'End'],
  LEFT: ['←', 'Left arrow'],
  RIGHT: ['→', 'Right arrow'],
  UP: ['↑', 'Up arrow'],
  DOWN: ['↓', 'Down arrow'],
  CAPS: ['Caps', 'Caps Lock'],
  SLCK: ['ScrLk', 'Scroll Lock'],
  PSCRN: ['PrtSc', 'Print Screen'],
  PAUSE_BREAK: ['Pause', 'Pause / Break'],
  LSHFT: ['Shift', 'Left Shift'],
  RSHFT: ['RShift', 'Right Shift'],
  LCTRL: ['Ctrl', 'Left Control'],
  RCTRL: ['RCtrl', 'Right Control'],
  LALT: ['Alt', 'Left Alt / Option'],
  RALT: ['RAlt', 'Right Alt / Option'],
  LGUI: ['Cmd', 'Left GUI / Command'],
  EQUAL: ['=', 'Equals'],
  GRAVE: ['`', 'Grave accent / backtick'],
  MINUS: ['-', 'Minus / hyphen'],
  LBKT: ['[', 'Left square bracket'],
  RBKT: [']', 'Right square bracket'],
  LBRC: ['{', 'Left brace'],
  RBRC: ['}', 'Right brace'],
  LPAR: ['(', 'Left parenthesis'],
  RPAR: [')', 'Right parenthesis'],
  SQT: ["'", 'Single quote / apostrophe'],
  DQT: ['"', 'Double quote'],
  BSLH: ['\\', 'Backslash'],
  FSLH: ['/', 'Forward slash'],
  COMMA: [',', 'Comma'],
  DOT: ['.', 'Period / dot'],
  SEMI: [';', 'Semicolon'],
  COLON: [':', 'Colon'],
  PLUS: ['+', 'Plus'],
  STAR: ['*', 'Asterisk'],
  AMPS: ['&', 'Ampersand'],
  AT: ['@', 'At sign'],
  CARET: ['^', 'Caret'],
  DLLR: ['$', 'Dollar sign'],
  EXCL: ['!', 'Exclamation mark'],
  HASH: ['#', 'Hash / number sign'],
  GT: ['>', 'Greater than'],
  LT: ['<', 'Less than'],
  PIPE: ['|', 'Pipe'],
  PRCNT: ['%', 'Percent'],
  QMARK: ['?', 'Question mark'],
  TILDE: ['~', 'Tilde'],
  UNDER: ['_', 'Underscore'],
  CLEAR: ['Clr', 'Clear'],
  NUM: ['Num', 'Num Lock'],
  MULTIPLY: ['×', 'Multiply'],
  K_APP: ['Menu', 'Application context menu'],
  K_CALC: ['Calc', 'Calculator'],
  K_WWW: ['Web', 'Web browser'],
  C_MEDIA_HOME: ['Media', 'Media home'],
  C_PP: ['▶Ⅱ', 'Play or pause'],
  C_PLAY: ['Play', 'Play media'],
  C_NEXT: ['Next', 'Next track'],
  C_PREV: ['Prev', 'Previous track'],
  C_STOP: ['Stop', 'Stop playback'],
  C_EJECT: ['Eject', 'Eject media'],
  C_MUTE: ['Mute', 'Mute audio'],
  C_VOL_UP: ['Vol+', 'Volume up'],
  C_VOL_DN: ['Vol−', 'Volume down'],
  C_BRI_AUTO: ['Auto', 'Automatic display brightness'],
  C_BRI_MIN: ['Min', 'Minimum display brightness'],
  C_BRI_MAX: ['Max', 'Maximum display brightness'],
  C_BRI_UP: ['Sun+', 'Increase display brightness'],
  C_BRI_DN: ['Sun−', 'Decrease display brightness'],
  _GLOBE: ['Globe', 'Globe / next keyboard layout'],
  'LG(LA(LC(LSHFT)))': ['Hyper', 'Hyper · Cmd + Alt + Ctrl + Shift'],
  'LA(LC(LSHFT))': ['Meh', 'Meh · Alt + Ctrl + Shift'],
  'LC(LSHFT)': ['Ctrl+⇧', 'Ctrl + Shift'],
  'LS(TAB)': ['⇧Tab', 'Shift + Tab'],
  'LS(G)': ['⇧G', 'Shift + G'],
  '_C(L)': ['⌘L', 'Cmd + L'],
  '_C(K)': ['⌘K', 'Cmd + K'],
  '_LINUX_C(L)': ['Ctrl+L', 'Ctrl + L'],
  '_LINUX_C(K)': ['Ctrl+K', 'Ctrl + K'],
  _CUT: ['⌘X', 'Cut · Cmd + X'],
  _COPY: ['⌘C', 'Copy · Cmd + C'],
  _PASTE: ['⌘V', 'Paste · Cmd + V'],
  _UNDO: ['⌘Z', 'Undo · Cmd + Z'],
  _REDO: ['⇧⌘Z', 'Redo · Shift + Cmd + Z'],
  _FIND: ['⌘F', 'Find · Cmd + F'],
  _FIND_NEXT: ['⌘G', 'Find next · Cmd + G'],
  _FIND_PREV: ['⇧⌘G', 'Find previous · Shift + Cmd + G'],
  _REPLACE: ['⌥⌘F', 'Replace · Option + Cmd + F'],
  _HOME: ['⌘←', 'Home · Cmd + Left'],
  _END: ['⌘→', 'End · Cmd + Right'],
  _FILES: ['⇧⌥M', 'Files · Shift + Option + M'],
  _LOCK: ['⌃⌘Q', 'Lock · Ctrl + Cmd + Q'],
  _SLEEP: ['Sleep', 'System sleep'],
  _POWER: ['Power', 'Keyboard power'],
  _LINUX_CUT: ['Ctrl+X', 'Cut · Ctrl + X'],
  _LINUX_COPY: ['Ctrl+C', 'Copy · Ctrl + C'],
  _LINUX_PASTE: ['Ctrl+V', 'Paste · Ctrl + V'],
  _LINUX_UNDO: ['Ctrl+Z', 'Undo · Ctrl + Z'],
  _LINUX_REDO: ['Ctrl+Y', 'Redo · Ctrl + Y'],
  _LINUX_FIND: ['Ctrl+F', 'Find · Ctrl + F'],
  _LINUX_FIND_NEXT: ['Ctrl+G', 'Find next · Ctrl + G'],
  _LINUX_FIND_PREV: ['Ctrl+⇧G', 'Find previous · Ctrl + Shift + G'],
  _LINUX_REPLACE: ['Ctrl+H', 'Replace · Ctrl + H'],
  _LINUX_FILES: ['Super+E', 'Files · Super + E'],
  _LINUX_HOME: ['Home', 'Home'],
  _LINUX_END: ['End', 'End'],
}

const actions: Labels = {
  trans: ['▽', 'Transparent · inherit from the next active layer below'],
  none: ['×', 'Blocked · consumes the press and prevents fallthrough'],
  lower: ['Lower', 'Tap dance · hold for Lower (30) or double-tap to switch to it'],
  bootloader: ['Boot', 'Enter the bootloader for flashing firmware'],
  sys_reset: ['Reset', 'Restart the keyboard controller'],
  linux_magic_sysrq: ['SysRq', 'Linux Magic SysRq · hold left Alt and tap Print Screen'],
  dot_dot: ['..', 'Type two periods'],
  caps_word: ['CapsWord', 'Capitalize the next word'],
  select_all: ['⌘A', 'Select all · Cmd + A (GUI + A on both stacks)'],
  select_line: ['Line', 'Select line using GUI + arrow keys. Shift reverses direction'],
  select_word: ['Word', 'Select word using Alt + arrow keys. Shift reverses direction'],
  extend_line: [
    '+Line',
    'Extend selection by a line using Shift + Down and Shift + GUI + Right. Shift reverses direction',
  ],
  extend_word: [
    '+Word',
    'Extend selection by a word using Alt + Shift + Right. Shift reverses direction',
  ],
  select_none: ['Clear', 'Clear selection with Down, Up, Right, Left'],
  emoji_zwj: ['ZWJ', 'Emoji zero width joiner · U+200D'],
  emoji_gender_sign_preset: ['Gender', 'Neutral gender preset · no output'],
  emoji_skin_tone_preset: ['Tone', 'Neutral skin tone preset · no output'],
  emoji_hair_style_preset: ['Hair', 'Neutral hair style preset · no output'],
}

const controls: Labels = {
  RGB_BRD: ['Bri−', 'Decrease RGB brightness'],
  RGB_BRI: ['Bri+', 'Increase RGB brightness'],
  RGB_HUD: ['Hue−', 'Decrease RGB hue'],
  RGB_HUI: ['Hue+', 'Increase RGB hue'],
  RGB_SAD: ['Sat−', 'Decrease RGB saturation'],
  RGB_SAI: ['Sat+', 'Increase RGB saturation'],
  RGB_SPD: ['Spd−', 'Decrease RGB effect speed'],
  RGB_SPI: ['Spd+', 'Increase RGB effect speed'],
  RGB_EFF: ['FX →', 'Next RGB effect'],
  RGB_EFR: ['FX ←', 'Previous RGB effect'],
  RGB_TOG: ['RGB', 'Toggle RGB underglow'],
  BT_CLR: ['Clear', 'Clear pairing for the active Bluetooth profile'],
  BT_CLR_ALL: ['Clr all', 'Clear all Bluetooth pairings'],
  OUT_USB: ['USB', 'Select USB output'],
  LCLK: ['LMB', 'Left mouse button'],
  MCLK: ['MMB', 'Middle mouse button'],
  RCLK: ['RMB', 'Right mouse button'],
  MB4: ['MB4', 'Mouse button 4'],
  MB5: ['MB5', 'Mouse button 5'],
}

const shifted: Record<string, string> = {
  N1: 'PIPE',
  N2: 'EQUAL',
  N3: 'TILDE',
  N4: 'PLUS',
  N5: 'LT',
  N6: 'GT',
  N7: 'CARET',
  N8: 'AMPS',
  N9: 'PRCNT',
  N0: 'STAR',
  SQT: 'LPAR',
  DQT: 'RPAR',
  COMMA: 'SEMI',
  DOT: 'COLON',
  QMARK: 'EXCL',
  HASH: 'DLLR',
  FSLH: 'BSLH',
  LPAR: 'LT',
  RPAR: 'GT',
}
const renames: Record<string, string> = {
  BSPC: 'BACKSPACE',
  DEL: 'DELETE',
  INS: 'INSERT',
  RET: 'ENTER',
  PG_UP: 'PAGE_UP',
  SLASH: 'FSLH',
  CAPSLOCK: 'CAPS',
}
const fingers: Record<string, { column: number; mod: string; linux: string; term: number }> = {
  PINKY: { column: 5, mod: 'Ctrl', linux: 'Super', term: 280 },
  RINGY: { column: 4, mod: 'Alt', linux: 'Alt', term: 240 },
  MIDDY: { column: 3, mod: 'Cmd', linux: 'Ctrl', term: 210 },
  INDEX: { column: 2, mod: 'Shift', linux: 'Shift', term: 190 },
}

const aliases: Record<string, string> = firmware.aliases
function fingerKey(side: string, finger: string) {
  const pos = 'KEY_' + side[0].toUpperCase() + 'H_C' + fingers[finger.toUpperCase()].column + 'R4'
  return keycode(pos, 0)
}

function keycode(token: string, layer: number): Legend {
  if (!token) return unknown('missing keycode')
  const code = aliases[token] ?? renames[token] ?? token
  if (/^([A-Z]|F\d+)$/.test(code)) return key(code)
  if (/^N\d$/.test(code)) return key(code.slice(1))
  if (code.startsWith('KP_')) {
    const k = keycode(code.slice(3), layer)
    return key('KP ' + k.tap, 'Keypad ' + k.detail)
  }
  const finger = code.match(/^(LEFT|RIGHT)_(PINKY|RINGY|MIDDY|INDEX)_(KEY|MOD)$/)
  if (finger) {
    if (finger[3] === 'KEY') return fingerKey(finger[1], finger[2])
    // LEFT_*_MOD and RIGHT_*_MOD both expand to the left HID modifier on both stacks.
    const mod = fingers[finger[2]].mod
    return key(
      layer >= 32 && mod === 'Cmd' ? 'Super' : mod,
      mod === 'Cmd' ? 'Left GUI / Command / Super' : 'Left ' + mod,
    )
  }
  if (code === 'LGUI' && layer >= 32) return key('Super', 'Left GUI / Super')
  if (codes[code]) return key(...codes[code])
  return unknown(token)
}

function morph(code: string, layer: number) {
  const base = keycode(code, layer)
  if (!shifted[code]) return unknown(code)
  const alt = keycode(shifted[code], layer)
  return key(base.tap, base.detail + '. Shift sends ' + alt.tap + ' (' + alt.detail + ')')
}

function fingerSequence(side: string, finger: string, suffix: Legend, zero: boolean): Legend {
  const first = fingerKey(side, finger)
  return key(
    first.tap + (zero ? '' : suffix.tap),
    'Release modifiers and tap ' +
      first.detail +
      (zero ? ' (second keycode is 0)' : ' then ' + suffix.detail),
  )
}

const defaults = new Map<string, Legend>()
for (const entry of glyphs) {
  if (entry.mods.length > 0) continue
  const behavior = firmware.layers[entry.layer].keys[entry.key].slice(1)
  const title = behavior.replace(/_base$/, '').replaceAll('_', ' ')
  defaults.set(
    behavior,
    key(entry.glyph.replace(/^\uFE0F/, ''), title + ' · ' + entry.name.replaceAll('_', ' ')),
  )
}

// The displayed OS pairs have matching names, but lookup must preserve IDs 32–63.
const layerIds = new Map(
  firmware.layers.map(({ name }, id) => ['LAYER_' + name + (id >= 32 ? '_Linux' : ''), id]),
)
function layerTarget(token: string) {
  const id = /^\d+$/.test(token) ? Number(token) : layerIds.get(aliases[token] ?? token)
  if (id === undefined || !firmware.layers[id]) return
  const label = firmware.layers[id].name
  const os = id >= 32 ? 'Linux' : 'macOS'
  return { label, os, detail: label + ' (' + id + ', ' + os + ')' }
}

function fingerLegend(behavior: string, code: string, layer: number): Legend | undefined {
  const home = behavior.match(/^(Left|Right)?(Pinky|Ringy|Middy|Index)(ExtendUp|ExtendDown)?$/)
  if (home) {
    const finger = fingers[home[2].toUpperCase()]
    const extended = !!home[3]
    const hold = extended ? 'Ctrl' : layer >= 32 ? finger.linux : finger.mod
    const tap = keycode(code, layer)
    const helper = extended
      ? ' Also accepts D and K as hold triggers.'
      : layer === 0 || layer >= 32
        ? ' Activates the ' + home[1] + home[2] + ' helper layer.'
        : ''
    const term = extended ? 280 : finger.term
    return {
      tap: tap.tap,
      hold,
      detail: `Tap ${tap.detail} or hold for ${hold}. Tap-preferred, ${term} ms. Opposite-hand trigger on release.${helper}`,
    }
  }

  // The helper layers on both OS stacks call the original macros. The second
  // finger uses its compile-time modifier, even on the Linux helper layers.
  const pair = behavior.match(/^(Left|Right)(Pinky|Ringy|Middy|Index)(Pinky|Ringy|Middy|Index)$/)
  if (pair) {
    const sequence = fingerSequence(pair[1], pair[2], fingerKey(pair[1], pair[3]), false)
    const mod = fingers[pair[3].toUpperCase()].mod
    const hold = layer >= 32 && mod === 'Cmd' ? 'Super' : mod
    return { ...sequence, hold, detail: sequence.detail + '. Hold for ' + hold }
  }
  const macro = behavior.match(/^(left|right)_(pinky|ringy|middy|index)_tap$/)
  if (macro) return fingerSequence(macro[1], macro[2], keycode(code, layer), aliases[code] === '0')
}

export function legend(raw: string, layer: number): Legend {
  const [behavior, a = '', b = ''] = raw
    .trim()
    .replace(/^&/, '')
    .replace(/^(\w+)\s*\(\s*(\w+)\s*,\s*LAYER_\w+\s*\)$/, '$1 $2')
    .split(/\s+/)
  if (actions[behavior]) return key(...actions[behavior])
  const unicode = defaults.get(behavior)
  if (unicode) return unicode

  if (behavior === 'kp') return keycode(a, layer)
  if (behavior === 'mod_tab_chord') {
    const mod = ({ _A_TAB: 'Cmd', _G_TAB: 'Alt', LCTL: 'Ctrl' } as Record<string, string>)[a]
    if (!mod) return unknown(raw)
    return key(mod + '+Tab', 'Tap Tab and hold ' + mod + ' with the Cursor layer until release')
  }
  if (behavior === 'sticky_key_modtap') {
    const shift = a === 'LSFT' ? 'Left Shift' : 'Right Shift'
    return {
      tap: '•Shift',
      hold: 'Shift',
      detail: shift + ' · sticky for 500 ms when tapped. Hold for regular Shift',
    }
  }
  if (behavior === 'sk') {
    const mod = keycode(a, layer)
    return key(
      '•' + mod.tap,
      'Sticky ' + mod.detail + ' · tap to apply to the next non-modifier within 1 second',
    )
  }
  if (behavior === 'parang_left' || behavior === 'parang_right')
    return morph(behavior === 'parang_left' ? 'LPAR' : 'RPAR', layer)
  if (behavior.startsWith('engram_')) return morph(behavior.slice(7), layer)
  const finger = fingerLegend(behavior, a, layer)
  if (finger) return finger

  if (
    ['mo', 'tog', 'to', 'thumb', 'magic', 'crumb', 'space', 'lt', 'thumb_engram_AT'].includes(behavior)
  ) {
    const target = layerTarget(a)
    if (!target) return unknown(raw)
    if (behavior === 'mo') return key(target.label, 'Momentary · hold to activate ' + target.detail)
    if (behavior === 'tog') return key('↔' + target.label, 'Toggle ' + target.detail + ' on or off')
    if (behavior === 'to') {
      const switchOS = (layer >= 32 ? 'Linux' : 'macOS') !== target.os
      return key(
        switchOS ? target.os : target.label,
        'Switch to ' + target.detail + ' and clear other non-default layers',
      )
    }
    const primary =
      behavior === 'magic'
        ? key('RGB', 'RGB status')
        : behavior === 'thumb_engram_AT'
          ? key('@', '@ (grave accent with Shift)')
          : keycode(b, layer)
    const tapPreferred = behavior === 'magic' || behavior === 'lt'
    const flavor = tapPreferred ? 'Tap-preferred' : 'Balanced'
    const repeat = tapPreferred ? '' : `. Quick-tap window ${behavior === 'space' ? 150 : 300} ms`
    const timing = behavior === 'crumb' ? '. Retro-tap if held alone' : ''
    return {
      tap: primary.tap,
      hold: target.label,
      detail: `Tap ${primary.detail} or hold for ${target.detail}. ${flavor}, 200 ms${repeat}${timing}`,
    }
  }
  if (behavior === 'mmv' || behavior === 'msc') {
    const direction = a.split('_').at(-1)!
    const scroll = behavior === 'msc'
    return key(
      (scroll ? 'Scroll ' : 'Move ') + keycode(direction, layer).tap,
      (scroll ? 'Scroll ' : 'Move pointer ') + direction.toLowerCase(),
    )
  }
  if (/^bt_\d$/.test(behavior)) {
    const profile = behavior.slice(-1)
    return key(
      'BT ' + profile,
      'Select Bluetooth profile ' + profile + '. Double-tap within 200 ms to disconnect it',
    )
  }
  if (['bt', 'rgb_ug', 'mkp', 'out'].includes(behavior) && controls[a]) return key(...controls[a])
  return unknown(raw)
}

const combos: Record<string, string> = {
  sticky_globe: 'Sticky Globe',
  sticky_ralt: 'Sticky right Alt',
  alt_tab_switcher: 'Cmd + Tab',
  win_tab_switcher: 'Alt + Tab',
  ctrl_tab_switcher: 'Ctrl + Tab',
  hyper: 'Hyper',
  ctrl_shift: 'Ctrl + Shift',
  meh: 'Meh',
  sticky_shift: 'Sticky Shift',
  caps_word: 'Caps Word',
  caps_lock: 'Caps Lock',
  gaming_layer_toggle: 'Toggle Gaming',
  typing_layer_toggle: 'Toggle Typing',
  sticky_base_layer_reset: 'Return to QWERTY',
}

export function comboLabel(name: string): string {
  const id = name.replace(/^combo_/, '').replace(/_(left|right)$/, '')
  return combos[id] ?? id.replaceAll('_', ' ')
}
