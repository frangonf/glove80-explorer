import type { ImportedLayout } from '../importTypes'
import type { LightingMaps } from '../lighting/types'
import { catalog } from './catalog'
import data from './lightingData.json'

// scripts/gallery_lighting.py extracts device.dtsi beside each pinned keymap.json.
// In both releases the same bindings are in custom_devicetree (v42-rc6 differs
// only in indentation). Neither specifies fade-delay. See public/layouts/ISC.txt.
const palette = new Map(Object.entries(data.palette))
const shared = new Map(
  Object.entries(data.shared).map(([name, row]) => [
    name,
    row.split(' ').map((token) => palette.get(token)!),
  ]),
)

const maps = new Map<ImportedLayout, LightingMaps>()
for (const version of data.versions) {
  const layout = catalog.find((entry) => entry.source === version.source)?.layout
  if (!layout) continue
  const rgb: LightingMaps['rgb'] = {}
  const overrides: LightingMaps['overrides'] = {}
  const rows = new Map<string, string>(Object.entries(version.layers))
  const locks = new Map(Object.entries(version.locks))

  // Resolve by name because the same layer has different IDs across releases.
  layout.layers.forEach(({ name }, layer) => {
    const common = shared.get(name)
    if (common) {
      rgb[layer] = common
      return
    }
    const row = rows.get(name)
    if (!row) return
    rgb[layer] = row.split(' ').map((token, key) => {
      const pair = locks.get(token)
      if (!pair) return palette.get(token)!
      const { lock, off, on } = pair
      if (lock !== 'caps' && lock !== 'num' && lock !== 'scroll') throw new Error('Invalid lock type')
      const changes = (overrides[layer] ??= [])
      changes.push({ key, lock, color: on })
      return off
    })
  })
  maps.set(layout, { rgb, overrides })
}

// A local file with the same title might have different firmware or layer order.
export function galleryLighting(layout: ImportedLayout): LightingMaps | undefined {
  return maps.get(layout)
}
