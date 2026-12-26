import * as T from 'three'
import { bodyFeet, capGeometry, caseAssembly, halfSpan } from './geometry'
import { buildKeys, switches, type Face } from './key'

export type Settings = {
  dark: boolean
  hand: number
  zoom: number
  expanded: boolean
  rests: boolean
}
const home = () => ({ yaw: 0, elevation: 1.105, x: 0, y: 0 })
export const angles = ['Perspective', 'Top', 'Profile', 'Rear', 'Underside'] as const
export type Angle = (typeof angles)[number]

export function createView(
  canvas: HTMLCanvasElement,
  context: WebGL2RenderingContext,
  buttons: HTMLElement,
) {
  const renderer = new T.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(20, 1, 0.1, 100)
  const raycaster = new T.Raycaster()
  const keyLight = new T.DirectionalLight('#fffaf3', 1.96)
  keyLight.position.set(-8, 15, -7)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(2048, 1024)
  Object.assign(keyLight.shadow.camera, { left: -12, right: 12, bottom: -9, top: 9, near: 0.1, far: 36 })
  keyLight.shadow.normalBias = 0.018
  keyLight.shadow.bias = -0.00015
  keyLight.shadow.radius = 3
  const rim = new T.DirectionalLight('#e4e6ff', 1.14)
  rim.position.set(7, 4, 5)
  const fill = new T.HemisphereLight('#f8faff', '#b5bcdf', 1.04)
  const undersideLight = new T.DirectionalLight('#fff8eb', 0)
  undersideLight.position.set(-6, -9, -3)
  scene.add(keyLight, rim, fill, undersideLight)

  const keys = buildKeys(capGeometry())
  const left = caseAssembly()
  const right = left.clone()
  right.scale.x = -1
  const halves = [new T.Group(), new T.Group()]
  halves[0].add(left)
  halves[1].add(right)
  for (const key of keys) halves[Number(key.right)].add(key.frame)
  const banks = halves.map((half, i) =>
    switches(
      keys.filter((k) => Number(k.right) === i).map((k) => k.frame),
      half,
    ),
  )
  scene.add(...halves)
  const shadows = scene.getObjectsByProperty('name', 'ground')
  const cameraState = home()
  const rests = [left, right].map((g) => g.getObjectByName('rest')!)
  let expanded = 0
  let targetElevation = home().elevation
  let animating = false
  let animationStart = 0,
    fromExpanded = 0,
    fromElevation = 0
  let topDown = false
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let settings: Settings = { hand: 0, zoom: 100, dark: false, expanded: false, rests: false }
  let width = 0,
    height = 0,
    pending = 0,
    disposed = false
  let faces: Face[] = []
  let hover: number | null = null
  const pressed = new Set<number>()
  const pickables = () => keys.filter((key) => !settings.hand || settings.hand === 1 + Number(key.right))

  function draw() {
    pending = 0
    if (!width || !height || disposed) return
    const { hand, zoom } = settings
    if (animating) {
      const t = reduce.matches ? 1 : T.MathUtils.smootherstep(performance.now() - animationStart, 0, 410)
      const next = settings.expanded ? 1 : 0
      expanded = T.MathUtils.lerp(fromExpanded, next, t)
      cameraState.elevation = T.MathUtils.lerp(fromElevation, targetElevation, t)
      animating = t < 1
      for (const bank of banks) bank.position.y = 1.42 * expanded
      for (const key of keys) key.explode(expanded)
      keyLight.shadow.radius = 3 + expanded * 12
      renderer.shadowMap.needsUpdate = !animating
      if (animating) invalidate()
    }
    const { yaw, elevation, x, y } = cameraState
    const target = new T.Vector3(hand === 0 ? 0 : hand === 1 ? -halfSpan / 2 : halfSpan / 2, 1.3, 0)
    const distance = topDown ? 450 : hand ? 22 : 34
    camera.near = distance - 16
    camera.far = distance + 16
    camera.position.setFromSphericalCoords(distance, Math.PI / 2 - elevation, yaw).add(target)
    // An explicit pitch keeps drag continuous through both vertical poles.
    camera.rotation.set(-elevation, yaw, 0, 'YXZ')
    const below = camera.position.y < 0
    shadows.forEach((shadow) => (shadow.visible = !below))
    undersideLight.intensity = 1.96 * T.MathUtils.smoothstep(-camera.position.y, 0, 9)
    camera.updateMatrixWorld()
    scene.updateMatrixWorld()
    camera.aspect = width / height
    camera.zoom = 1
    camera.clearViewOffset()

    // Fit to the visible caps, including the rear row when the camera drops
    // down to desk level. A projected center also drives keyboard focus.
    const bounds = new T.Box2()
    const sample = new T.Vector3()
    const include = (p: T.Vector3) => {
      p.project(camera)
      bounds.expandByPoint(new T.Vector2(p.x, p.y))
    }
    const visible = pickables()
    for (const { frame } of visible) {
      for (const x of [-0.54, 0.54])
        for (const z of [-0.54, 0.54]) {
          include(
            sample
              .set(x, 0.511, z)
              .applyMatrix4(frame.matrixWorld)
              .addScaledVector(camera.up, expanded * 3.55),
          )
          include(sample.set(x, -0.34, z).applyMatrix4(frame.matrixWorld))
        }
    }
    for (const side of [left, right]) {
      if (!side.parent?.visible) continue
      for (const [x, z] of [
        [-0.27, 0.3],
        [3.4, -0.14],
        [5.23, -0.09],
        [6.31, 0.69],
        [-0.27, 6.65],
        [7.2, 8.58],
      ]) {
        const h = z < 1 ? 2.9 : 1.55
        include(sample.set(x - halfSpan, h, z - 4.1).applyMatrix4(side.matrixWorld))
      }
      for (const [x, z] of bodyFeet)
        include(sample.set(x - halfSpan, 0, z - 4.1).applyMatrix4(side.matrixWorld))
      if (settings.rests)
        for (const x of [-0.25, 6.08])
          for (const h of [0, 1.2])
            include(sample.set(x - halfSpan, h, 6.53).applyMatrix4(side.matrixWorld))
    }
    const size = bounds.getSize(new T.Vector2())
    const center = bounds.getCenter(new T.Vector2())
    camera.zoom = Math.min(1.84 / size.x, (below ? 1.64 : 1.8) / size.y) * (zoom / 100)
    camera.setViewOffset(
      width,
      height,
      (center.x * camera.zoom * width) / 2 - x,
      (-center.y * camera.zoom * height) / 2 - y,
      width,
      height,
    )
    renderer.render(scene, camera)
    for (const { cap } of visible) {
      const button = buttons.children[cap.userData.key] as HTMLElement
      if (!button) continue
      const pt = sample.set(0, 0.202, 0).applyMatrix4(cap.matrixWorld).project(camera)
      button.style.transform =
        'translate(' + ((pt.x + 1) * width) / 2 + 'px,' + ((1 - pt.y) * height) / 2 + 'px)'
    }
  }
  function invalidate(shadows = false) {
    if (shadows) renderer.shadowMap.needsUpdate = true
    if (!pending && !disposed) pending = requestAnimationFrame(draw)
  }
  function refresh(force = false) {
    let changed = false
    faces.forEach((face, k) => {
      if (keys[k].update(face, hover === k, pressed.has(k), force)) changed = true
    })
    if (changed) invalidate()
  }
  function resize() {
    if (width === canvas.clientWidth && height === canvas.clientHeight) return
    width = canvas.clientWidth
    height = canvas.clientHeight
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(2, Math.max(1.25, devicePixelRatio)))
    renderer.setSize(width, height, false)
    invalidate()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  document.fonts.ready.then(() => {
    if (!disposed) refresh(true)
  })
  invalidate(true)
  return {
    update(next: Settings, newFaces: Face[]) {
      const layout =
        settings.hand !== next.hand ||
        settings.rests !== next.rests ||
        settings.expanded !== next.expanded
      if (layout || next.zoom !== settings.zoom) {
        cameraState.x = cameraState.y = 0
        invalidate(layout)
      }
      if (next.dark !== settings.dark) {
        fill.intensity = next.dark ? 0.91 : 1.04
        invalidate()
      }
      if (settings.expanded !== next.expanded) {
        animating = true
        topDown = false
        animationStart = performance.now()
        fromExpanded = expanded
        fromElevation = cameraState.elevation
        cameraState.yaw = 0
        targetElevation = next.expanded ? 0.4 : home().elevation
      }
      rests.forEach((rest) => (rest.visible = next.rests))
      halves[0].visible = next.hand !== 2
      halves[1].visible = next.hand !== 1
      settings = next
      faces = newFaces
      refresh()
    },
    reveal(k: number) {
      if (Math.sin(cameraState.elevation) < 0) {
        this.orient('Top')
        cancelAnimationFrame(pending)
        draw()
      }
      const pt = new T.Vector3(0, 0.202, 0).applyMatrix4(keys[k].cap.matrixWorld).project(camera)
      cameraState.x += ((T.MathUtils.clamp(pt.x, -0.89, 0.89) - pt.x) * width) / 2
      cameraState.y -= ((T.MathUtils.clamp(pt.y, -0.85, 0.85) - pt.y) * height) / 2
      invalidate()
    },
    hover(k: number | null) {
      if (hover === k) return
      hover = k
      refresh()
    },
    press(k: number, down: boolean) {
      if (down) pressed.add(k)
      else pressed.delete(k)
      refresh()
    },
    pick(x: number, y: number) {
      const rect = canvas.getBoundingClientRect()
      raycaster.setFromCamera(
        new T.Vector2((2 * (x - rect.left)) / rect.width - 1, 1 - (2 * (y - rect.top)) / rect.height),
        camera,
      )
      const hit = raycaster.intersectObjects(
        pickables().map((k) => k.cap),
        false,
      )[0]
      if (!hit) return null
      // At grazing and inverted angles, a ray can pass through the shell or
      // a palm rest before reaching a cap on the other side.
      if (Math.sin(cameraState.elevation) < 0.72) {
        const occluders: T.Mesh[] = []
        scene.traverseVisible((obj) => {
          if (obj instanceof T.Mesh && obj.name !== 'ground' && obj.userData.key === undefined)
            occluders.push(obj)
        })
        raycaster.far = hit.distance
        const blocked = raycaster.intersectObjects(occluders, false).length > 0
        raycaster.far = Infinity
        if (blocked) return null
      }
      return hit.object.userData.key as number
    },
    move(dx: number, dy: number, pan: boolean) {
      if (pan) {
        const limit = Math.max(0.2, (settings.zoom / 100 - 0.75) / 2)
        cameraState.x = T.MathUtils.clamp(cameraState.x + dx, -width * limit, width * limit)
        cameraState.y = T.MathUtils.clamp(cameraState.y + dy, -height * limit, height * limit)
      } else {
        topDown = false
        cameraState.yaw -= dx * 0.009
        cameraState.elevation += dy * 0.007
      }
      invalidate()
    },
    orient(angle: Angle) {
      topDown = angle === 'Top'
      Object.assign(cameraState, home())
      if (angle === 'Profile')
        Object.assign(cameraState, { yaw: settings.hand === 2 ? 1.13 : -1.13, elevation: 0.17 })
      else if (angle === 'Rear') Object.assign(cameraState, { yaw: Math.PI, elevation: 0.085 })
      else if (angle === 'Top') cameraState.elevation = Math.PI / 2 - 0.0001
      else if (angle === 'Underside') cameraState.elevation = -0.98
      else if (settings.expanded) cameraState.elevation = 0.4
      if (animating) targetElevation = cameraState.elevation
      invalidate()
    },
    dispose() {
      disposed = true
      cancelAnimationFrame(pending)
      observer.disconnect()
      const materials = new Set<T.Material>()
      const geometries = new Set<T.BufferGeometry>()
      scene.traverse((obj) => {
        if (obj instanceof T.InstancedMesh) obj.dispose()
        if (obj instanceof T.Mesh) {
          materials.add(obj.material)
          geometries.add(obj.geometry)
        }
      })
      for (const m of materials) {
        if ('map' in m && m.map instanceof T.Texture) m.map.dispose()
        m.dispose()
      }
      geometries.forEach((g) => g.dispose())
      keyLight.shadow.dispose()
      renderer.dispose()
    },
  }
}
