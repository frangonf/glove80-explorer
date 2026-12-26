import type { Cell } from '../model'
import type { LocalCell } from '../importModel'

// A key event is a host output, never a switch address. Keep all equally
// plausible bindings instead of picking an arbitrary hand or layer.
const aliases = new Map(
  Object.entries({
    Backspace: '⌫',
    Escape: 'Esc',
    Delete: 'Del',
    Insert: 'Ins',
    Enter: '↵',
    PageUp: 'PgUp',
    PageDown: 'PgDn',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    CapsLock: 'Caps',
    NumLock: 'Num',
    ScrollLock: 'ScrLk',
    PrintScreen: 'PrtSc',
    Control: 'Ctrl',
    AltGraph: 'RAlt',
    Meta: 'GUI',
    OS: 'GUI',
    OSLeft: 'GUI',
    OSRight: 'RGUI',
    ControlLeft: 'Ctrl',
    ControlRight: 'RCtrl',
    ShiftLeft: 'Shift',
    ShiftRight: 'RShift',
    MetaLeft: 'GUI',
    MetaRight: 'RGUI',
    AltLeft: 'Alt',
    AltRight: 'RAlt',
    BracketLeft: '[',
    BracketRight: ']',
    Minus: '-',
    Equal: '=',
    Slash: '/',
    Backslash: '\\',
    IntlBackslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Backquote: '\u0060',
    VolumeMute: 'Mute',
    VolumeUp: 'Vol+',
    VolumeDown: 'Vol−',
    AudioVolumeMute: 'Mute',
    AudioVolumeUp: 'Vol+',
    AudioVolumeDown: 'Vol−',
    MediaTrackNext: 'Next',
    MediaTrackPrevious: 'Prev',
    MediaPlayPause: '▶Ⅱ',
    MediaPlay: 'Play',
    MediaSelect: 'Media',
    LaunchMediaPlayer: 'Media',
    LaunchCalculator: 'Calc',
    LaunchWebBrowser: 'Web',
    BrightnessUp: 'Sun+',
    BrightnessDown: 'Sun−',
    MediaStop: 'Stop',
    ContextMenu: 'Menu',
    NumpadEnter: 'KP ↵',
    NumpadAdd: 'KP +',
    NumpadSubtract: 'KP −',
    NumpadDivide: 'KP /',
    NumpadMultiply: 'KP *',
    NumpadDecimal: 'KP .',
    NumpadComma: 'KP ,',
    NumpadEqual: 'KP =',
    NumpadParenLeft: 'KP (',
    NumpadParenRight: 'KP )',
    NumpadClear: 'KP Clr',
  }),
)
const normalize = (s: string) =>
  s
    .replace(/^[•↔]/, '')
    .replace(/^KP ×$/, 'KP *')
    .replace(/^KP -$/, 'KP −')
    .replace(/^KP Num$/, 'Num')
    .replace(/^(Cmd|Super|⌘)$/, 'GUI')
    .replace(/^(RCmd|RSuper)$/, 'RGUI')
const plain = (s: string) => s.replace(/^R(?=Ctrl|Shift|Alt|GUI)/, '')
const shifted: Record<string, string> = {
  '1': '!',
  '2': '@',
  '3': '#',
  '4': '$',
  '5': '%',
  '6': '^',
  '7': '&',
  '8': '*',
  '9': '(',
  '0': ')',
  '-': '_',
  '=': '+',
  '[': '{',
  ']': '}',
  '\\': '|',
  ';': ':',
  "'": '"',
  ',': '<',
  '.': '>',
  '/': '?',
  '\u0060': '~',
}
export type HostKey = Pick<KeyboardEvent, 'code' | 'key' | 'shiftKey' | 'ctrlKey' | 'altKey' | 'metaKey'>
type LiveCell = Cell & Partial<Pick<LocalCell, 'hostTap' | 'custom'>>

// Shortcuts may come from symbolic built-in legends or nested ZMK
// modifiers. Consume only modifier prefixes so the final '+' survives.
function shortcut(tap: string, key: string, event: HostKey) {
  let rest = tap
    .replaceAll('⌘', 'GUI+')
    .replaceAll('⇧', 'Shift+')
    .replaceAll('⌥', 'Alt+')
    .replaceAll('⌃', 'Ctrl+')
  const mods = new Set<string>()
  while (true) {
    const prefix = rest.match(/^R?(GUI|Cmd|Super|Ctrl|Alt|Shift)\+/)
    if (!prefix) break
    mods.add(normalize(prefix[1]))
    rest = rest.slice(prefix[0].length)
  }
  // A shortcut like LC(PLUS) reports Ctrl + Shift + Equal on the host.
  const implicitShift = Object.hasOwn(shifted, key) && shifted[key] === rest
  return (
    mods.size > 0 &&
    (rest === key || implicitShift) &&
    mods.has('Ctrl') === event.ctrlKey &&
    mods.has('Alt') === event.altKey &&
    (mods.has('Shift') || implicitShift) === event.shiftKey &&
    mods.has('GUI') === event.metaKey
  )
}

export function hostMatch(e: HostKey, cells: LiveCell[], base: LiveCell[]) {
  const code = e.code === 'Unidentified' ? '' : e.code
  const physical =
    aliases.get(code) ?? code.replace(/^(Key|Digit)(?=.$)/, '').replace(/^Numpad(\d)$/, 'KP $1')
  const output =
    e.key === ' '
      ? 'Space'
      : e.key === 'Unidentified'
        ? ''
        : /^[a-z]$/i.test(e.key)
          ? e.key.toUpperCase()
          : (aliases.get(e.key) ?? e.key)
  const key = physical || output
  const modifier = /^R?(Ctrl|Shift|Alt|GUI)$/.test(key)
  const sideKnown = /(Right|Left)$/.test(code)
  const showOutput =
    output && key !== output && key !== 'KP ' + output && e.key.length === 1 && e.key !== ' '
  const label = showOutput ? key + ' → ' + output : key || 'Unknown key'

  function tapOf(cell: LiveCell) {
    // The bundled sticky shift legends share a short name across sides.
    if (cell.raw.startsWith('&sticky_key_modtap RSFT')) return 'RShift'
    return normalize(cell.hostTap ?? cell.tap)
  }

  function score(cell: LiveCell) {
    if (!key || cell.raw === '&none' || cell.raw === '&trans') return 0
    const tap = tapOf(cell)
    if (modifier) {
      // A modifier alone may originate from a home-row hold. Never
      // treat that inference or a fallback to the other side as certain.
      if (tap === key && sideKnown) return 6
      const inferredHold = cell.hostTap === undefined && !cell.raw.startsWith('&sticky_key_modtap ')
      const hold = inferredHold || cell.raw.startsWith('&mt ') ? normalize(cell.hold ?? '') : ''
      if (hold === key && sideKnown) return 6
      if (plain(tap) === plain(key) || plain(hold) === plain(key)) return 4
      return 0
    }
    if (tap.includes('+') || /[⌘⇧⌥⌃]/.test(tap)) {
      if (shortcut(tap, key, e)) return 6
    }
    if (tap === key) return 6
    // A shifted HID usage is indistinguishable from a dedicated
    // punctuation key. Keep both candidates visible.
    if (e.shiftKey && Object.hasOwn(shifted, key) && tap === shifted[key]) return 6
    if (output && tap === output) return 2
    return 0
  }

  function find(row: LiveCell[]) {
    const ranks = row.map(score)
    const best = Math.max(0, ...ranks)
    return { best, matches: best ? row.filter((_, i) => ranks[i] === best) : [] }
  }
  const direct = find(cells)
  const { best, matches } = direct.best ? direct : find(base)
  const keys = matches.map((c) => c.k)
  const fromBase = !direct.best && keys.length > 0
  const possible =
    keys.length > 0 &&
    (keys.length > 1 ||
      best < 6 ||
      fromBase ||
      matches.some((c) => c.custom || (modifier && tapOf(c) !== key)))
  return { label, keys, fromBase, possible }
}

// Keep ambiguous highlights out of practice scoring and hand animations.
export function livePositions(active: ReturnType<typeof hostMatch>[]) {
  const keys = [...new Set(active.flatMap((a) => a.keys))]
  const certain = [...new Set(active.flatMap((a) => (a.possible ? [] : a.keys)))]
  return { keys, certain }
}
