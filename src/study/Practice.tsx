import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { Eye, Play } from 'lucide-react'
import { layers, positions } from '../model'
import { boardFrame, instruction, type Gesture } from './routes'
import {
  complete,
  dayOf,
  emptyProgress,
  exercises,
  loadProgress,
  schedule,
  scoreKey,
  storageKey,
  type Deck,
  type Progress,
} from './progress'
import { fingers } from './analysis'
import { useFrame } from './useFrame'
import type { Activity } from './Study'

const percent = (value: number, total: number) => (total ? Math.round((value * 100) / total) + '%' : '—')
const time = (ms: number, n: number) => (n ? (ms / n / 1000).toFixed(1) + 's' : '—')
const options: Deck[] = ['Daily', 'Letters', 'Symbols', 'Shortcuts', 'Combos', 'World', 'Emoji']
const taps = (g: Gesture) => g.steps.filter((s) => s.kind !== 'Release')

export function Practice({ index, base, input, hit, onFrame }: Activity) {
  const [stats, setStats] = useState(() => loadProgress(base))
  const [saved, setSaved] = useState(true)
  const [deck, setDeck] = useState<Deck>('Daily')
  const [session, setSession] = useState<Gesture[]>([])
  const [number, setNumber] = useState(0)
  const [step, setStep] = useState(0)
  const [chord, setChord] = useState<number[]>([])
  const [hint, setHint] = useState(false)
  const [miss, setMiss] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [confirm, setConfirm] = useState(false)
  const [passed, setPassed] = useState(0)
  const start = useRef(0),
    last = useRef(0)
  const today = dayOf()
  const pool = useMemo(() => exercises(index), [index])
  const due = schedule(pool, stats, today, deck)
  const next = due.length ? due : schedule(pool, stats, today, deck, true)
  const current = session[number]
  const frame = useMemo(() => {
    if (!current) return null
    const f = boardFrame(base, current, step)
    const remaining = f.selected.filter((k) => !chord.includes(k))
    return {
      ...f,
      layer:
        !hint && current.steps[step].kind === 'Hold'
          ? (current.steps[step - 1]?.layer ?? base)
          : f.layer,
      selected: hint ? remaining : [],
      held: [...f.held, ...chord],
      legends: hint ? f.legends : Object.fromEntries(f.held.map((k) => [k, f.legends?.[k] || ''])),
      status:
        feedback +
        (hint
          ? f.status
          : current.title + ' · Click ' + (remaining.length > 1 ? 'any chord key' : 'the next key')),
    }
  }, [current, base, step, chord, hint, feedback])
  useFrame(onFrame, frame)
  function save(updated: Progress) {
    setStats(updated)
    try {
      localStorage.setItem(storageKey(base), JSON.stringify(updated))
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }
  function resetCard() {
    start.current = last.current = performance.now()
    setStep(0)
    setChord([])
    setHint(false)
    setMiss(false)
  }
  function begin(list: Gesture[]) {
    setConfirm(false)
    setSession(list)
    setNumber(0)
    setPassed(0)
    setFeedback('')
    resetCard()
  }
  function advance(updated: Progress, clean: boolean) {
    save(complete(updated, current.id, clean, performance.now() - start.current, dayOf()))
    setNumber((n) => n + 1)
    setFeedback(clean ? 'Correct · ' : 'Review again · ')
    if (clean) setPassed((p) => p + 1)
    resetCard()
  }
  const accept = useEffectEvent((key: number) => {
    if (!current) return
    const keys = current.steps[step].keys
    const correct = keys.includes(key) && !chord.includes(key)
    const now = performance.now()
    const updated = scoreKey(stats, key, correct, now - last.current)
    last.current = now
    if (!correct) {
      setMiss(true)
      setFeedback('Try again · ')
      save(updated)
      return
    }
    if (chord.length + 1 < keys.length) {
      setChord([...chord, key])
      setFeedback('Continue · ')
      save(updated)
      return
    }
    const nextStep = current.steps.findIndex((s, i) => i > step && s.kind !== 'Release')
    if (nextStep < 0) {
      advance(updated, !miss && !hint)
      return
    }
    setChord([])
    setStep(nextStep)
    setFeedback('Continue · ')
    save(updated)
  })
  const previousHit = useRef(hit)
  useEffect(() => {
    if (previousHit.current === hit) return
    previousHit.current = hit
    if (input !== null) accept(input)
  }, [input, hit])

  const weak = pool
    .filter((g) => {
      const record = stats.cards[g.id]
      return record && record.clean < record.count
    })
    .sort((a, b) => {
      const x = stats.cards[a.id],
        y = stats.cards[b.id]
      return x.clean / x.count - y.clean / y.count
    })
  const drills = weak.filter((g) => g.category === 'Shortcuts' || g.category === 'Combos')
  const count = Object.keys(stats.cards).length
  const done = !current && session.length > 0
  return (
    <>
      <div className="study-head">
        <h2>
          Daily practice <small>{layers[base].name}</small>
        </h2>
        <div className="study-row">
          {current ? (
            <>
              <span className="study-count">
                {number + 1} / {session.length}
              </span>
              <button onClick={() => begin([])}>End round</button>
            </>
          ) : (
            <>
              <select
                value={deck}
                aria-label="Practice deck"
                onChange={(e) => {
                  setDeck(e.target.value as Deck)
                  begin([])
                }}
              >
                {options.map((name) => (
                  <option
                    key={name}
                    disabled={name !== 'Daily' && !pool.some((g) => g.category === name)}
                  >
                    {name}
                  </option>
                ))}
              </select>
              <button className="study-primary" onClick={() => begin(next)} disabled={!next.length}>
                <Play size={14} />
                {done ? 'Next round' : due.length ? 'Start practice' : 'Extra practice'}
              </button>
            </>
          )}
        </div>
      </div>
      {current ? (
        <div className="study-drill">
          <div aria-live="polite">
            <small>
              {feedback}
              {current.category} · Step {taps(current).indexOf(current.steps[step]) + 1} of{' '}
              {taps(current).length}
            </small>
            <h3>{current.title}</h3>
            <span>
              {hint ? instruction(current, step) : current.detail || 'Find this character on the board.'}
            </span>
            {chord.length > 0 && <small>Chosen · {chord.map((k) => positions[k].id).join(' + ')}</small>}
          </div>
          <div className="study-row">
            <button disabled={hint} onClick={() => setHint(true)}>
              <Eye size={16} />
              Show keys
            </button>
            <button onClick={() => advance(stats, false)}>Skip</button>
          </div>
        </div>
      ) : (
        <div className="study-drill">
          <div>
            <h3>
              {done
                ? passed + ' of ' + session.length + ' without help'
                : (stats.days[today] || 0) + ' completed today'}
            </h3>
            <span>
              {
                pool.filter(
                  (g) => (deck === 'Daily' || g.category === deck) && stats.cards[g.id]?.due <= today,
                ).length
              }{' '}
              due for review · {next.length} in the next round
            </span>
          </div>
          {weak.length > 0 && (
            <button onClick={() => begin(weak.slice(0, 10))}>Review misses ({weak.length})</button>
          )}
        </div>
      )}
      <p>
        Click each held key once. For chords, click each key in any order. Release is automatic. A hint,
        skip or miss schedules another try today.
      </p>
      <div className="study-progress">
        <div>
          <h3>Last 35 days</h3>
          <div
            className="study-heat"
            role="img"
            aria-label={
              (stats.days[today] || 0) +
              ' completed today, ' +
              Object.keys(stats.days).filter((d) => +d > today - 35).length +
              ' active days out of 35'
            }
          >
            {Array.from({ length: 35 }, (_, i) => {
              const day = today - 34 + i,
                n = stats.days[day] || 0
              return (
                <span
                  key={day}
                  style={
                    n
                      ? { background: 'var(--accent)', opacity: Math.min(1, 0.28 + n * 0.072) }
                      : undefined
                  }
                  title={
                    new Date(day * 86400000).toLocaleDateString(undefined, { timeZone: 'UTC' }) +
                    ' · ' +
                    n +
                    ' completed'
                  }
                />
              )
            })}
          </div>
          <small>
            {count} gestures practiced · {pool.filter((g) => stats.cards[g.id]?.interval > 0).length} on
            schedule
          </small>
          <h3>Weak shortcuts</h3>
          {!drills.length ? (
            <small>Missed shortcuts and combos will appear here.</small>
          ) : (
            drills.slice(0, 3).map((g) => {
              const card = stats.cards[g.id]
              return (
                <button
                  key={g.id}
                  disabled={!!current}
                  className="study-retry"
                  onClick={() => begin([g])}
                >
                  {g.title}
                  <small>
                    {percent(card.clean, card.count)} clean · {time(card.time, card.count)}
                  </small>
                </button>
              )
            })
          )}
        </div>
        <div>
          <h3>Accuracy by finger</h3>
          <div className="study-fingers">
            {stats.fingers.map((f, i) => (
              <div className="study-stat" key={i}>
                <span>{fingers[i]}</span>
                <b>{percent(f.correct, f.attempts)}</b>
                <small>{time(f.time, f.attempts)}</small>
              </div>
            ))}
          </div>
          <small>
            Correct clicks and average response time per finger position, including pointer travel.
          </small>
        </div>
      </div>
      <div className="study-head">
        <p>
          {saved
            ? 'Only aggregate results for this layout are saved in this browser.'
            : 'Storage unavailable. Results last until this panel closes.'}{' '}
          Clean attempts double the review gap from 1 to 60 days.
        </p>
        {confirm ? (
          <div className="study-row">
            <button
              onClick={() => {
                begin([])
                setStats(emptyProgress())
                setConfirm(false)
                try {
                  localStorage.removeItem(storageKey(base))
                } catch {
                  setSaved(false)
                }
              }}
            >
              Clear this layout
            </button>
            <button onClick={() => setConfirm(false)}>Cancel</button>
          </div>
        ) : (
          <button className="study-link" disabled={!!current} onClick={() => setConfirm(true)}>
            Reset progress
          </button>
        )}
      </div>
    </>
  )
}
