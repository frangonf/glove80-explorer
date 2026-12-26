import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type Ref,
} from 'react'
import { layers } from '../model'
import type { Frame } from '../Tools'
import type { Lighting } from '../lighting/types'
import { examples, simulate, type Event } from './engine'
import './sim.css'

export type SimulatorRef = {
  press: (k: number, id: number) => void
  release: (id: number, cancelled?: boolean) => void
  tap: (k: number) => void
}
type Props = {
  ref: Ref<SimulatorRef>
  base: number
  layer: number
  lighting: Lighting
  onLighting: (value: Lighting) => void
  onStatus: (active: boolean) => void
  onFrame: (frame: Frame | null) => void
}
export function Simulator({ ref, base, layer, onFrame, lighting, onLighting, onStatus }: Props) {
  const [events, setEvents] = useState<Event[]>([])
  const [clock, setClock] = useState(0)
  const [cursor, setCursor] = useState<number | null>(null)
  const [running, play] = useState(false)
  const [pin, setPin] = useState(false)
  const [locked, setLocked] = useState<number[]>([])
  const start = useRef(performance.now())
  const pointers = useRef(new Map<number, number>())
  const history = useMemo(() => simulate(base, layer, events, clock), [base, layer, events, clock])
  const last = history.length - 1
  const i = Math.min(cursor ?? last, last)
  const frame = history[i]
  useEffect(() => onFrame(frame), [onFrame, frame])
  // Timers rebuild snapshots while a key is held. Only restore the LEDs when
  // crossing a command in the trace, leaving manual slider changes alone.
  const source = frame.light?.source
  const restore = useEffectEvent(() => {
    const value = frame.light?.value ?? (history[last].light ? events[0]?.lighting : undefined)
    if (value) onLighting(value)
  })
  useEffect(() => restore(), [source])
  const showStatus = useEffectEvent(() => {
    if (frame.magic || history[last].magic) onStatus(!!frame.magic)
  })
  useEffect(() => showStatus(), [frame.magic])
  useEffect(() => {
    if (!running) return
    if (i >= last) {
      play(false)
      return
    }
    const timeout = setTimeout(
      () => setCursor(i + 1),
      Math.max(300, Math.min(1500, (history[i + 1].at - frame.at) * 2)),
    )
    return () => clearTimeout(timeout)
  }, [running, i, history, last, frame])
  function reset(next: Event[] = []) {
    pointers.current.clear()
    setLocked([])
    setPin(false)
    play(false)
    setEvents(next)
    setCursor(next.length ? 0 : null)
    const end = next.at(-1)?.at ?? 0
    start.current = performance.now() - end
    setClock(end)
  }
  useEffect(() => {
    function blur() {
      if (pointers.current.size) reset()
    }
    window.addEventListener('blur', blur)
    return () => window.removeEventListener('blur', blur)
  }, [])
  useEffect(() => {
    if (!events.length) return
    const timers = [150, 200, 250, 280, 300, 350, 500, 1000].map((t) =>
      window.setTimeout(() => setClock(Math.round(performance.now() - start.current)), t + 2),
    )
    return () => timers.forEach((t) => clearTimeout(t))
  }, [events])
  function push(k: number, down: boolean) {
    play(false)
    if (cursor !== null) {
      if (!down) return
      reset()
    }
    const at = Math.round(performance.now() - start.current)
    setCursor(null)
    setClock(at)
    setEvents((old) => [...old, { k, at, down, lighting }])
  }
  function press(k: number, id: number) {
    if (events.length >= 240 || pointers.current.has(id)) return
    if (locked.includes(k)) {
      setLocked((old) => old.filter((v) => v !== k))
      push(k, false)
      return
    }
    if (pin) {
      setLocked((old) => [...old, k])
      setPin(false)
    } else pointers.current.set(id, k)
    push(k, true)
  }
  function release(id: number, cancelled = false) {
    const k = pointers.current.get(id)
    if (k === undefined) return
    pointers.current.delete(id)
    if (cancelled) {
      setEvents((old) => {
        const n = old.findLastIndex((e) => e.k === k && e.down)
        return old.filter((_, idx) => idx !== n)
      })
    } else push(k, false)
  }
  useImperativeHandle(ref, () => ({
    press,
    release,
    tap(k) {
      press(k, -1)
      release(-1)
    },
  }))
  return (
    <section className="sim panel" aria-label="Gesture simulator">
      <div className="sim-line">
        <h2>Gesture simulator</h2>
        <button className="secondary" aria-pressed={pin} onClick={() => setPin(!pin)}>
          Hold next key
        </button>
        {locked.length > 0 && (
          <button
            className="secondary"
            onClick={() => {
              for (const k of locked) push(k, false)
              setLocked([])
            }}
          >
            Release held keys
          </button>
        )}
        <button className="secondary" onClick={() => reset()}>
          Reset
        </button>
      </div>
      <div className="sim-banks">
        <div>
          <small>Active layers</small>
          <strong>{frame.active.map((n) => n + ' ' + layers[n].name).join(' → ')}</strong>
        </div>
        <div>
          <small>Modifiers</small>
          <strong>{frame.mods.join(' + ') || 'None'}</strong>
        </div>
        <div>
          <small>Virtual output</small>
          <code>{frame.output || '·'}</code>
        </div>
      </div>
      <div className="sim-line">
        <button
          className="primary"
          disabled={!last}
          onClick={() => {
            if (i === last) setCursor(0)
            play(!running)
          }}
        >
          {running ? 'Pause' : 'Replay'}
        </button>
        <input
          type="range"
          min="0"
          max={last}
          value={i}
          aria-label="Event timeline"
          onChange={(e) => {
            play(false)
            setCursor(+e.target.value)
          }}
        />
        <output>
          {i} / {last} · {frame.at} ms
        </output>
      </div>
      <p>{frame.status}</p>
      <div className="sim-line">
        <small>Load a trace</small>
        {Object.entries(examples).map(([name, trace]) => (
          <button
            className="secondary"
            key={name}
            onClick={() => {
              reset(trace)
              play(true)
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <p>
        {events.length >= 240 ? 'Trace full. Reset to continue. ' : ''}Use the on-screen board. Choose
        Hold next key to keep a key down while you click another. Click it again to release. Scrub or
        replay a trace, then start a new one by pressing a key.
      </p>
      <small>
        Model of the selected layer. Holds, tap dances and opposite-hand timing are estimates. Actions in
        brackets are labels. Nothing is sent to your device.
      </small>
    </section>
  )
}
