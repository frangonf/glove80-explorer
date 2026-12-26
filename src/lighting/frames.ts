import { displayColor, pixels } from './engine'
import { statusFrame } from './status'
import type { Lighting, LightingMaps } from './types'

export type Phase = { mode: string; step: number }
export type LedFrame = (draw: (colors: string[]) => void) => () => void
export const animated = (s: Lighting) =>
  s.effect === 'Breathe' || s.effect === 'Spectrum' || s.effect === 'Swirl'

// Advance the physical strip clock independently of the React tree. Adjusting
// brightness or changing the viewport must not restart a moving rainbow.
export function stream(
  s: Lighting,
  maps: LightingMaps | undefined,
  layer: number,
  active: number[],
  phase: Phase,
  paused: boolean,
  status: number | null,
  draw: (colors: string[]) => void,
) {
  const mode = s.on ? (s.effect === 'Layer' ? 'Layer' + layer : s.effect) : 'off'
  if (mode !== phase.mode) {
    phase.mode = mode
    phase.step = 0
  }
  // Status blends every 25 ms, even over the slower 50 ms layer fade.
  const tickMs = s.effect === 'Layer' && status === null ? 50 : 25
  const running =
    s.on && !paused && (animated(s) || (s.effect === 'Layer' && (maps?.fade?.[layer] ?? -1) >= 0))
  const pure = animated(s) ? { ...s, speed: 1 } : s
  const start = performance.now()
  let prev = 0
  let request = 0
  function frame(now: number) {
    const next = Math.max(0, Math.floor((now - start) / tickMs))
    if (now !== start && next === prev) {
      request = requestAnimationFrame(frame)
      return
    }
    const delta =
      s.effect === 'Layer' && status !== null ? Math.floor(next / 2) - Math.floor(prev / 2) : next - prev
    prev = next
    if (running) {
      if (s.effect === 'Layer') phase.step += delta
      else if (s.effect === 'Breathe') {
        // Breathe resets on the first step above 2400. Keep the current
        // intensity even if a speed change falls between two steps.
        const firstReset = Math.floor((240 - phase.step) / s.speed) + 1
        phase.step =
          delta < firstReset
            ? phase.step + delta * s.speed
            : ((delta - firstReset) % (Math.floor(240 / s.speed) + 1)) * s.speed
      } else phase.step = (phase.step + delta * s.speed) % 360
    }
    const raw = pixels(pure, maps, layer, phase.step)
    const mixed = status === null ? raw : statusFrame(raw, s, active, now - status)
    draw(mixed.map(displayColor))
    const finished = s.effect === 'Layer' && raw.every((c) => c === '#000000')
    if ((running && !finished) || (status !== null && now - status < 10000))
      request = requestAnimationFrame(frame)
  }
  frame(start)
  return () => cancelAnimationFrame(request)
}
