import { useState } from 'react'
import { ChevronDown, Printer, X } from 'lucide-react'
import Board from './Board'
import { comboLabel } from './legend'
import { combos, groups, layerId, layers, positions, revision, type Guide } from './model'
import './print.css'

type PrintProps = {
  base: number
  layer: number
  pins: Guide[]
  onRemove: (id: string) => void
  onLayer: (id: number) => void
}

// Pair matching physical chords. The same thumb gesture can have different
// actions on opposite halves, so keep the two labels explicitly separate.
function chordsFor(layer: number) {
  const rows = new Map<string, { left?: string; right?: string }>()
  const eligible = combos.filter((combo) => combo.layers.includes(layer))
  for (const combo of eligible) {
    const ids = combo.keys.map((k) => positions[k].id)
    const chord = ids.map((id) => id.slice(3)).join(' + ')
    const row = rows.get(chord) ?? {}
    row[ids[0].startsWith('LH') ? 'left' : 'right'] = comboLabel(combo.name)
    rows.set(chord, row)
  }
  return { rows: [...rows], count: eligible.length, ms: eligible[0]?.ms }
}

function Instructions({ pin, remove }: { pin: Guide; remove: () => void }) {
  return (
    <article className="print-guide">
      <div className="print-heading">
        <h3>{pin.title}</h3>
        <span>{pin.subtitle}</span>
        <button
          type="button"
          className="print-remove"
          aria-label={'Remove ' + pin.title + ' from pins'}
          onClick={remove}
        >
          <X size={15} />
        </button>
      </div>
      {!pin.unavailable && (
        <ol>
          {pin.steps.map((step, i) => {
            const ids = step.keys.map((k) => positions[k].id).join(' + ')
            return (
              <li key={i}>
                <strong>{step.kind}</strong> {step.label}
                {!step.label.includes(ids) && <span> · {ids}</span>}
                <small>
                  {layerId(step.layer)} {layers[step.layer].name}
                </small>
              </li>
            )
          })}
        </ol>
      )}
      <p>{pin.note}</p>
    </article>
  )
}

export default function Print({ base, layer, pins, onRemove, onLayer }: PrintProps) {
  const [paper, setPaper] = useState('A4')
  const [diagram, setDiagram] = useState(true)
  const [showChords, setChords] = useState(true)
  const [guides, setGuides] = useState(true)
  const { rows, count, ms } = chordsFor(layer)
  const offset = base >= 32 ? 32 : 0
  const includeChords = showChords && count > 0
  const includePins = guides && pins.length > 0
  const empty = !diagram && !includeChords && !includePins

  return (
    <div className="print-layout">
      <style>{'@page {size: ' + paper + ' portrait; margin: 12mm}'}</style>
      <aside className="print-options" aria-label="Print settings">
        <label htmlFor="print-layer">Layer</label>
        <div className="print-picker">
          <select
            id="print-layer"
            value={layer}
            onChange={(event) => onLayer(Number(event.target.value))}
          >
            {groups.map((group) => (
              <optgroup key={group.name} label={group.name}>
                {layers.slice(offset + group.start, offset + group.end).map((l, i) => {
                  const n = offset + group.start + i
                  return (
                    <option key={n} value={n}>
                      {layerId(n)} · {l.name}
                    </option>
                  )
                })}
              </optgroup>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden />
        </div>
        <fieldset>
          <legend>Include</legend>
          <label>
            <input type="checkbox" checked={diagram} onChange={(e) => setDiagram(e.target.checked)} />
            Layer diagram
          </label>
          <label>
            <input
              type="checkbox"
              checked={count > 0 && showChords}
              disabled={!count}
              onChange={(e) => setChords(e.target.checked)}
            />
            Combos <small>{count}</small>
          </label>
          <label>
            <input
              type="checkbox"
              checked={pins.length > 0 && guides}
              disabled={!pins.length}
              onChange={(e) => setGuides(e.target.checked)}
            />
            Pinned guides <small>{pins.length}</small>
          </label>
        </fieldset>
        {!count && <p>No combos on this layer.</p>}
        {!pins.length && <p>Pin a guide in the explorer to include its steps here.</p>}
        <fieldset>
          <legend>Paper size</legend>
          <div className="print-sizes">
            {['A4', 'Letter'].map((size) => (
              <button
                type="button"
                key={size}
                aria-pressed={paper === size}
                onClick={() => setPaper(size)}
              >
                {size}
              </button>
            ))}
          </div>
        </fieldset>
        <button type="button" className="print-action" disabled={empty} onClick={() => window.print()}>
          <Printer size={16} /> Print / Save PDF
        </button>
      </aside>

      {empty ? (
        <p className="print-empty" role="status">
          Choose a section to preview your sheet.
        </p>
      ) : (
        <section className="print-sheet" aria-label="Cheat sheet preview">
          <div className="print-heading print-title">
            <h1>{diagram || includeChords ? layers[layer].name : 'Pinned guides'}</h1>
            {(diagram || includeChords) && <code>{layerId(layer)}</code>}
            <span>
              Glove80 · {offset ? 'Linux' : 'macOS'} · {layers[base].name}
            </span>
          </div>
          {diagram && (
            <div className="print-diagram">
              <Board base={base} layer={layer} holds />
              <p>
                Tap above hold. Thumb keys from each keywell toward the split run T1, T2, T3 above T4,
                T5, T6.
              </p>
            </div>
          )}

          {includeChords && (
            <div className="print-combos">
              <div className="print-heading">
                <h2>Combos</h2>
                <span>Press together within {ms} ms on one hand.</span>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Keys</th>
                    <th>Left hand</th>
                    <th>Right hand</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([chord, actions]) => (
                    <tr key={chord}>
                      <th scope="row">{chord}</th>
                      <td>{actions.left ?? '—'}</td>
                      <td>{actions.right ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {includePins && (
            <div className="print-guides">
              {(diagram || includeChords) && <h2>Pinned guides</h2>}
              {pins.map((pin) => (
                <Instructions key={pin.id} pin={pin} remove={() => onRemove(pin.id)} />
              ))}
            </div>
          )}
          <div className="print-foot">
            <span>LH left · RH right · T thumb · C column · R row</span>
            <code>frangonf/zmk · {revision.slice(0, 7)}</code>
          </div>
        </section>
      )}
    </div>
  )
}
