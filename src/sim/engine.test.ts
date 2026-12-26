import { expect, it } from 'vitest'
import { examples, simulate, type Event } from './engine'
const press = (k: number, at = 0): Event => ({ k, at, down: true })
const lift = (k: number, at = 40): Event => ({ k, at, down: false })
it('uses the 50 ms exclusive gap and active layer for Caps Word', () => {
  const keys = examples['Caps Word']
  expect(simulate(0, 0, [...keys, press(35, 180), lift(35, 220)]).at(-1)?.output).toBe('A')
  expect(simulate(32, 32, keys).at(-1)?.mods).toEqual([])
  expect(simulate(0, 0, [press(69), press(70, 50), lift(69, 70), lift(70, 80)]).at(-1)?.mods).toEqual([])
})
it('holds Cursor at the thumb threshold then restores the base', () => {
  const events = examples['Hold Cursor']
  expect(simulate(0, 0, events, 199).at(-1)?.layer).toBe(0)
  expect(simulate(0, 0, events, 200).at(-1)?.layer).toBe(16)
  expect(simulate(0, 0, events).at(-1)).toMatchObject({ layer: 0, output: '⟨⌘C⟩', held: [] })
})
it('consumes or expires sticky modifiers and resolves opposite-hand holds', () => {
  const sticky = [press(42), lift(42)]
  expect(simulate(0, 20, sticky, 120).at(-1)?.mods).toEqual(['Ctrl'])
  expect(simulate(0, 20, sticky, 1100).at(-1)?.mods).toEqual([])
  expect(simulate(0, 0, examples['Opposite hand']).some((f) => f.mods.includes('Ctrl'))).toBe(true)
  expect(simulate(0, 0, [press(35), press(36, 80), lift(36, 100), lift(35, 120)]).at(-1)?.mods).toEqual(
    [],
  )
})
it('recognizes the euro sign through World and the sticky Ctrl modifier', () => {
  expect(
    simulate(0, 0, [
      press(75),
      press(42, 250),
      lift(42, 300),
      press(46, 390),
      lift(46, 420),
      lift(75, 500),
    ]).at(-1)?.output,
  ).toBe('€')
})

it('records RGB commands on press and keeps them out of typed output', () => {
  const events = [press(27), lift(27), press(38, 120), lift(38, 160)]
  const trace = simulate(0, 22, events)
  expect(trace[0].light).toBeUndefined()
  expect(trace[1].light?.value).toMatchObject({ on: true, effect: 'Swirl', brightness: 16 })
  expect(trace.at(-1)?.light?.value.brightness).toEqual(20)
  expect(trace.at(-1)?.output).toEqual('')
})

it('taps Magic for a status flash or holds to operate the RGB keys on either OS', () => {
  for (const base of [0, 32]) {
    const tap = [press(64), lift(64)]
    const frame = simulate(base, base, tap).at(-1)!
    expect(frame.magic).toBe(tap[1])
    expect(frame.output).toBe('')
    const hold = [press(79), press(27, 210), lift(27, 250), lift(79, 280)]
    const trace = simulate(base, base, hold)
    expect(trace.find((f) => f.light)?.layer).toBe(base + 31)
    expect(trace.at(-1)?.light?.value.on).toBe(true)
    expect(trace.at(-1)?.magic).toBeUndefined()
    expect(trace.at(-1)?.layer).toBe(base)
  }
})
