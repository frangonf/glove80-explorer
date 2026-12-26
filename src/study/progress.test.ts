import { expect, it, describe, vi } from 'vitest'
import { analyze, finger } from './analysis'
import { complete, dayOf, emptyProgress, exercises, loadProgress, schedule, scoreKey } from './progress'
import { buildIndex } from './routes'

describe('ergonomics estimates', () => {
  it('counts travel between key centers, hand alternation and repeated fingers', () => {
    const { rows, total } = analyze('aqaqj', 0)
    expect(total).toBe(5)
    expect(rows).toHaveLength(7)
    expect(rows[0]).toMatchObject({
      presses: 5,
      travel: 3,
      alternation: 0.25,
      repeats: 0.75,
      thumbs: 0,
      switches: 0,
    })
    expect(rows[0].load).toEqual([4, 0, 0, 0, 0, 0, 1, 0, 0, 0])
    expect(rows[1].travel).not.toEqual(rows[0].travel)
    expect([35, 36, 37, 38, 69, 74, 41, 42, 43, 44].map((k) => finger[k])).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8, 9,
    ])
  })
  it('includes holds, sticky-key taps and returns, while excluding unknown characters', () => {
    const { rows, total } = analyze(' €界', 38)
    expect(total).toBe(3)
    expect(rows.map((r) => r.base)).toEqual([32, 33, 34, 35, 36, 37, 38])
    for (const row of rows)
      expect(row).toMatchObject({ covered: 2, presses: 4, thumbs: 0.25, switches: 2 })
  })
})
describe('local practice history', () => {
  const pool = exercises(buildIndex(0))
  it('mixes new cards, prioritizes missed cards, doubles successful intervals and respects the due date', () => {
    const fresh = schedule(pool, emptyProgress(), 40, 'Daily')
    expect(fresh).toHaveLength(10)
    expect(new Set(fresh.map((c) => c.category)).size).toBe(6)
    const [copy, symbol] = fresh
    let stats = complete(emptyProgress(), copy.id, true, 600, 40)
    expect(stats.cards[copy.id].due).toBe(41)
    stats = complete(stats, symbol.id, false, 800, 40)
    expect(schedule(pool, stats, 40, 'Daily')[0]).toBe(symbol)
    expect(schedule(pool, stats, 40, 'Shortcuts')).not.toContain(copy)
    expect(schedule(pool, stats, 41, 'Shortcuts')[0]).toBe(copy)
    stats = complete(stats, copy.id, true, 550, 41)
    expect(stats.cards[copy.id]).toEqual({ count: 2, clean: 2, time: 1150, due: 43, interval: 2 })
    expect(stats.days).toEqual({ 40: 2, 41: 1 })
    stats = complete(stats, copy.id, false, 700, 43)
    expect(stats.cards[copy.id].interval).toBe(0)
    expect(dayOf(new Date(2026, 1, 5, 0)) - dayOf(new Date(2026, 1, 4, 23))).toBe(1)
  })
  it('stores aggregates by finger and discards malformed local history', () => {
    const stats = scoreKey(scoreKey(emptyProgress(), 69, true, 600), 70, false, 220)
    expect(stats.fingers[4]).toEqual({ attempts: 2, correct: 1, time: 820 })
    const getItem = vi
      .fn()
      .mockReturnValueOnce(JSON.stringify({ ...stats, raw: 'ignored' }))
      .mockReturnValueOnce('broken')
    vi.stubGlobal('localStorage', { getItem })
    try {
      expect(loadProgress(0)).toEqual(stats)
      expect(loadProgress(0)).toEqual(emptyProgress())
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
