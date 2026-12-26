import { useEffect, useRef, useState } from 'react'
import { Activity, CircleHelp } from 'lucide-react'
import { positions, type Cell } from '../model'
import { hostMatch, livePositions } from './match'
import './live.css'

export function isEditing(target: EventTarget | null) {
  return (
    target instanceof Element &&
    !!target.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=textbox], dialog, [data-key-test]',
    )
  )
}

export function useLive(row: Cell[], base: Cell[], disabled = false, onMatch?: (k: number) => void) {
  const [enabled, setEnabled] = useState(true)
  const [testing, setTesting] = useState(false)
  const [help, setHelp] = useState(false)
  const [active, setActive] = useState<ReturnType<typeof hostMatch>[]>([])
  const current = useRef({ row, base, onMatch })
  current.current = { row, base, onMatch }
  const test = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    setActive([])
    setTesting(false)
    if (!enabled || disabled) return
    const down = new Map<string, ReturnType<typeof hostMatch>>()
    const timers = new Map<string, number>()
    const update = () => setActive([...down.values()])
    function release(code: string) {
      clearTimeout(timers.get(code))
      timers.delete(code)
      if (down.delete(code)) update()
    }
    function clear() {
      timers.forEach((t) => clearTimeout(t))
      timers.clear()
      down.clear()
      setActive([])
    }
    function reset() {
      clear()
      setTesting(false)
    }
    function focus(e: FocusEvent) {
      if (isEditing(e.target)) clear()
    }
    function press(e: KeyboardEvent) {
      const testing = document.activeElement === test.current && test.current?.dataset.keyTest === 'on'
      if (
        document.hidden ||
        e.isComposing ||
        document.querySelector('dialog[open]') ||
        (!testing && isEditing(e.target))
      )
        return
      if (testing) {
        if (e.key === 'Escape') {
          e.stopImmediatePropagation()
          test.current?.blur()
          reset()
          return
        }
        if (e.key === 'Tab' && !e.altKey && !e.ctrlKey && !e.metaKey) {
          setTesting(false)
        } else {
          if (!e.altKey && !e.metaKey && !e.ctrlKey) e.preventDefault()
          e.stopImmediatePropagation()
        }
      }
      const code = e.code && e.code !== 'Unidentified' ? e.code : e.key
      if (!code || e.key === 'Process') return
      clearTimeout(timers.get(code))
      if (!e.repeat || !down.has(code)) {
        const result = hostMatch(e, current.current.row, current.current.base)
        down.set(code, result)
        if (
          !e.repeat &&
          result.keys.length === 1 &&
          !result.possible &&
          !(
            e.target instanceof Element &&
            e.target.closest('button, a, [role=button]') &&
            !testing &&
            ['Enter', ' '].includes(e.key)
          )
        )
          current.current.onMatch?.(result.keys[0])
        update()
      }
      // Some OS shortcuts consume keyup. Avoid a permanently lit modifier.
      timers.set(
        code,
        window.setTimeout(() => release(code), 15000),
      )
    }
    function up(e: KeyboardEvent) {
      const code = e.code && e.code !== 'Unidentified' ? e.code : e.key
      if (!down.has(code)) return
      clearTimeout(timers.get(code))
      if (e.key === 'Meta') {
        clear()
        return
      }
      timers.set(
        code,
        window.setTimeout(() => release(code), 145),
      )
    }
    window.addEventListener('keydown', press, true)
    window.addEventListener('keyup', up, true)
    window.addEventListener('blur', reset)
    window.addEventListener('focusin', focus)
    document.addEventListener('visibilitychange', reset)
    return () => {
      timers.forEach((t) => clearTimeout(t))
      window.removeEventListener('keydown', press, true)
      window.removeEventListener('keyup', up, true)
      window.removeEventListener('blur', reset)
      window.removeEventListener('focusin', focus)
      document.removeEventListener('visibilitychange', reset)
    }
  }, [enabled, disabled])
  const { keys, certain } = livePositions(active)
  const caption = active
    .map(
      (a) =>
        a.label +
        ' · ' +
        (a.keys.length
          ? (a.possible ? 'possible ' : '') +
            a.keys.map((k) => positions[k].id).join(' / ') +
            (a.fromBase ? ' (base)' : '')
          : 'no matching key'),
    )
    .join('  +  ')
  const control = (
    <div className="live-strip">
      <button
        className="live-toggle"
        aria-pressed={enabled}
        onClick={() => setEnabled(!enabled)}
        title="Highlight keyboard events in this tab"
      >
        <Activity size={15} /> Live keys
      </button>
      {enabled && (
        <button
          className="live-test"
          data-key-test={testing ? 'on' : 'off'}
          ref={test}
          onClick={() => setTesting(!testing)}
          onBlur={() => setTesting(false)}
          aria-pressed={testing}
        >
          {testing ? 'Esc to exit' : 'Test keys'}
        </button>
      )}
      <button
        className="live-help"
        aria-label="About live keys"
        aria-expanded={help}
        onClick={() => setHelp(!help)}
      >
        <CircleHelp size={15} />
      </button>
      <span className="live-readout" title={caption}>
        {caption ||
          (testing
            ? 'Type here · Tab or Esc to leave'
            : enabled
              ? 'Type to highlight · This tab only'
              : 'Paused')}
      </span>
      {help && (
        <p>
          Only key events delivered to this page light up. Text fields are ignored. Nothing you type is
          saved or sent. The browser sees the output after firmware processing, so multiple positions may
          light up. Only unambiguous matches count in practice. Select your current layer manually.
          Silent layer holds and OS-reserved keys can be invisible. Use Test keys to try punctuation
          without opening search.
        </p>
      )}
    </div>
  )
  return { keys, certain, control, caption }
}
