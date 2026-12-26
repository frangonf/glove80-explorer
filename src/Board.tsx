import { useId, useRef, useLayoutEffect } from 'react'
import { layers, positions, resolve, rgb, stack, type Cell } from './model'
import type { LedFrame } from './lighting/frames'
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
const shell =
  'M-17 84Q-17 39 22 36L161 36Q178 36 189 14Q201 -17 235 -17H470Q517 -17 517 26V58Q517 83 540 83H578Q617 83 617 123V411Q617 450 650 464C766 520 850 603 895 716Q902 735 887 752L745 839Q720 854 702 826Q634 706 527 674Q475 659 377 664L23 668Q-17 668 -17 625Z'
const inner =
  'M-5 80Q-5 46 23 46H170Q187 46 197 18Q205 -6 234 -6H477Q505 -6 505 23V74Q505 95 525 95H579Q605 95 605 120V432Q605 458 638 478C741 530 835 610 881 716Q888 731 878 740L737 828Q721 840 709 817Q632 678 478 657L20 656Q-5 656 -5 630Z'
const tones = {
  shell: ['#686973', '#383940', '#27292e', '#47484f'],
  rim: ['#d4d7de', '#444852', '#8c8f95'],
  face: ['#fff', '#f8f8fb', '#ebecf1'],
  edge: ['#fdfdff', '#d6d7dc', '#babdc6', '#a5a9b5'],
  tint: ['#f3f1ff', '#e7e4ff', '#d8d2ff'],
  dark: ['#e9ebf1', '#e1e3eb', '#d3d5df'],
  candidate: ['#c97b32', '#a45a1e', '#8d451a'],
  down: ['#9384ff', '#735cf5', '#6245e0'],
  held: ['#b8f5e4', '#92e9d4', '#69d9c1'],
  off: ['#d7d9de', '#c7cad2', '#b9bec7'],
}
export type Props = {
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
  const paint = (name: string) => 'url(#' + uid + name + ')'
  function move(k: number, code: string, el: SVGGElement) {
    const { x, y } = centers[k]
    const horizontal = code === 'ArrowRight' || code === 'ArrowLeft'
    const inc = code === 'ArrowRight' || code === 'ArrowDown' ? 1 : -1
    let best = Infinity,
      index = k
    centers.forEach((p, i) => {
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
        {Object.entries(tones).map(([name, colors]) => (
          <linearGradient key={name} id={uid + name} x2="0" y2="100%">
            {colors.map((color, i) => (
              <stop key={i} offset={i / (colors.length - 1)} stopColor={color} />
            ))}
          </linearGradient>
        ))}
        <radialGradient id={uid + 'scoop'} cx="50%" cy="80%" r="80%">
          <stop stopColor="#ffffff" stopOpacity=".4" />
          <stop offset=".75" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#818796" stopOpacity=".09" />
        </radialGradient>
      </defs>
      {[false, true].map((right) => (
        <g key={String(right)} transform={right ? 'translate(' + planWidth + ' 0) scale(-1 1)' : ''}>
          <path d={shell} fill="#17181e" transform="translate(0 11)" />
          <path d={shell} fill={paint('shell')} stroke="#17181c" strokeWidth="3" />
          <path d={shell} fill="none" stroke={paint('rim')} strokeWidth="2" />
          <path d={inner} fill="#1e2026" stroke="#131419" strokeWidth="3" />
        </g>
      ))}
      {cells.map((c: Cell, k) => {
        const p = positions[k],
          { x, y } = centers[k]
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
        const ty = sub ? -1 : 10
        const angle = p.rot
        return (
          <g
            key={k}
            transform={'translate(' + x + ' ' + y + ') rotate(' + angle + ')'}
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
            <rect
              x="-49"
              y="-48"
              width="98"
              height="98"
              rx="14"
              fill={hasRGB ? rgbColor : changed ? '#886af7' : '#101116'}
            />
            {ledFrame && <rect x="-49" y="-48" width="98" height="98" rx="14" fill="var(--key-led)" />}
            <g className="travel">
              <rect
                x="-47"
                y="-47"
                width="94"
                height="95"
                rx="13"
                fill={paint('edge')}
                stroke={hasRGB ? rgbColor : lit ? '#b9abff' : isHeld ? '#00bc94' : '#f3f3fb'}
                strokeWidth={hasRGB ? 6 : 1}
              />
              <rect
                x="-44"
                y="-45"
                width="88"
                height="84"
                rx="12"
                fill={paint(shade)}
                stroke={lit ? '#baaaff' : off ? '#a9adb8' : 'white'}
                strokeWidth="1.5"
              />
              <rect x="-43" y="-44" width="86" height="82" rx="11" fill={paint('scoop')} />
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
                  {!lit && !isHeld && (
                    <rect
                      x="-43"
                      y="-44"
                      width="86"
                      height="82"
                      rx="11"
                      fill="var(--key-led)"
                      opacity=".28"
                    />
                  )}
                </>
              )}
              {hasRGB && (
                <rect x="-43" y="-44" width="86" height="82" rx="11" fill={rgbColor} opacity=".35" />
              )}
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
            const a = centers[chord[i]],
              b = centers[k]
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
