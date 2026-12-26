import { useState } from 'react'
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronRight,
  CodeXml,
  Link2,
  Pause,
  Play,
  RotateCcw,
  X,
  Keyboard,
  Euro,
  ArrowLeftToLine,
  CaseUpper,
  Copy,
  MousePointer2,
  Smile,
  Command,
} from 'lucide-react'
import { comboLabel, legend } from './legend'
import {
  combos,
  examples,
  layerId,
  positions,
  table,
  layers,
  keyGuide,
  comboGuide,
  target,
  glyphs,
  glyphGuide,
  resolve,
  stack,
  source,
  includes,
  type Guide,
  type Cell,
} from './model'

export function Suggestions({ base, choose }: { base: number; choose: (g: Guide) => void }) {
  const icons = [Euro, ArrowLeftToLine, CaseUpper, Copy, MousePointer2, Smile, Command]
  return (
    <section className="guides">
      <div className="section-title">
        <h2>Quick guides</h2>
        <span>Follow a shortcut step by step</span>
      </div>
      <div className="guide-grid">
        {examples(base)
          .slice(0, 5)
          .map((g, n) => {
            const Icon = icons[n]
            return (
              <button key={g.id} onClick={() => choose(g)}>
                <span className={'tile c' + n}>
                  <Icon size={20} />
                </span>
                <span>
                  {g.title}
                  <small>{g.unavailable ? 'macOS only' : g.subtitle}</small>
                </span>
                <ChevronRight size={16} />
              </button>
            )
          })}
      </div>
    </section>
  )
}
export function Share() {
  const [copied, set] = useState(false)
  return (
    <button
      title="Copy link"
      aria-label="Copy link"
      className="icon"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(location.href)
          set(true)
          setTimeout(() => set(false), 1700)
        } catch {
          window.prompt('Copy this link', location.href)
        }
      }}
    >
      {copied ? <Check /> : <Link2 />}
    </button>
  )
}
export function Walkthrough({
  speed,
  setSpeed,
  base,
  g,
  i,
  go,
  playing,
  play,
  saved,
  save,
  close,
}: {
  base: number
  g: Guide
  speed: number
  setSpeed: (n: number) => void
  i: number
  go: (i: number) => void
  playing: boolean
  play: () => void
  saved: boolean
  save: () => void
  close: () => void
}) {
  const combo = g.id.startsWith('combo-') ? combos[Number(g.id.slice(6))] : null
  return (
    <section className="panel guide">
      <div className="row">
        <h2>{g.title}</h2>
        <span className="subtext">{g.subtitle}</span>
        <div className="actions">
          <a
            href={g.url}
            className="icon"
            target="_blank"
            title="View firmware"
            aria-label="View firmware"
            rel="noreferrer"
          >
            <CodeXml />
          </a>
          <Share />
          <button
            className="icon"
            aria-label={saved ? 'Remove from cheat sheet' : 'Pin to cheat sheet'}
            title={saved ? 'Remove from cheat sheet' : 'Pin to cheat sheet'}
            onClick={save}
          >
            {saved ? <BookmarkCheck /> : <Bookmark />}
          </button>
          <button className="icon" onClick={close} aria-label="Close guide">
            <X />
          </button>
        </div>
      </div>
      <div className="steps">
        {g.steps.length > 1 && (
          <button className="primary" onClick={play}>
            {playing ? <Pause /> : i === g.steps.length - 1 ? <RotateCcw /> : <Play />}
            {playing ? 'Pause' : i === g.steps.length - 1 ? 'Replay' : 'Play'}
          </button>
        )}
        {g.steps.length > 1 && (
          <select
            className="guide-rate"
            aria-label="Guide speed"
            value={speed}
            onChange={(e) => setSpeed(+e.target.value)}
          >
            {[0.25, 0.5, 1, 1.5, 2].map((n) => (
              <option key={n} value={n}>
                {n}×
              </option>
            ))}
          </select>
        )}
        {g.steps.map((s, n) => (
          <button className="step" key={n} aria-pressed={i === n} onClick={() => go(n)}>
            <span className="step-id">{n + 1}</span>
            <span>
              <small>
                {s.kind} · {layers[s.layer].name}
              </small>
              {s.label}
            </span>
          </button>
        ))}
      </div>
      <p className={g.unavailable ? 'warning' : ''}>
        {combo && <strong>{legend(combo.binding, base).detail}. </strong>}
        {g.note}
      </p>
    </section>
  )
}

export function Inspector({
  base,
  layer,
  cell,
  open,
  choose,
  close,
  compare,
}: {
  base: number
  layer: number
  cell: Cell
  open: (n: number, k?: number) => void
  choose: (g: Guide) => void
  close: () => void
  compare: boolean
}) {
  const { k } = cell
  const t = target(cell)
  const keys = keyGuide(base, cell.layer, k)
  const variants = glyphs
    .map((g, i) => ({ ...g, i }))
    .filter((g) => g.layer === cell.layer % 32 && g.key === k)
  const chords = combos.map((c, i) => ({ ...c, i })).filter((c) => c.keys.includes(k))
  const offset = base >= 32 ? 32 : 0
  const other = offset ? 0 : 32
  const pair = resolve(stack(other + (base % 32), other + (layer % 32)), k)
  return (
    <section className="panel inspector">
      <div className="row">
        <span className="bigcap">{cell.tap}</span>
        <h2>{positions[k].id}</h2>
        <span className="subtext">Position {k}</span>
        <div className="actions">
          <a
            className="icon"
            href={source(layers[cell.layer].file, layers[cell.layer].line)}
            aria-label="View source"
            title="View source"
            target="_blank"
            rel="noreferrer"
          >
            <CodeXml />
          </a>
          <Share />
          <button aria-label="Close inspector" className="icon" onClick={close}>
            <X />
          </button>
        </div>
      </div>
      <div className="facts">
        <div>
          <small>
            {layers[layer].name} · {base >= 32 ? 'Linux' : 'macOS'}
          </small>
          <p>
            {cell.layer !== layer ? 'Inherited from ' + layers[cell.layer].name + '. ' : ''}
            {cell.detail}
          </p>
          <code>{cell.raw}</code>
        </div>
        {compare && (
          <div>
            <small>
              {layers[layer].name} · {base >= 32 ? 'macOS' : 'Linux'}
            </small>
            <p>{pair.detail}</p>
            <code>{pair.raw}</code>
          </div>
        )}
        <div className="actions">
          {t >= 0 && (
            <button className="primary" onClick={() => open(t)}>
              Open {layers[t].name}
              <ArrowRight size={15} />
            </button>
          )}
          {!compare && keys.steps.length > 1 && (
            <button className="secondary" onClick={() => choose(keys)}>
              Show steps
            </button>
          )}
        </div>
      </div>
      {variants.length > 0 && (
        <div className="tokens">
          <span>Characters</span>
          {variants.map((v) => (
            <button key={v.i} title={v.name} onClick={() => choose(glyphGuide(base, v.i))}>
              {v.glyph} {v.mods.join(' + ')}
            </button>
          ))}
        </div>
      )}
      {chords.length > 0 && (
        <div className="tokens">
          <span>Combos</span>
          {chords.map((c) => (
            <button key={c.i} onClick={() => choose(comboGuide(base, c.i))}>
              {comboLabel(c.name)}
              {!c.layers.includes(layer) ? ' · inactive' : ''}
            </button>
          ))}
        </div>
      )}
      <details>
        <summary>Across {offset ? 'Linux' : 'macOS'} layers</summary>
        <div className="key-list">
          {layers.slice(offset, offset + 32).map((l, i) => {
            const c = table[offset + i][k]
            return (
              <button key={i} onClick={() => open(offset + i, k)}>
                <span className="num">{layerId(i + offset)}</span>
                {l.name}
                <b>
                  {c.tap} {c.hold}
                </b>
              </button>
            )
          })}
        </div>
      </details>
    </section>
  )
}

function Timing({ combo, layer }: { combo: (typeof combos)[number]; layer: number }) {
  const [delay, setDelay] = useState(35)
  const active = combo.layers.includes(layer)
  const inTime = delay < combo.ms
  return (
    <div className="timing">
      <label htmlFor="delay">
        First to last key <code>{delay} ms</code>
      </label>
      <input
        id="delay"
        type="range"
        min="0"
        max={combo.ms * 2}
        step="1"
        value={delay}
        onChange={(e) => setDelay(Number(e.currentTarget.value))}
      />
      <output htmlFor="delay">
        {!active
          ? 'Inactive on layer ' + layer
          : inTime
            ? 'Inside the ' + combo.ms + ' ms window'
            : 'Too late · must be under ' + combo.ms + ' ms'}
      </output>
      <a href={source('app/src/combo.c', 237)} target="_blank" rel="noreferrer">
        Timing rule <CodeXml size={16} />
      </a>
    </div>
  )
}
export function Chords({
  base,
  layer,
  pick,
  chosen,
}: {
  base: number
  layer: number
  pick: (n: number) => void
  chosen: number
}) {
  return (
    <section className="panel">
      <div className="row">
        <h2>Combos</h2>
        <span className="subtext">
          {combos.filter((c) => c.layers.includes(layer)).length} of 20 active · 50 ms window
        </span>
        <a
          className="icon"
          href={source(includes + 'combos.dtsi')}
          target="_blank"
          rel="noreferrer"
          aria-label="Combo source"
        >
          <CodeXml />
        </a>
      </div>
      {chosen >= 0 && (
        <p aria-live="polite">
          {legend(combos[chosen].binding, base).detail}. {comboGuide(layer, chosen).note}
        </p>
      )}
      {chosen >= 0 && <Timing combo={combos[chosen]} layer={layer} />}
      <div className="combo-list">
        {combos.map((c, i) => (
          <button key={c.name} aria-pressed={i === chosen} onClick={() => pick(i)}>
            <span>
              {comboLabel(c.name)}
              <small>{c.keys.map((k) => positions[k].id).join(' + ')}</small>
            </span>
            {!c.layers.includes(layer) ? <small>Inactive</small> : <ChevronRight size={15} />}
          </button>
        ))}
      </div>
    </section>
  )
}
export function Differences({
  base,
  layer,
  diff,
  select,
}: {
  base: number
  layer: number
  diff: number[]
  select: (n: number) => void
}) {
  const left = stack(base % 32, layer % 32),
    right = stack(32 + (base % 32), 32 + (layer % 32))
  return (
    <section className="panel">
      <div className="row">
        <h2>
          macOS <ArrowRight size={16} /> Linux
        </h2>
        <span className="subtext">{diff.length} positions with different bindings or combos</span>
      </div>
      <div className="key-list">
        {diff.map((k) => {
          const a = resolve(left, k),
            b = resolve(right, k)
          const label = (c: Cell) => c.tap + (c.hold ? ' / ' + c.hold : '')
          return (
            <button key={k} onClick={() => select(k)}>
              <span className="num">{positions[k].id}</span>
              {label(a) !== label(b) ? (
                <>
                  {label(a)} <ArrowRight size={14} /> {label(b)}
                </>
              ) : (
                <>
                  {label(a)} ·{' '}
                  {combos.some((c) => c.keys.includes(k) && c.layers.includes(layer % 32))
                    ? 'Combo scope'
                    : 'Binding'}
                </>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
export function Help({ close }: { close: () => void }) {
  return (
    <dialog
      ref={(el) => {
        if (el && !el.open) el.showModal()
      }}
      onClose={close}
      aria-label="Using Glove80 Explorer"
    >
      <div className="row">
        <Keyboard />
        <h2>Using the explorer</h2>
        <button className="icon" aria-label="Close help" onClick={close}>
          <X />
        </button>
      </div>
      <p>This is a local interactive guide to Fran’s keymap. It never writes to a keyboard.</p>
      <h3>Inspect or hold</h3>
      <p>
        Click a key for its bindings. Hold a layer key like Backspace to preview its layer until release.
        In the inspector, open a layer to keep it visible. Use the layer menu to change the base layout.
      </p>
      <h3>Find a gesture</h3>
      <p>
        Press <kbd>/</kbd> and try €, Caps Word or Ctrl+Shift+Tab. Purple marks the next action, mint
        marks held keys. Select the highlighted keys to advance one step at a time, or press Play. Pin
        steps to your printable cheat sheet. Use Combos to see which chords are active.
      </p>
      <h3>Read the keycaps</h3>
      <p>
        Large text is the tap. Purple text is the hold. A dot marks inheritance, × means blocked. Select
        LEDs to simulate the keyboard lighting. Choose Solid to adjust hue or Layer to see each key’s
        assigned color. On Compare, dots also mark changed keys.
      </p>
      <h3>Try your keyboard</h3>
      <p>
        Type with Live keys on. Amber marks possible matches. Your browser sees the result of a gesture
        and can miss the keys you held. Choose Test keys to try slash, or Live keys to pause. Text fields
        are ignored.
      </p>
      <h3>Use the tools</h3>
      <p>
        Choose Write to play a phrase or Simulate to replay on-screen presses. Practice tracks your
        progress on this device. Analyze compares the seven base layouts. Open Gallery for community
        layouts or Revisions to compare two maps.
      </p>
      <h3>Explore in 3D</h3>
      <p>
        Drag to orbit. Hold Shift or select Pan to move the board. Choose Profile to see the keywells,
        attach the palm rests or select Explode to separate the caps and switches. The model uses
        firmware key positions and MoErgo’s mounting dimensions. Surface curves are estimates. Open 3D
        settings to show hands or browse the layer stack.
      </p>
      <h3>Keyboard controls</h3>
      <p>
        Tab to the board. Move with arrow keys, press Enter to inspect and Esc to go back. Switch to a
        single half on small screens.
      </p>
      <p>
        Source-derived walkthroughs model intended gestures. Exact typing timing, host output and device
        LEDs can vary.
      </p>
    </dialog>
  )
}
