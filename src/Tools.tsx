import { useEffect, useRef, useState } from 'react'
import { SlidersHorizontal, X } from 'lucide-react'
import type { LightingMaps } from './lighting/types'
import type { Cell } from './model'
import './tools.css'

export const tools = {
  write: ['Write', 'Play a sentence key by key'],
  practice: ['Practice', 'Daily drills and finger accuracy'],
  analyze: ['Analyze', 'Compare effort across seven base layouts'],
  graph: ['Layer graph', 'Trace transitions and find paths'],
  history: ['Revisions', 'Compare layouts and replay changes'],
  gallery: ['Gallery', 'Open layouts by MoErgo and Sunaku'],
  simulate: ['Simulate', 'Test a gesture and rewind the event timeline'],
}
export type Tool = keyof typeof tools
export type Frame = {
  layer: number
  selected: number[]
  held: number[]
  legends?: Record<number, string>
  status: string
  cells?: Cell[]
  lightingMaps?: LightingMaps
  layerName?: string
}
export function Tools({ value, choose }: { value: Tool | null; choose: (t: Tool | null) => void }) {
  const [open, setOpen] = useState(false)
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function dismiss(e: PointerEvent) {
      if (!el.current?.contains(e.target as Node)) setOpen(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        setOpen(false)
        el.current?.querySelector('button')?.focus()
      }
    }
    if (open) {
      document.addEventListener('pointerdown', dismiss)
      window.addEventListener('keydown', escape, true)
    }
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      window.removeEventListener('keydown', escape, true)
    }
  }, [open])
  return (
    <div className="tools-menu" ref={el}>
      {value && (
        <button className="tool-close" aria-label="Close tool" onClick={() => choose(null)}>
          <X size={15} />
        </button>
      )}
      <button
        className="tool-trigger"
        aria-label="Tools"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <SlidersHorizontal size={15} />
        {value ? tools[value][0] : 'Tools'}
      </button>
      {open && (
        <div className="popup tools-list">
          {(Object.keys(tools) as Tool[]).map((t) => (
            <button
              key={t}
              aria-label={tools[t][0]}
              aria-pressed={t === value}
              onClick={() => {
                setOpen(false)
                choose(t)
              }}
            >
              <b>{tools[t][0]}</b>
              <span>{tools[t][1]}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
