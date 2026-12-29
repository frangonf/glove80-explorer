import { useId, useRef } from 'react'
import { SlidersHorizontal, Layers, Lightbulb, X, ChevronRight } from 'lucide-react'
import { BodyPicker, type Appearance } from '../BodyPicker'
import { defaults, finishes, glowModes, stems, type Setup } from './setup'

type Props = Appearance & {
  value: Setup
  change: (setup: Setup) => void
  forcedHands: boolean
  simulated?: boolean
  onLighting?: () => void
  showStack?: () => void
  layerCount: number
}

export function ModelSettings({
  value,
  body,
  setBody,
  change,
  forcedHands,
  simulated,
  onLighting,
  showStack,
  layerCount,
}: Props) {
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  function field<K extends keyof Setup>(key: K, next: Setup[K]) {
    change({ ...value, [key]: next })
  }
  function check(name: 'hands' | 'follow' | 'xray', title: string) {
    const fixed = name === 'hands' && forcedHands
    return (
      <label>
        {title}
        <input
          type="checkbox"
          checked={fixed || value[name]}
          disabled={fixed}
          onChange={(e) => field(name, e.target.checked)}
        />
      </label>
    )
  }
  function range(name: 'tent' | 'gap', title: string, max: number, step: number, suffix: string) {
    return (
      <label>
        {title}
        <input
          type="range"
          min={0}
          max={max}
          step={step}
          value={value[name]}
          aria-label={title}
          aria-valuetext={value[name] + suffix}
          onChange={(e) => field(name, e.target.valueAsNumber)}
        />
        <span>
          {value[name]}
          {suffix}
        </span>
      </label>
    )
  }
  function select<K extends 'finish' | 'glow' | 'stem'>(
    name: K,
    title: string,
    choices: readonly string[],
  ) {
    return (
      <label>
        {title}
        <select value={value[name]} onChange={(e) => field(name, e.target.value as Setup[K])}>
          {choices.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <>
      <button
        type="button"
        aria-label="3D settings"
        title="3D settings"
        popoverTarget={id}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const el = panel.current!
          el.style.left = Math.max(10, Math.min(innerWidth - 319, rect.left)) + 'px'
          el.style.bottom =
            Math.max(10, Math.min(innerHeight - (onLighting ? 538 : 489), innerHeight - rect.top + 9)) +
            'px'
        }}
      >
        <SlidersHorizontal />
        <span>3D settings</span>
      </button>
      <div
        ref={panel}
        id={id}
        popover="auto"
        role="group"
        aria-label="3D settings"
        className="replica-pop"
        onKeyDown={(e) => e.stopPropagation()}
      >
        <header>
          3D settings
          <button
            type="button"
            aria-label="Reset model settings"
            onClick={() => {
              setBody('White')
              change(defaults)
            }}
          >
            Reset
          </button>
          <button
            type="button"
            aria-label="Close 3D settings"
            popoverTarget={id}
            popoverTargetAction="hide"
          >
            <X />
          </button>
        </header>
        {showStack && (
          <button
            type="button"
            className="stack-link"
            onClick={() => {
              panel.current?.hidePopover()
              showStack()
            }}
          >
            <Layers />
            Layer stack <small>{layerCount} layers</small>
            <ChevronRight />
          </button>
        )}
        {check('hands', 'Show hands')}
        {check('follow', 'Follow active keys')}
        {check('xray', 'X-ray on hold')}
        <hr />
        {range('tent', 'Tenting', 20, 1, '°')}
        {range('gap', 'Extra split', 160, 5, ' mm')}
        <hr />
        <BodyPicker body={body} setBody={setBody} />
        {select('stem', 'Switch color', Object.keys(stems))}
        {select('finish', 'Keycaps', finishes)}
        {simulated ? (
          <label>
            RGB glow
            <select disabled value="Simulator" aria-label="RGB glow">
              <option>Simulator</option>
            </select>
          </label>
        ) : (
          select('glow', 'RGB glow', glowModes)
        )}
        {onLighting && (
          <button
            type="button"
            className="stack-link"
            onClick={() => {
              panel.current?.hidePopover()
              onLighting()
            }}
          >
            <Lightbulb />
            Simulate LEDs
            <ChevronRight />
          </button>
        )}
      </div>
    </>
  )
}
