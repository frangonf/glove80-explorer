import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import {
  RotateCcw,
  Orbit,
  Hand,
  Layers3,
  PanelBottom,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
} from 'lucide-react'
import { BodyPicker, type Appearance } from './BodyPicker'
import Board, { type Props } from './Board'
import { layers, positions } from './model'
import { faces } from './replica/key'
import { angles, type Angle, createView } from './replica/view'
import { ModelSettings } from './replica/Settings'
import { defaults, type Setup } from './replica/setup'
import { pageFor, pageSize } from './replica/layerStack'
import './replica.css'

type ReplicaProps = Props & Appearance & { dark?: boolean; zoom?: number; hand?: number }
type Gesture = {
  layer: number | null
  key: number | null
  x: number
  y: number
  drag: boolean
  pan: boolean
}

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
  const [setup, setSetup] = useState<Setup>(() => ({
    ...defaults,
    hands: initial.get('hands') === '1',
    follow: initial.get('follow') === '1',
  }))
  const [requested, setPage] = useState<number | null>(null)
  const layersAvailable = props.layerStack ?? []
  const last = Math.max(0, Math.ceil(layersAvailable.length / pageSize) - 1)
  const page = Math.min(requested ?? 0, last)
  const stacking = requested !== null && !!layersAvailable.length
  const sheets = stacking ? layersAvailable.slice(page * pageSize, page * pageSize + pageSize) : []
  const labels = faces(props, setup)
  const held = props.held ?? []
  const selected = Array.from(new Set([...(props.selected ?? []), ...(props.chord ?? [])]))
  const forceHands = !!props.hands
  useLayoutEffect(() => {
    if (forceHands) {
      setExpanded(false)
      setPage(null)
      setAngle('Perspective')
    }
  }, [forceHands])
  function selectLayer(id: number) {
    setPage(null)
    props.onLayerPick?.(id)
  }
  function stopFollowing() {
    if (setup.follow) setSetup((s) => ({ ...s, follow: false }))
  }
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
    camera.current?.update(
      {
        ...setup,
        body: props.body,
        hands: forceHands || setup.hands,
        dark,
        zoom,
        hand,
        rests,
        expanded,
        layer: props.layer,
        selected,
        held,
        layers: sheets,
      },
      labels,
    )
  })
  useLayoutEffect(() => {
    const view = camera.current
    if (!view || unavailable || !props.ledFrame) return
    const unsubscribe = props.ledFrame(view.illuminate)
    return () => {
      unsubscribe()
      view.illuminate()
    }
  }, [props.ledFrame, unavailable])
  useLayoutEffect(() => {
    if (angle !== 'Custom' && !stacking) camera.current?.orient(angle)
  }, [angle, stacking])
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
    if (setup.hands) q.set('hands', '1')
    else q.delete('hands')
    if (setup.follow) q.set('follow', '1')
    else q.delete('follow')
    if (url.href !== location.href) history.replaceState(null, '', url.href)
  }, [angle, rests, expanded, setup.hands, setup.follow])
  if (unavailable)
    return (
      <div
        className={'replica-fallback board-wrap hand-' + hand}
        data-zoomed={zoom > 100}
        style={{ width: hand ? '100%' : zoom + '%' }}
      >
        <p role="status">WebGL 2 is unavailable. Showing the interactive 2D layout.</p>
        <Board {...props} />
        <BodyPicker body={props.body} setBody={props.setBody} />
      </div>
    )
  function hover(k: number | null) {
    camera.current?.hover(k)
    onHover?.(k)
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 && e.button !== 1) return
    e.currentTarget.setPointerCapture(e.pointerId)
    const key = stacking ? null : (camera.current?.pick(e.clientX, e.clientY) ?? null)
    const layer = stacking ? (camera.current?.layerAt(e.clientX, e.clientY) ?? null) : null
    gestures.current.set(e.pointerId, {
      key,
      layer,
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
      if (stacking) {
        const id = camera.current?.layerAt(e.clientX, e.clientY) ?? null
        camera.current?.highlight(id)
        e.currentTarget.style.cursor = id === null ? 'grab' : 'pointer'
        return
      }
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
      if (!stacking) {
        if (!gesture.pan) setAngle('Custom')
        stopFollowing()
      }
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
    if (!gesture.drag && !cancelled && gesture.layer !== null) selectLayer(gesture.layer)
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
        onPointerLeave={() => {
          hover(null)
          camera.current?.highlight(null)
        }}
      >
        <canvas ref={canvas} aria-hidden="true" />
        <div className="replica-keys" ref={buttons}>
          {stacking
            ? sheets.map((l) => (
                <button
                  type="button"
                  key={l.id}
                  data-layer={l.id}
                  aria-label={'Open layer ' + l.id + ' ' + l.name}
                  aria-pressed={props.layer === l.id}
                  onFocus={() => camera.current?.highlight(l.id)}
                  onBlur={() => camera.current?.highlight(null)}
                  onClick={(e) => {
                    if (!e.detail) selectLayer(l.id)
                  }}
                />
              ))
            : labels.map((face, k) => (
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
      {stacking ? (
        <div className="replica-tools replica-pager">
          <button type="button" aria-label="Back to keyboard" onClick={() => setPage(null)}>
            <ArrowLeft />
            Keyboard
          </button>
          <button
            type="button"
            aria-label="Previous layers"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </button>
          <select aria-label="Layer stack page" value={page} onChange={(e) => setPage(+e.target.value)}>
            {Array.from({ length: last + 1 }, (_, i) => (
              <option key={i} value={i}>
                {i * pageSize + 1}–{Math.min((i + 1) * pageSize, layersAvailable.length)} of{' '}
                {layersAvailable.length}
              </option>
            ))}
          </select>
          <button
            type="button"
            aria-label="Next layers"
            disabled={page === last}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      ) : (
        <>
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
              <span>Exploded view</span>
            </button>
            <ModelSettings
              value={setup}
              body={props.body}
              setBody={props.setBody}
              forcedHands={forceHands}
              simulated={!!props.ledFrame}
              onLighting={props.onLighting}
              change={(s) => {
                setSetup(s)
                if (s.hands && !setup.hands && expanded) setExpanded(false)
                if (s.follow && !setup.follow) {
                  setPan(false)
                  setAngle('Perspective')
                  camera.current?.orient('Perspective')
                }
              }}
              layerCount={layersAvailable.length}
              showStack={
                props.onLayerPick && layersAvailable.length
                  ? () => {
                      setExpanded(false)
                      setPan(false)
                      setAngle('Perspective')
                      setPage(pageFor(layersAvailable, props.layer))
                      hover(null)
                    }
                  : undefined
              }
            />
          </div>
          <div className="replica-tools">
            <select
              aria-label="Camera angle"
              value={angle}
              onChange={(e) => {
                stopFollowing()
                setAngle(e.target.value as Angle)
              }}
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
                stopFollowing()
                camera.current?.orient('Perspective')
                setAngle('Perspective')
              }}
            >
              <RotateCcw />
            </button>
          </div>
        </>
      )}
    </div>
  )
}
