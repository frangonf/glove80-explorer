import { useFrame } from './useFrame'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Pause, Play, RotateCcw, StepBack, StepForward } from 'lucide-react'
import { layers } from '../model'
import {
  boardFrame,
  buildIndex,
  display,
  instruction,
  sequence,
  type Beat,
  type StudyFrame,
  type StudyIndex,
} from './routes'
import { Analyze } from './Analyze'
import { Practice } from './Practice'
import './study.css'

export type { StudyFrame }
export type StudyProps = {
  mode: 'write' | 'practice' | 'analyze'
  base: number
  onFrame: (frame: StudyFrame | null) => void
  input: number | null
  hit: number
}
export type Activity = Omit<StudyProps, 'mode'> & { index: StudyIndex }
export function Study(props: StudyProps) {
  const { mode, base } = props
  const index = useMemo(() => buildIndex(base), [base])
  return (
    <section
      className="study"
      aria-label={
        mode === 'write'
          ? 'Text playback'
          : mode === 'practice'
            ? 'Practice session'
            : 'Layout comparison'
      }
    >
      {mode === 'write' ? (
        <Write {...props} index={index} />
      ) : mode === 'practice' ? (
        <Practice key={base} {...props} index={index} />
      ) : (
        <Analyze base={base} />
      )}
    </section>
  )
}

function Insert({ index, insert }: { index: StudyIndex; insert: (s: string) => void }) {
  return (
    <select aria-label="Insert gesture" value="" onChange={(e) => insert(e.currentTarget.value)}>
      <option value="" disabled>
        Insert gesture…
      </option>
      {(['Shortcuts', 'Combos', 'World', 'Emoji'] as const).map((category) => {
        const list = category === 'Shortcuts' || category === 'Combos' ? index.actions : index.symbols
        const gestures = [...list.values()].filter((g) => g.category === category)
        return gestures.length ? (
          <optgroup key={category} label={category}>
            {gestures.map((g) => (
              <option key={g.id} value={g.text || '⟦' + g.title + '⟧'}>
                {g.title}
                {g.text ? '  ' + g.detail : ''}
              </option>
            ))}
          </optgroup>
        ) : null
      })}
    </select>
  )
}
// Restrict the visible strip to a handful of gestures even for long pasted text.
function Trail({
  beats,
  position,
  seek,
}: {
  beats: Beat[]
  position: number
  seek: (n: number) => void
}) {
  const start = position - beats[position].step
  const buttons = []
  let first = start
  for (let i = 0; i < 4 && first > 0; i++) first -= beats[first - 1].step + 1
  for (let i = first; i < beats.length && buttons.length < 9;) {
    const b = beats[i]
    const title = b.gesture?.title ?? display(b.source)
    const destination = i
    buttons.push(
      <button
        key={i}
        title={title}
        aria-label={'Jump to ' + title + ' at step ' + (i + 1)}
        aria-current={i === start ? 'step' : undefined}
        onClick={() => seek(destination)}
      >
        {b.source === ' ' ? '␣' : title}
      </button>,
    )
    i += b.gesture?.steps.length || 1
  }
  return (
    <div className="study-trail" aria-label="Nearby gestures" role="group">
      {buttons}
    </div>
  )
}

function Write({ base, index, onFrame }: Activity) {
  const [text, setText] = useState('Hello, café! € 😂')
  const [cursor, setCursor] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const input = useRef<HTMLTextAreaElement>(null)
  const tooLarge = text.length > 100_000
  const { beats, missing, unicode } = useMemo(
    () => sequence(index, tooLarge ? '' : text),
    [index, text, tooLarge],
  )
  const last = beats.length - 1
  const position = Math.min(cursor, Math.max(0, last))
  const beat = beats[position]
  const g = beat?.gesture
  const step = g?.steps[beat.step]
  const frame = useMemo(
    () =>
      !beat
        ? null
        : beat.gesture
          ? boardFrame(base, beat.gesture, beat.step)
          : { layer: base, selected: [], held: [], status: 'Unsupported · ' + display(beat.source) },
    [base, beat],
  )
  useFrame(onFrame, frame)
  useEffect(() => {
    if (!playing) return
    const timeout = window.setTimeout(() => {
      if (position >= last) setPlaying(false)
      else setCursor(position + 1)
    }, 650 / speed)
    return () => window.clearTimeout(timeout)
  }, [position, last, playing, speed])
  useEffect(() => {
    setPlaying(false)
    setCursor(0)
  }, [index])
  function seek(i: number) {
    setPlaying(false)
    setCursor(i)
  }
  function update(value: string) {
    setText(value)
    seek(0)
  }
  return (
    <>
      <div className="study-head">
        <h2>Write a sequence</h2>
        <div className="study-row">
          <button
            type="button"
            className="study-link"
            disabled={!text}
            onClick={() => {
              update('')
              input.current?.focus()
            }}
          >
            Clear
          </button>
          <Insert
            index={index}
            insert={(value) => {
              const field = input.current
              if (!field) return
              const start = field.selectionStart
              field.setRangeText(value, start, field.selectionEnd, 'end')
              update(field.value)
              if (field.value.length <= 100_000)
                seek(sequence(index, field.value.slice(0, start)).beats.length)
              field.focus()
            }}
          />
        </div>
      </div>
      <textarea
        ref={input}
        aria-label="Text to play"
        spellCheck={false}
        rows={2}
        placeholder="Enter text or insert a shortcut…"
        value={text}
        onChange={(e) => update(e.target.value)}
      />
      <div className="study-player">
        <div className="study-row">
          <button
            className="study-square"
            aria-label="Previous step"
            title="Previous step"
            disabled={position === 0}
            onClick={() => seek(position - 1)}
          >
            <StepBack size={16} />
          </button>
          <button
            className="study-primary study-play"
            disabled={!beats.length}
            onClick={() => {
              if (!playing && position === last) setCursor(0)
              setPlaying(!playing)
            }}
          >
            {playing ? (
              <>
                <Pause size={15} />
                Pause
              </>
            ) : position === last ? (
              <>
                <RotateCcw size={15} />
                Replay
              </>
            ) : (
              <>
                <Play size={15} />
                Play
              </>
            )}
          </button>
          <button
            className="study-square"
            aria-label="Next step"
            title="Next step"
            disabled={position >= last}
            onClick={() => seek(position + 1)}
          >
            <StepForward size={16} />
          </button>
        </div>
        <input
          type="range"
          min={0}
          max={Math.max(0, last)}
          value={position}
          disabled={last <= 0}
          onChange={(e) => seek(+e.target.value)}
          aria-label="Playback position"
        />
        <span className="study-count">
          {beats.length ? position + 1 : 0} / {beats.length}
        </span>
        <select aria-label="Playback speed" value={speed} onChange={(e) => setSpeed(+e.target.value)}>
          {[0.25, 0.5, 1, 1.5, 2, 4].map((rate) => (
            <option key={rate} value={rate}>
              {rate}×
            </option>
          ))}
        </select>
      </div>
      {beat && (
        <div className="study-current">
          <strong>{g?.title || display(beat.source)}</strong>
          <div>
            {step && g ? (
              <>
                <b>{instruction(g, beat.step)}</b>
                <small>
                  {layers[step.layer].name} · Step {beat.step + 1} of {g.steps.length}
                  {!g.text ? ' · ' + g.detail : ''}
                </small>
              </>
            ) : (
              <b>Unsupported on {layers[base].name} · skipped</b>
            )}
          </div>
          <Trail beats={beats} position={position} seek={seek} />
        </div>
      )}
      {tooLarge && (
        <p role="alert" className="study-warning">
          Choose a passage up to 100,000 characters for playback.
        </p>
      )}
      {missing.length > 0 && (
        <p className="study-warning">
          Unsupported on this base ·{' '}
          {missing
            .slice(0, 12)
            .map((s) => display(s))
            .join('  ·  ')}
          {missing.length > 12 ? ' and ' + (missing.length - 12) + ' more' : ''}
        </p>
      )}
      <p>
        Each gesture starts from {layers[base].name}.{' '}
        {unicode ? 'World and Emoji require compatible Unicode Hex Input. ' : ''}Text stays in this tab.
      </p>
    </>
  )
}
