// The documented urob/zmk-helpers forms produce ordinary root-level nodes.
// Emit them in place so the same node merging, cell expansion and validation
// apply to helpers and hand-written DTS, even when both occur in one file.
function nodeFor(kind: string, args: string[], defaultTerm: string) {
  const [name, body, positions, scope, timeout = defaultTerm] = args
  if (
    !/^[\w-]{1,240}$/.test(name) ||
    args.slice(0, kind === 'ZMK_COMBO' ? 5 : 6).some((a) => /[{};"]/.test(a))
  )
    throw Error('Invalid arguments to ' + kind + '.')
  if (kind === 'ZMK_COMBO') {
    if (args.length < 3 || args.length > 7) throw Error('ZMK_COMBO expects 3 to 7 arguments.')
    // Prior idle and slow-release affect activation, not the displayed keys.
    const layers = scope && scope !== 'ALL' ? 'layers = <' + scope + '>;' : ''
    return `/ { combos { combo_${name} { bindings = <${body}>; key-positions = <${positions}>; ${layers} timeout-ms = <${timeout}>; }; }; };`
  }
  let layout = body
  if (kind === 'GLV80_LAYER') {
    if (args.length !== 6) throw Error('GLV80_LAYER expects a name and five key groups.')
    // Insert the two six-key thumb groups after the corresponding left rows.
    layout = [args[1], args[4], args[2], args[5], args[3]].join(' ')
  } else if (args.length !== 2 && args.length !== 3) {
    throw Error('ZMK_LAYER expects a name, bindings and optional sensors.')
  }
  return `/ { keymap { layer_${name} { display-name = "${name}"; bindings = <${layout}>; }; }; };`
}

export function helperReader() {
  let kind = '',
    depth = 0,
    count = 0
  let parts: string[] = [],
    args: string[] = []
  return {
    // Commas inside behavior expressions are part of the current argument.
    line(text: string, defaultTerm: string) {
      if (!kind && !text.includes('ZMK_') && !text.includes('GLV80_LAYER')) return text
      const result: string[] = []
      let start = 0
      for (const token of text.matchAll(
        /"(?:[^"\\]|\\.)*"|\b(ZMK_LAYER|GLV80_LAYER|ZMK_COMBO)\s*\(|[(),]/g,
      )) {
        const [mark, call] = token
        if (!kind) {
          if (!call) continue
          if (++count > 2048) throw Error('Too many layer or combo helpers.')
          result.push(text.slice(start, token.index))
          kind = call
          start = token.index + mark.length
        } else if (mark === '(' || call) {
          if (++depth > 64) throw Error('Too many nested calls in ' + kind + '.')
        } else if (mark === ')' && depth) depth--
        else if (!depth && (mark === ',' || mark === ')')) {
          parts.push(text.slice(start, token.index))
          args.push(parts.join(' ').trim())
          if (args.length > 7) throw Error('Too many arguments to ' + kind + '.')
          start = token.index + 1
          parts = []
          if (mark === ')') {
            result.push(nodeFor(kind, args, defaultTerm))
            args = []
            kind = ''
          }
        }
      }
      if (kind) parts.push(text.slice(start))
      else result.push(text.slice(start))
      return result.join(' ')
    },
    finish() {
      if (kind) throw Error('Unclosed ' + kind + ' call.')
    },
  }
}

// Position labels from zmk-helpers/key-labels/glove80.h. Count outwards
// from the split; only the outer five keys exist on the first/last rows.
export function glovePositions() {
  const labels: string[] = []
  function row(name: string, first: number, last: number) {
    const step = first < last ? 1 : -1
    for (let i = first; i !== last + step; i += step) labels.push(name + i)
  }
  for (const key of ['C', 'N', 'T', 'M', 'B', 'F']) {
    const inner = key === 'C' || key === 'F' ? 1 : 0
    row('L' + key, 5, inner)
    if (key === 'B' || key === 'F') {
      const thumb = key === 'B' ? 3 : 0
      row('LH', thumb + 2, thumb)
      row('RH', thumb, thumb + 2)
    }
    row('R' + key, inner, 5)
  }
  return labels
}
