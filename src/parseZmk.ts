import type { ImportedLayout } from './importTypes'
import { preprocess } from './zmk/preprocess'

type Node = {
  name: string
  properties: Map<string, string>
  children: Map<string, Node>
}

function readNodes(source: string) {
  function node(name: string): Node {
    return { name, properties: new Map(), children: new Map() }
  }
  const root = node('')
  const stack = [root]
  let start = 0,
    count = 0
  // Reopened paths merge in DTS. This matters for layouts that declare
  // /combos across several includes, sometimes repeating the same node.
  for (const token of source.matchAll(/"(?:[^"\\\n]|\\.)*"|[{};]/g)) {
    if (token[0].startsWith('"')) continue
    const text = source.slice(start, token.index).trim()
    start = token.index + 1
    const parent = stack.at(-1)!
    switch (token[0]) {
      case '{': {
        if (stack.length > 64 || ++count > 20000) throw Error('Too many nested ZMK nodes.')
        const name = text.slice(-257).match(/[\w@.,+/-]+$/)?.[0]
        if (!name || name.length > 256) throw Error('Invalid ZMK node name.')
        const child = parent.children.get(name) ?? node(name)
        parent.children.set(name, child)
        stack.push(child)
        break
      }
      case '}':
        if (stack.length === 1) throw Error('Unexpected closing brace in ZMK source.')
        if (text.startsWith('bindings'))
          throw Error('Missing semicolon after bindings in ' + parent.name)
        stack.pop()
        break
      case ';': {
        if (
          text.startsWith('#include') &&
          (parent.name === 'keymap' || parent.properties.get('compatible') === '"zmk,keymap"')
        )
          throw Error('A layer file is missing. Select ' + text.slice(9, 129) + ' alongside the keymap.')
        const prop = text.match(/^([\w-]+)\s*=\s*([\s\S]*)$/)
        if (prop) parent.properties.set(prop[1], prop[2])
      }
    }
  }
  if (stack.length !== 1) throw Error('Unclosed ZMK node ' + stack.at(-1)!.name + '.')
  return root
}

function title(node: Node) {
  for (const field of ['display-name', 'label']) {
    const value = node.properties.get(field)?.match(/^"((?:[^"\\]|\\.)*)"$/)?.[1]
    if (value) return value.replace(/\\(["\\])/g, '$1').slice(0, 256)
  }
  return node.name.replace(/^layer[_-]|[_-]layer$/gi, '') || node.name
}

function cells(node: Node, property: string) {
  const raw = node.properties.get(property) ?? ''
  if (!raw.startsWith('<') || !raw.endsWith('>'))
    throw Error('Invalid ' + property + ' in ' + node.name + '.')
  return raw
    .slice(1, -1)
    .replace(/>\s*,\s*</g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function bindings(node: Node) {
  const body = cells(node, 'bindings')
  const result: string[] = []
  let depth = 0,
    start = 0
  function append(end: number) {
    const cell = body.slice(start, end).trim()
    if (!cell) return
    if (!/^&[A-Za-z_]\w*/.test(cell) || cell.length > 1024)
      throw Error('Invalid binding in ' + node.name + '. Include any #define files it uses.')
    if (result.length >= 80)
      throw Error(node.name + ' has more than 80 bindings. Glove80 needs exactly 80 per layer.')
    if (/^&(?:kp|mo|sl|to|tog|sk|kt|mt|lt)$/.test(cell))
      throw Error('A binding in ' + node.name + ' is missing its arguments.')
    const normalized = cell
      .replace(/^(&\w+)\s+\((?=[^)]*,)/, '$1(')
      .replace(/^(&(?:mo|sl|to|tog|lt) )\((\d+)\)/, '$1$2')
    result.push(normalized)
  }
  for (let i = 0; i < body.length; i++) {
    if (body[i] === '(') depth++
    if (body[i] === ')') depth--
    if (depth < 0 || depth > 64) throw Error('Invalid parentheses in ' + node.name + '.')
    if (depth === 0 && body[i] === '&') {
      append(i)
      start = i
    }
    if (!depth && /[<>;]/.test(body[i])) throw Error('Malformed bindings in ' + node.name + '.')
  }
  if (depth) throw Error('Unclosed parentheses in ' + node.name + '.')
  append(body.length)
  return result
}

function readCombo(combo: Node, layerCount: number) {
  const numbers = (key: string) =>
    cells(combo, key)
      .split(' ', 81)
      .map((value) => {
        const plain = value.replace(/^\(([^()]*)\)$/, '$1')
        if (!/^(?:0x[\da-f]+|\d+)$/i.test(plain)) throw Error('Unresolved ' + key)
        return Number(plain)
      })
  const keys = numbers('key-positions')
  const layers = combo.properties.has('layers') ? numbers('layers') : []
  const timeout = combo.properties.has('timeout-ms') ? numbers('timeout-ms') : [50]
  const actions = bindings(combo)
  if (keys.length < 2 || new Set(keys).size !== keys.length || keys.some((k) => k >= 80))
    throw Error('Expected distinct key positions from 0 to 79')
  if (layers.length !== new Set(layers).size || layers.some((id) => id >= layerCount))
    throw Error('Unknown layer')
  if (timeout.length !== 1 || timeout[0] > 65535) throw Error('Invalid timeout')
  if (actions.length !== 1) throw Error('Expected one combo binding')
  return { name: title(combo), keys, layers, binding: actions[0], ms: timeout[0] }
}

export function parseZmk(
  source: string,
  filename: string,
  files: Record<string, string> = {},
): ImportedLayout {
  const warnings = new Set<string>()
  const warn = (message: string) => {
    if (warnings.size < 12) warnings.add(message)
  }
  const tree = readNodes(preprocess(source, filename, files, warn))
  const top = [...tree.children.values(), ...(tree.children.get('/')?.children.values() ?? [])]
  const containers = (kind: string) =>
    top.filter(
      (node) => node.name === kind || node.properties.get('compatible') === '"zmk,' + kind + '"',
    )
  const children = (kind: string) =>
    containers(kind).flatMap((container) => [...container.children.values()])
  const candidates = containers('keymap').length
    ? children('keymap')
    : top.filter(
        (node) =>
          node.properties.has('bindings') &&
          !node.properties.has('compatible') &&
          !node.properties.has('key-positions'),
      )
  if (!candidates.length)
    throw Error(
      'No ZMK layers found. Choose a Glove80 keymap with its layer files. ' + ([...warnings][0] ?? ''),
    )
  if (candidates.length > 64) throw Error('Choose a layout with at most 64 layers.')
  const layers = candidates.map((layer) => {
    const name = title(layer),
      keys = bindings(layer)
    if (keys.length !== 80)
      throw Error(
        `${name} has ${keys.length} bindings. Glove80 needs exactly 80 per layer. Check macros and included files.`,
      )
    return { name, keys }
  })
  const combos: ImportedLayout['combos'] = []
  const comboNodes = children('combos')
  if (comboNodes.length > 1024) throw Error('Choose a layout with at most 1,024 combos.')
  for (const combo of comboNodes) {
    try {
      combos.push(readCombo(combo, layers.length))
    } catch (error) {
      warn('Skipped ' + combo.name + '. ' + (error instanceof Error ? error.message : 'Invalid combo.'))
    }
  }
  const name = filename
    .split(/[\\/]/)
    .at(-1)!
    .replace(/\.(keymap|dtsi|overlay|dts)$/i, '')
  return { name, layers, combos, warnings: [...warnings] }
}
