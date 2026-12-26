import { useEffect, useEffectEvent } from 'react'
import type { StudyFrame } from './routes'

export function useFrame(onFrame: (value: StudyFrame | null) => void, frame: StudyFrame | null) {
  const publish = useEffectEvent(onFrame)
  useEffect(() => {
    publish(frame)
  }, [frame])
  useEffect(() => () => publish(null), [])
}
