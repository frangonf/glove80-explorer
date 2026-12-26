import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Gallery } from './Gallery'
import { catalog } from './catalog'
import { importedData } from '../importModel'

describe('bundled layout gallery', () => {
  it('loads four distinct keymaps through the local importer', () => {
    expect(catalog.map((c) => c.layout.layers.length)).toEqual([2, 32, 32, 3])
    for (const { layout } of catalog) {
      expect(layout.layers.every((l) => l.keys.length === 80)).toBe(true)
      expect(importedData(layout).rows.length).toBe(layout.layers.length)
    }
    const [official, current, preview, sample] = catalog.map((c) => c.layout)
    expect(official.layers[1].keys[0]).toBe('&bt BT_SEL 0')
    expect(current.layers[0].keys[23]).toBe('&kp Q')
    expect(preview.layers[0].keys[23]).toBe('&kp Z')
    expect(current.layers[0].decorations?.[35]).toMatchObject({ label: 'C', color: '#ffcdd2' })
    for (const item of [current, preview]) expect(item.warnings[0]).toMatch(/device-tree/)
    expect(sample.combos.map((c) => c.keys)).toEqual([
      [38, 41],
      [36, 43],
      [37, 42],
    ])
    expect(importedData(sample).rows[0][74].to).toBe(2)
  })
  it('renders layer previews, open buttons and source links with distinct accessible names', () => {
    const html = renderToStaticMarkup(createElement(Gallery, { onOpen: () => {} }))
    for (const { layout, source, license } of catalog) {
      expect(html).toContain('aria-label="Open ' + layout.name + '"')
      expect(html).toContain('aria-label="Preview layer in ' + layout.name + '"')
      if (source) expect(html).toContain('href="' + source + '"')
      if (license) expect(html).toContain('layouts/' + license + '.txt')
    }
    expect(html.match(/<option /g)).toHaveLength(69)
    expect(html).not.toContain('src="http')
  })
  it('pins the public sources, includes notices and excludes metadata and custom code', () => {
    for (const name of ['moergo-default', 'engrammer-v52', 'engrammer-v42-rc6']) {
      const raw = readFileSync('src/gallery/keymaps/' + name + '.json', 'utf8')
      const data = JSON.parse(raw)
      const entry = catalog.find((c) => c.layout.name === data.title)!
      expect(entry.source).toMatch(/^https:\/\/github.com\/[^/]+\/[^/]+\/blob\/[a-f0-9]{40}\//)
      const notice = readFileSync('public/layouts/' + entry.license + '.txt', 'utf8')
      expect(notice).toContain(data.source)
      expect(notice).toContain(data.license)
      expect(data.license).toContain('Copyright')
      expect(raw).not.toMatch(
        /"(uuid|creator|date|notes|custom_devicetree|custom_defined_behaviors)"\s*:|\b[\w.-]+@[\w.-]+\.[\w]{2,}\b/,
      )
    }
  })
})
