import { useEffect, useRef, useState } from 'react'
import { ArrowRight, FileCode2, FolderOpen, Upload, X } from 'lucide-react'
import type { ImportedLayout, ImportRequest, ImportResponse } from './importTypes'
import './imports.css'

const limit = 8 * 1024 * 1024
const helpUrl = 'https://docs.moergo.com/layout-editor-guide/advanced-usage-export-import/'
export default function ImportDialog({
  done,
  close,
}: {
  done: (layout: ImportedLayout) => void
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const filePicker = useRef<HTMLInputElement>(null)
  const folderPicker = useRef<HTMLInputElement>(null)
  const parser = useRef<Worker | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [paste, setPaste] = useState(false)
  const [text, setText] = useState('')
  const [over, setOver] = useState(false)
  const [project, setProject] = useState<ImportRequest>()
  useEffect(() => {
    dialog.current?.showModal()
    folderPicker.current?.setAttribute('webkitdirectory', '')
    return () => parser.current?.terminate()
  }, [])
  function fail(message: string) {
    setError(message)
    setBusy(false)
  }
  function parse(request: ImportRequest) {
    setError('')
    setBusy(true)
    parser.current?.terminate()
    const w = new Worker(new URL('./import.worker.ts', import.meta.url), { type: 'module' })
    parser.current = w
    function stop() {
      clearTimeout(deadline)
      w.terminate()
    }
    const deadline = window.setTimeout(() => {
      if (w === parser.current) {
        stop()
        fail('This layout took too long to read. Try a standalone .keymap or JSON export.')
      }
    }, 10000)
    w.onerror = () => {
      stop()
      fail('Could not start the file reader. Reload the page and try again.')
    }
    w.onmessage = ({ data }: MessageEvent<ImportResponse>) => {
      stop()
      if ('error' in data) {
        fail(data.error)
        return
      }
      done(data.layout)
    }
    w.postMessage(request)
  }
  async function load(list: FileList | null, folder = false) {
    if (!list?.length || busy) return
    setError('')
    setProject(undefined)
    const docs = Array.from(list).filter(
      (f) => /\.(keymap|dtsi|overlay|dts|h)$/i.test(f.name) || (!folder && /\.json$/i.test(f.name)),
    )
    if (!docs.length)
      return fail(
        "Choose a .keymap, .dtsi or MoErgo JSON export. A compiled .uf2 doesn't contain the source layout.",
      )
    if (docs.length > 150 || docs.reduce((s, f) => s + f.size, 0) > limit)
      return fail(
        'Choose the keyboard’s folder or a smaller selection. The limit is 150 source files and 8 MiB total.',
      )
    setBusy(true)
    try {
      const files: Record<string, string> = Object.create(null)
      for (const f of docs) {
        const key = f.webkitRelativePath || f.name
        if (Object.hasOwn(files, key))
          throw new Error('Duplicate file name. Use Choose folder to preserve subdirectories.')
        files[key] = await f.text()
      }
      const all = Object.keys(files)
      const roots = all.filter((name) => /\.(keymap|json)$/i.test(name))
      const filename = roots.find((name) => /(^|\/)glove80\.keymap$/i.test(name)) ?? roots[0] ?? all[0]
      const request = { filename, files }
      if (all.length > 1) setProject(request)
      if (roots.length > 1 || (!roots.length && all.length > 1)) {
        setBusy(false)
        return
      }
      parse(request)
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Could not open this file.')
    }
  }
  return (
    <dialog className="import-dialog" ref={dialog} onClose={close} aria-labelledby="import-title">
      <div className="row">
        <FileCode2 />
        <h2 id="import-title">Import Glove80 layout</h2>
        <button className="icon" aria-label="Close import" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        Open a ZMK keymap or a{' '}
        <a href={helpUrl} target="_blank" rel="noreferrer">
          MoErgo Layout Editor export
        </a>
        . Files stay in this tab and disappear on reload.
      </p>
      <div className="import-tabs">
        <button
          aria-pressed={!paste}
          onClick={() => {
            setPaste(false)
            setError('')
          }}
        >
          Choose files
        </button>
        <button
          aria-pressed={paste}
          onClick={() => {
            setPaste(true)
            setError('')
          }}
        >
          Paste source
        </button>
      </div>
      {paste ? (
        <>
          <textarea
            aria-label="Layout source"
            placeholder="Paste .keymap or JSON here"
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
          />
          <button
            className="primary"
            disabled={!text.trim() || busy}
            onClick={() =>
              text.length > limit
                ? fail('Source exceeds the size limit.')
                : parse({ filename: 'Pasted layout', files: { 'Pasted layout': text } })
            }
          >
            Open layout <ArrowRight size={16} />
          </button>
        </>
      ) : (
        <>
          <button
            className="drop"
            disabled={busy}
            data-over={over}
            onClick={() => filePicker.current?.click()}
            onDragOver={(e) => {
              e.preventDefault()
              setOver(true)
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault()
              setOver(false)
              void load(e.dataTransfer.files)
            }}
          >
            <Upload size={27} />
            <strong>Choose or drop files</strong>
            <small>.keymap, .dtsi, .json · up to 8 MiB</small>
          </button>
          <input
            hidden
            ref={filePicker}
            type="file"
            multiple
            accept=".keymap,.dtsi,.json,.dts,.h,.overlay"
            onChange={(e) => {
              void load(e.target.files)
              e.target.value = ''
            }}
          />
          <input
            hidden
            type="file"
            ref={folderPicker}
            multiple
            onChange={(e) => {
              void load(e.target.files, true)
              e.target.value = ''
            }}
          />
          <div className="file-actions">
            <button disabled={busy} onClick={() => folderPicker.current?.click()}>
              <FolderOpen size={16} />
              Choose folder
            </button>
            <button
              disabled={busy}
              onClick={async () => {
                setBusy(true)
                setProject(undefined)
                try {
                  const response = await fetch(import.meta.env.BASE_URL + 'sample.keymap')
                  if (!response.ok) throw new Error()
                  parse({
                    filename: 'MoErgo example.keymap',
                    files: { 'MoErgo example.keymap': await response.text() },
                  })
                } catch {
                  fail('Could not open the included example.')
                }
              }}
            >
              Try example <ArrowRight size={15} />
            </button>
          </div>
          {project ? (
            <div className="choose-root">
              <label>
                Main file
                <select
                  value={project.filename}
                  onChange={(e) => setProject({ ...project, filename: e.target.value })}
                >
                  {Object.keys(project.files).map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <button className="primary" disabled={busy} onClick={() => parse(project)}>
                Open layout
              </button>
            </div>
          ) : (
            <p>
              For modular ZMK layouts, choose the keyboard folder containing the main file and its
              includes.
            </p>
          )}
        </>
      )}
      {busy && <p role="status">Reading layout…</p>}
      {error && <p role="alert">{error}</p>}
    </dialog>
  )
}
