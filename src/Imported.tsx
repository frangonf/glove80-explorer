import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Layers,
  MapPin,
  Palette,
  Minus,
  MousePointer2,
  Plus,
  Printer,
  Upload,
  X,
} from 'lucide-react'
import { useLighting } from './lighting/Lighting'
import type { LightingMaps } from './lighting/types'
import { useLive } from './live/Live'
import { Embed, OpenExplorer, embedded, snapshotUrl } from './Embed'
import { Search } from './Controls'
import { Scene, Dimension } from './Scene'
import { BodyPicker, type Appearance } from './BodyPicker'
import Board from './Board'
import { positions, layerId, type Result } from './model'
import { importedData, isMomentary } from './importModel'
import type { ImportedLayout } from './importTypes'

type Props = Appearance & {
  maps?: LightingMaps
  gallery: boolean
  hash: string
  data: ImportedLayout
  dark: boolean
  themeToggle: React.ReactNode
  three: boolean
  setThree: (b: boolean) => void
  replace: () => void
  close: () => void
}

export default function Imported({
  data,
  hash,
  gallery,
  maps,
  dark,
  themeToggle,
  three,
  setThree,
  body,
  setBody,
  replace,
  close,
}: Props) {
  const { rows, index, combos } = useMemo(() => importedData(data), [data])
  const [initial] = useState(() => new URLSearchParams(hash ? location.search : ''))
  function indexParam(name: string, limit: number, fallback = -1) {
    const value = initial.get(name)
    return value !== null && /^\d+$/.test(value) && Number(value) < limit ? Number(value) : fallback
  }
  const [path, setPath] = useState(() => {
    const layer = indexParam('layer', rows.length, 0)
    const previous = initial.get('path')
    if (!previous || previous.length > 192 || !/^\d{1,2}(,\d{1,2})*$/.test(previous)) return [layer]
    const path = [...previous.split(',').map(Number), layer]
    return path.every((n, i) => i === 0 || n > path[i - 1]) ? path : [layer]
  })
  const layer = path[path.length - 1]
  const [combo, setCombo] = useState(() => indexParam('combo', combos.length))
  const [key, setKey] = useState(() => (combo < 0 ? indexParam('key', 80) : -1))
  const [hover, setHover] = useState<number | null>(null)
  const [hold, setHold] = useState<{ layer: number; k: number } | null>(null)
  const press = useRef<{ timer: number; k: number; id: number; held: boolean } | null>(null)
  const [hand, setHand] = useState(0)
  const [zoom, setZoom] = useState(100)
  const [colors, setColors] = useState(true)
  const [holds, setHolds] = useState(true)
  const [raw, setRaw] = useState(false)
  const visible = hold?.layer ?? layer
  const cells = useMemo(
    () =>
      rows[visible].map((c, k) => {
        if (c.raw !== '&trans' || visible === 0) return c
        for (let i = path.length - 1; i >= 0; i--) {
          const n = path[i]
          if (n < visible && rows[n][k].raw !== '&trans') return rows[n][k]
        }
        return rows[0][k]
      }),
    [rows, visible, path],
  )
  const planes = useMemo(
    () =>
      three
        ? rows.map((row, id) => ({ id, name: data.layers[id].name, keys: row.map((c) => c.tap) }))
        : [],
    [three, rows, data],
  )
  const live = useLive(cells, rows[0], embedded)
  const leds = useLighting(maps, visible, [...path, visible], initial)
  const view = { path, key, combo, three, body, lighting: leds.value }
  useEffect(() => {
    if (!hash) return
    const url = snapshotUrl(hash, { path, key, combo, three, body, lighting: leds.value }, embedded)
    if (url !== location.href) history.replaceState(null, '', url)
  }, [hash, path, key, combo, three, body, leds.value])
  const palette = cells.map((c, k) => data.layers[c.layer].decorations?.[k]?.color ?? '#000000')
  const hasColors = palette.some((color) => color !== '#000000')
  const chord = combos[combo]
  const selected = cells[key]
  const active = (scope: number[]) => !scope.length || scope.includes(visible)
  const belongs = chord && active(chord.layers)
  const focus = hover === null ? selected : cells[hover]
  const layerName = data.layers[visible].name
  function clear() {
    setKey(-1)
    setCombo(-1)
    setHover(null)
  }
  function choose(n: number, k = -1) {
    clear()
    setPath([n])
    setKey(k)
    if (k >= 0) setHand((h) => (!h ? 0 : positions[k].id.startsWith('LH') ? 1 : 2))
  }
  function pickCombo(i: number) {
    clear()
    setCombo(i)
    setHand(0)
  }
  function pick(r: Result) {
    if (r.id.startsWith('combo-')) pickCombo(Number(r.id.slice(6)))
    else choose(r.layer!, r.key)
  }
  function inspect(k: number) {
    leds.binding(cells[k].raw)
    setCombo(-1)
    setKey(key === k ? -1 : k)
  }
  function down(k: number, id: number) {
    if (press.current) return
    const to = cells[k].to
    const p = { k, id, timer: 0, held: false }
    press.current = p
    if (to < 0 || !isMomentary(cells[k].raw)) return
    p.timer = window.setTimeout(() => {
      if (press.current === p) {
        p.held = true
        setHold({ layer: Math.max(to, layer), k })
      }
    }, 200)
  }
  function up(id: number, cancelled = false) {
    const p = press.current
    if (!p || id !== p.id) return
    clearTimeout(p.timer)
    press.current = null
    setHold(null)
    if (!cancelled && !p.held) inspect(p.k)
  }
  useEffect(() => {
    function reset() {
      if (press.current) clearTimeout(press.current.timer)
      press.current = null
      setHold(null)
    }
    function esc(e: KeyboardEvent) {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) clear()
    }
    window.addEventListener('keydown', esc)
    window.addEventListener('blur', reset)
    return () => {
      window.removeEventListener('keydown', esc)
      window.removeEventListener('blur', reset)
      if (press.current) clearTimeout(press.current.timer)
    }
  }, [])
  const message = chord
    ? belongs
      ? chord.name + ' · ' + chord.ms + ' ms'
      : 'Inactive on ' + layerName
    : focus
      ? positions[focus.k].id + ' · ' + focus.detail
      : 'Select any key for its source binding'
  const related = combos.flatMap((c, i) => (!selected || c.keys.includes(key) ? [i] : []))
  return (
    <>
      {!embedded && (
        <header>
          <div className="wrap header-inner">
            <button className="brand" onClick={close}>
              <img src={import.meta.env.BASE_URL + (dark ? 'mark-dark.svg' : 'mark.svg')} alt="" />
              Glove80 Explorer
            </button>
            <div className="actions">
              <button className="import-trigger" onClick={replace} aria-label="Import another layout">
                <Upload size={17} />
                <span>Import another</span>
              </button>
              <button
                className="icon"
                title="Print layer"
                aria-label="Print layer"
                onClick={() => window.print()}
              >
                <Printer />
              </button>
              {themeToggle}
            </div>
          </div>
        </header>
      )}
      <main className={embedded ? 'wrap local embed-view' : 'wrap local'}>
        {!embedded && (
          <div className="row local-title">
            <button
              className="icon"
              onClick={close}
              title={gallery ? 'Return to gallery' : 'Return to Fran’s layout'}
              aria-label={gallery ? 'Return to gallery' : 'Return to Fran’s layout'}
            >
              <ArrowLeft />
            </button>
            <div>
              <h2>{data.name}</h2>
              <small>
                {hash ? 'Shared snapshot' : gallery ? 'Gallery' : 'Local file'} · {rows.length}{' '}
                {rows.length === 1 ? 'layer' : 'layers'} · {combos.length} combos
              </small>
            </div>
            <button className="secondary" onClick={close}>
              Close <X size={15} />
            </button>
          </div>
        )}
        {data.warnings.length > 0 && (
          <details className="import-warnings">
            <summary>
              {data.warnings.length} import {data.warnings.length === 1 ? 'note' : 'notes'}
            </summary>
            {data.warnings.map((w, i) => (
              <p key={i}>{w}</p>
            ))}
          </details>
        )}
        <div className="toolbar">
          {embedded ? (
            <OpenExplorer
              href={snapshotUrl(hash, view, false)}
              current={() => snapshotUrl(hash, view, false)}
            />
          ) : (
            <Search imported base={layer} index={index} onChoose={pick} />
          )}
          <Dimension three={three} set={setThree} />
        </div>
        {!embedded && (
          <div className="workbar">
            {live.control}
            <Embed layout={data} view={view} />
          </div>
        )}
        <section className="stage" aria-label="Imported keyboard">
          <div className="stage-head">
            {path.length > 1 && (
              <button
                className="icon"
                aria-label={'Back to ' + data.layers[path[path.length - 2]].name}
                title={'Back to ' + data.layers[path[path.length - 2]].name}
                onClick={() => {
                  clear()
                  setPath(path.slice(0, -1))
                }}
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <label className="local-picker layer-trigger">
              <Layers size={18} />
              <select
                aria-label="Select imported layer"
                value={layer}
                onChange={(e) => choose(Number(e.target.value))}
              >
                {data.layers.map((l, i) => (
                  <option key={i} value={i}>
                    {layerId(i)} · {l.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={16} />
            </label>
            {hold && (
              <span className="crumb">
                <ArrowRight size={14} />
                {layerName}
              </span>
            )}
            <div className="options">
              <button
                className="holds"
                aria-pressed={holds}
                onClick={() => {
                  setRaw(false)
                  setHolds(!holds)
                }}
              >
                Hold labels
                <span className="toggle" />
              </button>
              {leds.trigger}
              {hasColors && (
                <button
                  className="icon"
                  title="Editor colors"
                  aria-label="Editor colors"
                  aria-pressed={!leds.open && colors}
                  onClick={() => {
                    if (leds.open) {
                      leds.hide()
                      setColors(true)
                    } else setColors(!colors)
                  }}
                >
                  <Palette />
                </button>
              )}
              <button
                className="icon"
                title="Key positions"
                aria-label="Key positions"
                aria-pressed={raw}
                onClick={() => setRaw(!raw)}
              >
                <MapPin />
              </button>
            </div>
          </div>
          {leds.panel}
          <div className={three ? 'canvas spatial' : 'canvas'}>
            <div
              className={three ? 'model-wrap' : 'board-wrap hand-' + hand}
              style={{ width: three || hand ? '100%' : zoom + '%' }}
              data-zoomed={zoom > 100}
            >
              <Scene
                body={body}
                setBody={setBody}
                three={three}
                dark={dark}
                zoom={zoom}
                hand={hand}
                base={0}
                layer={visible}
                layerName={layerName}
                layerStack={planes}
                onLayerPick={(n) => choose(n)}
                cells={cells}
                colors={palette}
                lights={!leds.open && colors}
                onLighting={leds.show}
                ledFrame={leds.ledFrame}
                holds={holds}
                raw={raw}
                held={hold ? [hold.k] : []}
                possible={live.keys.filter((k) => !live.certain.includes(k))}
                selected={live.certain.concat(selected ? [key] : [])}
                chord={chord?.keys}
                onHover={setHover}
                onPress={down}
                onRelease={up}
                onInspect={inspect}
              />
              {!three && zoom === 100 && !hand && (focus || chord) && (
                <div className="focus-readout" aria-hidden="true">
                  <span>{chord ? 'Combo' : positions[focus.k].id}</span>
                  <strong>{chord ? chord.action.tap : focus.tap}</strong>
                  <code>{(chord?.binding ?? focus.raw).slice(0, 54)}</code>
                </div>
              )}
            </div>
          </div>
          <div className="stage-foot">
            <span className="hint" role="status" title={message}>
              <MousePointer2 size={15} />
              <span>{message}</span>
            </span>
            <div className="hands">
              {['Both', 'Left', 'Right'].map((h, i) => (
                <button
                  key={h}
                  aria-pressed={hand === i}
                  onClick={() => {
                    setHand(i)
                    setZoom(100)
                  }}
                >
                  {h}
                </button>
              ))}
            </div>
            {!three && <BodyPicker body={body} setBody={setBody} />}
            <div className="zoom">
              <button aria-label="Zoom out" disabled={zoom <= 75} onClick={() => setZoom(zoom - 25)}>
                <Minus size={15} />
              </button>
              <button aria-label={'Reset zoom, ' + zoom + '%'} onClick={() => setZoom(100)}>
                {zoom}%
              </button>
              <button aria-label="Zoom in" disabled={zoom >= 200} onClick={() => setZoom(zoom + 25)}>
                <Plus size={15} />
              </button>
            </div>
          </div>
        </section>
        <div className="local-paper">
          <h2>
            {layerId(visible)} · {layerName}
          </h2>
          <Board
            body={body}
            base={0}
            layer={visible}
            layerName={layerName}
            cells={cells}
            colors={palette}
            lights={colors}
            holds
          />
        </div>
        {(selected || chord) && (
          <section className="panel inspector">
            <div className="row">
              <span className="bigcap">{chord ? chord.action.tap : selected.tap}</span>
              <h2>{chord ? chord.name : positions[key].id}</h2>
              <button className="icon" aria-label="Close inspector" onClick={clear}>
                <X />
              </button>
            </div>
            {chord ? (
              <>
                <p>
                  {chord.keys.map((k) => positions[k].id).join(' + ')} · {chord.ms} ms ·{' '}
                  {chord.layers.length
                    ? chord.layers.map((n) => data.layers[n].name).join(', ')
                    : 'All layers'}
                </p>
                <code>{chord.binding}</code>
                {!belongs && (
                  <button className="secondary" onClick={() => setPath([chord.layers[0]])}>
                    Show active layer
                  </button>
                )}
              </>
            ) : (
              <>
                <p>
                  {selected.layer !== visible
                    ? 'Inherited from ' + data.layers[selected.layer].name + '. '
                    : ''}
                  {selected.detail}
                </p>
                <div className="row">
                  <code>{selected.raw}</code>
                  {selected.to >= 0 && (
                    <button
                      className="primary"
                      onClick={() => {
                        if (isMomentary(selected.raw) && selected.to > layer) {
                          clear()
                          setPath([...path, selected.to])
                        } else choose(selected.to)
                      }}
                    >
                      Open {data.layers[selected.to].name}
                      <ArrowRight size={16} />
                    </button>
                  )}
                </div>
                <details>
                  <summary>Across layers</summary>
                  <div className="key-list">
                    {rows.map((row, i) => (
                      <button key={i} onClick={() => choose(i, key)}>
                        {layerId(i)} · {data.layers[i].name}
                        <b>
                          {row[key].tap} {row[key].hold}
                        </b>
                      </button>
                    ))}
                  </div>
                </details>
              </>
            )}
          </section>
        )}
        {!embedded && related.length > 0 && (
          <section className="panel local-chords">
            <h2>Combos</h2>
            <div className="combo-list">
              {related.map((i) => {
                const c = combos[i]
                return (
                  <button key={i} aria-pressed={i === combo} onClick={() => pickCombo(i)}>
                    <span>
                      {c.name}
                      <small>{c.keys.map((k) => positions[k].id).join(' + ')}</small>
                    </span>
                    <small>{active(c.layers) ? c.ms + ' ms' : 'Inactive'}</small>
                  </button>
                )
              })}
            </div>
          </section>
        )}
        {!embedded && (
          <p className="local-note">
            Transparent keys inherit from open layers, then layer 0. Hold previews use 200 ms. Custom
            behaviors are shown as source labels. This tab does not compile or execute your firmware.
          </p>
        )}
      </main>
    </>
  )
}
