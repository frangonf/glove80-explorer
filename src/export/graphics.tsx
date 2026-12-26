import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import Board, { centers, type Props } from '../Board'
import { glyphs, layers, positions, table, stack, layerId, type Guide } from '../model'

export type ExportProps = { guide: Guide; base: number }
export const width = 1920
export const height = 1080
const purple = '#6244d7'
const ink = '#201f36'
const muted = '#555978'
const rows = (ids: number[]) => ids.map((k) => positions[k].id).join(' + ')

// Keep hold legends tied to the key that activated a layer, even when
// the key's binding on the newly visible layer is completely different.
export function stepBoard(guide: Guide, base: number, i: number): Props {
  const { kind, keys, held, layer } = guide.steps[i]
  const legends: Record<number, string> = {}
  const glyph = guide.id.startsWith('glyph-') ? glyphs[Number(guide.id.slice(6))] : null
  if (glyph && kind === 'Tap' && keys[0] === glyph.key) legends[glyph.key] = glyph.glyph
  for (const k of held) legends[k] = table[base][k].tap
  if (kind === 'Hold' || kind === 'Release') for (const k of keys) legends[k] = table[base][k].tap
  return {
    base,
    layer,
    legends,
    held,
    holds: true,
    active: stack(layer % 32 < 7 ? layer : base, layer),
    selected: kind === 'Release' ? [] : keys,
    chord: kind === 'Chord' ? keys : [],
  }
}

function Label({
  text,
  x,
  y,
  size,
  limit,
  color = ink,
  weight = 550,
}: {
  text: string
  x: number
  y: number
  size: number
  limit: number
  color?: string
  weight?: number
}) {
  const length = Array.from(text).reduce(
    (sum, c) => sum + (/[A-Z]/.test(c) ? 0.77 : c.charCodeAt(0) > 127 ? 1.04 : 0.6),
    0,
  )
  return (
    <text
      x={x}
      y={y}
      fontSize={Math.min(size, limit / Math.max(1, length))}
      fill={color}
      fontWeight={weight}
    >
      {text}
    </text>
  )
}
export function wrap(text: string, limit: number) {
  const lines: string[] = []
  let current = ''
  for (const word of text.split(/\s+/)) {
    const candidate = current ? current + ' ' + word : word
    if (current && candidate.length > limit) {
      lines.push(current)
      current = word
    } else current = candidate
  }
  if (current) lines.push(current)
  return lines
}

export const frameLayout = { x: 535, y: 288, w: 1315 }
function Card({
  guide,
  base,
  index,
  video,
}: {
  guide: Guide
  base: number
  index: number
  video: boolean
}) {
  const step = guide.steps[index]
  const { kind, keys, held, layer } = step
  const w = video ? frameLayout.w : 1490
  const h = (w * 920) / 2020
  const x = video ? frameLayout.x : 652
  const y = video ? frameLayout.y : 390 + index * 792
  const left = video ? 88 : 120
  const accent = kind === 'Release' ? '#ad5910' : purple
  const lines = wrap(step.label, 19)
  return (
    <g>
      <rect
        x={video ? 52 : 72}
        y={y - 35}
        rx="29"
        width={video ? 1816 : 2096}
        height={h + 72}
        fill="white"
        stroke="#dedfee"
        strokeWidth="2"
      />
      <rect x={left} y={y + 23} rx="17" width="103" height="73" fill={accent} />
      <text x={left + 51} y={y + 75} fontWeight="720" textAnchor="middle" fill="white" fontSize="44">
        {layerId(index + 1)}
      </text>
      <Label
        x={left + 128}
        y={y + 72}
        text={kind}
        size={49}
        color={accent}
        weight={720}
        limit={x - left - 140}
      />
      <Label
        x={left}
        y={y + 173}
        text={'Layer ' + layerId(layer) + ' · ' + layers[layer].name}
        size={31}
        color={muted}
        limit={x - left - 9}
      />
      {lines.map((l, i) => (
        <Label
          key={i}
          x={left}
          y={y + 249 + i * Math.min(52, 142 / lines.length)}
          text={l}
          size={Math.min(43, 148 / lines.length)}
          limit={x - left - 9}
          weight={700}
        />
      ))}
      <Label x={left} y={y + h - 121} text={rows(keys)} size={29} color={muted} limit={x - left - 9} />
      <Label
        x={left}
        y={y + h - 42}
        text={
          held.length
            ? 'Keep holding  ' + rows(held)
            : kind === 'Release'
              ? 'Return to the base layer'
              : kind === 'Chord'
                ? 'Press together'
                : 'Step ' + (index + 1) + ' of ' + guide.steps.length
        }
        size={26}
        color={held.length ? '#126559' : muted}
        limit={x - left - 9}
      />
      <svg x={x} y={y} width={w} height={h}>
        <Board {...stepBoard(guide, base, index)} />
        {kind === 'Release' && (
          <svg viewBox="-55 -42 2020 920">
            {keys.map((k) => (
              <rect
                key={k}
                x="-48"
                y="-48"
                rx="14"
                width="96"
                height="96"
                fill="none"
                stroke="#c6721e"
                strokeWidth="8"
                strokeDasharray="12 7"
                transform={
                  'translate(' + centers[k].x + ' ' + centers[k].y + ') rotate(' + positions[k].rot + ')'
                }
              />
            ))}
          </svg>
        )}
      </svg>
    </g>
  )
}

// A single React tree gives every board its own gradient IDs. All styling
// needed for printing or drawing to a canvas lives inside the vector file.
export function Graphic({ guide, base, index }: { guide: Guide; base: number; index?: number }) {
  const video = index !== undefined
  const note = wrap(guide.note, 88)
  const w = video ? width : 2240
  const foot = video ? 1005 : 391 + guide.steps.length * 792
  const h = video ? height : foot + 179 + note.length * 42
  const inset = video ? 64 : 86
  return (
    <svg
      width={w}
      height={h}
      viewBox={'0 0 ' + w + ' ' + h}
      fontFamily="system-ui, sans-serif"
      fill={ink}
    >
      <title>{guide.title + ' · Glove80'}</title>
      <style>
        {
          '.cap text{letter-spacing:-.03em}.lit .travel,.held .travel{transform:translateY(3px) scale(.97)}'
        }
      </style>
      <rect width={w} height={h} fill="#f3f4fa" />
      <path d={'M0 0H' + w + 'V13H0Z'} fill={purple} />
      <Label
        text="GLOVE80   /   KEY GUIDE"
        x={inset}
        y={video ? 77 : 101}
        size={video ? 28 : 34}
        color={purple}
        weight={730}
        limit={700}
      />
      <text
        x={w - inset}
        y={video ? 77 : 101}
        fontSize={video ? 28 : 34}
        textAnchor="end"
        fill={muted}
        fontWeight="550"
      >
        {(base >= 32 ? 'Linux' : 'macOS') + '   ·   ' + layers[base].name}
      </text>
      <Label
        x={inset}
        y={video ? 168 : 220}
        text={guide.title}
        size={video ? 69 : 90}
        limit={w - 2 * inset}
        weight={760}
      />
      <Label
        x={inset}
        y={video ? 220 : 296}
        text={guide.subtitle}
        size={video ? 30 : 37}
        limit={w - 2 * inset}
        color={muted}
      />
      {video ? (
        <Card guide={guide} base={base} index={index} video />
      ) : (
        guide.steps.map((_, i) => <Card key={i} guide={guide} base={base} index={i} video={false} />)
      )}
      {[
        ['#795de6', 'Current action'],
        ['#83dec7', 'Keep held'],
        ['#c6721e', 'Release'],
      ].map(([color, label], i) => (
        <g key={label}>
          <rect x={inset + i * 340} y={foot - 25} width="29" height="29" rx="7" fill={color} />
          <text x={inset + 45 + i * 340} y={foot} fill={muted} fontSize="28" fontWeight="600">
            {label}
          </text>
        </g>
      ))}
      {video ? (
        <text x={w - inset} y={foot} textAnchor="end" fontSize="29" fill={muted}>
          {index + 1 + ' / ' + guide.steps.length}
        </text>
      ) : (
        note.map((l, i) => (
          <Label
            key={i}
            x={inset}
            y={foot + 92 + i * 42}
            size={33}
            text={l}
            color={muted}
            limit={w - 2 * inset}
          />
        ))
      )}
    </svg>
  )
}

export function vector(props: ExportProps, index?: number) {
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    flushSync(() => root.render(<Graphic {...props} index={index} />))
    const svg = host.querySelector('svg')
    if (!svg) throw new Error('Could not render the diagram.')
    return new Blob([new XMLSerializer().serializeToString(svg)], {
      type: 'image/svg+xml;charset=utf-8',
    })
  } finally {
    root.unmount()
  }
}
