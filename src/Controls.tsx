import { useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Layers,
  Search as SearchIcon,
  X,
} from 'lucide-react'
import { isEditing } from './live/Live'
import { groups, layerId, layers, search, type Result } from './model'

export function Search({
  index,
  base,
  onChoose,
  imported = false,
}: {
  imported?: boolean
  index: Result[]
  base: number
  onChoose: (result: Result) => void
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  const options = open ? search(index, query, base) : []
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (isEditing(e.target) && e.target !== input.current) return
      if (
        (e.key === '/' && document.activeElement?.tagName !== 'INPUT') ||
        ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')
      ) {
        if (document.querySelector('dialog[open]')) return
        e.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [])
  const pick = (result: Result) => {
    setQuery('')
    setOpen(false)
    input.current?.blur()
    setCursor(0)
    onChoose(result)
  }
  return (
    <div
      className="searchbox"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <SearchIcon size={20} />
      <input
        aria-label="Search keymap"
        role="combobox"
        aria-controls="search-results"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-activedescendant={options[cursor] ? 'opt-' + cursor : undefined}
        ref={input}
        value={query}
        autoComplete="off"
        spellCheck="false"
        placeholder="Search keys, shortcuts, or actions…"
        onChange={(e) => {
          setQuery(e.target.value)
          setCursor(0)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            setQuery('')
            setCursor(0)
            input.current?.blur()
          }
          if (e.key === 'Enter' && options[cursor]) pick(options[cursor])
          if (options.length && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault()
            const i = (cursor + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
            setCursor(i)
            document.getElementById('opt-' + i)?.scrollIntoView({ block: 'nearest' })
          }
        }}
      />
      {query ? (
        <button
          aria-label="Clear search"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setQuery('')
            setCursor(0)
            input.current?.focus()
          }}
        >
          <X size={16} />
        </button>
      ) : (
        <kbd>/</kbd>
      )}
      {open && (
        <div className="popup results">
          <div className="eyebrow">
            {imported
              ? 'Local layout'
              : query.trim()
                ? 'Results · ' + (base >= 32 ? 'Linux' : 'macOS')
                : 'Try a guide'}
          </div>
          <div role="listbox" id="search-results" aria-label="Results">
            {!options.length && <p>No match. Try a key position, symbol, or action like “Copy”.</p>}
            {options.map((r, i) => (
              <button
                tabIndex={-1}
                role="option"
                aria-selected={cursor === i}
                id={'opt-' + i}
                key={r.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(r)}
              >
                <span>{r.title}</span>
                <small>{r.subtitle}</small>
                {r.guide ? <ChevronRight size={15} /> : <ArrowUpRight size={15} />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function LayerPicker({
  base,
  layer,
  onLayer,
}: {
  base: number
  layer: number
  onLayer: (n: number) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const start = base >= 32 ? 32 : 0
  useEffect(() => {
    if (!open) return
    function dismiss(e: PointerEvent) {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('pointerdown', dismiss)
    return () => window.removeEventListener('pointerdown', dismiss)
  }, [open])
  return (
    <div
      className="layer-picker"
      ref={ref}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          setOpen(false)
          btn.current?.focus()
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <button
        className="layer-trigger"
        ref={btn}
        aria-label={'Choose layer, ' + layerId(layer) + ' ' + layers[layer].name}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <Layers size={18} />
        <span className="num">{layerId(layer)} </span>
        {layers[layer].name}
        <ChevronDown size={16} />
      </button>
      {open && (
        <div className="popup layer-menu">
          {groups.map((g) => (
            <div key={g.name} className="family">
              <div className="eyebrow">{g.name}</div>
              {layers.slice(start + g.start, start + g.end).map((l, i) => {
                const n = start + g.start + i
                return (
                  <button
                    key={n}
                    aria-pressed={layer === n}
                    onClick={() => {
                      onLayer(n)
                      setOpen(false)
                      btn.current?.focus()
                    }}
                  >
                    <span className="num">{layerId(n)}</span>
                    {l.name}
                    {(layer === n || base === n) && <Check size={14} />}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
export function OsPicker({ linux, onChange }: { linux: boolean; onChange: (linux: boolean) => void }) {
  return (
    <div className="os" role="group" aria-label="Operating system">
      <button aria-pressed={!linux} onClick={() => onChange(false)}>
        <svg width="16" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M17 0c0 3-2.2 5.2-5 5.2C12 2.4 14.4.3 17 0ZM21.4 17.4c-.5 1.6-2.7 6.1-5.3 6.1-1.6 0-2.4-1-4.2-1s-2.8 1-4.2 1C4.8 23.5 1.8 17.1 1.8 12.6 1.8 8.3 4.5 5.7 7.7 5.7c1.7 0 3.2 1 4.2 1s3-1.2 4.8-1.2c2 0 3.7.8 4.8 2.5-4.2 2.7-3.6 7.5-.1 9.4Z" />
        </svg>
        macOS
      </button>
      <button aria-pressed={linux} onClick={() => onChange(true)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 1C8 1 7 4 7 8c0 3-5 6-4 10l-2 2 6 3 2-1h6l2 1 6-3-2-2c1-4-4-7-4-10 0-4-1-7-5-7Zm-2 4c1.1 0 1.2 2 1 2.5l-1.8.7C8.5 7 8.7 5 10 5Zm4 0c1.3 0 1.5 2 .8 3.2L13 7.5C12.8 7 12.9 5 14 5Zm-2 3 3 1-3 2-3-2Zm-3 3 3 1.6 3-1.6c2 3 4 9-3 9s-5-6-3-9Z" />
        </svg>
        Linux
      </button>
    </div>
  )
}
