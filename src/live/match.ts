import type { Cell } from '../model'
import { localCell } from '../importModel'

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
    AudioVolumeMute: 'Mute',
    AudioVolumeUp: 'Vol+',
    AudioVolumeDown: 'Vol−',
    MediaTrackNext: 'Next',
    MediaTrackPrevious: 'Prev',
    MediaPlayPause: '▶Ⅱ',
    MediaStop: 'Stop',
    ContextMenu: 'Menu',
    NumpadEnter: 'KP ↵',
    NumpadAdd: 'KP +',
    NumpadSubtract: 'KP −',
    NumpadDivide: 'KP /',
    NumpadMultiply: 'KP *',
    NumpadDecimal: 'KP .',
  }),
)
const normalize = (s: string) =>
  s
    .replace(/^•/, '')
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
export function hostMatch(e: HostKey, cells: Cell[], base: Cell[]) {
  const physical =
    aliases.get(e.code) || e.code.replace(/^(Key|Digit)(?=.$)/, '').replace(/^Numpad(\d)$/, 'KP $1')
  const output =
    e.key === ' '
      ? 'Space'
      : e.key.length === 1
        ? /[a-z]/i.test(e.key)
          ? e.key.toUpperCase()
          : e.key
        : (aliases.get(e.key) ?? e.key)
  const label = physical && physical !== 'Unidentified' ? physical : output
  const mod = /^(Control|Shift|Alt|Meta)(Right|Left)?$/.test(e.code)
  const shortcut = (s: string) => {
    const parts = s
      .replace(/⌘/g, 'GUI+')
      .replace(/⇧/g, 'Shift+')
      .replace(/⌥/g, 'Alt+')
      .replace(/Ctrl|Cmd|Super/g, (x) => normalize(x))
      .split('+')
    if (mod || parts.length < 2 || parts.pop() !== label) return false
    return (
      parts.includes('Ctrl') === e.ctrlKey &&
      parts.includes('Alt') === e.altKey &&
      parts.includes('Shift') === e.shiftKey &&
      parts.includes('GUI') === e.metaKey
    )
  }
  function score(cell: Cell) {
    if (cell.raw === '&none' || cell.raw === '&trans') return 0
    const rawTap = cell.raw.startsWith('&kp ') ? localCell([], cell.raw).tap : ''
    const taps = [normalize(cell.tap), normalize(rawTap)].filter(Boolean)
    if (taps.some(shortcut)) return 7
    if (e.shiftKey && Object.hasOwn(shifted, label) && taps.includes(shifted[label])) return 5
    if (taps.includes(label)) return 5
    if (mod && taps.some((x) => plain(x) === plain(label))) return 4
    if (mod && cell.hold && plain(normalize(cell.hold)) === plain(label)) return 3
    if (!mod && output && taps.includes(output)) return 2
    return 0
  }
  const find = (row: Cell[]) => {
    const ranks = row.map(score)
    const best = Math.max(...ranks)
    return best > 0 ? row.filter((_, k) => ranks[k] === best).map((c) => c.k) : []
  }
  const direct = find(cells)
  const keys = direct.length ? direct : find(base)
  return {
    label,
    keys,
    fromBase: !direct.length && keys.length > 0,
    possible: keys.length > 1 || (mod && keys.some((k) => !!(direct.length ? cells : base)[k]?.hold)),
  }
}
