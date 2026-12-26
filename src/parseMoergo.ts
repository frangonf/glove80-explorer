import type { ImportedLayout } from './importTypes'

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function label(value: unknown, fallback: string) {
  const name = (typeof value === 'string' && value.trim()) || fallback
  if (name.length > 256) throw new Error('Layout, layer and combo names can be up to 256 characters.')
  return name
}

function decoration(node: unknown) {
  if (!isObject(node) || !isObject(node.decoration)) return null
  const { label, description, background } = node.decoration
  const result: { label?: string; description?: string; color?: string } = {}
  // An empty label explicitly hides the legend. Keep it distinct from a missing label.
  if (typeof label === 'string' && label.length <= 256) result.label = label
  if (typeof description === 'string' && description.length <= 1024) result.description = description
  if (typeof background === 'string' && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(background))
    result.color = background.slice(0, 7)
  return Object.keys(result).length ? result : null
}

// The editor stores a binding as a tree. Parameters to a behavior are separate
// arguments, but parameters to a modifier are nested, e.g. &kp LC(LS(TAB)).
function expression(node: unknown, depth = 0): string | null {
  if (depth > 16) return null
  const { value, params = [] } = isObject(node) ? node : { value: node }
  const token =
    typeof value === 'string' ? value.trim() : Number.isSafeInteger(value) ? String(value) : ''
  if (!token || token.length > 1024 || !Array.isArray(params) || params.length > 16) return null
  const args: string[] = []
  for (const param of params) {
    const arg = expression(param, depth + 1)
    if (!arg) return null
    args.push(arg)
  }

  if (depth > 0) {
    const arg = args.length ? `${token}(${args.join(', ')})` : token
    return arg.length <= 1024 ? arg : null
  }
  // "Custom" wraps a complete binding in its first parameter.
  const raw = token === 'Custom' ? args.join(' ') : [token, ...args].join(' ')
  return /^&\S/.test(raw) && raw.length <= 1024 ? raw : null
}

function indices(value: unknown, limit: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length <= limit &&
    value.every((i) => Number.isInteger(i) && i >= 0 && i < limit) &&
    new Set(value).size === value.length
  )
}

function combo(
  entry: unknown,
  index: number,
  layerCount: number,
): ImportedLayout['combos'][number] | null {
  if (!isObject(entry)) return null
  const { keyPositions: keys, layers = [], timeoutMs: ms = 50 } = entry
  // MoErgo uses -1 to mean every layer. An omitted ZMK timeout defaults to 50 ms.
  const scope = Array.isArray(layers) && layers.length === 1 && layers[0] === -1 ? [] : layers
  const binding = expression(entry.binding)
  if (
    !binding ||
    !indices(keys, 80) ||
    keys.length < 2 ||
    !indices(scope, layerCount) ||
    typeof ms !== 'number' ||
    !Number.isSafeInteger(ms) ||
    ms < 0
  )
    return null
  return { name: label(entry.name, `Combo ${index + 1}`), keys, binding, layers: scope, ms }
}

export function parseMoergo(source: string, filename: string): ImportedLayout {
  let data: unknown
  try {
    data = JSON.parse(source.trim())
  } catch {
    throw new Error('Invalid JSON. Choose a JSON backup from the MoErgo Layout Editor.')
  }
  if (!isObject(data) || !Array.isArray(data.layers) || !data.layers.length)
    throw new Error('No layers found. Choose a Glove80 JSON backup from the MoErgo Layout Editor.')
  if (
    data.keyboard !== undefined &&
    (typeof data.keyboard !== 'string' || data.keyboard.toLowerCase() !== 'glove80')
  )
    throw new Error('Choose a Glove80 layout. This backup is for another keyboard.')
  if (data.layers.length > 64) throw new Error('Choose a layout with at most 64 layers.')

  const names = Array.isArray(data.layer_names) ? data.layer_names : []
  const layers = data.layers.map((row: unknown, layer) => {
    if (!Array.isArray(row) || row.length !== 80)
      throw new Error(`Layer ${layer} must contain exactly 80 Glove80 keys.`)
    const keys = row.map((node: unknown, key) => {
      const raw = expression(node)
      if (!raw) throw new Error(`Invalid binding on layer ${layer} at key position ${key}.`)
      return raw
    })
    const decorations = row.map(decoration)
    return {
      name: label(names[layer], `Layer ${layer}`),
      keys,
      ...(decorations.some(Boolean) && { decorations }),
    }
  })

  const warnings: string[] = []
  const combos: ImportedLayout['combos'] = []
  if (Array.isArray(data.combos)) {
    if (data.combos.length > 1024) throw new Error('Choose a layout with at most 1,024 combos.')
    data.combos.forEach((entry: unknown, index) => {
      const parsed = combo(entry, index, layers.length)
      if (parsed) combos.push(parsed)
    })
    const skipped = data.combos.length - combos.length
    if (skipped) warnings.push(`Skipped ${skipped} invalid combo${skipped === 1 ? '' : 's'}.`)
  } else if (data.combos !== undefined) warnings.push('Skipped an invalid list of combos.')
  if (
    [data.custom_devicetree, data.custom_defined_behaviors].some(
      (code) => typeof code === 'string' && code.trim(),
    )
  )
    warnings.push(
      'The preview skips custom behavior definitions and device-tree code. It shows only combos defined in the editor.',
    )

  return {
    name: label(data.title ?? data.keymap, filename.replace(/\.json$/i, '')),
    layers,
    combos,
    warnings,
  }
}
