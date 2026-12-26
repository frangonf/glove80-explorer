import { useState } from 'react'
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { centers } from '../Board'
import { positions } from '../model'
import { localCell } from '../importModel'
import type { ImportedLayout } from '../importTypes'
import { catalog, type Entry } from './catalog'
import { galleryLighting } from './lighting'
import type { LightingMaps } from '../lighting/types'
import './gallery.css'

type Props = { onOpen: (layout: ImportedLayout, maps?: LightingMaps) => void }

function contrast(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16))
  return r + 2 * g + b < 550 ? 'white' : '#202235'
}

function Diagram({ layout, layer }: { layout: ImportedLayout; layer: number }) {
  const row = layout.layers[layer]
  return (
    <svg viewBox="-20 -15 1950 850" aria-hidden="true">
      {row.keys.map((raw, k) => {
        const { x, y } = centers[k]
        const { id, rot } = positions[k]
        const decoration = row.decorations?.[k]
        const text = decoration?.label ?? localCell(layout.layers, raw, layer, k).tap
        const off = raw === '&none' || raw === '&trans'
        const accent = id.includes('R4') || id.includes(' T')
        const fill =
          decoration?.color ||
          (off ? 'var(--gallery-dim)' : accent ? 'var(--gallery-strong)' : '#ffffff')
        const ink = decoration?.color ? contrast(decoration.color) : accent ? 'white' : '#202235'
        return (
          <g key={k} transform={'translate(' + x + ' ' + y + ') rotate(' + rot + ')'}>
            <rect
              x="-45"
              y="-39"
              width="90"
              height="89"
              rx="14"
              fill="var(--gallery-strong)"
              opacity=".32"
            />
            <rect x="-45" y="-45" width="90" height="89" rx="14" fill={fill} />
            {!off && Array.from(text).length <= 3 && (
              <text
                textAnchor="middle"
                y="1"
                dominantBaseline="central"
                fill={ink}
                fontSize={text.length === 1 ? 52 : 32}
                fontWeight="650"
              >
                {text}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}

function LayoutCard({ entry, onOpen }: { entry: Entry } & Props) {
  const { layout, theme, author, summary, source, license } = entry
  const [layer, setLayer] = useState(0)
  const count = layout.layers.length
  return (
    <article className={'gallery-card gallery-' + theme}>
      <div className="gallery-preview">
        <Diagram layout={layout} layer={layer} />
        <div className="gallery-pager">
          <button
            aria-label={'Previous layer in ' + layout.name}
            onClick={() => setLayer((layer + count - 1) % count)}
          >
            <ChevronLeft size={16} />
          </button>
          <select
            value={layer}
            aria-label={'Preview layer in ' + layout.name}
            onChange={(e) => setLayer(+e.target.value)}
          >
            {layout.layers.map((l, i) => (
              <option key={i} value={i}>
                {i} · {l.name}
              </option>
            ))}
          </select>
          <button
            aria-label={'Next layer in ' + layout.name}
            onClick={() => setLayer((layer + 1) % count)}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>
      <div className="gallery-copy">
        <small>
          {author} · {count} layers{layout.combos.length ? ' · ' + layout.combos.length + ' combos' : ''}
        </small>
        <h3>{layout.name}</h3>
        <p>{summary}</p>
        <div className="gallery-actions">
          <button
            className="primary"
            aria-label={'Open ' + layout.name}
            onClick={() => onOpen(layout, galleryLighting(layout))}
          >
            Open <ArrowRight size={14} />
          </button>
          {source && (
            <a href={source} aria-label={'Source for ' + layout.name} target="_blank" rel="noreferrer">
              Source <ArrowUpRight size={13} />
            </a>
          )}
          {license && (
            <a
              href={import.meta.env.BASE_URL + 'layouts/' + license + '.txt'}
              target="_blank"
              rel="noreferrer"
              aria-label={license + ' license for ' + layout.name}
            >
              {license}
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

export function Gallery({ onOpen }: Props) {
  return (
    <section className="layout-gallery" aria-label="Layout gallery">
      <h2>Layout gallery</h2>
      <p>
        Preview a layer, then open the full layout to inspect its keys. All four layouts are bundled with
        Explorer.
      </p>
      <div className="gallery-grid">
        {catalog.map((entry) => (
          <LayoutCard entry={entry} key={entry.layout.name} onOpen={onOpen} />
        ))}
      </div>
      <p>
        Open either Sunaku layout and choose LEDs → Layer to see its firmware lighting. The cards use
        editor colors. Custom firmware code and combos defined there are omitted. Source links open the
        original files on GitHub.
      </p>
    </section>
  )
}
