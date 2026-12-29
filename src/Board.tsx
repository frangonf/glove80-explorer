import { useId, useRef, useLayoutEffect } from 'react'
import { layers, positions, resolve, rgb, stack, type Cell } from './model'
import type { LedFrame } from './lighting/frames'
import { caseEdges, caseStart, columnShift, type BodyColor } from './casePlan'
import './board.css'

// Work in hundredths of a key unit, preserving the firmware's arbitrary rotation pivots.
export const planWidth = 1910
export const centers = positions.map((p) => {
  const a = (p.rot * Math.PI) / 180,
    dx = p.x + p.w / 2 - p.rx,
    dy = p.y + p.h / 2 - p.ry
  return {
    x:
      Math.round((p.rx + dx * Math.cos(a) - dy * Math.sin(a)) * 100) + (p.id.startsWith('RH') ? 110 : 0),
    y: Math.round((p.ry + dx * Math.sin(a) + dy * Math.cos(a)) * 100),
  }
})
// Keep firmware distances for analysis. Stagger the drawn columns like the
// replica while retaining a full pitch between rows for readable labels.
export const boardCenters = centers.map(({ x, y }, k) => {
  if (positions[k].rot) return { x, y }
  const column = Math.floor(Math.min(x, planWidth - x) / 100)
  return { x, y: y + Math.round(100 * columnShift[column]) - (column < 2 ? 50 : 0) }
})

export function keyTransform(k: number) {
  const { x, y } = boardCenters[k]
  return `translate(${x} ${y}) rotate(${positions[k].rot})`
}

const shell =
  'M' +
  caseStart.join(' ') +
  caseEdges.map((edge) => (edge.length === 2 ? 'L' : 'C') + edge.join(' ')).join('') +
  'Z'

const finishes = {
  White: {
    plate: ['#ffffff', '#e3e4ea', '#bfc1cb', '#e4e5e9', '#fafafa', '#dedfe6'],
    rim: ['#fff', '#c2c4cd', '#fdfdfd', '#a8abb6'],
    base: ['#b2b4be', '#858897', '#c7c9d2'],
    seam: '#797d8a',
    socket: '#535560',
  },
  Black: {
    plate: ['#555863', '#393b45', '#272932', '#333640', '#424550', '#30313a'],
    rim: ['#898c95', '#34363e', '#696b76', '#24252d'],
    base: ['#282a33', '#15161b', '#33353d'],
    seam: '#101116',
    socket: '#101116',
  },
}
const tones = {
  face: ['#fff', '#f8f8fb', '#ebecf1'],
  edge: ['#9a9ca9', '#e1e2ea', '#d6d7dc', '#a5a9b5', '#787b8b'],
  tint: ['#f3f1ff', '#e7e4ff', '#d8d2ff'],
  dark: ['#e9ebf1', '#e1e3eb', '#d3d5df'],
  candidate: ['#c97b32', '#a45a1e', '#8d451a'],
  down: ['#9384ff', '#735cf5', '#6245e0'],
  held: ['#b8f5e4', '#92e9d4', '#69d9c1'],
  off: ['#d7d9de', '#c7cad2', '#b9bec7'],
}
export type Props = {
  body?: BodyColor
  layerStack?: { id: number; name: string; keys: string[] }[]
  onLayerPick?: (n: number) => void
  hands?: boolean
  cells?: Cell[]
  colors?: string[]
  layerName?: string
  base: number
  layer: number
  holds?: boolean
  lights?: boolean
  ledFrame?: LedFrame
  onLighting?: () => void
  active?: number[]
  selected?: number[]
  possible?: number[]
  held?: number[]
  chord?: number[]
  diff?: number[]
  hint?: number[]
  raw?: boolean
  legends?: Record<number, string>
  onInspect?: (key: number) => void
  onHover?: (key: number | null) => void
  onPress?: (key: number, pointer: number) => void
  onRelease?: (pointer: number, cancelled?: boolean) => void
}
function size(text: string) {
  const len = Array.from(text).length
  return len <= 1
    ? 34
    : len === 2
      ? 26
      : len === 3
        ? 22
        : len === 4
          ? 19
          : len === 5
            ? 17
            : Math.max(12, 86 / len)
}
export default function Board({
  body = 'White',
  cells: providedCells,
  colors,
  ledFrame,
  layerName,
  base,
  layer,
  holds,
  lights,
  active,
  selected = [],
  possible = [],
  held = [],
  chord = [],
  diff,
  hint = [],
  raw,
  legends = {},
  onInspect,
  onHover,
  onPress,
  onRelease,
}: Props) {
  const uid = useId().replaceAll(':', '')
  const focus = useRef(0)
  const svg = useRef<SVGSVGElement>(null)
  useLayoutEffect(() => {
    if (!ledFrame || !svg.current) return
    const keys = svg.current.querySelectorAll<SVGGElement>('.cap')
    const last: string[] = []
    const stop = ledFrame((frame) => {
      keys.forEach((g, k) => {
        const led = frame[k]
        if (led === last[k]) return
        last[k] = led
        g.style.setProperty('--key-led', led === '#000000' ? 'transparent' : led)
      })
    })
    return () => {
      stop()
      keys.forEach((g) => g.style.removeProperty('--key-led'))
    }
  }, [ledFrame])
  const cells = providedCells ?? positions.map((_, k) => resolve(active || stack(base, layer), k))
  const { plate, rim, base: underside, seam, socket } = finishes[body]
  const paint = (name: string) => 'url(#' + uid + name + ')'
  function move(k: number, code: string, el: SVGGElement) {
    const { x, y } = boardCenters[k]
    const horizontal = code === 'ArrowRight' || code === 'ArrowLeft'
    const inc = code === 'ArrowRight' || code === 'ArrowDown' ? 1 : -1
    let best = Infinity,
      index = k
    boardCenters.forEach((p, i) => {
      const distance = inc * (horizontal ? p.x - x : p.y - y)
      const offset = Math.abs(horizontal ? p.y - y : p.x - x)
      const score = distance + offset * 2.7
      if (distance > 24 && score < best) {
        best = score
        index = i
      }
    })
    const next = el.ownerSVGElement?.querySelector<SVGGElement>('[data-pos="' + index + '"]')
    next?.focus()
  }
  return (
    <svg
      ref={svg}
      className="board"
      viewBox="-55 -42 2020 920"
      role={onInspect ? 'group' : 'img'}
      aria-label={'Glove80 · ' + (layerName ?? layers[layer]?.name ?? layer)}
    >
      <defs>
        {Object.entries({ ...tones, plate, rim, underside }).map(([name, colors]) => (
          <linearGradient key={name} id={uid + name} x2="0" y2="100%">
            {colors.map((color, i) => (
              <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />
            ))}
          </linearGradient>
        ))}
        <radialGradient id={uid + 'well'} cx="34%" cy="44%" r="53%">
          <stop stopColor="#141829" stopOpacity=".22" />
          <stop offset="1" stopColor="#141829" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={uid + 'scoop'} cx="50%" cy="80%" r="80%">
          <stop stopColor="#ffffff" stopOpacity=".4" />
          <stop offset=".75" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#818796" stopOpacity=".09" />
        </radialGradient>
      </defs>
      {[false, true].map((right) => (
        <g key={String(right)} transform={right ? 'translate(' + planWidth + ' 0) scale(-1 1)' : ''}>
          <g transform="scale(100)" strokeLinejoin="round">
            <path
              d={shell}
              transform="translate(0 .11)"
              fill={paint('underside')}
              stroke={seam}
              strokeWidth=".085"
            />
            <path d={shell} transform="translate(0 .065)" fill={seam} stroke={seam} strokeWidth=".09" />
            <path d={shell} fill={paint('plate')} stroke={paint('rim')} strokeWidth=".096" />
            <path d={shell} fill={paint('well')} stroke="white" strokeOpacity=".33" strokeWidth=".012" />
          </g>
        </g>
      ))}
      {cells.map((c: Cell, k) => {
        const p = positions[k],
          { y } = boardCenters[k]
        const inherited = c.layer !== layer,
          off = c.raw === '&none',
          isHeld = held.includes(k),
          definite = selected.includes(k) || chord.includes(k),
          candidate = !definite && !isHeld && possible.includes(k),
          lit = definite || candidate,
          changed = diff?.includes(k)
        const rgbColor = lights && (providedCells ? colors?.[k] : rgb[layer]?.[k])
        const hasRGB = rgbColor && rgbColor !== '#000000'
        const tap = legends[k] || (raw ? p.id.slice(3) : c.tap)
        const sub = raw ? p.id.slice(0, 2) : holds && !legends[k] && c.hold
        const isThumb = p.rot !== 0
        const shade = candidate
          ? 'candidate'
          : lit
            ? 'down'
            : isHeld
              ? 'held'
              : changed || hint.includes(k)
                ? 'tint'
                : off
                  ? 'off'
                  : isThumb || k === 64 || k === 79
                    ? 'tint'
                    : k < 10 || c.raw.startsWith('&mo ')
                      ? 'dark'
                      : 'face'
        // Higher rows tilt toward the home row, exposing the back of the switch.
        const tilt = isThumb ? 0 : Math.round((350 - y) / 55)
        const ty = sub ? -1 : 10
        const dish = { x: -41, y: -41 + tilt / 2, width: 82, height: 78, rx: 10 }
        return (
          <g
            key={k}
            transform={keyTransform(k)}
            data-pos={k}
            className={
              'cap ' +
              (lit ? 'lit ' : '') +
              (isHeld ? 'held ' : '') +
              (diff && !changed && !lit ? 'unchanged ' : '')
            }
            role={onInspect ? 'button' : undefined}
            tabIndex={onInspect ? (focus.current === k ? 0 : -1) : undefined}
            aria-label={
              p.id +
              ' · ' +
              tap +
              (sub ? ' ' + sub : '') +
              ' · ' +
              c.detail +
              (candidate ? ' · possible match' : '')
            }
            aria-pressed={onInspect ? lit || isHeld : undefined}
            onPointerEnter={(e) => {
              if (e.pointerType === 'mouse') onHover?.(k)
            }}
            onPointerLeave={() => onHover?.(null)}
            onPointerDown={(e) => {
              if (onPress && e.button === 0) {
                e.currentTarget.setPointerCapture(e.pointerId)
                onPress(k, e.pointerId)
              }
            }}
            onLostPointerCapture={(e) => onRelease?.(e.pointerId, true)}
            onPointerUp={(e) => onRelease?.(e.pointerId)}
            onPointerCancel={(e) => onRelease?.(e.pointerId, true)}
            onClick={(e) => {
              if (!onPress || !e.detail) onInspect?.(k)
            }}
            onFocus={(e) => {
              if (!onInspect) return
              e.currentTarget.ownerSVGElement
                ?.querySelector('[tabindex="0"]')
                ?.setAttribute('tabindex', '-1')
              focus.current = k
              e.currentTarget.setAttribute('tabindex', '0')
              if (e.currentTarget.matches(':focus-visible')) onHover?.(k)
            }}
            onBlur={() => onHover?.(null)}
            onKeyDown={(e) => {
              if (!onInspect) return
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onInspect(k)
              }
              if (e.key.startsWith('Arrow')) {
                e.preventDefault()
                move(k, e.key, e.currentTarget)
              }
            }}
          >
            <rect x="-45" y="-44" width="94" height="96" rx="12" fill="#12152a" opacity=".23" />
            <rect
              x="-46"
              y={-46 - tilt}
              width="92"
              height="94"
              rx="11"
              fill={hasRGB ? rgbColor : changed ? '#886af7' : socket}
            />
            {ledFrame && <rect x="-49" y="-48" width="98" height="98" rx="14" fill="var(--key-led)" />}
            <g className="travel">
              <rect
                x="-45"
                y={-45 - tilt / 2}
                width="90"
                height="91"
                rx="11"
                fill={paint('edge')}
                stroke={hasRGB ? rgbColor : lit ? '#b9abff' : isHeld ? '#00bc94' : '#f3f3fb'}
                strokeWidth={hasRGB ? 6 : 1}
              />
              <rect
                x="-42"
                y={-42 + tilt / 2}
                width="84"
                height="80"
                rx="10"
                fill={paint(shade)}
                stroke={lit ? '#baaaff' : off ? '#a9adb8' : 'white'}
                strokeWidth="1.5"
              />
              <rect {...dish} fill={paint('scoop')} />
              {ledFrame && (
                <>
                  <rect
                    x="-46"
                    y="-46"
                    width="92"
                    height="93"
                    rx="12"
                    stroke="var(--key-led)"
                    strokeWidth="5"
                    fill="none"
                  />
                  {!lit && !isHeld && <rect {...dish} fill="var(--key-led)" opacity=".28" />}
                </>
              )}
              {hasRGB && <rect {...dish} fill={rgbColor} opacity=".35" />}
              {(inherited || changed || hint.includes(k)) && (
                <circle
                  cx="34"
                  cy="-34"
                  r="4"
                  fill={changed || hint.includes(k) ? '#6047eb' : '#767e90'}
                />
              )}
              <text
                textAnchor="middle"
                y={ty}
                fontSize={size(tap)}
                fontWeight={tap.length === 1 ? 555 : 620}
                fill={lit ? '#fff' : off ? '#636876' : '#222534'}
              >
                {tap}
                {sub ? ' ' : ''}
              </text>
              {sub && (
                <text
                  textAnchor="middle"
                  y="24"
                  fontWeight="640"
                  fontSize={Math.min(17, 125 / sub.length)}
                  fill={lit ? '#fff' : isHeld ? '#124a42' : '#5945ae'}
                >
                  {sub}
                </text>
              )}
              {(k === 38 || k === 41) && (
                <path
                  d="M-11 34h22"
                  stroke={lit ? '#bbaeff' : '#b8bcc9'}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              )}
            </g>
            <rect
              className="focus"
              x="-47"
              y="-47"
              width="94"
              height="95"
              rx="12"
              strokeWidth="5"
              fill="none"
            />
          </g>
        )
      })}
      {chord.length > 1 && (
        <g style={{ pointerEvents: 'none' }}>
          {[...chord].slice(1).map((k, i) => {
            const a = boardCenters[chord[i]],
              b = boardCenters[k]
            return (
              <path
                key={k}
                d={
                  'M' +
                  a.x +
                  ' ' +
                  (a.y - 22) +
                  ' Q' +
                  (a.x + b.x) / 2 +
                  ' ' +
                  (Math.min(a.y, b.y) - 80) +
                  ' ' +
                  b.x +
                  ' ' +
                  (b.y - 22)
                }
                fill="none"
                stroke="#ffc65c"
                strokeWidth="8"
                strokeLinecap="round"
              />
            )
          })}
        </g>
      )}
    </svg>
  )
}
