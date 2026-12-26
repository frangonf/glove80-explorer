import { finger, fingers } from './analysis'
import { type Gesture, type StudyIndex, type Category } from './routes'

export type Deck = Category | 'Daily'
export const dayOf = (now = new Date()) =>
  Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000
export const storageKey = (base: number) => 'glove.practice.1.' + base
type FingerStats = { attempts: number; correct: number; time: number }
type Review = { count: number; clean: number; due: number; interval: number; time: number }
export type Progress = {
  cards: Record<string, Review>
  days: Record<number, number>
  fingers: FingerStats[]
}
export const emptyProgress = (): Progress => ({
  cards: {},
  days: {},
  fingers: fingers.map(() => ({ attempts: 0, correct: 0, time: 0 })),
})

export function loadProgress(base: number) {
  const blank = emptyProgress()
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey(base)) || 'null')
    if (!stored) return blank
    const safe = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
    const result = emptyProgress()
    for (const [id, v] of Object.entries<Review>(stored.cards)) {
      if (
        /^(?:[usc]\d+(?:-\d+)*|tab)$/.test(id) &&
        [v.count, v.clean, v.time, v.due, v.interval].every(safe) &&
        v.count >= v.clean
      )
        result.cards[id] = {
          count: v.count,
          clean: v.clean,
          due: v.due,
          interval: v.interval,
          time: v.time,
        }
    }
    for (const [key, n] of Object.entries(stored.days)) if (safe(+key) && safe(n)) result.days[+key] = n
    result.fingers.forEach((f, i) => {
      const { attempts, correct, time } = stored.fingers[i]
      if ([attempts, correct, time].every(safe) && correct <= attempts)
        Object.assign(f, { attempts, correct, time })
    })
    return result
  } catch {
    return blank
  }
}

export function exercises(index: StudyIndex) {
  const all = [...index.actions.values(), ...index.symbols.values()]
  // Mix gestures by category so that a first session includes every available kind.
  const categories: Category[] = ['Shortcuts', 'Letters', 'Symbols', 'World', 'Emoji', 'Combos']
  const groups = categories.map((type) => all.filter((g) => g.category === type))
  const mixed: Gesture[] = []
  for (let i = 0; groups.some((g) => g.length > i); i++)
    for (const g of groups) if (g[i]) mixed.push(g[i])
  return mixed
}

export function schedule(all: Gesture[], stats: Progress, today: number, deck: Deck, extras = false) {
  const byDue = (a: Gesture, b: Gesture) =>
    (stats.cards[a.id]?.due ?? Infinity) - (stats.cards[b.id]?.due ?? Infinity)
  return all
    .filter((g) => deck === 'Daily' || g.category === deck)
    .filter((g) => extras || !stats.cards[g.id] || stats.cards[g.id].due <= today)
    .sort(extras ? (a, b) => (stats.cards[a.id]?.count || 0) - (stats.cards[b.id]?.count || 0) : byDue)
    .slice(0, 10)
}

export function scoreKey(stats: Progress, key: number, ok: boolean, ms: number): Progress {
  const index = finger[key]
  const totals = stats.fingers.slice()
  const last = totals[index]
  totals[index] = {
    attempts: last.attempts + 1,
    correct: last.correct + Number(ok),
    time: last.time + Math.round(ms),
  }
  return { ...stats, fingers: totals }
}
export function complete(
  stats: Progress,
  id: string,
  clean: boolean,
  time: number,
  today: number,
): Progress {
  const old = stats.cards[id] || { count: 0, clean: 0, interval: 0, time: 0 }
  const interval = clean ? Math.min(60, old.interval ? old.interval * 2 : 1) : 0
  const card = {
    count: old.count + 1,
    clean: old.clean + Number(clean),
    due: today + interval,
    interval,
    time: old.time + Math.round(time),
  }
  const days = { ...stats.days, [today]: (stats.days[today] || 0) + 1 }
  for (const day of Object.keys(days)) if (+day < today - 364) delete days[+day]
  return { ...stats, days, cards: { ...stats.cards, [id]: card } }
}
