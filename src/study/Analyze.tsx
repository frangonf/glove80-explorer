import { useMemo, useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import { layers } from '../model'
import { analyze, fingers } from './analysis'

const example = 'Pack my box with five dozen liquor jugs.\nQuick question — is the café open at 9:30?'
const percent = (n: number) => (n * 100).toFixed(1) + '%'
const count = (n: number) => n.toLocaleString()
const limit = 1024 * 1024

export function Analyze({ base }: { base: number }) {
  const [sample, setSample] = useState(example)
  const [text, setText] = useState(example)
  const [choice, setChoice] = useState(base % 32)
  const [error, setError] = useState('')
  const upload = useRef<HTMLInputElement>(null)
  const stack = base >= 32 ? 32 : 0
  const { total, rows } = useMemo(() => analyze(sample, stack), [sample, stack])
  const selected = rows[choice]
  const longest = Math.max(1, ...rows.map((r) => r.travel))
  const covered = Math.min(...rows.map((r) => r.covered))
  async function read(file: File) {
    if (file.size > limit) {
      setError('Choose a UTF-8 text file up to 1 MiB.')
      return
    }
    try {
      const content = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      if (!content || content.includes('\0')) throw new Error()
      setText(content)
      setSample(content)
      setError('')
    } catch {
      setError('Unable to read this file. Choose a nonempty UTF-8 text file.')
    }
  }
  return (
    <>
      <div className="study-head">
        <h2>Compare typing effort</h2>
        <div className="study-row">
          <input
            hidden
            ref={upload}
            type="file"
            accept="text/*,.txt,.md,.csv,.log"
            aria-label="Sample file"
            onChange={(e) => {
              const f = e.currentTarget.files?.[0]
              if (f) void read(f)
              e.currentTarget.value = ''
            }}
          />
          <button onClick={() => upload.current?.click()}>
            <Upload size={15} />
            Load text
          </button>
          <button
            className="study-primary"
            disabled={!text || text === sample || text.length > limit}
            onClick={() => setSample(text)}
          >
            Compare layouts
          </button>
        </div>
      </div>
      <textarea
        rows={2}
        value={text}
        spellCheck={false}
        aria-label="Text to analyze"
        onChange={(e) => {
          setText(e.target.value)
          setError('')
        }}
      />
      {error && (
        <p role="alert" className="study-warning">
          {error}
        </p>
      )}
      <p aria-live="polite">
        {text.length > limit
          ? 'Shorten the text to 1 MiB. '
          : text !== sample
            ? 'Showing the previous sample. '
            : ''}
        {count(covered)} of {count(total)} characters mapped on all bases · {count(total - covered)}{' '}
        unsupported. UTF-8 files up to 1 MiB stay in this tab.
      </p>
      <div className="study-scroll" tabIndex={0} role="region" aria-label="Comparison results">
        <table>
          <thead>
            <tr>
              <th>Layout</th>
              <th>Travel ≈</th>
              <th>Presses</th>
              <th>Alternate</th>
              <th>Same finger</th>
              <th>Thumbs</th>
              <th>Layer changes</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.base} data-active={choice === i}>
                <th scope="row">
                  <button onClick={() => setChoice(i)} aria-pressed={choice === i}>
                    {layers[r.base].name}
                  </button>
                </th>
                <td>
                  <div className="study-distance">
                    <span className="study-track">
                      <span style={{ width: percent(r.travel / longest) }} />
                    </span>
                    {r.travel.toFixed(1)} u
                  </div>
                </td>
                <td>{count(r.presses)}</td>
                <td>{percent(r.alternation)}</td>
                <td>{percent(r.repeats)}</td>
                <td>{percent(r.thumbs)}</td>
                <td>{count(r.switches)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="study-head">
        <h3>Finger load · {layers[selected.base].name}</h3>
        <small>Select a layout name to inspect its presses</small>
      </div>
      <div className="study-load">
        {selected.load.map((n, i) => (
          <div key={i}>
            <small>{fingers[i]}</small>
            <b>{percent(n / (selected.presses || 1))}</b>
            <div className="study-track">
              <span style={{ width: percent(n / Math.max(1, ...selected.load)) }} />
            </div>
            <small>{count(n)} presses</small>
          </div>
        ))}
      </div>
      <details>
        <summary>How estimates work</summary>
        <p>
          Travel sums straight-line distances between successive key centers for each finger on the flat
          board plan. One unit (u) is one key pitch. Fingers start on the home row and thumbs on T4. Each
          index covers columns 1–2 and each little finger covers 5–6. Curvature, hand movement and return
          trips to rest are omitted.
        </p>
        <p>
          Press counts include modifiers and layer holds, with a fresh gesture for each character. Layer
          changes include entering and leaving a layer. Alternate and same-finger rates compare
          consecutive presses. Unsupported characters break that sequence. Percentages describe the
          sample and these routes only.
        </p>
      </details>
    </>
  )
}
