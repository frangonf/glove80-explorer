import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { centers, type Props } from '../Board'
import { positions } from '../model'

export type LayoutLayer = NonNullable<Props['layerStack']>[number]
export const pageSize = 3
export function pageFor(layers: LayoutLayer[], id: number) {
  return Math.floor(
    Math.max(
      0,
      layers.findIndex((l) => l.id === id),
    ) / pageSize,
  )
}

// Keep all 80 legends on each sheet in a single texture. Only the visible
// page is resident, even on a large layered configuration.
function sheet() {
  const group = new T.Group()
  const canvas = document.createElement('canvas')
  canvas.width = 1600
  canvas.height = 600
  const ctx = canvas.getContext('2d')!
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const glass = new T.MeshStandardMaterial({
    color: '#6456e2',
    roughness: 0.29,
    metalness: 0.24,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
  })
  const base = new T.Mesh(new RoundedBoxGeometry(25, 9.375, 0.15, 3, 0.07), glass)
  const surface = new T.Mesh(
    new T.PlaneGeometry(25, 9.375),
    new T.MeshBasicMaterial({ map, transparent: true, side: T.DoubleSide, depthWrite: false }),
  )
  surface.position.z = 0.08
  group.rotation.x = -1.33
  group.add(base, surface)
  let fingerprint = ''
  let id = -1
  function update(layer: LayoutLayer, current: number, hover: number | null, dark: boolean) {
    id = layer.id
    const selected = id === current,
      highlight = id === hover
    const next = JSON.stringify([layer, selected, highlight, dark])
    if (fingerprint === next) return false
    fingerprint = next
    const tint = highlight ? '#00a789' : selected ? '#684af1' : dark ? '#878fa9' : '#9199b7'
    const ink = dark ? '#f5f4ff' : '#252843'
    glass.color.set(tint)
    group.position.z = highlight ? 0.28 : 0
    ctx.clearRect(0, 0, 1600, 600)
    function box(x: number, y: number, w: number, h: number, r: number, color: string) {
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, r)
      ctx.fillStyle = color
      ctx.fill()
    }
    function text(str: string, x: number, y: number, size: number, width: number, color = ink) {
      ctx.fillStyle = color
      ctx.textBaseline = 'middle'
      ctx.font = '650 ' + size + 'px Inter, system-ui, sans-serif'
      ctx.fillText(str, x, y, width)
    }
    box(1, 1, 1598, 598, 15, tint)
    box(6, 6, 1588, 588, 12, dark ? '#24283b' : '#e5e9f4')
    box(32, 34, 267, 532, 18, selected || highlight ? tint : dark ? '#34394f' : '#fafaff')
    const labelColor = selected || highlight ? '#ffffff' : ink
    ctx.textAlign = 'left'
    text('LAYER', 59, 122, 38, 208, labelColor)
    text(String(id).padStart(2, '0'), 52, 250, 146, 209, labelColor)
    const display = Array.from(layer.name).slice(0, 24).join('')
    text(display, 57, 387, 53, 218, labelColor)
    text(selected ? 'ACTIVE' : 'OPEN  ↗', 58, 500, 35, 213, labelColor)
    ctx.textAlign = 'center'
    for (const [k, p] of positions.entries()) {
      ctx.save()
      ctx.translate(333 + centers[k].x * 0.644, 34 + centers[k].y * 0.644)
      ctx.rotate((p.rot * Math.PI) / 180)
      const tap = layer.keys[k] || '·'
      const thumb = p.rot !== 0
      box(-29, -25, 59, 59, 9, dark ? '#161824' : '#aaafca')
      box(-29, -29, 59, 59, 9, thumb ? (dark ? '#574995' : '#cfc7ff') : dark ? '#3e445f' : '#fff')
      text(tap, 0, 1, Array.from(tap).length > 1 ? 26 : 34, 52)
      ctx.restore()
    }
    map.needsUpdate = true
    return true
  }
  return {
    group,
    base,
    surface,
    update,
    get id() {
      return id
    },
  }
}
export function createLayerStack() {
  const group = new T.Group()
  const sheets = Array.from({ length: pageSize }, () => sheet())
  sheets.forEach(({ group: g }, i) => {
    g.renderOrder = i * 2
    group.add(g)
  })
  let hover: number | null = null
  function update(layers: LayoutLayer[], current: number, highlight: number | null, dark: boolean) {
    let changed = false
    sheets.forEach((s, i) => {
      const layer = layers[i]
      if (s.group.visible !== !!layer) changed = true
      s.group.visible = !!layer
      if (layer) {
        s.group.position.y = ((layers.length - 1) / 2 - i) * 5.85
        if (s.update(layer, current, highlight, dark)) changed = true
      }
    })
    hover = highlight
    return changed
  }
  function pick(ray: T.Raycaster) {
    const visible = sheets.filter((s) => s.group.visible)
    const hit = ray.intersectObjects(
      visible.map((s) => s.surface),
      false,
    )[0]
    return visible.find((s) => s.surface === hit?.object)?.id ?? null
  }
  return {
    group,
    update,
    pick,
    get hover() {
      return hover
    },
  }
}
