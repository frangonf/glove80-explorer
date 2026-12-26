import { ArrowLeft, ArrowRight, Pause, Play, RotateCcw } from 'lucide-react'
import { comboLabel } from './legend'
import { combos, positions, layers, glyphs, table, type Guide, type Cell } from './model'

// Keep the current instruction in the gap between the keywells, even in full screen.
export default function Focus({
  base,
  guide,
  step,
  chord,
  layer,
  preview,
  selected,
  playing,
  setPlaying,
  seek,
}: {
  base: number
  guide?: Guide
  step: number
  chord?: (typeof combos)[number]
  layer: number
  preview: Cell | null
  selected?: Cell
  playing: boolean
  setPlaying: (on: boolean) => void
  seek: (i: number) => void
}) {
  const c = preview ?? selected
  if (!guide && !chord && !c) return null
  const s = guide?.steps[step]
  const n = guide?.steps.length ?? 0
  const move = (i: number) => {
    setPlaying(false)
    seek(i)
  }
  const positionsFor = s?.keys ?? chord?.keys ?? (c ? [c.k] : [])
  const inactive = guide?.unavailable || (chord && !chord.layers.includes(layer))
  const primary = chord
    ? comboLabel(chord.name)
    : s?.kind === 'Chord'
      ? guide?.title
      : s
        ? s.kind === 'Inspect'
          ? guide?.title
          : s.keys.map((k) => table[base][k].tap).join(' + ')
        : c?.tap
  const timing = c?.detail.match(/\d+ ms/)?.[0]
  const output = guide?.id.startsWith('glyph-')
    ? glyphs[Number(guide.id.slice(6))]?.glyph
    : guide?.subtitle
  const destination =
    s?.kind === 'Hold' && s.label.includes('→')
      ? 'Opens ' + layers[layer].name
      : s?.kind === 'Release'
        ? 'Back to ' + layers[layer].name
        : s?.kind === 'Tap' && step === n - 2 && guide?.id === 'fine'
          ? 'Pointer right · 1/16×'
          : s?.kind === 'Tap' && step === n - 2 && guide?.id === 'switch'
            ? guide.title
            : s?.kind === 'Tap' && step === n - 2 && !guide?.id.startsWith('key-')
              ? 'Output · ' + output
              : s?.label.split(' · ')[1]
  const second = inactive
    ? 'Inactive on this layer'
    : s?.kind === 'Chord' || chord
      ? 'Together · 50 ms'
      : s
        ? destination
        : c?.hold
          ? 'Hold for ' + c.hold + (timing ? ' · ' + timing : '')
          : c?.detail
  return (
    <div className="focus-readout" aria-hidden={!s}>
      <span>
        {s ? s.kind + (n > 1 ? ' · ' + (step + 1) + ' / ' + n : '') : chord ? 'Combo' : 'Key ' + c?.k}
      </span>
      <strong>{primary}</strong>
      <code>{positionsFor.map((k) => positions[k].id).join(' + ')}</code>
      {second &&
        second !== primary &&
        !second.includes(positionsFor.map((k) => positions[k].id).join(' + ')) && <p>{second}</p>}
      {n > 1 && (
        <div className="transport">
          <button aria-label="Previous step" disabled={step === 0} onClick={() => move(step - 1)}>
            <ArrowLeft />
          </button>
          <button
            aria-label={playing ? 'Pause guide' : step === n - 1 ? 'Replay guide' : 'Play guide'}
            onClick={() => {
              if (step === n - 1) seek(0)
              setPlaying(!playing)
            }}
          >
            {playing ? <Pause /> : step === n - 1 ? <RotateCcw /> : <Play />}
          </button>
          <button aria-label="Next step" disabled={step === n - 1} onClick={() => move(step + 1)}>
            <ArrowRight />
          </button>
        </div>
      )}
    </div>
  )
}
