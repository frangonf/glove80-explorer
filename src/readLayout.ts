import type { ImportRequest, ImportResponse } from './importTypes'

export function readLayout(
  request: ImportRequest | { hash: string },
  finish: (response: ImportResponse) => void,
) {
  const worker = new Worker(new URL('./import.worker.ts', import.meta.url), { type: 'module' })
  function stop() {
    clearTimeout(deadline)
    worker.terminate()
  }
  function done(response: ImportResponse) {
    stop()
    finish(response)
  }
  const deadline = window.setTimeout(
    () => done({ error: 'This layout took too long to read. Try a standalone .keymap or JSON export.' }),
    10000,
  )
  worker.onerror = () =>
    done({ error: 'Could not start the file reader. Reload the page and try again.' })
  worker.onmessage = ({ data }: MessageEvent<ImportResponse>) => done(data)
  worker.postMessage(request)
  return stop
}
