import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { RotateCcw, Orbit, Hand, Layers3, PanelBottom } from 'lucide-react'
import Board, { type Props } from './Board'
import { layers, positions } from './model'
import { faces } from './replica/key'
import { angles, type Angle, createView } from './replica/view'
import './replica.css'

type ReplicaProps = Props & { dark?: boolean; zoom?: number; hand?: number }
type Gesture = { key: number | null; x: number; y: number; drag: boolean; pan: boolean }

export default function Replica(props: ReplicaProps) {
  const { dark = false, zoom = 100, hand = 0, onPress, onRelease, onInspect, onHover } = props
  const camera = useRef<ReturnType<typeof createView> | null>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const buttons = useRef<HTMLDivElement>(null)
  const gestures = useRef(new Map<number, Gesture>())
  const release = useRef(onRelease)
  const [unavailable, setUnavailable] = useState(false)
  const [initial] = useState(() => new URLSearchParams(location.search))
  const [rests, setRests] = useState(initial.get('rests') === '1')
  const [expanded, setExpanded] = useState(initial.get('explode') === '1')
  const [angle, setAngle] = useState<Angle | 'Custom'>(
    () => angles.find((a) => a.toLowerCase() === initial.get('camera')) ?? 'Perspective',
  )
  const [pan, setPan] = useState(false)
  const [focus, setFocus] = useState(0)
  const visible = (k: number) => !hand || positions[k].id.startsWith(hand === 1 ? 'LH' : 'RH')
  const labels = faces(props)
  const current = visible(focus) ? focus : positions.findIndex((_, k) => visible(k))
  useLayoutEffect(() => {
    const el = canvas.current
    if (!el || !buttons.current) return
    const context = el.getContext('webgl2', { alpha: true, antialias: true })
    if (!context) {
      setUnavailable(true)
      return
    }
    let view: ReturnType<typeof createView>
    try {
      view = createView(el, context, buttons.current)
    } catch (error) {
      console.warn('3D preview unavailable', error)
      setUnavailable(true)
      return
    }
    camera.current = view
    function lost() {
      setUnavailable(true)
    }
    el.addEventListener('webglcontextlost', lost)
    return () => {
      el.removeEventListener('webglcontextlost', lost)
      for (const [id, g] of gestures.current) if (!g.drag && g.key !== null) release.current?.(id, true)
      gestures.current.clear()
      view.dispose()
      camera.current = null
    }
  }, [unavailable])
  useLayoutEffect(() => {
    release.current = onRelease
    camera.current?.update({ dark, zoom, hand, rests, expanded }, labels)
  })
  useLayoutEffect(() => {
    if (angle !== 'Custom') camera.current?.orient(angle)
  }, [angle])
  useLayoutEffect(() => {
    // Store only reproducible model presets, never an imported file or its title.
    const url = new URL(location.href)
    const q = url.searchParams
    if (angle === 'Perspective' || angle === 'Custom') q.delete('camera')
    else q.set('camera', angle.toLowerCase())
    if (rests) q.set('rests', '1')
    else q.delete('rests')
    if (expanded) q.set('explode', '1')
    else q.delete('explode')
    if (url.href !== location.href) history.replaceState(null, '', url.href)
  }, [angle, rests, expanded])
  if (unavailable)
    return (
      <div
        className={'replica-fallback board-wrap hand-' + hand}
        data-zoomed={zoom > 100}
        style={{ width: hand ? '100%' : zoom + '%' }}
      >
        <p role="status">WebGL 2 is unavailable. Showing the interactive 2D layout.</p>
        <Board {...props} />
      </div>
    )
  function hover(k: number | null) {
    camera.current?.hover(k)
    onHover?.(k)
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 && e.button !== 1) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const key = camera.current?.pick(e.clientX, e.clientY) ?? null
    gestures.current.set(e.pointerId, {
      key,
      x: e.clientX,
      y: e.clientY,
      drag: false,
      pan: pan || e.shiftKey || e.button === 1,
    })
    if (key !== null) {
      camera.current?.press(key, true)
      onPress?.(key, e.pointerId)
    }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const gesture = gestures.current.get(e.pointerId)
    if (!gesture) {
      if (e.pointerType !== 'mouse') return
      const k = camera.current?.pick(e.clientX, e.clientY) ?? null
      hover(k)
      e.currentTarget.style.cursor = k === null ? 'grab' : 'pointer'
      return
    }
    const dx = e.clientX - gesture.x,
      dy = e.clientY - gesture.y
    if (!gesture.drag) {
      if (Math.hypot(dx, dy) < 6) return
      gesture.drag = true
      if (!gesture.pan) setAngle('Custom')
      if (gesture.key !== null) {
        camera.current?.press(gesture.key, false)
        onRelease?.(e.pointerId, true)
      }
      hover(null)
      e.currentTarget.style.cursor = 'grabbing'
    }
    camera.current?.move(dx, dy, gesture.pan)
    gesture.x = e.clientX
    gesture.y = e.clientY
  }
  function stop(e: PointerEvent<HTMLDivElement>, cancelled = false) {
    const gesture = gestures.current.get(e.pointerId)
    gestures.current.delete(e.pointerId)
    if (!gesture) return
    e.currentTarget.style.cursor = 'grab'
    if (gesture.key !== null && !gesture.drag) {
      camera.current?.press(gesture.key, false)
      if (onPress) onRelease?.(e.pointerId, cancelled)
      else if (!cancelled) onInspect?.(gesture.key)
    }
  }
  function navigate(k: number, code: string) {
    const keys = buttons.current!.querySelectorAll('button')
    const origin = keys[k].getBoundingClientRect()
    const horizontal = code === 'ArrowLeft' || code === 'ArrowRight'
    const direction = code === 'ArrowLeft' || code === 'ArrowUp' ? -1 : 1
    let best = Infinity,
      index = k
    keys.forEach((key, i) => {
      if (!visible(i)) return
      const p = key.getBoundingClientRect()
      const dx = p.x - origin.x,
        dy = p.y - origin.y
      const d = direction * (horizontal ? dx : dy)
      const score = d + Math.abs(horizontal ? dy : dx) * 2.7
      if (d > 2 && score < best) {
        best = score
        index = i
      }
    })
    keys[index].focus({ preventScroll: true })
  }
  return (
    <div
      className={'replica hand-' + hand}
      role="group"
      aria-label={'3D Glove80 · ' + (props.layerName ?? layers[props.layer]?.name ?? props.layer)}
    >
      <div
        className="replica-stage"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={(e) => stop(e)}
        onLostPointerCapture={(e) => stop(e, true)}
        onPointerCancel={(e) => stop(e, true)}
        onPointerLeave={() => hover(null)}
      >
        <canvas ref={canvas} aria-hidden="true" />
        <div className="replica-keys" ref={buttons}>
          {labels.map((face, k) => (
            <button
              key={k}
              type="button"
              data-pos={k}
              hidden={!visible(k)}
              aria-label={face.description}
              aria-pressed={face.lit || face.held}
              tabIndex={current === k ? 0 : -1}
              onClick={(e) => {
                if (!e.detail) onInspect?.(k)
              }}
              onFocus={(e) => {
                setFocus(k)
                if (e.currentTarget.matches(':focus-visible')) {
                  if (angle === 'Underside') setAngle('Top')
                  camera.current?.reveal(k)
                  hover(k)
                }
              }}
              onBlur={() => hover(null)}
              onKeyDown={(e) => {
                if (e.key.startsWith('Arrow')) {
                  e.preventDefault()
                  navigate(k, e.key)
                }
              }}
            />
          ))}
        </div>
      </div>
      <div className="replica-tools replica-model">
        <button
          type="button"
          aria-label="Palm rests"
          title="Palm rests"
          aria-pressed={rests}
          onClick={() => setRests(!rests)}
        >
          <PanelBottom />
          <span>Palm rests</span>
        </button>
        <button
          type="button"
          aria-label="Exploded view"
          title="Exploded view"
          aria-pressed={expanded}
          onClick={() => {
            setExpanded(!expanded)
            setAngle('Perspective')
          }}
        >
          <Layers3 />
          <span>Explode</span>
        </button>
      </div>
      <div className="replica-tools">
        <select
          aria-label="Camera angle"
          value={angle}
          onChange={(e) => setAngle(e.target.value as Angle)}
        >
          {angle === 'Custom' && <option disabled>Custom</option>}
          {angles.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <button
          type="button"
          aria-label="Orbit or Pan camera"
          aria-pressed={pan}
          title={pan ? 'Drag to pan. Click to orbit' : 'Drag to orbit. Click to pan or hold Shift'}
          onClick={() => setPan(!pan)}
        >
          {pan ? <Hand /> : <Orbit />}
          <span>{pan ? 'Pan' : 'Orbit'}</span>
        </button>
        <button
          type="button"
          aria-label="Reset camera"
          title="Reset camera"
          onClick={() => {
            setPan(false)
            camera.current?.orient('Perspective')
            setAngle('Perspective')
          }}
        >
          <RotateCcw />
        </button>
      </div>
    </div>
  )
}
