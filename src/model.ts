import firmware from './firmware.json'
import type { LightingMaps } from './lighting/types'
import glyphs from './glyphs.json'
import { legend, comboLabel } from './legend'

export const { layers, positions, combos, revision } = firmware
export const rgb: Record<number, string[]> = firmware.rgb
export const lightingMaps: LightingMaps = {
  rgb,
  overrides: firmware.rgbOverrides as LightingMaps['overrides'],
}
const aliases: Record<string, string> = firmware.aliases
export const layerId = (n: number) => String(n).padStart(2, '0')
export const source = (file: string, line = 1) =>
  'https://github.com/frangonf/zmk/blob/' + revision + '/' + file + '#L' + line
export const includes = 'app/boards/arm/glove80/includes/'
export const groups = [
  { name: 'Base layouts', start: 0, end: 7 },
  { name: 'Typing & fingers', start: 7, end: 16 },
  { name: 'Utilities', start: 16, end: 23 },
  { name: 'Mouse', start: 23, end: 28 },
  { name: 'Special', start: 28, end: 32 },
]
export const scales: Record<number, string> = { 24: '1/16×', 25: '1/4×', 26: '4×', 27: '12×' }
export const table = layers.map((l, i) =>
  l.keys.map((raw, k) => ({ ...legend(raw, i), raw, k, layer: i })),
)
export type Cell = (typeof table)[number][number]
export function stack(base: number, layer: number) {
  const offset = base >= 32 ? 32 : 0
  return [...new Set([0, base, ...(scales[layer % 32] ? [offset + 23] : []), layer])].sort(
    (a, b) => a - b,
  )
}
export function resolve(active: number[], k: number) {
  for (const l of [...active].sort((a, b) => b - a)) {
    if (table[l][k].raw !== '&trans') return table[l][k]
  }
  return table[0][k]
}
export function target(cell: Cell) {
  const [type, raw] = cell.raw.split(/\s+/)
  const param = aliases[raw] || raw
  if (type === '&lower') return 30
  if (type === '&to' || type === '&tog')
    return Number.isInteger(+param)
      ? +param
      : layers.findIndex((l, i) => 'LAYER_' + l.name + (i >= 32 ? '_Linux' : '') === param)
  if (['&mo', '&magic', '&thumb', '&thumb_engram_AT', '&lt', '&space', '&crumb'].includes(type))
    return layers.findIndex((l, i) => 'LAYER_' + l.name + (i >= 32 ? '_Linux' : '') === param)
  if (/Bilateral|Extend/.test(type)) return -1
  if (
    (cell.layer === 0 || (cell.layer >= 32 && cell.layer <= 38)) &&
    /^&(Left|Right)(Pinky|Ringy|Middy|Index)$/.test(type)
  ) {
    const start = cell.layer >= 32 ? 32 : 0
    return layers.findIndex((l, i) => i >= start && l.name === type.slice(1))
  }
  return -1
}
export const isDifferent = (a: Cell, b: Cell, layerA = a.layer, layerB = b.layer) =>
  a.tap !== b.tap ||
  a.hold !== b.hold ||
  a.raw.replaceAll('_Linux', '').replaceAll('_LINUX_', '_') !==
    b.raw.replaceAll('_Linux', '').replaceAll('_LINUX_', '_') ||
  combos.some((c) => c.keys.includes(a.k) && c.layers.includes(layerA) !== c.layers.includes(layerB))
export type Step = {
  label: string
  keys: number[]
  held: number[]
  layer: number
  kind: 'Hold' | 'Tap' | 'Chord' | 'Release' | 'Inspect'
}
export type Guide = {
  id: string
  title: string
  subtitle: string
  steps: Step[]
  note: string
  url: string
  unavailable?: boolean
}
const controls: Record<string, number> = { LALT: 30, RALT: 31, LSFT: 41, LCTL: 42, RCTL: 43, RSFT: 44 }
const modNames: Record<string, string> = {
  LALT: 'Left Alt',
  RALT: 'Right Alt',
  LSFT: 'Left Shift',
  LCTL: 'Left Ctrl',
  RCTL: 'Right Ctrl',
  RSFT: 'Right Shift',
}
export const label = (base: number, k: number) => table[base][k].tap + ' · ' + positions[k].id
const scaleNotes = 'The keys stay the same. The input processor scales the movement of the pointer.'
export const unicodeNote =
  'Both stacks send Option + hexadecimal digits. The intended character requires compatible host input, such as Unicode Hex Input on macOS.'
export function comboGuide(base: number, n: number) {
  const c = combos[n]
  const unavailable = !c.layers.includes(base)
  return {
    id: 'combo-' + n,
    title: comboLabel(c.name),
    subtitle: c.keys.map((k) => positions[k].id).join(' + '),
    steps: [
      {
        kind: 'Chord' as const,
        label: c.keys.map((k) => table[base][k].tap).join(' + '),
        keys: c.keys,
        held: [],
        layer: base,
      },
    ],
    note:
      (unavailable ? 'Unavailable on layer ' + base + '. ' : '') +
      'Press together within ' +
      c.ms +
      ' ms. Active on ' +
      c.layers.map((l) => layers[l].name).join(', ') +
      '.' +
      (c.binding === '&to 0' ? ' Clears overlays and returns to macOS QWERTY.' : ''),
    unavailable,
    url: source(includes + 'combos.dtsi', c.line),
  }
}
export function route(base: number, layer: number, key?: number, mods: string[] = []) {
  const steps: Step[] = []
  const held: number[] = []
  function add(kind: Step['kind'], k: number, l: number, action: string) {
    steps.push({ kind, label: action, keys: [k], held: [...held], layer: l })
    if (kind === 'Hold') held.push(k)
  }
  const offset = base >= 32 ? 32 : 0
  if (base !== layer) {
    const chain = scales[layer % 32] ? [offset + 23, layer] : [layer]
    let prev = base
    for (const l of chain) {
      const via = table[prev].find((c) => c.k !== key && target(c) === l && !c.raw.startsWith('&tog'))
      if (!via) return []
      add('Hold', via.k, l, table[prev][via.k].tap + ' → ' + layers[l].name)
      prev = l
    }
  }
  for (const m of mods) {
    const pos = layer % 32 === 19 && m === 'LSFT' ? 38 : controls[m]
    if (pos === undefined || !table[layer][pos].raw.startsWith('&sk ')) return []
    add('Tap', pos, layer, table[base][pos].tap + ' · ' + modNames[m])
  }
  if (key !== undefined) add('Tap', key, layer, table[base][key].tap + ' · ' + positions[key].id)
  if (held.length)
    steps.push({
      kind: 'Release',
      label: held
        .map((k) => table[base][k].tap)
        .reverse()
        .join(' + '),
      keys: [...held].reverse(),
      held: [],
      layer: base,
    })
  return steps
}
export function glyphGuide(base: number, n: number): Guide {
  const g = glyphs[n]
  const symbol = g.glyph.replaceAll('\ufe0f', '')
  const layer = g.layer + (base >= 32 ? 32 : 0)
  const steps = route(base, layer, g.key, g.mods)
  return {
    id: 'glyph-' + n,
    title: g.glyph + '  ' + g.name,
    subtitle:
      layers[layer].name +
      ' · ' +
      symbol.codePointAt(0)?.toString(16).toUpperCase().padStart(4, '0').replace(/^/, 'U+'),
    steps,
    note: unicodeNote,
    url: source(
      includes + 'behaviors/' + (g.layer === 20 ? 'world-characters' : 'emoji') + '.dtsi',
      g.line,
    ),
  }
}
export function keyGuide(base: number, l: number, k: number): Guide {
  const c = table[l][k]
  const steps = route(base, l, k)
  const inspect =
    !steps.length ||
    /^&(mo|to|tog|magic|bootloader|bt|sys_reset|none|trans)\b/.test(c.raw) ||
    (l % 32 >= 8 && l % 32 <= 15) ||
    l % 32 >= 22
  if (inspect)
    steps.splice(0, steps.length, {
      kind: 'Inspect',
      keys: [k],
      held: [],
      layer: l,
      label: positions[k].id,
    })
  return {
    id: 'key-' + (l % 32) + '-' + k,
    title: c.tap + ' · ' + layers[l].name,
    subtitle: positions[k].id,
    steps,
    note: c.detail,
    url: source(layers[l].file, layers[l].line),
  }
}
export const euro = glyphs.findIndex((g) => g.glyph === '€')
export const laugh = glyphs.findIndex((g) => g.glyph.startsWith('😂'))
export const caps = combos.findIndex((c) => c.name === 'combo_caps_word_left')
export function examples(base: number): Guide[] {
  const linux = base >= 32,
    cursor = linux ? 48 : 16
  const prev = route(base, cursor, 29)
  prev.splice(1, 0, {
    kind: 'Hold',
    layer: cursor,
    label: table[base][35].tap + ' · Ctrl',
    keys: [35],
    held: [69],
  })
  prev[2].held.push(35)
  prev[2].label = table[base][29].tap + ' · Shift + Tab'
  prev[3].keys.unshift(35)
  prev[3].label = 'Ctrl + Cursor'
  const jump = linux ? 63 : 31
  const osSteps = route(base, jump, 19)
  osSteps.at(-1)!.layer = linux ? 0 : 32
  return [
    { ...glyphGuide(base, euro), title: 'Euro sign' },
    {
      id: 'previous-tab',
      title: 'Previous tab',
      subtitle: 'Ctrl + Shift + Tab',
      steps: prev,
      note: 'Cursor puts Ctrl and Shift + Tab on separate keys. Keep Ctrl held until you release Tab.',
      url: source(layers[cursor].file, layers[cursor].line),
    },
    comboGuide(base, caps),
    { ...keyGuide(base, cursor, 39), id: 'copy', title: 'Copy', subtitle: linux ? 'Ctrl + C' : '⌘ + C' },
    {
      id: 'fine',
      title: 'Fine mouse',
      subtitle: 'Precision movement',
      steps: route(base, linux ? 56 : 24, 38),
      note: 'Movement at 1/16×. ' + scaleNotes,
      url: source(includes + 'behaviors/post-macros.dtsi', 162),
    },
    { ...glyphGuide(base, laugh), title: 'Laughing face' },
    {
      id: 'switch',
      title: 'Switch to ' + (linux ? 'macOS' : 'Linux'),
      subtitle: 'Magic + 9',
      steps: osSteps,
      note: 'The Magic layer selects the other stack’s QWERTY base. This preview does not change your keyboard.',
      url: source(layers[jump].file, layers[jump].line),
    },
  ]
}
export type Result = {
  id: string
  title: string
  subtitle: string
  terms: string
  layer?: number
  key?: number
  guide?: Guide
}
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replaceAll('\ufe0f', '')
    .replaceAll('⌘', 'cmd')
    .replaceAll('⇧', 'shift')
    .replaceAll('control', 'ctrl')
    .replaceAll('command', 'cmd')
    .replace(/[\s+_-]+/g, '') || s
export function indexFor(base: number) {
  const results: Result[] = []
  const add = (g: Guide, extra = '') =>
    results.push({ id: g.id, title: g.title, subtitle: g.subtitle, terms: extra, guide: g })
  for (const g of examples(base))
    add(
      g,
      g.id === 'previous-tab'
        ? 'ctrl+shift+tab previous browser tab'
        : g.id === 'fine'
          ? 'mouse fine precision'
          : g.id === 'glyph-' + euro
            ? '€ euro currency'
            : g.id === 'glyph-' + laugh
              ? '😂 face with tears of joy'
              : '',
    )
  combos.forEach((c, n) => {
    if (n !== caps) add(comboGuide(base, n), c.name + ' ' + c.binding)
  })
  glyphs.forEach((g, n) => {
    if (n !== euro && n !== laugh) add(glyphGuide(base, n), g.glyph)
  })
  const start = base >= 32 ? 32 : 0
  for (let l = start; l < start + 32; l++) {
    const layer = layers[l]
    results.push({
      id: 'layer-' + l,
      title: layer.name,
      subtitle: 'Layer ' + layerId(l),
      terms: 'layer ' + l,
      layer: l,
    })
    for (const c of table[l]) {
      if (c.raw === '&none' || c.raw === '&trans') continue
      const pos = positions[c.k].id
      results.push({
        id: 'key-' + (l % 32) + '-' + c.k,
        title: c.tap + (c.hold ? ' / ' + c.hold : ''),
        subtitle: layer.name + ' · ' + pos,
        terms: [pos, c.tap, c.detail, c.raw].join(' '),
        layer: l,
        key: c.k,
      })
    }
  }
  return results
}
export function search(index: Result[], query: string, base: number) {
  const q = normalize(query.trim())
  if (!q) return index.slice(0, 7)
  const rank = (r: Result) => {
    const fields = [r.title, r.subtitle, ...r.terms.split(' ')].map(normalize)
    if (r.layer === base && r.key !== undefined && normalize(r.title.split(' / ')[0]) === q) return -6
    if (
      r.guide?.id.startsWith('glyph-') &&
      (r.terms.split(' ').includes(query.trim()) || normalize(r.subtitle.split(' · ')[1] ?? '') === q)
    )
      return -4
    if (r.key === undefined && !r.guide && normalize(r.title) === q) return -3
    let score = fields.some((f) => f === q)
      ? 0
      : fields.slice(0, 2).some((f) => f.startsWith(q))
        ? 2
        : normalize(r.title + ' ' + r.subtitle + ' ' + r.terms).includes(q)
          ? 5
          : 100
    if (r.guide && score < 100) score -= 2
    if (r.layer === base && score < 100) score -= 1
    return score
  }
  return index
    .map((r) => ({ r, score: rank(r) }))
    .filter((item) => item.score < 100)
    .sort((a, b) => a.score - b.score)
    .slice(0, 60)
    .map((item) => item.r)
}
export function fromId(id: string, base: number) {
  const example = examples(base).find((g) => g.id === id)
  if (example) return example
  const [, kind, a, b] = id.match(/^(glyph|combo|key)-(\d+)(?:-(\d+))?$/) || []
  if (kind === 'glyph' && glyphs[+a]) return glyphGuide(base, +a)
  if (kind === 'combo' && combos[+a]) return comboGuide(base, +a)
  if (kind === 'key' && +a < 32 && +b < 80) return keyGuide(base, +a + (base >= 32 ? 32 : 0), +b)
}
export { glyphs }
