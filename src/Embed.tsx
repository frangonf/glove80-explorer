import { useRef, useState } from 'react'
import { ArrowUpRight, CodeXml, X } from 'lucide-react'
import './embed.css'

export const embedded =
  window.top !== window.self || new URLSearchParams(location.search).get('embed') === '1'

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

export function OpenExplorer({ href }: { href: string }) {
  return (
    <a
      className="open-explorer"
      target="_blank"
      rel="noreferrer"
      href={href}
      onClick={(e) => {
        e.currentTarget.href = shareUrl(false)
      }}
    >
      Open Explorer <ArrowUpRight size={15} />
    </a>
  )
}

export function Embed() {
  const modal = useRef<HTMLDialogElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  const [code, setCode] = useState('')
  const [message, setMessage] = useState('')
  function open() {
    const src = shareUrl(true).replaceAll('&', '&amp;').replaceAll('"', '&quot;')
    setCode(
      `<iframe title="Glove80 interactive keyboard" src="${src}" loading="lazy" width="100%" height="840" style="border:0"></iframe>`,
    )
    setMessage('')
    modal.current?.showModal()
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
      setMessage('Embed code copied.')
    } catch {
      field.current?.select()
      setMessage('Use the Copy command to copy the selection.')
    }
  }
  return (
    <>
      <button
        className="embed-trigger"
        title="Embed this view"
        aria-label="Embed this view"
        onClick={open}
      >
        <CodeXml size={16} /> <span>Embed</span>
      </button>
      <dialog ref={modal} className="embed-dialog" aria-label="Embed this view">
        <button className="icon" aria-label="Close embed" onClick={() => modal.current?.close()}>
          <X />
        </button>
        <h2>Embed this view</h2>
        <p>
          Paste this HTML into an article to share the current layer or guide. Readers can explore both
          halves and switch platforms. Live keys stay off inside the frame.
        </p>
        <textarea
          ref={field}
          aria-label="Embed code"
          readOnly
          value={code}
          rows={5}
          onFocus={(e) => e.target.select()}
        />
        <button className="primary" onClick={copy}>
          Copy HTML
        </button>
        <span role="status">{message}</span>
      </dialog>
    </>
  )
}
