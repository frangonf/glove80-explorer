import { centers } from '../Board'
import { positions } from '../model'
import { buildIndex, units } from './routes'

const homes = [35, 36, 37, 38, 69, 74, 41, 42, 43, 44]
export const fingers = [
  'L little',
  'L ring',
  'L middle',
  'L index',
  'L thumb',
  'R thumb',
  'R index',
  'R middle',
  'R ring',
  'R little',
]
export const finger = positions.map(({ id }) => {
  const column = Number(id[4])
  const index = id.includes(' T') ? 4 : Math.max(0, Math.min(3, 5 - column))
  return id.startsWith('LH') ? index : 9 - index
})

function metrics(base: number) {
  const index = buildIndex(base)
  const plans = new Map(
    Array.from(index.symbols, ([ch, g]) => {
      const keys: number[] = []
      let switches = 0,
        layer = base
      for (const step of g.steps) {
        if (step.kind !== 'Release') keys.push(...step.keys)
        if (step.layer !== layer) switches++
        layer = step.layer
      }
      return [ch, { keys, switches }] as const
    }),
  )
  const load = fingers.map(() => 0)
  const previous = homes.slice()
  let last = -1,
    transitions = 0,
    alternating = 0,
    sameFinger = 0
  const result = {
    base,
    load,
    travel: 0,
    presses: 0,
    switches: 0,
    covered: 0,
    alternation: 0,
    repeats: 0,
    thumbs: 0,
  }
  return {
    add(ch: string) {
      const plan = plans.get(ch)
      if (!plan) {
        last = -1
        return
      }
      result.covered++
      result.switches += plan.switches
      for (const k of plan.keys) {
        const f = finger[k],
          a = centers[previous[f]],
          b = centers[k]
        load[f]++
        result.presses++
        result.travel += Math.hypot(a.x - b.x, a.y - b.y) / 100
        if (last !== -1) {
          transitions++
          if (last < 5 !== f < 5) alternating++
          if (last === f) sameFinger++
        }
        previous[f] = k
        last = f
      }
    },
    finish() {
      result.alternation = alternating / (transitions || 1)
      result.repeats = sameFinger / (transitions || 1)
      result.thumbs = (load[4] + load[5]) / (result.presses || 1)
      return result
    },
  }
}
export function analyze(text: string, base: number) {
  const layouts = Array.from({ length: 7 }, (_, i) => metrics(base - (base % 32) + i))
  let total = 0
  for (const ch of units(text)) {
    total++
    for (const layout of layouts) layout.add(ch)
  }
  return { total, rows: layouts.map((l) => l.finish()) }
}
