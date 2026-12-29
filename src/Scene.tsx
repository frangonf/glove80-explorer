import { lazy, Suspense } from 'react'
import { Box, Keyboard } from 'lucide-react'
import type { Appearance } from './BodyPicker'
import Board, { type Props } from './Board'

const Replica = lazy(() => import('./Replica'))
export function Dimension({ three, set }: { three: boolean; set: (b: boolean) => void }) {
  return (
    <div role="group" aria-label="View" className="dimension">
      <button aria-pressed={!three} onClick={() => set(false)}>
        <Keyboard size={16} />
        2D
      </button>
      <button aria-pressed={three} onClick={() => set(true)}>
        <Box size={16} />
        3D
      </button>
    </div>
  )
}
export function Scene({
  three,
  dark,
  zoom,
  hand,
  setBody,
  ...props
}: Props & Appearance & { three: boolean; dark: boolean; zoom: number; hand: number }) {
  return three ? (
    <Suspense
      fallback={
        <div className="loading-model" role="status">
          Loading 3D keyboard…
        </div>
      }
    >
      <Replica {...props} setBody={setBody} dark={dark} zoom={zoom} hand={hand} />
    </Suspense>
  ) : (
    <Board {...props} />
  )
}
