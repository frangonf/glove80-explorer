import {
  comboGuide,
  combos,
  fromId,
  glyphGuide,
  glyphs,
  layers,
  positions,
  resolve,
  route,
  stack,
  table,
  target,
  type Step,
} from '../model'

export type StudyFrame = {
  layer: number
  selected: number[]
  held: number[]
  legends?: Record<number, string>
  status: string
}
export type Category = 'Letters' | 'Symbols' | 'World' | 'Emoji' | 'Shortcuts' | 'Combos'
export type Gesture = {
  id: string
  category: Category
  title: string
  steps: Step[]
  detail?: string
  text?: string
}
export type StudyIndex = { symbols: Map<string, Gesture>; actions: Map<string, Gesture> }

const whitespace = new Map([
  ['Space', ' '],
  ['↵', '\n'],
  ['Tab', '\t'],
])
export const display = (s: string) =>
  s === ' ' ? 'Space' : s === '\n' ? 'Enter' : s === '\t' ? 'Tab' : s
const printable = (label: string) =>
  whitespace.get(label) ?? (/^[!-~]$/.test(label) ? label.toLowerCase() : '')
const normalize = (s: string) =>
  s
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    .replace(/[\ufe0e\ufe0f]/g, '')

// Prefer the opposite hand for a home-row Shift. On some alternate layouts,
// holding it activates a helper with compile-time QWERTY aliases. Verify the
// resolved tap before suggesting it, or use Cursor's sticky Shift instead.
function uppercase(base: number, k: number, letter: string): Step[] {
  const shift = positions[k].id.startsWith('LH') ? 41 : 38
  const key = table[base][shift]
  const helper = target(key)
  const active = helper < 0 ? base : helper
  const tap = resolve(stack(base, active), k)
  if (key.hold === 'Shift' && tap.tap === letter)
    return [
      { kind: 'Hold', layer: active, keys: [shift], held: [], label: positions[shift].id + ' · Shift' },
      { kind: 'Tap', layer: active, keys: [k], held: [shift], label: positions[k].id + ' · ' + letter },
      { kind: 'Release', layer: base, keys: [shift], held: [], label: 'Shift' },
    ]
  const cursor = base - (base % 32) + 16
  const sticky = table[cursor].find((c) => c.raw === '&sk LSHFT')
  const prefix = sticky && route(base, cursor, sticky.k)
  return prefix?.length ? [...prefix, ...route(base, base, k)] : []
}

export function buildIndex(base: number): StudyIndex {
  const offset = base - (base % 32)
  const symbols = new Map<string, Gesture>()
  const actions = new Map<string, Gesture>()
  function add(text: string, category: Category, steps: Step[], detail?: string) {
    if (!text || !steps.length || symbols.has(text)) return
    symbols.set(text, {
      id: 'u' + Array.from(text, (x) => x.codePointAt(0)).join('-'),
      category,
      title: display(text),
      text,
      steps,
      detail,
    })
  }
  for (const layer of [base, offset + 21, offset + 17]) {
    for (const { k, tap, raw } of table[layer]) {
      if (raw === '&none' || raw === '&trans') continue
      const ch = printable(tap)
      if (!ch || symbols.has(ch)) continue
      const steps = route(base, layer, k)
      const letter = /^[a-z]$/.test(ch)
      if (letter && layer !== base) continue
      // A thumb can't hold its layer and also tap a second key in that cluster.
      if (
        steps.some(
          (s) =>
            s.kind === 'Hold' &&
            positions[s.keys[0]].id.slice(0, 4) === positions[k].id.slice(0, 4) &&
            positions[k].id.includes(' T'),
        )
      )
        continue
      add(ch, letter ? 'Letters' : 'Symbols', steps)
      if (letter) add(tap, 'Letters', uppercase(base, k, tap))
    }
  }
  glyphs.forEach((g, i) =>
    add(normalize(g.glyph), g.layer === 20 ? 'World' : 'Emoji', glyphGuide(base, i).steps, g.name),
  )
  const cursor = offset + 16
  for (const [k, name] of [
    [39, 'Copy'],
    [27, 'Cut'],
    [51, 'Paste'],
    [30, 'Undo'],
    [31, 'Redo'],
    [50, 'Find'],
    [67, 'Find previous'],
    [68, 'Find next'],
    [47, 'Select all'],
    [48, 'Select line'],
    [49, 'Select word'],
    [56, 'Extend line'],
    [57, 'Extend word'],
    [78, 'Replace'],
    [46, 'Address bar'],
    [64, 'Command palette'],
  ] as const) {
    const cell = table[cursor][k]
    const steps = route(base, cursor, k)
    if (steps.length && cell.raw !== '&none' && cell.raw !== '&trans')
      actions.set(name, { id: 's' + k, title: name, category: 'Shortcuts', steps, detail: cell.detail })
  }
  const previous = fromId('previous-tab', base)
  if (previous?.steps.length)
    actions.set(previous.title, {
      id: 'tab',
      title: previous.title,
      category: 'Shortcuts',
      steps: previous.steps,
      detail: previous.subtitle,
    })
  combos.forEach((c, n) => {
    const guide = comboGuide(base, n)
    if (guide.unavailable) return
    const side = c.name.endsWith('_left') ? ' · left' : c.name.endsWith('_right') ? ' · right' : ''
    const title = guide.title + side
    actions.set(title, {
      id: 'c' + n,
      title,
      category: 'Combos',
      steps: guide.steps,
      detail: 'Press together within ' + c.ms + ' ms.',
    })
  })
  return { symbols, actions }
}

const segmenter =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null
export function* units(text: string) {
  const source = normalize(text)
  if (!segmenter || /^\p{ASCII}*$/u.test(source)) yield* source
  else for (const { segment } of segmenter.segment(source)) yield segment
}

export type Beat = { source: string; gesture?: Gesture; step: number }
export function sequence(index: StudyIndex, text: string) {
  const beats: Beat[] = []
  const missing = new Set<string>()
  let unicode = false
  function append(source: string, gesture?: Gesture) {
    if (!gesture) {
      missing.add(source)
      beats.push({ source, step: 0 })
      return
    }
    if (gesture.category === 'World' || gesture.category === 'Emoji') unicode = true
    gesture.steps.forEach((_, step) => beats.push({ source, gesture, step }))
  }
  // Bracketed tokens are inserted by the action menu. Keep an unavailable
  // action together when a user changes OS or base.
  for (const part of text.split(/(⟦[^⟦⟧\n]{1,80}⟧)/u)) {
    if (part.startsWith('⟦') && part.endsWith('⟧')) append(part, index.actions.get(part.slice(1, -1)))
    else for (const ch of units(part)) append(ch, index.symbols.get(ch))
  }
  return { beats, missing: [...missing], unicode }
}

export function instruction(gesture: Gesture, index: number) {
  const step = gesture.steps[index]
  if (step.kind === 'Chord') return 'Chord ' + step.keys.map((k) => positions[k].id).join(' + ')
  if (step.kind !== 'Tap') return step.kind + ' ' + step.label
  const k = step.keys[0]
  const output =
    gesture.text && index === gesture.steps.findLastIndex((s) => s.kind === 'Tap')
      ? gesture.title
      : table[step.layer][k].tap
  return 'Tap ' + positions[k].id + ' · ' + output
}

export function boardFrame(base: number, gesture: Gesture, index: number): StudyFrame {
  const step = gesture.steps[index]
  const legends: Record<number, string> = {}
  const active =
    step.kind === 'Release' ? step.keys : [...step.held, ...(step.kind === 'Hold' ? step.keys : [])]
  for (const k of active) {
    const heldAt = gesture.steps.findIndex((s) => s.kind === 'Hold' && s.keys.includes(k))
    const sourceLayer = gesture.steps[heldAt - 1]?.layer ?? base
    legends[k] = table[sourceLayer][k].tap
  }
  if (
    step.kind === 'Tap' &&
    gesture.text &&
    index === gesture.steps.findLastIndex((s) => s.kind === 'Tap')
  )
    legends[step.keys[0]] = gesture.title
  return {
    layer: step.layer,
    selected: step.keys,
    held: step.held,
    legends,
    status: gesture.title + ' · ' + instruction(gesture, index) + ' · ' + layers[step.layer].name,
  }
}
