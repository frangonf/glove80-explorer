import { parseMoergo } from './parseMoergo'
import { parseZmk } from './parseZmk'
import type { ImportRequest, ImportResponse } from './importTypes'

// No I/O. Only sources explicitly selected by the user enter this worker.
self.onmessage = ({ data }: MessageEvent<ImportRequest>) => {
  let response: ImportResponse
  try {
    const { filename, files } = data
    const source = files[filename].replace(/^\uFEFF/, '').trim()
    if (!source || source.includes('\0'))
      throw new Error(
        'Choose a text keymap or JSON export. Compiled firmware and empty files cannot be read.',
      )
    const layout =
      /\.json$/i.test(filename) || /^[{[]/.test(source)
        ? parseMoergo(source, filename)
        : parseZmk(source, filename, files)
    if (!layout.layers.length || layout.layers.some((l) => l.keys.length !== 80))
      throw new Error('A Glove80 layer must contain 80 keys.')
    response = { layout }
  } catch (e) {
    response = { error: e instanceof Error ? e.message.slice(0, 600) : 'Unable to read the layout.' }
  }
  self.postMessage(response)
}
