import { indices, type ImportedLayout } from './importTypes'

const maxBytes = 2 * 1024 * 1024
export const maxPayload = 64 * 1024
const invalid = 'Invalid layout snapshot. Check that the entire link or file was copied.'
const tooLarge = 'The layout snapshot exceeds 2 MiB.'
const unsupported = 'Unsupported layout snapshot version.'

function record(value: unknown, fields: string[]): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).every((key) => fields.includes(key))
  )
}
function text(value: unknown, max = 256): value is string {
  return typeof value === 'string' && value.length <= max && !value.includes('\0')
}
function binding(value: unknown) {
  return text(value, 1024) && /^&\S/.test(value)
}
function decoration(d: unknown) {
  return (
    d === null ||
    (record(d, ['label', 'description', 'color']) &&
      (d.label === undefined || text(d.label)) &&
      (d.description === undefined || text(d.description, 1024)) &&
      (d.color === undefined || (text(d.color) && /^#[\da-f]{6}$/i.test(d.color))))
  )
}
function layer(l: unknown): l is ImportedLayout['layers'][number] {
  return (
    record(l, ['name', 'keys', 'decorations']) &&
    text(l.name) &&
    Array.isArray(l.keys) &&
    l.keys.length === 80 &&
    l.keys.every(binding) &&
    (l.decorations === undefined ||
      (Array.isArray(l.decorations) && l.decorations.length === 80 && l.decorations.every(decoration)))
  )
}
function combo(c: unknown, count: number): c is ImportedLayout['combos'][number] {
  return (
    record(c, ['name', 'binding', 'keys', 'layers', 'ms']) &&
    text(c.name) &&
    binding(c.binding) &&
    indices(c.keys, 80) &&
    c.keys.length >= 2 &&
    indices(c.layers, count) &&
    typeof c.ms === 'number' &&
    Number.isSafeInteger(c.ms) &&
    c.ms >= 0
  )
}

// Shared by downloaded JSON and compressed links. Never transport source files or parser warnings.
export function readSnapshot(data: unknown, bytes: number): ImportedLayout {
  if (bytes > maxBytes) throw Error(tooLarge)
  if (!record(data, ['glove80Snapshot', 'name', 'layers', 'combos'])) throw Error(invalid)
  if (data.glove80Snapshot !== 1) throw Error(unsupported)
  const { name, layers, combos } = data
  if (
    !text(name) ||
    !Array.isArray(layers) ||
    !layers.length ||
    layers.length > 64 ||
    !layers.every(layer) ||
    !Array.isArray(combos) ||
    combos.length > 1024 ||
    !combos.every((c) => combo(c, layers.length))
  )
    throw Error(invalid)
  return { name, layers, combos, warnings: [] }
}

export function snapshotFile({ name, layers, combos }: ImportedLayout) {
  const snapshot = { glove80Snapshot: 1, name, layers, combos }
  const file = new Blob([JSON.stringify(snapshot)], { type: 'application/json' })
  readSnapshot(snapshot, file.size)
  return file
}

function base64url(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
}
export async function encodeSnapshot(file: Blob) {
  const stream = file.stream().pipeThrough(new CompressionStream('deflate-raw'))
  const compressed = await new Response(stream).arrayBuffer()
  if (compressed.byteLength > (maxPayload * 3) / 4)
    throw Error('This layout is too large for a link. Download the snapshot instead.')
  return '#layout=v1.' + base64url(new Uint8Array(compressed))
}

export async function decodeSnapshot(hash: string) {
  if (!hash.startsWith('#layout=v1.')) throw Error(unsupported)
  const payload = hash.slice('#layout=v1.'.length)
  if (payload.length > maxPayload || !/^[\w-]+$/.test(payload)) throw Error(invalid)
  let data: unknown
  let size = 0
  try {
    const binary = atob(payload.replaceAll('-', '+').replaceAll('_', '/'))
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0))
    if (base64url(bytes) !== payload) throw Error(invalid)
    const reader = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream('deflate-raw'))
      .getReader()
    const decoder = new TextDecoder('utf-8', { fatal: true })
    let json = ''
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBytes) {
        await reader.cancel()
        throw Error(tooLarge)
      }
      json += decoder.decode(value, { stream: true })
    }
    data = JSON.parse(json + decoder.decode())
  } catch {
    throw Error(size > maxBytes ? tooLarge : invalid)
  }
  return readSnapshot(data, size)
}
