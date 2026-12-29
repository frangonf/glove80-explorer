import { expect, test } from 'vitest'
import { readFileSync } from 'node:fs'
import { deflateRawSync } from 'node:zlib'
import { catalog } from './gallery/catalog'
import { parseZmk } from './parseZmk'
import { parseMoergo } from './parseMoergo'
import { decodeSnapshot, encodeSnapshot, snapshotFile, maxPayload } from './snapshot'

const sample = parseZmk(readFileSync('public/sample.keymap', 'utf8'), 'keyboard.keymap')
for (const layout of [sample, ...catalog.map((e) => e.layout)]) {
  test('round trips JSON and URL snapshots of ' + layout.name, async () => {
    const file = snapshotFile({ ...layout, warnings: ['private source path'] })
    const hash = await encodeSnapshot(file)
    expect(hash).toMatch(/^#layout=v1\.[\w-]+$/)
    const expected = { ...layout, warnings: [] }
    expect(await decodeSnapshot(hash)).toEqual(expected)
    expect(parseMoergo(await file.text(), 'snapshot.json')).toEqual(expected)
  })
}

function compress(text: string) {
  return '#layout=v1.' + deflateRawSync(text).toString('base64url')
}
const keys = Array(80).fill('&trans')
const layer = { name: '自分', keys }
const combo = { name: 'Escape', keys: [0, 1], layers: [0], binding: '&kp ESC', ms: 50 }
const valid = { glove80Snapshot: 1, name: 'Layout', layers: [layer], combos: [combo] }
test('rejects invalid snapshots equally from files and untrusted links', async () => {
  for (const patch of [
    { glove80Snapshot: 2 },
    { name: 'x'.repeat(257) },
    { warnings: ['pretend'] },
    { layers: [] },
    { layers: Array(65).fill(layer) },
    { layers: [{ ...layer, keys: keys.slice(1) }] },
    { layers: [{ ...layer, keys: Array(80).fill(1) }] },
    { layers: [{ ...layer, decorations: Array(80).fill({ color: 'url(foo)' }) }] },
    { layers: [{ ...layer, decorations: [null] }] },
    { combos: Array(1025).fill(combo) },
    ...[
      { keys: [1, 1] },
      { keys: [-1, 2] },
      { keys: [0, 80] },
      { layers: [1] },
      { ms: -1 },
      { binding: [] },
    ].map((fields) => ({ combos: [{ ...combo, ...fields }] })),
  ]) {
    const json = JSON.stringify({ ...valid, ...patch })
    expect(() => parseMoergo(json, 'test.json')).toThrow()
    await expect(decodeSnapshot(compress(json))).rejects.toThrow()
  }
})
test('bounds input and expanded bytes, including long UTF-8 payloads', async () => {
  await expect(decodeSnapshot('#layout=v1.' + 'a'.repeat(maxPayload + 1))).rejects.toThrow()
  await expect(decodeSnapshot(compress('€'.repeat(800000)))).rejects.toThrow('2 MiB')
  await expect(decodeSnapshot('#layout=v2.AA')).rejects.toThrow('version')
  await expect(decodeSnapshot('#layout=v1.AB')).rejects.toThrow('Invalid')
  await expect(decodeSnapshot(compress(JSON.stringify(valid)).slice(0, -5))).rejects.toThrow()
})
