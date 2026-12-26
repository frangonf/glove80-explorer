import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Download, FileImage, Video } from 'lucide-react'
import { vector, type ExportProps } from './graphics'
import { encode, seconds, videoType } from './video'
import './export.css'

export function GuideExport(props: ExportProps) {
  return <ExportPanel key={props.base + '-' + props.guide.id} {...props} />
}

function ExportPanel(props: ExportProps) {
  const { guide } = props
  const [mime] = useState(videoType)
  const [step, setStep] = useState<number | null>(null)
  const [status, setStatus] = useState('')
  const [ready, setReady] = useState<{ url: string; name: string }>()
  const controller = useRef<AbortController | null>(null)
  const format = mime?.startsWith('video/mp4') ? 'MP4' : 'WebM'
  const unavailable = !!guide.unavailable || !guide.steps.length
  const busy = step !== null
  useEffect(() => () => controller.current?.abort(), [])
  useEffect(
    () => () => {
      if (ready) URL.revokeObjectURL(ready.url)
    },
    [ready],
  )
  function save(blob: Blob, extension: string) {
    const url = URL.createObjectURL(blob)
    const name = 'glove80-' + guide.id.replace(/[^a-z0-9-]+/gi, '-') + '-' + props.base + '.' + extension
    setReady({ url, name })
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
    setStatus(extension.toUpperCase() + ' ready.')
  }
  function poster() {
    try {
      save(vector(props), 'svg')
    } catch {
      setStatus('Could not render the poster in this browser.')
    }
  }
  async function record() {
    if (!mime || controller.current) return
    const task = new AbortController()
    controller.current = task
    setReady(undefined)
    setStep(-1)
    setStatus('')
    try {
      const blob = await encode(props, mime, task.signal, setStep)
      if (!task.signal.aborted) save(blob, blob.type.startsWith('video/mp4') ? 'mp4' : 'webm')
    } catch {
      setStatus(
        task.signal.aborted
          ? 'Export canceled.'
          : 'Recording stopped. Keep this tab visible and try again, or download the SVG poster.',
      )
    } finally {
      controller.current = null
      setStep(null)
    }
  }
  const message =
    step === null
      ? status
      : step < 0
        ? 'Preparing diagrams…'
        : 'Recording step ' + (step + 1) + ' of ' + guide.steps.length
  return (
    <details className="guide-export">
      <summary>
        <Download size={16} />
        Export guide
        <ChevronDown size={16} />
      </summary>
      {unavailable ? (
        <p>Choose an available guide to export its steps.</p>
      ) : (
        <div className="export-body">
          <div>
            <p>Print every step as a vector poster. All files are created in this tab.</p>
            <p>
              {mime
                ? 'Silent ' +
                  format +
                  ' · 1920 × 1080 · ' +
                  guide.steps.length * seconds +
                  ' s at normal speed. Keep this tab visible while recording.'
                : 'This browser cannot record canvas video. The SVG poster includes every step.'}
            </p>
          </div>
          <div className="export-actions">
            <button type="button" disabled={busy} onClick={poster}>
              <FileImage size={16} />
              Download SVG poster
            </button>
            {busy ? (
              <button type="button" onClick={() => controller.current?.abort()}>
                Cancel export
              </button>
            ) : (
              <button type="button" className="export-video" disabled={!mime} onClick={record}>
                <Video size={16} />
                Export video
              </button>
            )}
          </div>
          {busy && (
            <progress
              aria-label="Video export progress"
              value={Math.max(0, (step ?? -1) + 1)}
              max={guide.steps.length}
            />
          )}
          <div className="export-status" role="status">
            {message}
            {ready && (
              <a href={ready.url} download={ready.name}>
                Save again
              </a>
            )}
          </div>
        </div>
      )}
    </details>
  )
}
