import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  CircleHelp,
  Keyboard,
  GitCompareArrows,
  Waypoints,
  Printer,
  Maximize2,
  Minimize2,
  MapPin,
  Minus,
  Plus,
  MousePointer2,
  GitBranch,
  ArrowUpRight,
  CodeXml,
  ChevronRight,
  RotateCcw,
} from 'lucide-react'
import { useTheme } from './Theme'
import { Scene, Dimension } from './Scene'
import { BodyPicker, type Appearance } from './BodyPicker'
import ImportDialog from './ImportDialog'
import Imported from './Imported'
import { readLayout } from './readLayout'
import { maxPayload } from './snapshot'
import { Upload } from 'lucide-react'
import type { ImportedLayout } from './importTypes'
import { LayerPicker, OsPicker, Search } from './Controls'
import { Chords, Differences, Help, Inspector, Suggestions, Walkthrough } from './Panels'
import Print from './Print'
import Focus from './Focus'
import {
  caps,
  combos,
  fromId,
  glyphs,
  indexFor,
  isDifferent,
  layers,
  positions,
  resolve,
  revision,
  lightingMaps,
  scales,
  stack,
  table,
  target,
  type Guide,
  type Result,
} from './model'
import './app.css'
import './offline'
import { useLighting, lightingQuery } from './lighting/Lighting'
import type { LightingMaps } from './lighting/types'
import { useLive } from './live/Live'
import { Embed, OpenExplorer, embedded, shareUrl } from './Embed'

import { Tools, tools, type Tool, type Frame } from './Tools'
import type { SimulatorRef } from './sim/Simulator'
const GuideExport = lazy(() => import('./export/GuideExport').then((m) => ({ default: m.GuideExport })))
const Gallery = lazy(() => import('./gallery/Gallery').then((m) => ({ default: m.Gallery })))
const Study = lazy(() => import('./study/Study').then((m) => ({ default: m.Study })))
const Atlas = lazy(() => import('./atlas/Atlas').then((m) => ({ default: m.Atlas })))
const Simulator = lazy(() => import('./sim/Simulator').then((m) => ({ default: m.Simulator })))

const modes = ['Explore', 'Combos', 'Compare', 'Cheat sheet'] as const
const icons = [Keyboard, Waypoints, GitCompareArrows, Printer]
const bundledLayout: ImportedLayout = {
  name: 'Fran’s Glove80 · ' + revision.slice(0, 7),
  layers: layers.map(({ name, keys }) => ({ name, keys })),
  combos: combos.map(({ name, keys, binding, layers, ms }) => ({ name, keys, binding, layers, ms })),
  warnings: [],
}
const snapshotHash = location.hash.startsWith('#layout=') ? location.hash : ''
const appearance = new URLSearchParams(location.search)
const param = snapshotHash ? new URLSearchParams() : appearance
function number(name: string, max: number, fallback: number) {
  const n = Number(param.get(name))
  return param.has(name) && Number.isInteger(n) && n >= 0 && n <= max ? n : fallback
}
function get(key: string) {
  try {
    return localStorage.getItem('glove.' + key)
  } catch {
    return null
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem('glove.' + key, value)
  } catch {
    /* A private tab can still use every view. */
  }
}
function readPins() {
  try {
    const p = JSON.parse(get('pins') || '[]')
    return Array.isArray(p) ? p.filter((s): s is string => typeof s === 'string') : []
  } catch {
    return []
  }
}
const initialBase = (param.get('os') === 'linux' ? 32 : 0) + number('base', 6, 0)
const initialLayer = number('layer', 31, initialBase % 32)
const initialView = embedded
  ? 0
  : Math.max(
      0,
      modes.findIndex((m) => m.toLowerCase() === param.get('view')),
    )
type Press = {
  cell: (typeof table)[number][number]
  key: number
  layer: number
  timer: number
  long: boolean
}
function App({ snapshot }: { snapshot?: ImportedLayout }) {
  const [fullLink, setFullLink] = useState(() => shareUrl(false))
  const [tool, setTool] = useState<Tool | null>(() => {
    const t = param.get('tool')
    return !embedded && t && Object.hasOwn(tools, t) && !initialView && !param.has('action')
      ? (t as Tool)
      : null
  })
  const [frame, setFrame] = useState<Frame | null>(null)
  const [attempt, setAttempt] = useState<{ input: number | null; hit: number }>({ input: null, hit: 0 })
  function attemptKey(k: number) {
    setAttempt((old) => ({ input: k, hit: old.hit + 1 }))
  }
  const sim = useRef<SimulatorRef>(null)
  const [serial, setSerial] = useState(0)
  const [local, setLocal] = useState<ImportedLayout | undefined>(snapshot)
  const shared = !!snapshot && local === snapshot
  const [importing, setImporting] = useState(false)
  const [body, setBody] = useState<Appearance['body']>(
    appearance.get('body') === 'black' ? 'Black' : 'White',
  )
  const [three, setThree] = useState(appearance.get('model') !== '2d')
  const { dark, toggle: themeToggle } = useTheme()
  const [help, setHelp] = useState(false)
  const [view, setView] = useState(initialView)
  const [base, setBase] = useState(
    initialLayer < 7 ? initialBase - (initialBase % 32) + initialLayer : initialBase,
  )
  const [layer, setLayer] = useState(initialLayer + (initialBase >= 32 ? 32 : 0))
  const [key, setKey] = useState(number('key', 79, -1))
  const [hover, setHover] = useState<number | null>(null)
  const [action, setAction] = useState(param.get('action') || '')
  const [step, setStep] = useState(0)
  const [speed, setSpeed] = useState(1)
  const [playing, setPlaying] = useState(false)
  const [pins, setPins] = useState<string[]>(readPins)
  const [combo, setCombo] = useState(number('combo', 19, caps))
  const [localMaps, setLocalMaps] = useState<LightingMaps>()
  const [holds, setHolds] = useState(get('holds') !== 'off')
  const [raw, setRaw] = useState(false)
  const [full, setFull] = useState(false)
  const [zoom, setZoom] = useState(100)
  const [hand, setHand] = useState(0)
  const [presses, setPresses] = useState<Press[]>([])
  const pointers = useRef(new Map<number, Press>())
  const index = useMemo(() => indexFor(base), [base])
  const guide = useMemo(
    () => (view === 0 && action ? fromId(action, base) : undefined),
    [action, base, view],
  )
  const current = guide?.steps[Math.min(step, guide.steps.length - 1)]
  const linux = base >= 32
  const active = stack(base, layer).concat(presses.map((p) => p.layer).filter((n) => n >= 0))
  const visible = frame?.layer ?? current?.layer ?? Math.max(...active)
  const shown =
    tool === 'simulate' && frame && 'active' in frame
      ? (frame.active as number[])
      : current || frame
        ? stack(visible % 32 < 7 ? visible : base, visible)
        : active
  const planes = useMemo(
    () =>
      three
        ? layers.map((l, id) => ({
            id,
            name: l.name + (id >= 32 ? ' · Linux' : ' · macOS'),
            keys: table[id].map((c) => c.tap),
          }))
        : [],
    [three],
  )
  const leds = useLighting(frame?.cells ? frame.lightingMaps : lightingMaps, visible, shown, param)
  const live = useLive(
    frame?.cells ?? positions.map((_, k) => resolve(shown, k)),
    table[base],
    embedded || !!local || importing || help || view === 3 || tool === 'gallery',
    tool === 'practice' ? attemptKey : undefined,
  )
  const chord = view === 1 ? combos[combo] : undefined
  const diffs =
    view === 2
      ? positions.flatMap((_, k) =>
          isDifferent(
            resolve(stack(base % 32, layer % 32), k),
            resolve(stack((base % 32) + 32, (layer % 32) + 32), k),
            layer % 32,
            (layer % 32) + 32,
          )
            ? [k]
            : [],
        )
      : undefined
  const selected = tool || key < 0 ? undefined : resolve(shown, key)
  const preview =
    hover === null ? null : (presses.find((p) => p.key === hover)?.cell ?? resolve(shown, hover))
  const glyph = guide?.id.startsWith('glyph-') ? glyphs[Number(guide.id.slice(6))] : null
  const legends: Record<number, string> = {}
  if (glyph && current?.kind === 'Tap' && current.keys[0] === glyph.key) legends[glyph.key] = glyph.glyph
  if (current?.kind === 'Hold' || current?.kind === 'Release')
    for (const k of current.keys) legends[k] = table[base][k].tap
  for (const k of current?.held || []) legends[k] = table[base][k].tap
  for (const p of presses) legends[p.key] = p.cell.tap
  const links = pins.map((id) => fromId(id, base)).filter((g): g is Guide => !!g)
  useEffect(() => {
    save('pins', JSON.stringify(pins))
  }, [pins])
  useEffect(() => {
    if (shared) return
    const q = lightingQuery(leds.value)
    if (embedded) q.set('embed', '1')
    if (body === 'Black') q.set('body', 'black')
    if (three) {
      const previous = new URLSearchParams(location.search)
      for (const field of ['camera', 'rests', 'explode', 'hands', 'follow']) {
        const value = previous.get(field)
        if (value) q.set(field, value)
      }
    } else q.set('model', '2d')
    if (tool) q.set('tool', tool)
    if (linux) q.set('os', 'linux')
    if (base % 32) q.set('base', String(base % 32))
    if (view) q.set('view', modes[view].toLowerCase())
    if (layer !== base) q.set('layer', String(layer % 32))
    if (key >= 0) q.set('key', String(key))
    if (guide) q.set('action', guide.id)
    if (view === 1) q.set('combo', String(combo))
    history.replaceState(null, '', location.pathname + (q.size ? '?' + q : ''))
    if (embedded) setFullLink(shareUrl(false))
  }, [shared, base, layer, view, key, guide, combo, linux, three, body, tool, leds.value])
  useEffect(() => {
    if (!playing || !guide) return
    if (step >= guide.steps.length - 1) {
      setPlaying(false)
      return
    }
    const timer = setTimeout(() => setStep((n) => n + 1), 1500 / speed)
    return () => clearTimeout(timer)
  }, [step, playing, guide, speed])
  useEffect(() => {
    const activePointers = pointers.current
    function cancel() {
      activePointers.forEach((p) => clearTimeout(p.timer))
      activePointers.clear()
      setPresses([])
      setHover(null)
    }
    window.addEventListener('blur', cancel)
    return () => window.removeEventListener('blur', cancel)
  }, [])
  // Keep the board visible while bringing the first tool controls into view.
  useEffect(() => {
    if (!tool || tool === 'gallery') return
    const panel = document.querySelector('.tool-area')
    if (!panel) return
    const observer = new ResizeObserver(() => {
      if (panel.querySelector('.tool-loading')) return
      observer.disconnect()
      const hidden = panel.getBoundingClientRect().top + Math.min(205, panel.clientHeight) - innerHeight
      if (hidden > 0) window.scrollBy(0, hidden + 16)
    })
    observer.observe(panel)
    return () => observer.disconnect()
  }, [tool])

  function pickTool(t: Tool | null) {
    if (t && t === tool) return
    clear()
    setFrame(null)
    setView(0)
    setTool(t)
    setFull(false)
    setHand(0)
    setZoom(100)
  }
  function clear() {
    setPlaying(false)
    setStep(0)
    setAction('')
    setKey(-1)
    setHover(null)
  }
  const open = useCallback(
    (n: number, k = -1) => {
      if (n !== layer) setFrame(null)
      clear()
      if (n % 32 < 7) setBase(n)
      else if (Math.floor(n / 32) !== Math.floor(base / 32)) setBase(n >= 32 ? 32 : 0)
      setLayer(n)
      setKey(k)
    },
    [base, layer],
  )
  function mode(i: number) {
    setTool(null)
    setFrame(null)
    clear()
    setView(i)
    setFull(false)
  }
  function choose(g: Guide) {
    setTool(null)
    setFrame(null)
    clear()
    setHand(0)
    setZoom(100)
    setRaw(false)
    setView(0)
    setLayer(base)
    setAction(g.id)
    setFull(false)
  }
  function inspect(k: number) {
    if (tool === 'practice') return attemptKey(k)
    if (tool === 'simulate') return sim.current?.tap(k)
    if (tool) return
    if (view === 0 && !guide) leds.binding(resolve(shown, k).raw)
    if (current && guide && current.keys.includes(k) && step + 1 < guide.steps.length) {
      setPlaying(false)
      setStep(step + 1)
      return
    }
    if (presses.length) {
      const next = target(resolve(active, k))
      if (next < 0) {
        setKey(k)
        return
      }
    }

    if (view === 1) {
      const matches = combos.flatMap((c, i) => (c.keys.includes(k) ? [i] : []))
      if (matches.length) {
        setCombo(matches[(matches.indexOf(combo) + 1) % matches.length])
        setKey(-1)
        return
      }
    }
    const l = visible
    if (guide) {
      setLayer(l)
      if (l % 32 < 7) setBase(l)
    }
    clear()
    setKey(key === k ? -1 : k)
  }
  function searchPick(r: Result) {
    if (r.guide) {
      choose(r.guide)
      return
    }
    mode(0)
    open(r.layer!, r.key)
  }
  function switchOs(toLinux: boolean) {
    setFrame(null)
    if (toLinux === linux) return
    const add = toLinux ? 32 : 0
    setBase((base % 32) + add)
    setLayer((layer % 32) + add)
    setPlaying(false)
    setStep(0)
  }
  function press(k: number, pointer: number) {
    if (tool === 'simulate') return sim.current?.press(k, pointer)
    const c = resolve(shown, k)
    const next = target(c)
    const p = { cell: c, key: k, layer: next, long: false, timer: 0 }
    pointers.current.set(pointer, p)
    if (tool || next < 0 || view !== 0 || guide || /^&(to|tog) /.test(c.raw)) return
    p.timer = window.setTimeout(
      () => {
        p.long = true
        setPresses((old) => [...old, p])
      },
      Number(c.detail.match(/(\d+) ms/)?.[1] || 200),
    )
  }
  function release(pointer: number, cancelled = false) {
    if (tool === 'simulate') return sim.current?.release(pointer, cancelled)
    const p = pointers.current.get(pointer)
    if (!p) return
    clearTimeout(p.timer)
    pointers.current.delete(pointer)
    if (p.long) {
      setPresses((old) => old.filter((x) => x !== p))
      return
    }
    if (!cancelled) inspect(p.key)
  }
  useEffect(() => {
    function esc(e: KeyboardEvent) {
      if (e.key !== 'Escape' || help || importing || local) return
      if (document.querySelector('dialog[open]')) return
      if (full) setFull(false)
      else if (tool) pickTool(null)
      else if (key >= 0 || action) clear()
      else if (layer !== base) open(base)
      else if (view) mode(0)
    }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  })
  const handKey = current?.keys[0] ?? chord?.keys[0]
  useEffect(() => {
    if (handKey !== undefined)
      setHand((h) => (h === 0 ? 0 : positions[handKey].id.startsWith('LH') ? 1 : 2))
  }, [handKey])
  const colorHint = leds.open && !tool ? 'Try the RGB keys on System or Magic · Simulation only' : ''
  const status =
    frame?.status ||
    (chord
      ? chord.layers.includes(layer)
        ? 'Press within ' + chord.ms + ' ms'
        : 'Inactive on ' + layers[layer].name
      : current
        ? guide?.unavailable
          ? 'Unavailable on this layer'
          : current.kind + ' ' + current.label
        : presses.length
          ? 'Release to return'
          : preview
            ? positions[preview.k].id + ' · ' + preview.detail
            : colorHint ||
              (diffs
                ? diffs.length + ' changed positions'
                : scales[visible % 32]
                  ? 'Pointer speed ' + scales[visible % 32]
                  : three
                    ? 'Drag to orbit · Select a key to inspect'
                    : 'Click a key to inspect · Hold to preview layers'))
  function showLayout(layout: ImportedLayout, gallery = false, maps?: LightingMaps) {
    setLocalMaps(maps)
    setImporting(false)
    setSerial((s) => s + 1)
    setTool(gallery ? 'gallery' : null)
    setFrame(null)
    setLocal(layout)
    setPlaying(false)
    window.scrollTo(0, 0)
  }
  const importBox = importing ? (
    <ImportDialog close={() => setImporting(false)} done={(layout) => showLayout(layout)} />
  ) : null
  if (local)
    return (
      <>
        <Imported
          key={serial}
          data={local}
          hash={shared ? snapshotHash : ''}
          gallery={tool === 'gallery'}
          maps={localMaps}
          dark={dark}
          themeToggle={themeToggle}
          three={three}
          setThree={setThree}
          body={body}
          setBody={setBody}
          replace={() => setImporting(true)}
          close={() => setLocal(undefined)}
        />
        {importBox}
      </>
    )
  return (
    <>
      {importBox}
      {!embedded && (
        <header>
          <div className="wrap header-inner">
            <button
              className="brand"
              onClick={() => {
                mode(0)
                open(base)
                setZoom(100)
                setHand(0)
              }}
            >
              <img src={import.meta.env.BASE_URL + (dark ? 'mark-dark.svg' : 'mark.svg')} alt="" />
              <span>
                Glove80 <b>Explorer</b>
              </span>
            </button>
            <nav aria-label="Explorer views">
              {modes.map((m, i) => {
                const Icon = icons[i]
                return (
                  <button key={m} aria-current={view === i ? 'page' : undefined} onClick={() => mode(i)}>
                    <Icon size={17} />
                    {m}
                    {i === 3 && !!links.length && <sup>{links.length}</sup>}
                  </button>
                )
              })}
            </nav>
            <div className="actions">
              <button
                className="import-trigger"
                aria-label="Import layout"
                title="Import layout"
                onClick={() => setImporting(true)}
              >
                <Upload size={17} />
                <span>Import</span>
              </button>
              <button
                className="icon"
                title="How to use"
                aria-label="How to use"
                onClick={() => setHelp(true)}
              >
                <CircleHelp />
              </button>
              {themeToggle}
            </div>
          </div>
        </header>
      )}
      <main className={embedded ? 'wrap embed-view' : 'wrap'}>
        <div className="toolbar">
          {embedded ? (
            <OpenExplorer href={fullLink} />
          ) : (
            <Search base={base} index={index} onChoose={searchPick} />
          )}
          <Dimension three={three} set={setThree} />
          <OsPicker linux={linux} onChange={switchOs} />
        </div>
        {!embedded && view !== 3 && (
          <div className="workbar">
            {tool === 'gallery' ? <span style={{ flex: 1 }} /> : live.control}
            {!tool && view === 0 && (
              <Embed
                bundled
                layout={bundledLayout}
                view={{
                  // Held layers can arrive in press order. Snapshots restore them in priority order.
                  path: [...new Set(shown)].sort((a, b) => a - b),
                  key,
                  combo: -1,
                  three,
                  body,
                  lighting: leds.value,
                }}
              />
            )}
            <Tools value={tool} choose={pickTool} />
          </div>
        )}
        {tool === 'gallery' ? (
          <Suspense fallback={<div className="tool-loading">Loading layouts…</div>}>
            <Gallery onOpen={(layout, maps) => showLayout(layout, true, maps)} />
          </Suspense>
        ) : view === 3 ? (
          <Print
            base={base}
            layer={layer}
            pins={links}
            onRemove={(id) => setPins(pins.filter((p) => p !== id))}
            onLayer={open}
          />
        ) : (
          <>
            <section className={'stage' + (full ? ' fullscreen' : '')} aria-label="Interactive keyboard">
              <div className="stage-head">
                <LayerPicker base={base} layer={layer} onLayer={(n) => open(n)} />
                {visible !== layer && (
                  <div className="crumb">
                    <ChevronRight size={16} />
                    {frame?.layerName ?? layers[visible].name}
                  </div>
                )}
                {layer !== base && (
                  <button
                    className="reset icon"
                    title="Return to base"
                    aria-label="Return to base"
                    onClick={() => open(base)}
                  >
                    <RotateCcw />
                  </button>
                )}
                <div className="options">
                  <button
                    aria-pressed={holds}
                    onClick={() => {
                      setHolds(!holds)
                      setRaw(false)
                      save('holds', holds ? 'off' : 'on')
                    }}
                    className="holds"
                  >
                    Hold labels
                    <span className="toggle" />
                  </button>
                  <i />
                  <button
                    aria-label="Key positions"
                    title="Key positions"
                    className="icon"
                    aria-pressed={raw}
                    onClick={() => setRaw(!raw)}
                  >
                    <MapPin />
                  </button>
                  {leds.trigger}
                  <button
                    aria-label={full ? 'Exit full screen' : 'Full screen'}
                    className="icon"
                    title="Full screen"
                    onClick={() => setFull(!full)}
                  >
                    {full ? <Minimize2 /> : <Maximize2 />}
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
                    base={base}
                    layer={visible}
                    active={shown}
                    layerStack={planes}
                    onLayerPick={(n) => {
                      pickTool(null)
                      open(n)
                    }}
                    cells={frame?.cells}
                    layerName={frame?.layerName}
                    holds={holds}
                    ledFrame={leds.ledFrame}
                    onLighting={leds.show}
                    raw={raw}
                    onHover={setHover}
                    onInspect={inspect}
                    onPress={press}
                    onRelease={release}
                    possible={live.keys.filter((k) => !live.certain.includes(k))}
                    selected={live.certain.concat(
                      frame?.selected ??
                        (current?.kind === 'Release' ? [] : (current?.keys ?? (key >= 0 ? [key] : []))),
                    )}
                    held={frame?.held ?? current?.held ?? presses.map((p) => p.key)}
                    chord={chord?.keys ?? (current?.kind === 'Chord' ? current.keys : [])}
                    diff={diffs}
                    legends={frame?.legends ?? legends}
                    hint={
                      view === 1
                        ? combos.flatMap((c) => c.keys)
                        : selected
                          ? combos
                              .filter((c) => c.keys.includes(key) && c.layers.includes(layer))
                              .flatMap((c) => c.keys)
                          : []
                    }
                  />
                  {!tool && !three && zoom === 100 && !hand && (
                    <Focus
                      base={base}
                      guide={guide}
                      step={step}
                      chord={chord}
                      layer={visible}
                      preview={preview}
                      selected={selected}
                      playing={playing}
                      setPlaying={setPlaying}
                      seek={setStep}
                    />
                  )}
                </div>
              </div>
              <div className="stage-foot">
                <span role="status" title={status} className="hint">
                  <MousePointer2 size={15} />
                  <span>{status}</span>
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
            {tool && (
              <div className="tool-area">
                <Suspense fallback={<div className="tool-loading">Loading {tools[tool][0]}…</div>}>
                  {(tool === 'write' || tool === 'practice' || tool === 'analyze') && (
                    <Study mode={tool} base={base} onFrame={setFrame} {...attempt} />
                  )}
                  {(tool === 'graph' || tool === 'history') && (
                    <Atlas mode={tool} base={base} layer={layer} onLayer={open} onFrame={setFrame} />
                  )}
                  {tool === 'simulate' && (
                    <Simulator
                      key={base + '-' + layer}
                      ref={sim}
                      lighting={leds.value}
                      onLighting={leds.restore}
                      onStatus={leds.magic}
                      base={base}
                      layer={layer}
                      onFrame={setFrame}
                    />
                  )}
                </Suspense>
              </div>
            )}
            {guide && (
              <Walkthrough
                base={base}
                speed={speed}
                setSpeed={setSpeed}
                g={guide}
                i={step}
                go={(i) => {
                  setStep(i)
                  setPlaying(false)
                }}
                playing={playing}
                play={() => {
                  if (step >= guide.steps.length - 1) setStep(0)
                  setPlaying(!playing)
                }}
                saved={pins.includes(guide.id)}
                save={() =>
                  setPins(
                    pins.includes(guide.id) ? pins.filter((id) => id !== guide.id) : [...pins, guide.id],
                  )
                }
                close={clear}
              />
            )}
            {guide && !embedded && (
              <Suspense fallback={null}>
                <GuideExport guide={guide} base={base} />
              </Suspense>
            )}
            {selected && !guide && (
              <Inspector
                base={base}
                layer={layer}
                cell={selected}
                open={open}
                choose={choose}
                close={clear}
                compare={view === 2}
              />
            )}
            {!embedded && view === 0 && !tool && !guide && !selected && (
              <Suggestions base={base} choose={choose} />
            )}
            {view === 1 && (
              <Chords
                base={base}
                layer={layer}
                pick={(n) => {
                  setKey(-1)
                  setCombo(n)
                }}
                chosen={combo}
              />
            )}
            {diffs && <Differences base={base} layer={layer} diff={diffs} select={setKey} />}
          </>
        )}
      </main>
      {!embedded && (
        <footer className="wrap">
          <span>
            80 keys <b>·</b> 64 layers <b>·</b> 20 combos
          </span>
          <div className="footer-links">
            <a href="https://frangonf.com/" target="_blank" rel="noreferrer">
              frangonf.com <ArrowUpRight size={13} />
            </a>
            <a href="https://github.com/frangonf/glove80-explorer" target="_blank" rel="noreferrer">
              <CodeXml size={14} /> Explorer on GitHub
            </a>
            <a
              target="_blank"
              rel="noreferrer"
              href={'https://github.com/frangonf/zmk/tree/' + revision}
            >
              <GitBranch size={13} /> frangonf/zmk <code>{revision.slice(0, 7)}</code>
            </a>
          </div>
        </footer>
      )}
      {help && <Help close={() => setHelp(false)} />}
    </>
  )
}
const root = createRoot(document.getElementById('root')!)
function snapshotError(message: string) {
  root.render(
    <main className="wrap">
      <h1>Could not open layout</h1>
      <p role="alert">{message}</p>
      <a
        href={location.pathname}
        target={embedded ? '_blank' : undefined}
        rel={embedded ? 'noreferrer' : undefined}
      >
        Open Explorer
      </a>
    </main>,
  )
}
if (!snapshotHash) root.render(<App />)
else if (snapshotHash.length > maxPayload + '#layout=v1.'.length)
  snapshotError('This layout link exceeds 64 KiB.')
else {
  root.render(
    <main className="wrap" role="status">
      Reading shared layout…
    </main>,
  )
  readLayout({ hash: snapshotHash }, (result) => {
    if ('error' in result) snapshotError(result.error)
    else root.render(<App snapshot={result.layout} />)
  })
}
// Navigating to a second snapshot with the same query only changes the fragment.
window.addEventListener('hashchange', (event) => {
  if ([event.oldURL, event.newURL].some((url) => new URL(url).hash.startsWith('#layout=')))
    location.reload()
})
