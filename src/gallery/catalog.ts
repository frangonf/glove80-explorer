import type { ImportedLayout } from '../importTypes'
import { parseMoergo } from '../parseMoergo'
import moergo from './keymaps/moergo-default.json'
import current from './keymaps/engrammer-v52.json'
import preview from './keymaps/engrammer-v42-rc6.json'
import sample from './keymaps/qwerty-combos.json'

export type Entry = {
  layout: ImportedLayout
  author: string
  summary: string
  theme: string
  source?: string
  license?: 'ISC' | 'MIT'
}

// All four snapshots are bundled with the gallery. No user-provided path, URL,
// macro or device-tree source is involved in loading a layout.
function read(snapshot: { title: string }, customCodeRemoved = false) {
  const layout = parseMoergo(JSON.stringify(snapshot), snapshot.title)
  if (customCodeRemoved)
    layout.warnings.push(
      'This gallery snapshot omits custom behavior definitions and device-tree code, including combos defined there. Custom keys show their original bindings and available labels.',
    )
  return layout
}

export const catalog: Entry[] = [
  {
    layout: read(moergo),
    author: 'MoErgo',
    theme: 'blue',
    source: moergo.source,
    license: 'MIT',
    summary: 'Start with QWERTY and switch to fn for Bluetooth profiles and output selection.',
  },
  {
    layout: read(current, true),
    author: 'Sunaku',
    theme: 'violet',
    source: current.source,
    license: 'ISC',
    summary: 'Explore the color-coded Enthium home row, macOS layers and three mouse speeds.',
  },
  {
    layout: read(preview, true),
    author: 'Sunaku',
    theme: 'coral',
    source: preview.source,
    license: 'ISC',
    summary: 'Try the earlier Enthium arrangement or preview Engram, Dvorak and ColemakDH.',
  },
  {
    layout: read(sample),
    author: 'Explorer sample',
    theme: 'mint',
    summary: 'Pair F and J for Escape, D and K for Enter, or S and L for Tab. Hold Space for symbols.',
  },
]
