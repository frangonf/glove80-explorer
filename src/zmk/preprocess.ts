import { helperReader, glovePositions } from './helpers'

// A small, bounded subset of the ZMK preprocessor. Only the files explicitly
// selected in the browser can participate. System headers stay symbolic.
function normalize(path: string) {
  const parts: string[] = []
  for (const part of path.replaceAll('\\', '/').split('/')) {
    if (part === '..') {
      if (!parts.pop()) return ''
    } else if (part && part !== '.') parts.push(part)
  }
  return parts.join('/')
}

function stripComments(source: string) {
  // Splice before stripping comments, as in the C preprocessor. Don't mistake
  // delimiters inside quoted display names for comments.
  return source
    .replaceAll(/\\\r?\n/g, '')
    .replace(/"(?:[^"\\\n]|\\.)*"|"|\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/g, (text) => {
      if (text === '"') throw Error('Unclosed quoted string.')
      if (text.startsWith('"')) return text
      if (text.startsWith('/*') && !text.endsWith('*/')) throw Error('Unclosed block comment.')
      return text.includes('\n') ? '\n' : ' '
    })
}

type Macro = { body: string; args?: string[] }

function condition(expr: string, definitions: Map<string, Macro>, warn: (msg: string) => void) {
  const value = (token: string) => definitions.get(token)?.body ?? token
  return expr.split('||').some((group) =>
    group.split('&&').every((term) => {
      const test = term.trim()
      const defined = test.match(/^(!?)\s*defined\s*(?:\(\s*(\w+)\s*\)|(\w+))$/)
      if (defined) return definitions.has(defined[2] ?? defined[3]) !== Boolean(defined[1])
      const match = test.match(/^(\S+)\s*(==|!=|>=|<=|>|<)\s*(\S+)$/)
      if (match) {
        const a = value(match[1]),
          b = value(match[3])
        switch (match[2]) {
          case '==':
            return a === b
          case '!=':
            return a !== b
          case '>':
            return Number(a) > Number(b)
          case '<':
            return Number(a) < Number(b)
          case '>=':
            return Number(a) >= Number(b)
          case '<=':
            return Number(a) <= Number(b)
        }
      }
      if (/^!?\w+$/.test(test))
        return Boolean(Number(value(test.replace(/^!/, '')))) !== test.startsWith('!')
      if (!test.startsWith('__has_include(')) warn('An unsupported #if expression was treated as false.')
      return false
    }),
  )
}

export function preprocess(
  source: string,
  filename: string,
  files: Record<string, string>,
  warn: (msg: string) => void,
) {
  const selected = new Map(Object.entries(files).map(([name, data]) => [normalize(name), data]))
  const macros = new Map<string, Macro>()
  const once = new Set<string>()
  const active = new Set<string>()
  const output: string[] = []
  let inputLeft = 8 * 1024 * 1024,
    expansionLeft = 16 * 1024 * 1024,
    filesLeft = 512
  const helpers = helperReader()
  let inCells = false

  function expand(text: string, depth = 0): string {
    if (depth > 24 || (expansionLeft -= text.length) < 0)
      throw Error('ZMK macro expansion is too large or recursive.')
    return text.replace(/&?\b[A-Za-z_]\w*\b/g, (token) => {
      const macro = macros.get(token)
      if (!macro || macro.args || macro.body === token) return token
      return expand(macro.body, depth + 1)
    })
  }

  function expandCells(text: string) {
    // Support common forms such as #define HM(mod, key) &mt mod key.
    // Complex behavior calls, including &LeftPinky(...), remain inspectable.
    const cells = text.replace(/\b([A-Za-z_]\w*)\s*\(((?:[^()]|\([^()]*\))*)\)/g, (call, name, args) => {
      const macro = macros.get(name)
      if (!macro?.args || !macro.body.startsWith('&')) return call
      if ((expansionLeft -= macro.body.length) < 0) throw Error('ZMK macro expansion is too large.')
      const values = args.split(',').map((arg: string) => arg.trim())
      if (values.length !== macro.args.length) return call
      const params = new Map(macro.args.map((arg, i) => [arg, values[i]]))
      return macro.body.replace(/\b\w+\b/g, (word) => {
        const part = params.get(word) ?? word
        if ((expansionLeft -= part.length) < 0) throw Error('ZMK macro expansion is too large.')
        return part
      })
    })
    return expand(cells)
  }

  function read(path: string, data: string) {
    if (once.has(path)) return
    if (active.has(path)) throw Error('Circular #include of ' + path + '.')
    if (active.size >= 24 || --filesLeft < 0 || (inputLeft -= data.length) < 0)
      throw Error('Too many nested includes or too much ZMK source.')
    active.add(path)
    const stack: { enabled: boolean; taken: boolean }[] = []
    let enabled = true
    const lines = stripComments(data).split(/\r?\n/, 200_001)
    if (lines.length > 200_000) throw Error('Too many lines in the ZMK file.')
    for (const line of lines) {
      if (line.length > 128_000) throw Error('A line in the ZMK file is too long.')
      if (!line.trim()) continue
      const directive = line.match(/^\s*#\s*(\w+)\b(.*)$/)
      if (!directive || directive[1] === 'binding') {
        if (!enabled) continue
        const expanded = helpers.line(line, macros.has('COMBO_TERM') ? 'COMBO_TERM' : '30')
        if (expanded.length > 256_000) throw Error('A ZMK helper call is too large.')
        // Expand only data cells, never node names, labels or quoted strings.
        const pieces = expanded.split(/("(?:[^"\\]|\\.)*"|[<>])/)
        output.push(
          pieces
            .map((piece) => {
              if (piece === '<') inCells = true
              else if (piece === '>') inCells = false
              else if (inCells && !piece.startsWith('"')) return expandCells(piece)
              return piece
            })
            .join(''),
        )
        continue
      }
      const op = directive[1],
        rest = directive[2].trim()
      if (['if', 'ifdef', 'ifndef'].includes(op)) {
        const taken: boolean =
          enabled &&
          (op === 'if' ? condition(rest, macros, warn) : macros.has(rest) === (op === 'ifdef'))
        stack.push({ enabled, taken })
        enabled = taken
      } else if (op === 'else' || op === 'elif') {
        const parent = stack.at(-1)
        if (!parent) throw Error('Unexpected #' + op + ' in ' + path)
        enabled = parent.enabled && !parent.taken && (op === 'else' || condition(rest, macros, warn))
        parent.taken ||= enabled
      } else if (op === 'endif') {
        const parent = stack.pop()
        if (!parent) throw Error('Unexpected #endif in ' + path)
        enabled = parent.enabled
      } else if (enabled) {
        if (op === 'pragma' && rest === 'once') once.add(path)
        if (op === 'undef') macros.delete(rest)
        if (op === 'define') {
          const match = rest.match(/^(\w+)(?:\(([^)]*)\))?(.*)$/)
          if (match && match[2]?.length > 4096) throw Error('Too many macro parameters.')
          if (match)
            macros.set(match[1], {
              body: match[3].trim(),
              args: match[2]?.split(',').map((s) => s.trim()),
            })
        }
        if (op === 'include') {
          const header = rest.match(/^["<](zmk-helpers\/(?:helper\.h|key-labels\/glove80\.h))[">]$/)?.[1]
          const name = header ?? rest.match(/^"([^"]+)"$/)?.[1]
          if (!name) continue
          // Multi-file pickers can flatten directory names. An explicit
          // relative path takes priority over a selected bare filename.
          const local = normalize(path.slice(0, path.lastIndexOf('/') + 1) + name)
          const bare = name.split('/').at(-1)!
          const key = selected.has(local)
            ? local
            : selected.has(normalize(name))
              ? normalize(name)
              : bare
          const content = selected.get(key)
          // Use the documented helper defaults only for absent library headers.
          // An explicitly selected version can supply different constants.
          if (content === undefined && header) {
            if (once.has(header)) continue
            once.add(header)
            if (header.endsWith('glove80.h')) {
              glovePositions().forEach((label, i) => macros.set(label, { body: String(i) }))
            } else if (!macros.has('COMBO_TERM')) macros.set('COMBO_TERM', { body: '30' })
          } else if (content === undefined || !local) {
            output.push('#include ' + rest + ';')
            warn('Missing "' + name.slice(0, 120) + '". Select its source alongside the keymap.')
          } else read(key, content)
        }
      }
    }
    if (stack.length) throw Error('Unclosed #if in ' + path)
    active.delete(path)
  }
  const main = normalize(filename)
  selected.set(main, source)
  read(main, source)
  helpers.finish()
  return output.join('\n')
}
