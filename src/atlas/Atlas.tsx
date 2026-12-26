import { useEffect, useEffectEvent } from 'react'
import { Graph } from './Graph'
import { History } from './History'
import type { Frame } from '../Tools'
import './atlas.css'

export type AtlasProps = {
  mode: 'graph' | 'history'
  base: number
  layer: number
  onLayer: (n: number) => void
  onFrame: (frame: Frame | null) => void
}

export function Atlas(props: AtlasProps) {
  const emit = useEffectEvent(props.onFrame)
  useEffect(() => () => emit(null), [])
  return (
    <section
      className="atlas"
      aria-label={props.mode === 'graph' ? 'Layer graph' : 'Revision comparison'}
    >
      {props.mode === 'graph' ? <Graph {...props} /> : <History {...props} />}
    </section>
  )
}
