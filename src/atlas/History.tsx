import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  FileCode2,
  GitCompareArrows,
  Pause,
  Play,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react'
import { catalog } from '../gallery/catalog'
import ImportDialog from '../ImportDialog'
import type { ImportedLayout } from '../importTypes'
import { layerId } from '../model'
import type { AtlasProps } from './Atlas'
import { compare, current, previous, previewRow, linksFor, pathsFrom, type Change } from './data'

type Side = 'before' | 'after'
type Pair = Record<Side, ImportedLayout>
const sides: Side[] = ['before', 'after']
const initial = { before: previous ?? current, after: current }
const categories = ['Keys', 'Layers', 'Combos', 'Timeouts'] as const
const sideName = (s: Side) => (s === 'before' ? 'Before' : 'After')

function InputSide({
  value,
  side,
  load,
  choose,
}: {
  value: ImportedLayout
  side: Side
  load: () => void
  choose: (layout: ImportedLayout) => void
}) {
  const name = sideName(side)
  const gallery = catalog.findIndex((entry) => entry.layout === value)
  return (
    <div className="atlas-file">
      <FileCode2 size={17} />
      <label>
        <small>
          {name} · {value.layers.length} {value.layers.length === 1 ? 'layer' : 'layers'}
        </small>
        <select
          aria-label={name + ' layout'}
          value={
            value === current
              ? 'current'
              : value === previous
                ? 'previous'
                : gallery >= 0
                  ? 'gallery-' + gallery
                  : 'local'
          }
          onChange={(e) => {
            const choice = e.target.value
            if (choice === 'open') load()
            if (choice.startsWith('gallery-')) choose(catalog[Number(choice.slice(8))].layout)
            if (choice === 'current') choose(current)
            if (choice === 'previous' && previous) choose(previous)
          }}
        >
          {previous && <option value="previous">{previous.name}</option>}
          <option value="current">{current.name}</option>
          <optgroup label="Gallery">
            {catalog.map(({ layout }, i) => (
              <option value={'gallery-' + i} key={layout.name}>
                {layout.name}
              </option>
            ))}
          </optgroup>
          {value !== previous && value !== current && gallery < 0 && (
            <option value="local">{value.name}</option>
          )}
          <option value="open">Import local file…</option>
        </select>
      </label>
      <button
        className="icon"
        aria-label={'Import ' + side + ' layout'}
        title={'Import ' + side + ' layout'}
        onClick={load}
      >
        <Upload size={16} />
      </button>
    </div>
  )
}

function Reachability({ layout }: { layout: ImportedLayout }) {
  const missing = useMemo(() => {
    const paths = pathsFrom(linksFor(layout), 0)
    return layout.layers.flatMap((l, i) => (paths.has(i) ? [] : [layerId(i) + ' ' + l.name]))
  }, [layout])
  return (
    <details className="atlas-notes">
      <summary>
        <CircleDashed size={15} />
        {missing.length} {missing.length === 1 ? 'layer' : 'layers'} with no known path from layer 0 in
        the after layout
      </summary>
      {missing.length > 0 && <p>{missing.join(' · ')}</p>}
      <p>
        Checks direct layer links and scoped combos. Imports use known behavior names. Custom macros and
        layer priority can change reachability.
      </p>
    </details>
  )
}
function caption(step: Change, pair: Pair) {
  if (step.category === 'Combos' || step.category === 'Timeouts')
    return step.category === 'Combos' ? 'Combo' : 'Combo timeout'
  const n = step.after.layer
  const name = pair.after.layers[n]?.name ?? pair.before.layers[n]?.name
  return layerId(n) + ' · ' + name
}

const noSide = (step: Change, side: Side) =>
  (side === 'before' ? step.oldValue : step.newValue) === undefined

function Changes({
  pair,
  onFrame,
  anchor,
  paused,
}: {
  pair: Pair
  onFrame: AtlasProps['onFrame']
  anchor: string
  paused: boolean
}) {
  const all = useMemo(() => compare(pair.before, pair.after), [pair])
  const [filter, setFilter] = useState<Change['category'] | 'All'>('All')
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState(-1)
  const [side, setSide] = useState<Side>('after')
  const [cursor, setCursor] = useState(0)
  const [playing, setPlaying] = useState(false)
  const list = useRef<HTMLDivElement>(null)
  const term = query.trim().toLowerCase()
  const byLayer = useMemo(
    () =>
      all.filter((c) => {
        if (scope < 0) return true
        if (c.category === 'Keys' || c.category === 'Layers') return c.after.layer === scope
        return sides.some((s) => {
          const ids = c[s].scope
          return ids && scope < pair[s].layers.length && (!ids.length || ids.includes(scope))
        })
      }),
    [all, scope, pair],
  )
  const steps = useMemo(
    () =>
      byLayer.filter(
        (c) =>
          (filter === 'All' || filter === c.category) &&
          (!term ||
            [c.name, caption(c, pair), c.oldValue, c.newValue].some((v) =>
              v?.toLowerCase().includes(term),
            )),
      ),
    [filter, byLayer, term, pair],
  )
  const step = steps[cursor]
  const shown = step && noSide(step, side) ? (side === 'before' ? 'after' : 'before') : side
  const totalLayers = Math.max(pair.before.layers.length, pair.after.layers.length)
  function jump(n: number, s: Side = side) {
    setPlaying(false)
    setSide(s)
    setCursor(n)
  }
  function toggle() {
    if (!playing && step) {
      if (cursor === steps.length - 1 && shown === 'after') setCursor(0)
      setSide('before')
    }
    setPlaying(!playing)
  }
  useEffect(() => {
    if (!playing || !step || paused) return
    const id = window.setTimeout(() => {
      if (shown === 'before' && !noSide(step, 'after')) setSide('after')
      else if (cursor + 1 < steps.length) {
        setCursor(cursor + 1)
        setSide('before')
      } else setPlaying(false)
    }, 920)
    return () => window.clearTimeout(id)
  }, [playing, step, cursor, steps.length, shown, paused])

  const emit = useEffectEvent(onFrame)
  useEffect(() => {
    if (!step) {
      emit(null)
      return
    }
    const { layer: first, keys, scope: ids } = step[shown]
    const layout = pair[shown]
    const layer =
      ids && scope >= 0 && scope < layout.layers.length && (!ids.length || ids.includes(scope))
        ? scope
        : first
    const name = layout.layers[layer].name
    emit({
      layer,
      selected: keys,
      held: [],
      cells: previewRow(layout, layer),
      layerName: sideName(shown) + ' · ' + name,
      status: `${sideName(shown)} · ${name} · ${step.name} · ${shown === 'before' ? step.oldValue : step.newValue}`,
    })
  }, [step, shown, pair, scope, anchor])
  // Page long result sets and scroll just this list, keeping the board still.
  const page = Math.floor(cursor / 60) * 60
  useEffect(() => {
    const box = list.current,
      el = box?.querySelector<HTMLElement>('[aria-pressed=true]')
    if (!box || !el) return
    if (el.offsetTop < box.scrollTop) box.scrollTop = el.offsetTop
    if (el.offsetTop + el.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = el.offsetTop + el.offsetHeight - box.clientHeight
  }, [step])

  return (
    <>
      <div className="atlas-filters">
        <div className="atlas-categories">
          {(['All', ...categories] as const).map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => {
                setFilter(f)
                jump(0, 'after')
              }}
            >
              {f}{' '}
              <span>
                {f === 'All' ? byLayer.length : byLayer.filter((c) => c.category === f).length}
              </span>
            </button>
          ))}
        </div>
        <select
          aria-label="Filter differences by layer"
          value={scope}
          onChange={(e) => {
            setScope(+e.target.value)
            jump(0, 'after')
          }}
        >
          <option value={-1}>All layers</option>
          {Array.from({ length: totalLayers }, (_, n) => (
            <option key={n} value={n}>
              {layerId(n)} · {(pair.after.layers[n] ?? pair.before.layers[n]).name}
            </option>
          ))}
        </select>
        <label className="atlas-find">
          <Search size={16} />
          <input
            aria-label="Filter changes"
            type="search"
            placeholder="Find changes"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              jump(0, 'after')
            }}
          />
        </label>
      </div>
      {!step ? (
        <div className="atlas-empty">
          <Check size={18} />
          {all.length
            ? 'No changes match these filters.'
            : 'No binding, layer name, combo or timeout changes.'}
          {!!all.length && (
            <button
              onClick={() => {
                setFilter('All')
                setScope(-1)
                setQuery('')
                jump(0)
              }}
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        <div className="atlas-columns atlas-changes">
          <div className="atlas-table">
            <div className="atlas-change">
              <span>Position or action</span>
              <span>Before</span>
              <span>After</span>
            </div>
            <div ref={list} className="atlas-list">
              {steps.slice(page, page + 60).map((s, i) => (
                <button
                  className="atlas-change"
                  key={page + i}
                  aria-pressed={cursor === i + page}
                  onClick={() => jump(page + i, 'after')}
                >
                  <span>
                    <b>{s.name}</b>
                    <small>{caption(s, pair)}</small>
                  </span>
                  <code>{s.oldValue ?? '—'}</code>
                  <code>{s.newValue ?? '—'}</code>
                </button>
              ))}
            </div>
            {steps.length > 60 && (
              <div className="atlas-foot">
                <button disabled={!page} onClick={() => jump(page - 60)}>
                  Previous page
                </button>
                <small>
                  {page + 1}–{Math.min(page + 60, steps.length)} of {steps.length}
                </small>
                <button disabled={page + 60 >= steps.length} onClick={() => jump(page + 60)}>
                  Next page
                </button>
              </div>
            )}
          </div>
          <div className="atlas-info">
            <div className="atlas-line">
              <button
                className="primary"
                onClick={toggle}
                aria-label={playing ? 'Pause changes' : 'Play changes'}
              >
                {playing ? <Pause size={15} /> : <Play size={15} />} {playing ? 'Pause' : 'Play'}
              </button>
              <div className="atlas-tools">
                <button
                  disabled={cursor === 0}
                  aria-label="Previous change"
                  onClick={() => jump(cursor - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <small>
                  {cursor + 1} / {steps.length}
                </small>
                <button
                  disabled={cursor === steps.length - 1}
                  aria-label="Next change"
                  onClick={() => jump(cursor + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
            <div className="atlas-detail">
              <small>{caption(step, pair)}</small>
              <h3>{step.name}</h3>
            </div>
            <div className="atlas-sides">
              {sides.map((s) => (
                <button
                  key={s}
                  disabled={noSide(step, s)}
                  aria-pressed={s === shown}
                  aria-label={'Show ' + s + ' on board'}
                  onClick={() => jump(cursor, s)}
                >
                  <small>{sideName(s)}</small>
                  <code>{(s === 'before' ? step.oldValue : step.newValue) ?? 'Absent'}</code>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export function History({ onFrame, base, layer }: AtlasProps) {
  const [pair, setPair] = useState<Pair>(initial)
  const [importing, setImporting] = useState<Side>()
  const [version, setVersion] = useState(0)
  function update(pair: Pair) {
    setPair(pair)
    setVersion((v) => v + 1)
  }
  function choose(side: Side, value: ImportedLayout) {
    update({ ...pair, [side]: value })
    setImporting(undefined)
  }
  const example = previous && (pair.before === previous || pair.after === previous)
  return (
    <>
      <div className="atlas-line">
        <h2>
          <GitCompareArrows size={19} />
          Revision comparison
        </h2>
        {previous && (
          <button className="atlas-link" onClick={() => update(initial)}>
            <RotateCcw size={14} />
            Reset example
          </button>
        )}
      </div>
      <div className="atlas-pair">
        <InputSide
          side="before"
          value={pair.before}
          choose={(l) => choose('before', l)}
          load={() => setImporting('before')}
        />
        <button
          className="icon"
          aria-label="Swap layouts"
          onClick={() => update({ before: pair.after, after: pair.before })}
        >
          <ArrowLeftRight />
        </button>
        <InputSide
          side="after"
          value={pair.after}
          choose={(l) => choose('after', l)}
          load={() => setImporting('after')}
        />
      </div>
      {[...new Set([...pair.before.warnings, ...pair.after.warnings])].map((warning) => (
        <p className="atlas-caption" key={warning}>
          {warning}
        </p>
      ))}
      {example && (
        <p className="atlas-caption">
          The QWERTY layers exchanged equals and grave on both systems. The 76783550 bindings are
          reconstructed from{' '}
          <a
            href="https://github.com/frangonf/zmk/commit/a37c4ce8e8cac5301612e3850a3af75a37b330e2"
            target="_blank"
            rel="noreferrer"
          >
            commit a37c4ce8 <ArrowUpRight size={13} />
          </a>
          .
        </p>
      )}
      <Changes
        key={version}
        pair={pair}
        onFrame={onFrame}
        anchor={base + '-' + layer}
        paused={!!importing}
      />
      <p className="atlas-caption">
        Compare source bindings by layer number and position, and combos by name. Timeouts refer to
        combos. Transparent keys stay visible. Aliases can differ even when the keys act the same.
      </p>
      {sides.map((s) =>
        pair[s].warnings.map((w, i) => (
          <p key={s + i} className="atlas-caption">
            {sideName(s)} · {w}
          </p>
        )),
      )}
      <Reachability layout={pair.after} />
      {importing && (
        <ImportDialog
          done={(layout) => choose(importing, layout)}
          close={() => setImporting(undefined)}
        />
      )}
    </>
  )
}
