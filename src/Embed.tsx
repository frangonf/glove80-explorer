import { useEffect, useRef, useState, type SyntheticEvent } from 'react'
import { ArrowUpRight, CodeXml, X } from 'lucide-react'
import type { ImportedLayout } from './importTypes'
import type { BodyColor } from './casePlan'
import type { Lighting } from './lighting/types'
import { lightingQuery } from './lighting/Lighting'
import { snapshotFile, encodeSnapshot } from './snapshot'
import './embed.css'

export const embedded =
  window.top !== window.self || new URLSearchParams(location.search).get('embed') === '1'

export type SnapshotView = {
  path: number[]
  key: number
  combo: number
  three: boolean
  body: BodyColor
  lighting: Lighting
}

export function snapshotUrl(hash: string, view: SnapshotView, compact: boolean) {
  const page = new URL(location.pathname, location.origin)
  // Per-layer lighting needs firmware maps which snapshots do not carry.
  const q = view.lighting.effect === 'Layer' ? new URLSearchParams() : lightingQuery(view.lighting)
  q.set('layer', String(view.path.at(-1)))
  if (view.path.length > 1) q.set('path', view.path.slice(0, -1).join(','))
  if (view.key >= 0) q.set('key', String(view.key))
  if (view.combo >= 0) q.set('combo', String(view.combo))
  if (view.body === 'Black') q.set('body', 'black')
  if (!view.three) q.set('model', '2d')
  else {
    const current = new URLSearchParams(location.search)
    for (const field of ['rests', 'explode', 'hands', 'follow']) {
      if (current.get(field) === '1') q.set(field, '1')
    }
    const camera = current.get('camera')
    if (camera && ['top', 'profile', 'rear', 'underside'].includes(camera)) q.set('camera', camera)
  }
  if (compact) q.set('embed', '1')
  page.search = q.toString()
  page.hash = hash
  return page.href
}

export function shareUrl(compact: boolean) {
  const page = new URL(location.pathname, location.origin)
  const params = new URLSearchParams(location.search)
  for (const key of [
    'action',
    'base',
    'os',
    'layer',
    'key',
    'model',
    'body',
    'rests',
    'camera',
    'explode',
    'hands',
    'follow',
    'rgb',
    'hue',
    'saturation',
    'brightness',
    'speed',
    'caps',
    'num',
    'scroll',
  ]) {
    const value = params.get(key)
    if (value) page.searchParams.set(key, value)
  }
  if (compact) page.searchParams.set('embed', '1')
  return page.href
}

export function OpenExplorer({ href, current }: { href: string; current?: () => string }) {
  // The 3D viewer can update camera presets without re-rendering this link.
  function refresh(event: SyntheticEvent<HTMLAnchorElement>) {
    event.currentTarget.href = current ? current() : shareUrl(false)
  }
  return (
    <a
      className="open-explorer"
      target="_blank"
      rel="noreferrer"
      href={href}
      onPointerDown={refresh}
      onContextMenu={refresh}
      onClick={refresh}
    >
      Open Explorer <ArrowUpRight size={15} />
    </a>
  )
}

function iframe(url: string) {
  const src = url.replaceAll('&', '&amp;').replaceAll('"', '&quot;')
  return `<iframe title="Glove80 interactive keyboard" src="${src}" loading="lazy" width="100%" height="840" style="border:0"></iframe>`
}

function CopyField({ code, link }: { code: string; link?: string }) {
  const field = useRef<HTMLTextAreaElement>(null)
  const [message, setMessage] = useState('')
  const [showLink, setShowLink] = useState(false)
  async function copy(value: string, isLink = false) {
    setShowLink(isLink)
    try {
      await navigator.clipboard.writeText(value)
      setMessage(isLink ? 'Share link copied.' : 'Embed code copied.')
    } catch {
      // If clipboard access is unavailable, wait for the requested value to render.
      requestAnimationFrame(() => field.current?.select())
      setMessage('Use the Copy command to copy the selection.')
    }
  }
  return (
    <>
      <textarea
        ref={field}
        aria-label={showLink ? 'Share link' : 'Embed code'}
        readOnly
        value={showLink ? link : code}
        rows={5}
        onFocus={(e) => e.target.select()}
      />
      <div className="row">
        <button className="primary" onClick={() => copy(code)}>
          Copy HTML
        </button>
        {link && (
          <button className="secondary" onClick={() => copy(link, true)}>
            Copy share link
          </button>
        )}
      </div>
      <span role="status">{message}</span>
    </>
  )
}

type ShareProps = { layout: ImportedLayout; view: SnapshotView; bundled?: boolean }

function SnapshotOptions({ layout, view }: ShareProps) {
  const [hash, setHash] = useState('')
  const [download, setDownload] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    let url = ''
    async function prepare() {
      try {
        const file = snapshotFile(layout)
        url = URL.createObjectURL(file)
        setDownload(url)
        const hash = await encodeSnapshot(file)
        if (active) setHash(hash)
      } catch (e) {
        if (active)
          setError(
            e instanceof Error && e.name === 'Error'
              ? e.message
              : 'This browser cannot compress links. Download the snapshot instead.',
          )
      }
    }
    void prepare()
    return () => {
      active = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [layout])
  return (
    <>
      <p>
        <strong>Anyone with the link, HTML or file can read the entire layout.</strong> Check all{' '}
        {layout.layers.length} {layout.layers.length === 1 ? 'layer' : 'layers'} for private text in
        names, bindings, combos and editor notes.
      </p>
      <p>
        Opens in the layout viewer. Custom behavior definitions, firmware lighting maps and guided
        lessons are omitted.
      </p>
      {error ? (
        <p role="alert">{error}</p>
      ) : hash ? (
        <CopyField code={iframe(snapshotUrl(hash, view, true))} link={snapshotUrl(hash, view, false)} />
      ) : (
        <p role="status">Compressing layout…</p>
      )}
      {download && (
        <a className="snapshot-download" href={download} download="glove80-snapshot.json">
          Download layout snapshot
        </a>
      )}
    </>
  )
}

export function Embed(props: ShareProps) {
  const modal = useRef<HTMLDialogElement>(null)
  const [mode, setMode] = useState<'view' | 'snapshot'>()
  const title = props.bundled ? 'Embed this view' : 'Share layout'
  return (
    <>
      <button
        className="embed-trigger"
        title={title}
        aria-label={title}
        onClick={() => {
          setMode(props.bundled ? 'view' : 'snapshot')
          modal.current?.showModal()
        }}
      >
        <CodeXml size={16} /> <span>{props.bundled ? 'Embed' : 'Share layout'}</span>
      </button>
      <dialog ref={modal} className="embed-dialog" aria-label={title} onClose={() => setMode(undefined)}>
        <button className="icon" aria-label="Close embed" onClick={() => modal.current?.close()}>
          <X />
        </button>
        <h2>{title}</h2>
        {props.bundled && (
          <label className="snapshot-toggle">
            <input
              type="checkbox"
              checked={mode === 'snapshot'}
              onChange={(e) => setMode(e.target.checked ? 'snapshot' : 'view')}
            />{' '}
            Include full layout snapshot
          </label>
        )}
        {mode === 'snapshot' && <SnapshotOptions {...props} />}
        {mode === 'view' && (
          <>
            <p>
              Paste this HTML into an article to share the current layer or guide. Readers can explore
              both halves and switch platforms. Live keys stay off inside the frame.
            </p>
            <CopyField code={iframe(shareUrl(true))} />
          </>
        )}
      </dialog>
    </>
  )
}
