import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { positions, resolve, rgb, stack } from '../model'
import type { Props } from '../Board'
import { capRise, keyPose } from './geometry'
import { defaults, stems, type Setup } from './setup'

export function faces(p: Props, style: Setup = defaults) {
  const active = p.active || stack(p.base, p.layer)
  return positions.map(({ id, rot }, k) => {
    const cell = p.cells?.[k] ?? resolve(active, k)
    const override = p.legends?.[k]
    const tap = override || (p.raw ? id.slice(3) : cell.tap)
    const sub = p.raw ? id.slice(0, 2) : (p.holds && !override && cell.hold) || ''
    const definite = !!(p.selected?.includes(k) || p.chord?.includes(k))
    const held = !!p.held?.includes(k)
    const candidate = !definite && !held && !!p.possible?.includes(k)
    const lit = definite || candidate
    const highlight = p.diff?.includes(k) || p.hint?.includes(k)
    const color = p.lights && (p.colors ?? rgb[p.layer])?.[k]
    const layout = color && /^#[0-9a-f]{6}$/i.test(color) && color !== '#000000' ? color : ''
    const led =
      style.glow === 'Aurora'
        ? '#' +
          new T.Color()
            .setHSL((positions[k].x / 24 + positions[k].y / 25 + 0.63) % 1, 0.89, 0.41)
            .getHexString()
        : style.glow === 'Ice'
          ? '#16dfff'
          : style.glow === 'Reactive'
            ? held
              ? '#12d9b3'
              : lit
                ? '#955aff'
                : ''
            : layout
    const off = cell.raw === '&none'
    const original = candidate
      ? '#aa571a'
      : lit
        ? '#7753ec'
        : held
          ? '#96edd0'
          : highlight
            ? '#c5b7ff'
            : off
              ? '#b7bcc7'
              : rot || k === 64 || k === 79
                ? '#dfd6ff'
                : k < 10 || cell.raw.startsWith('&mo ')
                  ? '#d5d9ea'
                  : '#fcfcff'
    const charcoal = style.finish === 'Graphite' && !lit && !held
    const base =
      lit || held
        ? original
        : charcoal
          ? highlight
            ? '#674dd9'
            : rot
              ? '#59537d'
              : k < 10
                ? '#414455'
                : '#333544'
          : style.finish === 'Ivory'
            ? rot
              ? '#dfbda5'
              : k < 10
                ? '#dad4c7'
                : '#fff7e2'
            : original
    const dot = highlight ? '#6047eb' : cell.layer !== p.layer ? '#747991' : ''
    const muted = p.diff && !highlight && !lit
    return {
      tap,
      sub,
      lit,
      held,
      base,
      dot,
      led,
      charcoal,
      finish: style.finish,
      ink: lit || charcoal ? '#ffffff' : off || muted ? '#737888' : '#161828',
      description:
        id +
        ' · ' +
        tap +
        (sub ? ' ' + sub : '') +
        ' · ' +
        cell.detail +
        (candidate ? ' · possible match' : ''),
    }
  })
}
export type Face = ReturnType<typeof faces>[number]

function paint(ctx: CanvasRenderingContext2D, k: number, face: Face) {
  const { tap, sub, lit, held, base, dot, ink, led } = face
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 192, 192)
  if (led && !lit && !held) {
    const glow = ctx.createRadialGradient(96, 96, 24, 96, 96, 98)
    glow.addColorStop(0, led + '2a')
    glow.addColorStop(0.8, led + '66')
    glow.addColorStop(1, led)
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, 192, 192)
  }
  const dish = ctx.createRadialGradient(91, 115, 14, 92, 115, 113)
  dish.addColorStop(0, 'rgba(200,218,250,0)')
  dish.addColorStop(0.63, 'rgba(96,102,146,.023)')
  dish.addColorStop(0.84, 'rgba(79,89,116,.095)')
  dish.addColorStop(1, 'rgba(255,255,255,.07)')
  ctx.fillStyle = dish
  ctx.fillRect(0, 0, 192, 192)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  function label(text: string, y: number, size: number, color: string) {
    ctx.fillStyle = color
    ctx.font = '660 ' + size + 'px Inter, system-ui, sans-serif'
    const width = ctx.measureText(text).width
    if (width > 144)
      ctx.font = '670 ' + Math.max(size * 0.62, (144 * size) / width) + 'px Inter, system-ui, sans-serif'
    ctx.fillText(text, 96, y, 146)
  }
  label(tap, sub ? 77 : 98, Array.from(tap).length === 1 ? 73 : 55, ink)
  if (sub) label(sub, 136, 35, face.charcoal ? '#c5bfff' : lit ? '#fff' : held ? '#145440' : '#5f45b2')
  if (dot) {
    ctx.fillStyle = lit ? '#ffffff' : dot
    ctx.beginPath()
    ctx.arc(155, 35, 7, 0, Math.PI * 2)
    ctx.fill()
  }
  if (k === 38 || k === 41) {
    ctx.lineWidth = 5
    ctx.lineCap = 'round'
    ctx.strokeStyle = lit ? '#c5baff' : '#b8bac8'
    ctx.beginPath()
    ctx.moveTo(78, 163)
    ctx.lineTo(114, 163)
    ctx.stroke()
  }
}

export function buildKeys(geometry: T.BufferGeometry) {
  const haloGeometry = new T.PlaneGeometry(1.59, 1.59)
  haloGeometry.rotateX(-Math.PI / 2)
  const glowCanvas = document.createElement('canvas')
  glowCanvas.width = glowCanvas.height = 96
  const gradient = glowCanvas.getContext('2d')!
  const halo = gradient.createRadialGradient(48, 48, 3, 48, 48, 48)
  halo.addColorStop(0, '#ffffff')
  halo.addColorStop(0.58, '#ffffffa0')
  halo.addColorStop(1, '#ffffff00')
  gradient.fillStyle = halo
  gradient.fillRect(0, 0, 96, 96)
  const glowTexture = new T.CanvasTexture(glowCanvas)
  return positions.map((_, k) => {
    const pose = keyPose(k)
    const frame = new T.Group()
    frame.position.copy(pose.position)
    frame.rotation.copy(pose.rotation)
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 192
    const ctx = canvas.getContext('2d')!
    const map = new T.CanvasTexture(canvas)
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    const material = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.49 })
    const cap = new T.Mesh(geometry, material)
    cap.castShadow = true
    cap.receiveShadow = true
    cap.userData.key = k
    const top = new T.Group()
    top.add(cap)
    const glow = new T.Mesh(
      haloGeometry,
      new T.MeshBasicMaterial({
        map: glowTexture,
        transparent: true,
        opacity: 0.87,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    glow.userData.overlay = true
    glow.position.y = 0.189
    frame.add(top, glow)
    const up = new T.Vector3(0, 1, 0).applyQuaternion(frame.quaternion.clone().invert())
    function explode(value: number) {
      top.position.copy(up).multiplyScalar(3.55 * value)
    }
    let ghost: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> | undefined
    let rise = 0
    function xray(t: number) {
      rise = t
      if (ghost) {
        ghost.visible = t > 0.001
        ghost.material.opacity = 0.66 * t
      }
      material.opacity = (1 - t * 0.27) * (frosted ? 0.71 : 1)
      material.transparent = material.opacity < 1
      top.position.copy(up).multiplyScalar(t * 0.78)
    }
    function preserve() {
      if (!ghost) {
        const copy = document.createElement('canvas')
        copy.width = copy.height = 192
        const base = new T.CanvasTexture(copy)
        base.colorSpace = T.SRGBColorSpace
        ghost = new T.Mesh(
          geometry,
          new T.MeshBasicMaterial({
            map: base,
            transparent: true,
            opacity: 0.66,
            color: '#bdb2ff',
            vertexColors: true,
            depthWrite: false,
          }),
        )
        ghost.userData.overlay = true
        ghost.position.y = capRise
        ghost.renderOrder = -1
        frame.add(ghost)
      }
      const texture = ghost.material.map!
      const copy = texture.image as HTMLCanvasElement
      copy.getContext('2d')!.drawImage(canvas, 0, 0)
      texture.needsUpdate = true
    }
    let frosted = false
    let previous = ''
    function update(face: Face, hover: boolean, down: boolean, force: boolean) {
      const fingerprint = JSON.stringify(face)
      const redraw = force || previous !== fingerprint
      if (redraw) {
        frosted = face.finish === 'Frosted'
        material.opacity = (1 - rise * 0.27) * (frosted ? 0.71 : 1)
        material.transparent = material.opacity < 1
        material.roughness = face.finish === 'Ivory' ? 0.73 : frosted ? 0.21 : 0.49
        paint(ctx, k, face)
        map.needsUpdate = true
        previous = fingerprint
      }
      const y = down || face.held || face.lit ? 0.113 : hover ? 0.258 : capRise
      const changed = redraw || y !== cap.position.y
      cap.position.y = y
      glow.visible = !!(face.led || hover || down)
      glow.material.color.set(down ? '#8f61ff' : hover ? '#7563e6' : face.led || '#000000')
      material.emissive.set(hover ? '#483863' : face.led || '#000000')
      material.emissiveIntensity = hover ? 0.6 : 0.09
      return changed
    }
    return { frame, cap, update, explode, xray, preserve, right: pose.right }
  })
}

// Batch the identical switch parts per hand; only the printed caps need
// individual textures and hit tests. The sockets stay on the plate.
export function switches(frames: T.Group[], parent: T.Group) {
  const moving = new T.Group()
  parent.add(moving)
  const socket = new T.MeshStandardMaterial({ color: '#13141c', roughness: 0.72 })
  const collar = new T.MeshStandardMaterial({ color: '#787b87', roughness: 0.27, metalness: 0.45 })
  const red = new T.MeshStandardMaterial({ color: stems.Red, roughness: 0.37 })
  const brass = new T.MeshStandardMaterial({ color: '#e4af63', roughness: 0.31, metalness: 0.27 })
  function instances(
    geometry: T.BufferGeometry,
    material: T.Material,
    h: number,
    x = 0,
    z = 0,
    group = moving,
  ) {
    const part = new T.InstancedMesh(geometry, material, frames.length)
    const offset = new T.Matrix4().makeTranslation(x, h, z)
    frames.forEach((frame, i) => {
      frame.updateMatrix()
      part.setMatrixAt(i, new T.Matrix4().multiplyMatrices(frame.matrix, offset))
    })
    part.receiveShadow = true
    group.add(part)
  }
  instances(new RoundedBoxGeometry(0.82, 0.096, 0.82, 1, 0.04), socket, 0.016, 0, 0, parent)
  instances(new T.BoxGeometry(0.645, 0.16, 0.645), socket, -0.071)
  instances(new T.BoxGeometry(0.795, 0.038, 0.74), collar, 0.044)
  instances(new RoundedBoxGeometry(0.746, 0.175, 0.746, 1, 0.04), collar, 0.069)
  instances(new RoundedBoxGeometry(0.5, 0.14, 0.48, 1, 0.04), red, 0.154)
  const slot = new T.BoxGeometry(0.073, 0.012, 0.17)
  const pin = new T.CylinderGeometry(0.019, 0.019, 0.19, 8)
  for (const s of [-1, 1]) {
    instances(slot, socket, 0.222, s * 0.135)
    instances(pin, brass, -0.24, s * 0.16, s * 0.071)
  }
  return { moving, red }
}
