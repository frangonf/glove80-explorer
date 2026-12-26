import { combos, layers, positions, revision, table, target } from '../model'
import { localCell, short } from '../importModel'
import type { ImportedLayout } from '../importTypes'

export type Link = {
  from: number
  to: number
  kind: 'Hold' | 'Toggle' | 'Switch' | 'Sticky'
  keys: number[]
  raw: string
  combo?: string
  ms?: number
}

export const osName = (n: number) => (n >= 32 ? 'Linux' : 'macOS')
export const positionNames = (keys: number[]) => keys.map((k) => positions[k].id).join(' + ')

export const current: ImportedLayout = {
  name: 'Fran · ' + revision.slice(0, 8),
  layers: layers.map((l, i) => ({ name: l.name + (i >= 32 ? '_Linux' : ''), keys: l.keys })),
  combos,
  warnings: [],
}

// Verified against git diff 76783550..e6f483a9 -- app. The only change
// under app/ was a37c4ce8, swapping two bindings on both QWERTY layers.
// Disable the reconstruction on a new sync until the delta is checked again.
export const previousRevision = '7678355013bbbd68bc16238e5780e4adc09edb86'
export const previous =
  revision === 'e6f483a94a8122d47837ab9bb0f6c63d72e62731'
    ? {
        ...current,
        name: 'Fran · ' + previousRevision.slice(0, 8),
        layers: current.layers.map((l, i) => {
          if (i !== 0 && i !== 32) return l
          const keys = [...l.keys]
          keys[22] = '&kp GRAVE'
          keys[34] = '&kp EQUAL'
          return { ...l, keys }
        }),
      }
    : undefined

export function linksFor(layout: ImportedLayout) {
  const links: Link[] = []
  const bundled = layout === current || layout === previous
  function link(
    from: number,
    to: number,
    raw: string,
    keys: number[],
    combo?: ImportedLayout['combos'][number],
  ) {
    if (to < 0 || !layout.layers[to]) return
    const action = raw.split(/\s/)[0]
    const kind =
      action === '&to'
        ? 'Switch'
        : action === '&tog' || action === '&lt_tog'
          ? 'Toggle'
          : action === '&sl'
            ? 'Sticky'
            : 'Hold'
    links.push({ from, to, raw, keys, kind, combo: combo?.name, ms: combo?.ms })
  }
  layout.layers.forEach((layer, i) => {
    layer.keys.forEach((raw, k) => {
      const to = bundled ? target(table[i][k]) : localCell(layout.layers, raw, i, k).to
      link(i, to, raw, [k])
    })
  })
  layout.combos.forEach((combo) => {
    const raw = combo.binding
    const to = bundled
      ? target({ ...table[0][0], raw: raw.replace(/^&mod_tab_chord \S+ /, '&mo ') })
      : localCell(layout.layers, raw).to
    const scope = combo.layers.length ? combo.layers : layout.layers.map((_, i) => i)
    for (const i of scope) link(i, to, raw, combo.keys, combo)
  })
  return links
}

export const links = linksFor(current)

// Find shortest paths in the declared binding graph. This is intentionally
// static: it doesn't simulate layer precedence, timing or arbitrary macros.
export function pathsFrom(edges: Link[], base: number) {
  const paths = new Map<number, Link[]>([[base, []]])
  const bySource = new Map<number, Link[]>()
  for (const edge of edges) {
    if (!bySource.has(edge.from)) bySource.set(edge.from, [])
    bySource.get(edge.from)!.push(edge)
  }
  for (const [from, path] of paths) {
    for (const edge of bySource.get(from) ?? []) {
      if (!paths.has(edge.to)) paths.set(edge.to, [...path, edge])
    }
  }
  return paths
}

export type Change = {
  category: 'Keys' | 'Layers' | 'Combos' | 'Timeouts'
  name: string
  oldValue?: string
  newValue?: string
  before: { layer: number; keys: number[]; scope?: number[] }
  after: { layer: number; keys: number[]; scope?: number[] }
}

function namedCombos(layout: ImportedLayout) {
  // Names may repeat in editor exports. Keep every occurrence.
  const seen = new Map<string, number>()
  return new Map(
    layout.combos.map((c) => {
      const n = seen.get(c.name) ?? 0
      seen.set(c.name, n + 1)
      return [JSON.stringify([c.name, n]), c]
    }),
  )
}
const clean = (raw: string) => raw.trim().replace(/\s+/g, ' ')
function comboDescription(c?: ImportedLayout['combos'][number]) {
  if (!c) return
  const scope = c.layers.length
    ? 'layers ' + [...c.layers].sort((a, b) => a - b).join(', ')
    : 'all layers'
  return positionNames([...c.keys].sort((a, b) => a - b)) + ' · ' + clean(c.binding) + ' · ' + scope
}
export function compare(before: ImportedLayout, after: ImportedLayout) {
  const changes: Change[] = []
  for (let layer = 0; layer < Math.max(before.layers.length, after.layers.length); layer++) {
    const a = before.layers[layer],
      b = after.layers[layer]
    if (a?.name !== b?.name) {
      const location = { layer, keys: [] }
      changes.push({
        category: 'Layers',
        name: 'Layer ' + layer,
        oldValue: a?.name,
        newValue: b?.name,
        before: location,
        after: location,
      })
    }
    for (let k = 0; k < 80; k++) {
      const left = a?.keys[k],
        right = b?.keys[k]
      if (left && right && clean(left) === clean(right)) continue
      const location = { layer, keys: [k] }
      changes.push({
        category: 'Keys',
        name: positions[k].id,
        oldValue: left,
        newValue: right,
        before: location,
        after: location,
      })
    }
  }
  const oldCombos = namedCombos(before),
    newCombos = namedCombos(after)
  for (const id of new Set([...oldCombos.keys(), ...newCombos.keys()])) {
    const a = oldCombos.get(id),
      b = newCombos.get(id)
    const oldValue = comboDescription(a),
      newValue = comboDescription(b)
    const info = {
      name: (a ?? b)!.name,
      before: { layer: a?.layers[0] ?? 0, keys: a?.keys ?? [], scope: a?.layers },
      after: { layer: b?.layers[0] ?? 0, keys: b?.keys ?? [], scope: b?.layers },
    }
    if (oldValue !== newValue)
      changes.push({
        ...info,
        category: 'Combos',
        oldValue: a && !b ? oldValue + ' · ' + a.ms + ' ms' : oldValue,
        newValue: b && !a ? newValue + ' · ' + b.ms + ' ms' : newValue,
      })
    if (a?.ms !== b?.ms && a && b)
      changes.push({ ...info, category: 'Timeouts', oldValue: a.ms + ' ms', newValue: b.ms + ' ms' })
  }
  return changes
}

export function previewRow(data: ImportedLayout, layer: number) {
  return data.layers[layer].keys.map((raw, k) => {
    if (data === current || (data === previous && raw === table[layer][k].raw)) return table[layer][k]
    const c = localCell(data.layers, raw, layer, k)
    const decoration = data.layers[layer].decorations?.[k]
    return {
      ...c,
      tap: decoration?.label === undefined ? c.tap : short(decoration.label),
      detail: decoration?.description || c.detail,
    }
  })
}
