import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { centers, planWidth } from '../Board'
import { positions } from '../model'

// One unit is one key pitch. +Z points towards the typist. The plan is from
// ZMK; the section through the well and detachable feet are approximations.
export const pitchMM = 19.1
// Set the outer span of the two cases to MoErgo's nominal 372 mm.
// The plate projects 0.23 units plus a bevel past the outer column.
const bevel = 0.048
export const halfSpan = 372 / (2 * pitchMM) - 0.23 - bevel
export const capRise = 0.211
const rearCurve = 0.147
const columnShift = [0.52, 0.5, 0.08, -0.07, 0.04, 0.18]

function fingerHeight(x: number, z: number, shift: number) {
  const d = Math.max(-3.31, z - shift - 3.55)
  return (
    0.57 + x * 0.134 + (d < 0 ? rearCurve * d * d : d < 1.8 ? 0.106 * d * d : 0.344 + 0.31 * (d - 1.8))
  )
}
function thumbHeight(x: number, z: number) {
  return 1.61 - (z - 5.4) * 0.096 - (x - 6) * 0.071
}
function shellHeight(x: number, z: number) {
  const column = T.MathUtils.clamp(x - 0.5, 0, 4.999)
  const i = Math.floor(column)
  const shift = T.MathUtils.lerp(columnShift[i], columnShift[i + 1], column - i)
  const blend = T.MathUtils.smoothstep(x + (z - 5) * 0.55, 5.27, 6.2)
  return T.MathUtils.lerp(fingerHeight(x, z, shift), thumbHeight(x, z), blend)
}
export function keyPose(k: number) {
  const p = positions[k]
  const right = p.id.startsWith('RH')
  const s = right ? -1 : 1
  // Undo the display split in the 2D plan before positioning either half.
  const x = (right ? planWidth - centers[k].x : centers[k].x) / 100
  const shift = columnShift[Math.floor(x)]
  const row = p.y - (x < 2 ? 0.5 : 0)
  const d = row - 3
  const z = p.rot ? centers[k].y / 100 : shift + 3.5 + d * 1.058 - 0.008 * d ** 3
  const pitch = p.rot ? 0.096 : Math.atan((d <= 0 ? 2 * rearCurve : 0.2) * (3.55 + shift - z))
  const roll = s * (p.rot ? -0.073 : 0.127)
  const rotation = new T.Euler(pitch, (-p.rot * Math.PI) / 180, roll, 'ZXY')
  const y = p.rot ? thumbHeight(x, z) : fingerHeight(x, z, shift)
  return { right, rotation, position: new T.Vector3((x - halfSpan) * s, y, z - 4.1) }
}

function outline() {
  const shape = new T.Shape()
  shape.moveTo(-0.23, -0.33)
  shape.lineTo(1.7, -0.26)
  shape.lineTo(2.07, 0.05)
  shape.lineTo(3.42, 0.135)
  shape.lineTo(5.2, 0.09)
  shape.lineTo(5.2, -0.93)
  shape.lineTo(6.27, -0.93)
  shape.lineTo(6.27, -4.65)
  shape.bezierCurveTo(7.46, -5.01, 8.48, -6.09, 9.05, -7.34)
  shape.lineTo(7.21, -8.547)
  shape.bezierCurveTo(6.54, -7.22, 5.74, -6.57, 4.36, -6.53)
  shape.lineTo(-0.23, -6.61)
  shape.closePath()
  return shape
}

function restOutline() {
  const shape = new T.Shape()
  shape.moveTo(-0.23, -6.73)
  shape.lineTo(4.36, -6.65)
  shape.bezierCurveTo(5.64, -6.69, 6.45, -7.27, 7.13, -8.63)
  shape.lineTo(6.03, -10.54)
  shape.quadraticCurveTo(5.97, -10.56, 5.78, -10.56)
  shape.lineTo(-0.16, -10.56)
  shape.quadraticCurveTo(-0.23, -10.56, -0.23, -10.48)
  shape.closePath()
  return shape
}

function restHeight(x: number, z: number) {
  return 1.27 + 0.11 * x - 0.026 * (x - 3) ** 2 - 0.091 * (z - 7.5) - 0.055 * (z - 8.1) ** 2
}

// Subdivide before bending and transform normals using the slope of the
// surface. This avoids visible triangles across the bowl and the palm rest.
function curvedPlate(
  shape: T.Shape,
  height: (x: number, z: number) => number,
  thickness: number,
  bevel: number,
) {
  const extrusion = new T.ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel,
    bevelSegments: 3,
    bevelThickness: bevel,
    bevelSize: bevel,
  })
  extrusion.rotateX(-Math.PI / 2)
  const raw = extrusion.getAttribute('position')
  const normal = extrusion.getAttribute('normal')
  const verts: number[] = [],
    normals: number[] = []
  const n = new T.Vector3(),
    out = new T.Vector3()
  function point(a: T.Vector3) {
    const { x, y, z } = a
    const h = height(x, z)
    verts.push(x - halfSpan, h + y - thickness + bevel, z - 4.1)
    out
      .set(
        n.x - n.y * (height(x + 0.001, z) - h) * 1000,
        n.y,
        n.z - n.y * (height(x, z + 0.001) - h) * 1000,
      )
      .normalize()
    normals.push(out.x, out.y, out.z)
  }
  function triangle(a: T.Vector3, b: T.Vector3, c: T.Vector3) {
    const ab = a.distanceToSquared(b),
      bc = b.distanceToSquared(c),
      ca = c.distanceToSquared(a)
    if (Math.max(ab, bc, ca) < 0.2) {
      point(a)
      point(b)
      point(c)
    } else if (bc > ab && bc >= ca) triangle(b, c, a)
    else if (ca > ab) triangle(c, a, b)
    else {
      const m = a.clone().lerp(b, 0.5)
      triangle(a, m, c)
      triangle(m, b, c)
    }
  }
  for (let i = 0; i < raw.count; i += 3) {
    n.fromBufferAttribute(normal, i)
    triangle(
      new T.Vector3().fromBufferAttribute(raw, i),
      new T.Vector3().fromBufferAttribute(raw, i + 1),
      new T.Vector3().fromBufferAttribute(raw, i + 2),
    )
  }
  extrusion.dispose()
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  return geo
}

// Two penumbras follow the silhouette. Local contact shadows keep the rubber
// pads grounded without drawing an opaque plane over the app background.
function contactShadow(shape: T.Shape, feet: number[][]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.scale(40, 40)
  ctx.translate(1.9, 1.05)
  ctx.beginPath()
  for (const p of shape.getPoints(20)) ctx.lineTo(p.x, -p.y)
  ctx.closePath()
  for (const [blur, alpha] of [
    [24, 0.29],
    [8, 0.29],
  ]) {
    ctx.filter = 'blur(' + blur + 'px)'
    ctx.fillStyle = 'rgba(12,13,35,' + alpha + ')'
    ctx.fill()
  }
  ctx.filter = 'none'
  for (const [x, z] of feet) {
    const gradient = ctx.createRadialGradient(x, z, 0.15, x, z, 0.45)
    gradient.addColorStop(0, '#00000099')
    gradient.addColorStop(1, '#00000000')
    ctx.fillStyle = gradient
    ctx.fillRect(x - 0.5, z - 0.5, 1, 1)
  }
  const map = new T.CanvasTexture(canvas)
  const mat = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
  const mesh = new T.Mesh(new T.PlaneGeometry(12.8, 12.8), mat)
  mesh.name = 'ground'
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(4.5 - halfSpan, 0, 1.25)
  return mesh
}

// MoErgo's mounting drawing specifies stud center offsets in mm.
// The datum itself is estimated from the rear and overhead photographs.
function stud(x: number, z: number) {
  return [0.15 + x / pitchMM, 1.19 + z / pitchMM]
}
export const bodyFeet = [stud(0, 0), stud(101, 0), stud(0, 89), stud(140, 89)]
export const restFeet = [stud(0, 164.75), stud(101, 164.75)]

function legs(
  points: number[][],
  height: (x: number, z: number) => number,
  mat: T.Material,
  rubber: T.Material,
) {
  const group = new T.Group()
  // The sleeve enters the curved case, the exposed M4 threaded rod and
  // lock nut meet the rubber foot with its underside exactly at y=0.
  const metal = new T.MeshStandardMaterial({ color: '#adb1c2', metalness: 0.46, roughness: 0.31 })
  const brass = new T.MeshStandardMaterial({ color: '#ab8449', roughness: 0.4, metalness: 0.34 })
  const profile = Array.from(
    { length: 11 },
    (_, i) => new T.Vector2((2 - (i % 2) * 0.24) / pitchMM, 0.155 + i * 0.011),
  )
  const threadGeometry = new T.LatheGeometry(profile, 20)
  for (const [x, z] of points) {
    const h = height(x, z)
    const leg = new T.Group()
    leg.name = 'leg'
    leg.position.set(x - halfSpan, 0, z - 4.1)
    function cylinder(
      name: string,
      top: number,
      bottom: number,
      lo: number,
      hi: number,
      material: T.Material,
      segments = 24,
    ) {
      const mesh = new T.Mesh(new T.CylinderGeometry(top, bottom, hi - lo, segments), material)
      mesh.name = name
      mesh.position.y = (lo + hi) / 2
      leg.add(mesh)
    }
    cylinder('sleeve', 0.217, 0.19, 0.25, h, mat)
    cylinder('nut', 0.148, 0.148, 0.221, 0.263, metal, 6)
    cylinder('insert', 0.13, 0.13, 0.138, 0.166, brass)
    cylinder('collar', 0.17, 0.17, 0.126, 0.153, mat)
    cylinder('foot', 0.184, 0.175, 0, 0.131, rubber)
    leg.add(new T.Mesh(threadGeometry, metal))
    group.add(leg)
  }
  return group
}

function fastener(
  x: number,
  z: number,
  y: number,
  normal: T.Vector3,
  material: T.Material,
  metal: T.Material,
  radius = 0.097,
) {
  const inset = new T.Group()
  inset.position.set(x - halfSpan, y, z - 4.1)
  inset.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), normal.normalize())
  const hole = new T.Mesh(new T.CylinderGeometry(radius, radius, 0.045, 24), material)
  const head = new T.Mesh(new T.CylinderGeometry(radius * 0.58, radius * 0.58, 0.033, 20), metal)
  head.position.y = -0.014
  const recess = new T.Mesh(new T.CylinderGeometry(radius * 0.29, radius * 0.29, 0.016, 6), material)
  recess.position.y = -0.026
  inset.add(hole, head, recess)
  return inset
}

const bodyColors = {
  White: { trim: '#f5f5f4', shell: '#e5e6e8', palm: '#eeeef0' },
  Black: { trim: '#383b44', shell: '#282932', palm: '#38383e' },
}

export function setBodyColor(side: T.Group, color: keyof typeof bodyColors) {
  // LED simulation clones each plate material, so use the current meshes.
  side.traverse((part) => {
    if (!(part instanceof T.Mesh && part.material instanceof T.MeshStandardMaterial)) return
    const { name } = part.material
    if (name === 'trim' || name === 'shell' || name === 'palm')
      part.material.color.set(bodyColors[color][name])
  })
}

export function caseAssembly(shadows = true) {
  const group = new T.Group()
  const trim = new T.MeshStandardMaterial({
    name: 'trim',
    color: bodyColors.White.trim,
    roughness: 0.47,
    metalness: 0.16,
  })
  const shellMaterial = new T.MeshStandardMaterial({
    name: 'shell',
    color: bodyColors.White.shell,
    roughness: 0.52,
    metalness: 0.1,
  })
  const rubber = new T.MeshStandardMaterial({ color: '#131417', roughness: 0.84 })
  const shell = new T.Mesh(curvedPlate(outline(), shellHeight, 0.24, bevel), trim)
  shell.name = 'plate'
  shell.receiveShadow = true
  const base = new T.Mesh(curvedPlate(outline(), shellHeight, 0.29, 0.034), shellMaterial)
  base.name = 'case'
  base.position.y = -0.248
  group.add(
    shell,
    base,
    legs(bodyFeet, (x, z) => shellHeight(x, z) - 0.39, trim, rubber),
  )
  const rest = new T.Group()
  const pad = new T.Mesh(
    curvedPlate(restOutline(), restHeight, 0.157, 0.041),
    new T.MeshStandardMaterial({ name: 'palm', color: bodyColors.White.palm, roughness: 0.68 }),
  )
  pad.name = 'palm'
  pad.receiveShadow = true
  rest.add(
    pad,
    legs(restFeet, (x, z) => restHeight(x, z) - 0.103, trim, rubber),
  )
  if (shadows) {
    group.add(contactShadow(outline(), bodyFeet))
    rest.add(contactShadow(restOutline(), restFeet))
  }
  rest.name = 'rest'
  rest.visible = false
  group.add(rest)

  // Rear electronics enclosure, inset USB-C receptacle and power switch.
  const metal = new T.MeshStandardMaterial({ color: '#999eaa', metalness: 0.6, roughness: 0.27 })
  function attach(x: number, z: number) {
    const y = shellHeight(x, z)
    const n = new T.Vector3(y - shellHeight(x + 0.01, z), 0.01, y - shellHeight(x, z + 0.01))
    group.add(fastener(x, z, y - 0.538, n, rubber, metal))
  }
  for (const [x, z] of [
    [0.23, 0.56],
    [4.83, 0.41],
    [5.87, 1.41],
    [0.18, 3.54],
    [5.93, 4.59],
    [0.5, 6.32],
    [4.23, 6.19],
    [8.49, 7.26],
    [7.28, 7.98],
  ])
    attach(x, z)

  // Palm-rest brackets span the detachable seam. Dimensions and fastener
  // locations outside the stud drawing are visual estimates.
  for (const x of [0.89, 4.22]) {
    const y = shellHeight(x, 6.38) - 0.622
    const top = restHeight(x, 7.08) - 0.13
    const bracket = new T.Mesh(
      new RoundedBoxGeometry(0.52, 0.177, Math.hypot(1.23, top - y), 1, 0.05),
      shellMaterial,
    )
    bracket.rotation.x = -Math.atan2(top - y, 1.23)
    bracket.position.set(x - halfSpan, (top + y) / 2, 6.72 - 4.1)
    const knob = new T.Mesh(new T.CylinderGeometry(0.217, 0.207, 0.142, 32), trim)
    knob.position.set(x - halfSpan, y - 0.061, 6.38 - 4.1)
    rest.add(bracket, knob, fastener(x, 6.38, y - 0.131, new T.Vector3(0, 1, 0), rubber, metal, 0.183))
  }
  const controls = new T.Group()
  controls.position.set(2.87 - halfSpan, 0, 1.16 - 4.1)
  function box(
    w: number,
    h: number,
    d: number,
    r: number,
    mat: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const mesh = new T.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), mat)
    mesh.position.set(x, y, z)
    controls.add(mesh)
  }
  // Blend the electronics enclosure into the sloped bottom of the case.
  const housing = new T.BoxGeometry(4.336, 1, 1.5, 12, 1, 8)
  const vertices = housing.getAttribute('position')
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i) + 2.87,
      z = vertices.getZ(i) + 1.935
    vertices.setY(i, vertices.getY(i) < 0 ? 0.41 : shellHeight(x, z) - 0.35)
  }
  housing.computeVertexNormals()
  const enclosure = new T.Mesh(housing, shellMaterial)
  enclosure.position.z = 0.775
  controls.add(enclosure)
  box(4.39, 0.76, 1.55, 0.075, shellMaterial, 0, 0.422, 0.775)
  box(2.15, 0.66, 0.05, 0.05, trim, 1.07, 0.407, -0.003)
  box(0.576, 0.2, 0.05, 0.088, rubber, 1.56, 0.375, -0.029)
  box(0.515, 0.176, 0.05, 0.08, metal, 1.56, 0.375, -0.035)
  box(0.485, 0.135, 0.05, 0.06, rubber, 1.56, 0.375, -0.04)
  box(0.357, 0.035, 0.05, 0.015, trim, 1.56, 0.375, -0.045)
  box(0.104, 0.045, 0.045, 0.02, rubber, 1.184, 0.33, -0.029)
  const button = new T.Mesh(
    new T.CylinderGeometry(0.16, 0.16, 0.074, 32),
    new T.MeshStandardMaterial({ color: '#fafaff' }),
  )
  button.position.set(0.84, 0.402, -0.047)
  button.rotation.x = Math.PI / 2
  controls.add(button)
  for (const x of [0.91, 4.83])
    for (const z of [1.43, 2.44]) {
      group.add(fastener(x, z, 0.043, new T.Vector3(0, 1, 0), rubber, metal, 0.082))
    }
  group.add(controls)
  return group
}

// Sweep rounded-square sections upwards from the skirt, then inwards to
// form the concave typing surface. UVs follow the dish without stretching.
export function capGeometry() {
  const verts: number[] = [],
    uvs: number[] = [],
    indices: number[] = [],
    colors: number[] = []
  const segments = 6
  const stride = segments * 4
  function ring(radius: number, corner: number, h: number, shade: number, scoop = 0) {
    const offset = verts.length / 3
    for (let i = 0; i < stride; i++) {
      const side = Math.floor(i / segments)
      const theta = ((side + (i % segments) / (segments - 1)) * Math.PI) / 2
      const x = (side === 0 || side === 3 ? 1 : -1) * (radius - corner) + Math.cos(theta) * corner
      const z = (side < 2 ? 1 : -1) * (radius - corner) + Math.sin(theta) * corner
      verts.push(x, h + scoop * (x * x + z * z), z)
      uvs.push(x + 0.5, 0.5 - z)
      colors.push(shade, shade, shade)
      if (offset) {
        const a = offset + i,
          b = offset + ((i + 1) % stride)
        indices.push(a - stride, a, b, b, b - stride, a - stride)
      }
    }
  }
  ring(0.435, 0.082, 0, 0.29)
  ring(0.453, 0.092, 0.012, 0.4)
  ring(0.454, 0.094, 0.035, 0.54)
  ring(0.435, 0.105, 0.169, 0.79)
  ring(0.426, 0.109, 0.218, 0.97)
  ring(0.407, 0.108, 0.237, 1.08)
  ring(0.386, 0.105, 0.211, 0.98, 0.145)
  for (let i = 7; i >= 1; i--) ring(0.05 * i, 0.013 * i, 0.2 + 0.0014 * i, 0.99, 0.145)
  for (let j = 1; j < stride - 1; j++) indices.push(0, j, j + 1)
  const last = verts.length / 3 - stride
  for (let j = 1; j < stride - 1; j++) indices.push(last, last + j + 1, last + j)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
