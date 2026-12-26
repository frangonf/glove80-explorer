import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CircleDashed,
  Focus,
  GitFork,
  Minus,
  Plus,
  Search,
} from 'lucide-react'
import { combos, includes, layerId, layers, positions, resolve, source, stack, table } from '../model'
import { comboLabel } from '../legend'
import type { AtlasProps } from './Atlas'
import { links, osName, pathsFrom, positionNames, type Link } from './data'

const label = (n: number) => layerId(n) + ' ' + layers[n].name
const routeName = (edge: Link) => label(edge.from) + ' → ' + label(edge.to)
const normalize = (s: string) => s.toLowerCase().replace(/[\s_-]/g, '')

function FindLayer({ onPick }: { onPick: (n: number) => void }) {
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const term = normalize(query)
  const matches = term
    ? layers
        .flatMap((l, i) => {
          const fields = [l.name, osName(i), label(i), osName(i) + l.name, l.name + osName(i)].map(
            normalize,
          )
          const direct = term === String(i) || fields.includes(term)
          if (direct || fields.some((field) => field.includes(term)))
            return [{ i, rank: direct ? 0 : 1 }]
          return []
        })
        .sort((a, b) => a.rank - b.rank)
    : []
  const choose = (i: number) => {
    setQuery('')
    onPick(i)
  }
  return (
    <div
      className="atlas-find"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setQuery('')
      }}
    >
      <Search size={16} />
      <input
        aria-label="Find layer in graph"
        value={query}
        placeholder="Layer name or number"
        autoComplete="off"
        onChange={(e) => {
          setQuery(e.target.value)
          setCursor(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            setQuery('')
          }
          if (e.key === 'Enter' && matches[cursor]) choose(matches[cursor].i)
          if (matches.length && ['ArrowUp', 'ArrowDown'].includes(e.key)) {
            e.preventDefault()
            const next = (cursor + matches.length + (e.key === 'ArrowDown' ? 1 : -1)) % matches.length
            setCursor(next)
            e.currentTarget.parentElement
              ?.querySelectorAll('button[data-result]')
              [next]?.scrollIntoView({ block: 'nearest' })
          }
        }}
      />
      {term && (
        <div className="atlas-results">
          {!matches.length && <small>No matching layers</small>}
          {matches.map(({ i }, n) => (
            <button
              key={i}
              data-result
              data-current={n === cursor}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(i)}
            >
              {label(i)} <small>{osName(i)}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

type Branch = { n: number; options: Link[] }

function Diagram({
  layer,
  branches,
  chosen,
  incoming,
  pick,
}: {
  layer: number
  branches: Branch[]
  chosen?: Link
  incoming: boolean
  pick: (link: Link) => void
}) {
  const panel = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(720)
  const [{ scale, x, y }, move] = useState({ scale: 1, x: 0, y: 0 })
  const pan = useRef<{ x: number; y: number; id: number } | null>(null)
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)))
    observer.observe(panel.current!)
    return () => observer.disconnect()
  }, [])
  const rows = Math.max(1, Math.ceil(branches.length / Math.max(1, Math.floor(width / 148))))
  const cols = Math.max(1, Math.ceil(branches.length / rows))
  const height = Math.max(225, 96 + rows * 42)
  const windowHeight = Math.min(height, width < 580 ? 400 : 390)
  const span = width / cols
  const w = Math.max(0, Math.min(span - 32, 185))
  const nodes = branches.map((branch, i) => ({
    ...branch,
    left: (Math.floor(i / rows) + 0.5) * span - w / 2 + 8,
    top: 92 + (i % rows) * 42,
    active: !!chosen && branch.options.includes(chosen),
  }))
  const fit = Math.min(1, windowHeight / height)
  function adjust(k: number, dx: number, dy: number) {
    const limit = (v: number, edge: number) => Math.max(-edge, Math.min(edge, v))
    const maxX = Math.max(0, (k * width - width) / 2) + width * 0.25
    const maxY = Math.max(0, (k * height - windowHeight) / 2) + windowHeight * 0.2
    const center = (windowHeight - k * height) / 2
    move({ scale: k, x: limit(dx, maxX), y: center + limit(dy - center, maxY) })
  }
  function zoom(k: number) {
    const newZoom = Math.min(2.25, Math.max(fit * 0.8, k))
    adjust(newZoom, (x * newZoom) / scale, windowHeight / 2 + ((y - windowHeight / 2) * newZoom) / scale)
  }
  return (
    <div className="atlas-diagram">
      <div
        className="atlas-window"
        style={{ height: windowHeight }}
        ref={panel}
        role="group"
        aria-label="Layer connections"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.target !== panel.current) return
          const delta: Record<string, [number, number]> = {
            ArrowUp: [0, 40],
            ArrowDown: [0, -40],
            ArrowLeft: [40, 0],
            ArrowRight: [-40, 0],
          }
          if (delta[e.key]) {
            e.preventDefault()
            adjust(scale, x + delta[e.key][0], y + delta[e.key][1])
          }
        }}
        onPointerDown={(e) => {
          if (e.button !== 0 || (e.target as Element).closest('button')) return
          e.currentTarget.setPointerCapture(e.pointerId)
          pan.current = { id: e.pointerId, x: e.clientX - x, y: e.clientY - y }
        }}
        onPointerMove={(e) => {
          const drag = pan.current
          if (drag?.id === e.pointerId) adjust(scale, e.clientX - drag.x, e.clientY - drag.y)
        }}
        onLostPointerCapture={() => {
          pan.current = null
        }}
      >
        <div
          className="atlas-plane"
          style={{ height, transform: 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')' }}
        >
          <svg width={width} height={height} aria-hidden="true">
            {[...nodes]
              .sort((a, b) => Number(a.active) - Number(b.active))
              .map((node) => {
                const rail = node.left - 14
                const end = node.top + 16
                const hub = width / 2
                const d = `M ${hub} 56 V 62 Q ${hub} 70 ${hub + Math.sign(rail - hub) * 8} 70 H ${rail + Math.sign(hub - rail) * 8} Q ${rail} 70 ${rail} 78 V ${end - 8} Q ${rail} ${end} ${rail + 8} ${end} H ${node.left}`
                return (
                  <g key={node.n} className={node.active ? 'is-active' : ''}>
                    <path d={d} />
                    <path
                      d={
                        incoming
                          ? `M ${rail + 4} ${end} l 5 -4 v 8 Z`
                          : `M ${node.left} ${end} l -6 -4 v 8 Z`
                      }
                      className="atlas-arrow"
                    />
                  </g>
                )
              })}
          </svg>
          <div className="atlas-hub">
            <b>{label(layer)}</b>
            <span>{osName(layer)}</span>
          </div>
          {nodes.map((node) => (
            <button
              key={node.n}
              className="atlas-node"
              aria-pressed={node.active}
              aria-label={'Inspect ' + label(node.n) + ' · ' + osName(node.n)}
              title={label(node.n) + ' · ' + osName(node.n)}
              style={{ left: node.left, top: node.top, width: w }}
              onClick={() => pick(node.options[0])}
              onFocus={(e) => {
                if (!e.currentTarget.matches(':focus-visible')) return
                const top = y + node.top * scale
                const left = width / 2 + x + (node.left - width / 2) * scale
                if (top < 0 || top + 32 * scale > windowHeight || left < 0 || left + w * scale > width)
                  adjust(
                    scale,
                    (width / 2 - node.left - w / 2) * scale,
                    windowHeight / 2 - (node.top + 16) * scale,
                  )
              }}
            >
              <code>{layerId(node.n)}</code>
              <span>{layers[node.n].name}</span>
              {node.options.length > 1 && <sup>{node.options.length}</sup>}
            </button>
          ))}
          {!nodes.length && <p>No direct links in this direction.</p>}
        </div>
      </div>
      <div className="atlas-foot">
        <small>Drag to pan · Counts show bindings</small>
        <div className="atlas-tools">
          <button
            aria-label="Zoom out graph"
            disabled={scale <= fit * 0.8}
            onClick={() => zoom(scale - 0.2)}
          >
            <Minus size={15} />
          </button>
          <button aria-label="Reset graph zoom" onClick={() => move({ scale: 1, x: 0, y: 0 })}>
            {Math.round(scale * 100)}%
          </button>
          <button aria-label="Zoom in graph" disabled={scale >= 2.25} onClick={() => zoom(scale + 0.2)}>
            <Plus size={15} />
          </button>
          <button
            aria-label="Fit graph"
            title="Fit graph"
            onClick={() => move({ scale: fit, x: 0, y: 0 })}
          >
            <Focus size={16} />
          </button>
        </div>
      </div>
    </div>
  )
}

export function Graph({ base, layer, onLayer, onFrame }: AtlasProps) {
  const [direction, setDirection] = useState<{ layer: number; incoming: boolean }>()
  const [picked, pick] = useState<Link>()
  const [history, setHistory] = useState<number[]>([])
  const paths = useMemo(() => pathsFrom(links, base), [base])
  const outgoing = links.filter((l) => l.from === layer)
  const inbound = links.filter((l) => l.to === layer)
  const incoming =
    direction?.layer === layer ? direction.incoming : !outgoing.length && inbound.length > 0
  const branches: Branch[] = []
  for (const edge of incoming ? inbound : outgoing) {
    const n = incoming ? edge.from : edge.to
    let branch = branches.find((b) => b.n === n)
    if (!branch) {
      branch = { n, options: [] }
      branches.push(branch)
    }
    branch.options.push(edge)
  }
  branches.sort((a, b) => a.n - b.n)
  const branch =
    branches.find((b) => picked && b.options.includes(picked)) ??
    branches.find((b) => b.n !== layer) ??
    branches[0]
  const edge =
    picked && branch?.options.includes(picked)
      ? picked
      : incoming && direction?.layer !== layer
        ? undefined
        : branch?.options[0]
  const emit = useEffectEvent(onFrame)
  useEffect(() => {
    if (!edge) {
      emit(null)
      return
    }
    const from = edge.from
    const start = from % 32 < 7 ? from : osName(from) === osName(base) ? base : from >= 32 ? 32 : 0
    const active = stack(start, from)
    emit({
      layer: from,
      selected: edge.keys,
      held: [],
      status: routeName(edge) + ' · ' + positionNames(edge.keys),
      cells: positions.map((_, k) => resolve(active, k)),
      layerName: layers[from].name,
    })
  }, [edge, base, layer])
  const open = (i: number) => {
    if (i === layer) return
    setHistory((h) => [...h.slice(-15), layer])
    pick(undefined)
    setDirection(undefined)
    onLayer(i)
  }
  const path = paths.get(edge?.from ?? layer)
  const route = path && edge && edge.from !== edge.to ? [...path, edge] : path
  const missing = layers.flatMap((_, i) => (paths.has(i) ? [] : [i]))
  const combo = combos.find((c) => c.name === edge?.combo)
  return (
    <>
      <div className="atlas-line">
        <h2>
          <GitFork size={19} />
          Layer graph
        </h2>
        <button
          className="icon"
          aria-label="Previous graph layer"
          disabled={!history.length}
          onClick={() => {
            onLayer(history.at(-1)!)
            setHistory(history.slice(0, -1))
            pick(undefined)
            setDirection(undefined)
          }}
        >
          <ArrowLeft size={17} />
        </button>
        <FindLayer onPick={open} />
        <div className="atlas-tools">
          <button
            aria-pressed={!incoming}
            onClick={() => {
              setDirection({ layer, incoming: false })
              pick(undefined)
            }}
          >
            Outgoing {outgoing.length}
          </button>
          <button
            aria-pressed={incoming}
            onClick={() => {
              setDirection({ layer, incoming: true })
              pick(undefined)
            }}
          >
            Incoming {inbound.length}
          </button>
        </div>
      </div>
      <div className="atlas-columns">
        <Diagram
          key={layer + String(incoming)}
          layer={layer}
          branches={branches}
          chosen={edge}
          pick={pick}
          incoming={incoming}
        />
        <div className="atlas-info">
          {edge && branch ? (
            <>
              <small>
                {edge.combo ? 'Combo · ' : ''}
                {edge.kind} · {osName(edge.from)}
                {osName(edge.from) !== osName(edge.to) ? ' → ' + osName(edge.to) : ''}
              </small>
              <h3>{routeName(edge)}</h3>
              <div className="atlas-source">
                <strong>
                  {edge.combo ? comboLabel(edge.combo) : table[edge.from][edge.keys[0]].tap}
                </strong>
                <span>
                  {positionNames(edge.keys)}
                  {edge.ms !== undefined && ' · ' + edge.ms + ' ms'}
                </span>
                <code>{edge.raw}</code>
              </div>
              {branch.options.length > 1 && (
                <div className="atlas-variants">
                  {branch.options.map((candidate, i) => (
                    <button key={i} aria-pressed={candidate === edge} onClick={() => pick(candidate)}>
                      {positionNames(candidate.keys)}
                    </button>
                  ))}
                </div>
              )}
              <div className="atlas-line">
                {branch.n !== layer && (
                  <button className="primary" onClick={() => open(branch.n)}>
                    Open {layers[branch.n].name}
                    <ArrowRight size={15} />
                  </button>
                )}
                <a
                  href={
                    combo
                      ? source(includes + 'combos.dtsi', combo.line)
                      : source(layers[edge.from].file, layers[edge.from].line)
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  Source <ArrowUpRight size={14} />
                </a>
              </div>
            </>
          ) : branches.length ? (
            <>
              <small>Incoming links · {osName(layer)}</small>
              <h3>{label(layer)}</h3>
              <p>Select a source layer to highlight the keys that lead here.</p>
            </>
          ) : (
            <p>Try the other direction or find another layer.</p>
          )}
          <div className="atlas-route">
            <small>Path from {label(base)}</small>
            {route ? (
              <div>
                {[base, ...route.map((e) => e.to)].map((i, n) => (
                  <span key={n}>
                    {n > 0 && <ArrowRight size={12} />}
                    <button
                      title={n === 0 ? label(i) : positionNames(route[n - 1].keys)}
                      disabled={i === layer}
                      onClick={() => open(i)}
                    >
                      {label(i)}
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p>No path found in the visible bindings.</p>
            )}
          </div>
        </div>
      </div>
      <details className="atlas-notes">
        <summary>
          <CircleDashed size={15} />
          {missing.length} {missing.length === 1 ? 'layer' : 'layers'} with no known path from{' '}
          {label(base)}
        </summary>
        <p>
          These links come from declared bindings and scoped combos. Layer priority, releases,
          transparent keys and runtime macros can change which paths work on the keyboard.
        </p>
        <div className="atlas-variants">
          {missing.map((i) => (
            <button key={i} onClick={() => open(i)}>
              {label(i)} · {osName(i)}
            </button>
          ))}
        </div>
      </details>
    </>
  )
}
