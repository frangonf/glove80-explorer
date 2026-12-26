import { combos, glyphs, layers, positions, resolve, stack, target, type Cell } from '../model'
import { comboLabel, legend } from '../legend'
import type { Frame } from '../Tools'
import { adjust, defaults } from '../lighting/engine'
import type { Lighting } from '../lighting/types'

export type Event = { at: number; k: number; down: boolean; lighting?: Lighting }
export type Snapshot = Frame & {
  at: number
  active: number[]
  output: string
  mods: string[]
  light?: { source: Event; value: Lighting }
  magic?: Event
}
type Press = {
  cell: Cell
  at: number
  term: number
  held: boolean
  consumed: boolean
  layer: number
  modifier?: string
}
const hand = (k: number) => positions[k].id.slice(0, 2)
const switches = /^&(to|tog) /
const direct = /^&mo /
const isFinger = (c: Cell) => !!c.hold && /^(Ctrl|Cmd|Shift|Super|Alt)$/.test(c.hold)
const label = (c: Cell) => c.tap + ' · ' + positions[c.k].id
const stickyName = (s: string) => s.replace(/^•/, '')
function textFor(tap: string, mods: string[], caps: boolean) {
  const shift = mods.includes('Shift')
  const upper = caps || shift
  if (mods.some((m) => m !== 'Shift')) return '⟨' + [...mods, tap].join('+') + '⟩'
  if (/^[A-Z]$/.test(tap)) return upper ? tap : tap.toLowerCase()
  if (tap === 'Space') return ' '
  if (tap === '↵') return '\n'
  if (tap.length === 1 && shift) {
    const idx = "1234567890-=[]\\;',./\u0060".indexOf(tap)
    if (idx >= 0) return '!@#$%^&*()_+{}|:"<>?~'[idx]
  }
  return tap.length === 1 ? tap : '⟨' + (shift ? 'Shift+' : '') + tap + '⟩'
}

// Replay only board gestures supplied by the user. Source-only macros
// are retained as action labels, never executed.
export function simulate(base: number, layer: number, events: Event[], until = Infinity) {
  const pressed = new Map<number, Press>()
  const latched = new Set(stack(base, layer))
  const sticky = new Map<string, number>()
  const stickyCodes = new Set<string>()
  const previous = new Map<number, number>()
  const history: Snapshot[] = []
  let light: Snapshot['light']
  let magic: Event | undefined
  let output = '',
    caps = false
  const active = () =>
    Array.from(
      new Set([
        ...latched,
        ...Array.from(pressed.values())
          .filter((p) => p.held && p.layer >= 0)
          .map((p) => p.layer),
      ]),
    ).sort((a, b) => a - b)
  const top = () => Math.max(...active())
  const mods = () => [
    ...new Set([
      ...sticky.keys(),
      ...Array.from(pressed.values()).flatMap((p) => (p.held && p.modifier ? [p.modifier] : [])),
    ]),
  ]
  function log(at: number, status: string, selected: number[] = []) {
    const held = [...pressed].filter(([, p]) => p.held).map(([k]) => k)
    history.push({
      light,
      magic,
      at,
      status,
      selected,
      held,
      active: active(),
      layer: top(),
      output,
      mods: [...mods(), ...(caps ? ['Caps Word'] : [])],
      legends: Object.fromEntries([...pressed].map(([k, p]) => [k, p.cell.tap])),
    })
  }
  function switchLayer(raw: string, n: number) {
    if (n < 0) return
    if (raw.startsWith('&to ')) {
      latched.clear()
      latched.add(0)
      latched.add(n)
    } else if (latched.has(n) && n !== 0) latched.delete(n)
    else latched.add(n)
  }
  function hold(k: number, p: Press, at: number) {
    if (p.consumed || p.held) return
    p.held = true
    log(at, 'Hold ' + label(p.cell) + ' → ' + (p.modifier || layers[p.layer]?.name || p.cell.tap))
    if (p.modifier && p.layer >= 0 && Math.max(...latched) > p.layer) p.layer = -1
    pressed.set(k, p)
  }
  function advance(to: number) {
    const due = [...pressed.entries()]
      .filter(([, p]) => !p.held && !p.consumed && Number.isFinite(p.term))
      .sort(([, a], [, b]) => a.at + a.term - b.at - b.term)
    for (const [k, p] of due) if (p.at + p.term <= to) hold(k, p, p.at + p.term)
    for (const [m, expires] of sticky)
      if (expires <= to && to !== Infinity) {
        sticky.delete(m)
        if (!sticky.size) stickyCodes.clear()
        log(expires, m + ' expired')
      }
  }
  function emit(c: Cell, at: number, desc: string) {
    if (switches.test(c.raw)) switchLayer(c.raw, target(c))
    else if (c.raw === '&caps_word') caps = !caps
    else if (/^&(sk |sticky_key_modtap )/.test(c.raw)) {
      stickyCodes.add(c.raw.split(' ')[1].replace('CTRL', 'CTL').replace('SHFT', 'SFT'))
      sticky.set(stickyName(c.tap), at + (c.raw.startsWith('&sk ') ? 1000 : 500))
    } else if (c.raw !== '&none' && c.raw !== '&trans') {
      const glyph = glyphs.find(
        (g) =>
          g.layer === c.layer % 32 &&
          g.key === c.k &&
          g.mods.length === stickyCodes.size &&
          g.mods.every((m) => stickyCodes.has(m)),
      )
      if (glyph) output += glyph.glyph
      else if (c.tap === '⌫' && !mods().length) output = Array.from(output).slice(0, -1).join('')
      else output += textFor(c.tap, mods(), caps)
      if (!/^[A-Z0-9_-]$/.test(c.tap) && c.tap !== '⌫') caps = false
      sticky.clear()
      stickyCodes.clear()
    }
    log(at, desc, [c.k])
  }
  log(0, 'Ready · press the on-screen keys')
  for (const e of events) {
    const { at, k, down } = e
    if (at > until) break
    advance(at)
    if (down) {
      if (pressed.has(k)) continue
      for (const [i, p] of pressed) {
        if (p.consumed || p.held || !p.modifier || hand(k) === hand(i)) continue
        if (
          !combos.some(
            (c) =>
              c.layers.includes(top()) && c.keys.includes(k) && c.keys.includes(i) && at - p.at < c.ms,
          )
        )
          hold(i, p, at)
      }
      const cell = resolve(active(), k)
      const code = cell.raw.match(/^&rgb_ug (RGB_\w+)$/)?.[1]
      if (code) {
        // Record the settings at this press so seeking never compounds a previous adjustment.
        light = { source: e, value: adjust(e.lighting ?? light?.value ?? defaults, code) }
        log(at, cell.detail, [k])
        continue
      }
      const n = target(cell)
      const immediateMod =
        cell.raw.startsWith('&kp ') && /^(Ctrl|Cmd|Shift|Super|Alt|RAlt|RShift|RCtrl)$/.test(cell.tap)
      const modifier = immediateMod ? cell.tap : isFinger(cell) ? cell.hold : undefined
      const term =
        immediateMod || direct.test(cell.raw)
          ? 0
          : modifier || (n >= 0 && !switches.test(cell.raw))
            ? Number(cell.detail.match(/(\d+) ms/)?.[1] || 200)
            : Infinity
      const press: Press = { cell, at, held: false, consumed: false, layer: n, term, modifier }
      pressed.set(k, press)
      log(at, 'Down · ' + label(cell), [k])
      if (!term) hold(k, press, at)
    } else {
      const p = pressed.get(k)
      if (!p) continue
      const combo = combos
        .filter(
          (c) =>
            c.layers.includes(top()) &&
            c.keys.includes(k) &&
            c.keys.every((key) => {
              const a = pressed.get(key)
              return a && !a.consumed && !a.held
            }) &&
            Math.max(...c.keys.map((key) => pressed.get(key)!.at)) -
              Math.min(...c.keys.map((key) => pressed.get(key)!.at)) <
              c.ms,
        )
        .sort((a, b) => b.keys.length - a.keys.length)[0]
      if (combo) {
        combo.keys.forEach((key) => {
          pressed.get(key)!.consumed = true
        })
        const name = comboLabel(combo.name)
        emit(
          { ...legend(combo.binding, top()), raw: combo.binding, layer: top(), k },
          at,
          'Chord · ' + name,
        )
        history.at(-1)!.selected = combo.keys
      }
      pressed.delete(k)
      const c = p.cell
      if (p.consumed || p.held) {
        log(at, 'Release · ' + label(c))
        continue
      }
      if (c.raw.startsWith('&magic ')) {
        magic = e
        log(at, 'Tap · RGB status', [k])
        continue
      }
      const double = at - (previous.get(k) ?? -Infinity) < 200
      if (c.raw === '&lower' || /^&bt_\d/.test(c.raw)) {
        if (double) {
          previous.delete(k)
          if (c.raw === '&lower') switchLayer('&to 30', 30)
          else output += '⟨Disconnect ' + c.tap + '⟩'
          log(at, 'Double tap · ' + (c.raw === '&lower' ? 'Lower' : 'Disconnect ' + c.tap), [k])
        } else {
          previous.set(k, at)
          log(at, 'Tap dance · ' + c.tap + ' · tap again within 200 ms', [k])
        }
      } else emit(c, at, c.raw === '&none' ? 'Blocked' : 'Tap · ' + label(c))
    }
  }
  advance(until)
  return history
}
function pair(keys: number[], gap: number): Event[] {
  return [
    ...keys.map((k, i) => ({ k, at: i * gap, down: true })),
    ...keys.map((k, i) => ({ k, at: 110 + i * 30, down: false })),
  ]
}
export const examples: Record<string, Event[]> = {
  'Caps Word': pair([69, 70], 32),
  'Late chord': pair([69, 70], 55),
  'Hold Cursor': [
    { k: 69, at: 0, down: true },
    { k: 39, at: 320, down: true },
    { k: 39, at: 400, down: false },
    { k: 69, at: 520, down: false },
  ],
  'Opposite hand': pair([35, 28], 80),
}
