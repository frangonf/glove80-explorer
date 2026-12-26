import { useCallback, useEffect, useId, useRef, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  Minus,
  Pause,
  Play,
  Plus,
  Power,
  RotateCcw,
  X,
} from 'lucide-react'
import type { Lighting, LightingMaps } from './types'
import { defaults, adjust, effects } from './engine'
import { animated, stream, type LedFrame } from './frames'
import './lighting.css'

const knobs = [
  ['brightness', 'Brightness', 'RGB_BRD', 'RGB_BRI', 0, 100, '%'],
  ['hue', 'Hue', 'RGB_HUD', 'RGB_HUI', 0, 359, '°'],
  ['saturation', 'Saturation', 'RGB_SAD', 'RGB_SAI', 0, 100, '%'],
  ['speed', 'Speed', 'RGB_SPD', 'RGB_SPI', 1, 5, '×'],
] as const
const locks = ['caps', 'num', 'scroll'] as const
type Setup = { value: Lighting; open: boolean }
function read(q?: URLSearchParams): Setup {
  const effect = effects.find((e) => e.toLowerCase() === q?.get('rgb'))
  if (!effect || !q) return { open: false, value: defaults }
  const value = { ...defaults, effect, on: true }
  for (const [key, , , , min, max] of knobs) {
    const n = Number(q.get(key))
    if (q.has(key) && Number.isInteger(n) && n >= min && n <= max) value[key] = n
  }
  for (const key of locks) value[key] = q.get(key) === '1'
  return { open: true, value }
}

export function lightingQuery(s: Lighting) {
  const q = new URLSearchParams()
  if (s.on) {
    q.set('rgb', s.effect.toLowerCase())
    for (const [key] of knobs) if (s[key] !== defaults[key]) q.set(key, String(s[key]))
    for (const key of locks) if (s[key]) q.set(key, '1')
  }
  return q
}

export function useLighting(
  maps: LightingMaps | undefined,
  layer: number,
  active: number[],
  initial?: URLSearchParams,
) {
  const [{ value: s, open }, set] = useState(() => read(initial))
  const [paused, pause] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [status, setStatus] = useState<number | null>(null)
  const clock = useRef({ mode: 'off', step: 0 })
  const id = useId()
  const stack = active.join(',')
  const subscribe = useCallback<LedFrame>(
    (draw) => stream(s, maps, layer, stack.split(',').map(Number), clock.current, paused, status, draw),
    [s, maps, layer, stack, paused, status],
  )
  useEffect(() => {
    if (status === null) return
    const handle = setTimeout(() => setStatus(null), Math.max(0, status + 10000 - performance.now()))
    return () => clearTimeout(handle)
  }, [status])

  function show() {
    set((old) => ({ open: true, value: old.open ? old.value : { ...old.value, on: true } }))
  }
  function restore(value: Lighting) {
    set({ open: true, value })
  }
  function hide() {
    setStatus(null)
    set((old) => ({ open: false, value: { ...old.value, on: false } }))
  }
  function change(patch: Partial<Lighting>) {
    set((old) => ({ open: true, value: { ...old.value, ...patch } }))
  }
  function command(name: string) {
    set((old) => ({ open: true, value: adjust(old.value, name) }))
  }
  function magic(enable = true) {
    if (!enable) {
      setStatus(null)
      return
    }
    const now = performance.now()
    set((old) => ({ ...old, open: true }))
    // A repeat tap extends an active status display without a second fade-in.
    setStatus((start) => (start === null ? now : Math.max(start, now - 500)))
  }
  function binding(raw: string) {
    const code = raw.match(/^&rgb_ug\s+(RGB_\w+)$/)?.[1]
    if (code === 'RGB_STATUS' || /^&magic\s/.test(raw)) magic()
    else if (code && adjust(s, code) !== s) command(code)
  }
  const moving = animated(s)
  const layered = s.effect === 'Layer'
  const map = maps?.rgb[layer]
  const note =
    status !== null
      ? 'Magic status example · left 80% · right 60% · USB active'
      : !s.on
        ? 'LEDs off · Switch on to preview the current effect.'
        : layered
          ? !map
            ? maps
              ? 'No LED map for this layer. Switch layer or effect.'
              : 'This layout has no imported LED maps.'
            : 'Layer colors follow the keymap. Brightness scales the LEDs.'
          : s.effect === 'Breathe'
            ? 'Breathe sets brightness automatically.'
            : s.effect === 'Solid'
              ? 'Solid uses hue, saturation and brightness.'
              : 'The effect sets the hue. Choose Solid to pick one color.'
  const trigger = (
    <button
      className="led-trigger"
      aria-label="LEDs"
      title="Simulate keyboard LEDs"
      aria-expanded={open}
      aria-controls={open ? id : undefined}
      aria-pressed={s.on}
      onClick={open ? hide : show}
    >
      <Lightbulb size={18} />
      <span>LEDs</span>
    </button>
  )
  const panel = open ? (
    <section className="led-panel" id={id} aria-label="LED simulation">
      <div className="led-deck">
        <div className="led-bank">
          <button
            className="led-power"
            aria-label="LED power on/off"
            title="Toggle LEDs"
            aria-pressed={s.on}
            onClick={() => command('RGB_TOG')}
          >
            <Power size={16} /> {s.on ? 'On' : 'Off'}
          </button>
          <div className="led-effect">
            <button
              aria-label="Previous LED effect"
              title="Previous effect"
              onClick={() => command('RGB_EFR')}
            >
              <ChevronLeft size={16} />
            </button>
            <select
              aria-label="LED effect"
              value={s.effect}
              onChange={(e) => change({ effect: e.target.value as Lighting['effect'] })}
            >
              {effects.map((effect) => (
                <option key={effect}>{effect}</option>
              ))}
            </select>
            <button aria-label="Next LED effect" title="Next effect" onClick={() => command('RGB_EFF')}>
              <ChevronRight size={16} />
            </button>
          </div>
          {moving && (
            <button
              className="led-pause"
              aria-label={paused ? 'Play LED animation' : 'Pause LED animation'}
              title={paused ? 'Play animation' : 'Pause animation'}
              onClick={() => pause(!paused)}
            >
              {paused ? <Play size={15} /> : <Pause size={15} />}
            </button>
          )}
        </div>
        {knobs.map(([field, label, down, up, min, max, unit]) => {
          const used =
            field === 'speed'
              ? moving
              : field === 'hue'
                ? s.effect === 'Solid' || s.effect === 'Breathe'
                : field === 'saturation'
                  ? !layered
                  : s.effect !== 'Breathe'
          const text = s[field] + unit
          return (
            <div
              key={field}
              className={'led-knob led-' + field}
              data-active={used}
              title={used ? label : label + ' is stored for effects that use it.'}
            >
              <label htmlFor={id + field}>
                {label} <span>{text}</span>
              </label>
              <div>
                <button aria-label={'Decrease ' + field} onClick={() => command(down)}>
                  <Minus size={13} />
                </button>
                <input
                  type="range"
                  min={min}
                  max={max}
                  id={id + field}
                  aria-label={'LED ' + field}
                  aria-valuetext={text}
                  value={s[field]}
                  onChange={(e) => change({ [field]: e.target.valueAsNumber })}
                />
                <button aria-label={'Increase ' + field} onClick={() => command(up)}>
                  <Plus size={13} />
                </button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="led-meta">
        <strong>Simulation</strong>
        <span role="status">{note}</span>
        <div className="led-actions">
          {(layered || status !== null) &&
            locks.map((lock) => (
              <button
                key={lock}
                aria-label={'Simulate ' + lock + ' lock'}
                aria-pressed={s[lock]}
                onClick={() => change({ [lock]: !s[lock] })}
              >
                {lock[0].toUpperCase() + lock.slice(1)}
              </button>
            ))}
          <button
            aria-label="Magic status example"
            aria-pressed={status !== null}
            onClick={() => (status === null ? magic() : setStatus(null))}
          >
            Magic status
          </button>
          <button
            aria-label="Reset LED settings"
            title="Restore firmware defaults"
            onClick={() => {
              setStatus(null)
              set({ open: true, value: defaults })
            }}
          >
            <RotateCcw size={14} />
          </button>
          <button aria-label="Exit LED simulation" title="Close and turn LEDs off" onClick={hide}>
            <X size={15} />
          </button>
        </div>
      </div>
    </section>
  ) : null
  return {
    open,
    show,
    hide,
    binding,
    trigger,
    panel,
    restore,
    magic,
    ledFrame: open ? subscribe : undefined,
    value: s,
  }
}
